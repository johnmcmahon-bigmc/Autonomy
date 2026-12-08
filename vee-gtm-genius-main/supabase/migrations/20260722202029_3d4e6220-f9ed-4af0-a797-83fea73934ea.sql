
-- Full Policy Packs: active-version selection + management RPCs.

ALTER TABLE public.policy_packs
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT false;

-- Exactly one active pack per service area.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_policy_packs_one_active_per_area
  ON public.policy_packs(service_area_id) WHERE is_active;

-- Ensure anon can INSERT/UPDATE via RPC (SECURITY DEFINER runs as owner, but be safe).
GRANT SELECT, INSERT, UPDATE, DELETE ON public.policy_packs TO authenticated;
GRANT SELECT ON public.policy_packs TO anon;
GRANT ALL ON public.policy_packs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.policy_pack_documents TO authenticated;
GRANT SELECT ON public.policy_pack_documents TO anon;
GRANT ALL ON public.policy_pack_documents TO service_role;

-- ── Helper: resolve service_area org and enforce membership. ─────────────────
CREATE OR REPLACE FUNCTION public._policy_pack_assert_member(
  p_service_area_id uuid,
  p_user_id text
) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_org uuid;
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;
  SELECT organization_id INTO v_org FROM public.service_areas WHERE id = p_service_area_id;
  IF v_org IS NULL THEN RAISE EXCEPTION 'Service area not found' USING ERRCODE = '42704'; END IF;
  IF NOT public.autonomy_user_is_org_member(p_user_id, v_org) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;
  RETURN v_org;
END;
$$;
GRANT EXECUTE ON FUNCTION public._policy_pack_assert_member(uuid, text) TO anon, authenticated, service_role;

-- ── List policy packs (with document count) for a service area. ──────────────
CREATE OR REPLACE FUNCTION public.list_policy_packs(
  p_service_area_id uuid,
  p_user_id text
) RETURNS TABLE(
  id uuid, organization_id uuid, service_area_id uuid, pack_key text, name text,
  description text, status text, version int, is_active boolean, jurisdiction text,
  effective_from date, effective_to date, owner_role text, approved_by text,
  approved_at timestamptz, created_by text, created_at timestamptz, updated_at timestamptz,
  document_count int
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public._policy_pack_assert_member(p_service_area_id, p_user_id);
  RETURN QUERY
    SELECT pp.id, pp.organization_id, pp.service_area_id, pp.pack_key, pp.name,
           pp.description, pp.status, pp.version, pp.is_active, pp.jurisdiction,
           pp.effective_from, pp.effective_to, pp.owner_role, pp.approved_by,
           pp.approved_at, pp.created_by, pp.created_at, pp.updated_at,
           (SELECT COUNT(*)::int FROM public.policy_pack_documents ppd WHERE ppd.policy_pack_id = pp.id)
    FROM public.policy_packs pp
    WHERE pp.service_area_id = p_service_area_id
    ORDER BY pp.is_active DESC, pp.version DESC, pp.created_at DESC;
END;
$$;
GRANT EXECUTE ON FUNCTION public.list_policy_packs(uuid, text) TO anon, authenticated, service_role;

-- ── Documents in a pack, joined with knowledge_documents metadata. ───────────
CREATE OR REPLACE FUNCTION public.list_policy_pack_documents(
  p_policy_pack_id uuid,
  p_user_id text
) RETURNS TABLE(
  binding_id uuid, precedence int, purpose text,
  document_id uuid, title text, document_type text, authority_level int,
  binding_status text, source_url text, indexing_status text, chunk_count int
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_area uuid;
BEGIN
  SELECT service_area_id INTO v_area FROM public.policy_packs WHERE id = p_policy_pack_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Pack not found' USING ERRCODE = '42704'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);
  RETURN QUERY
    SELECT ppd.id, ppd.precedence, ppd.purpose,
           kd.id, kd.title, kd.document_type, kd.authority_level::int,
           kd.binding_status, kd.source_url, kd.indexing_status, kd.chunk_count
    FROM public.policy_pack_documents ppd
    JOIN public.knowledge_documents kd ON kd.id = ppd.knowledge_document_id
    WHERE ppd.policy_pack_id = p_policy_pack_id
    ORDER BY ppd.precedence, kd.title;
END;
$$;
GRANT EXECUTE ON FUNCTION public.list_policy_pack_documents(uuid, text) TO anon, authenticated, service_role;

-- ── Create draft pack (auto-versions per pack_key). ──────────────────────────
CREATE OR REPLACE FUNCTION public.create_policy_pack(
  p_service_area_id uuid,
  p_name text,
  p_description text,
  p_pack_key text,
  p_user_id text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_org uuid; v_key text; v_version int; v_id uuid;
BEGIN
  v_org := public._policy_pack_assert_member(p_service_area_id, p_user_id);
  v_key := COALESCE(NULLIF(p_pack_key, ''),
                    'pack-' || regexp_replace(lower(p_name), '[^a-z0-9]+', '-', 'g'));
  SELECT COALESCE(MAX(version), 0) + 1 INTO v_version
    FROM public.policy_packs WHERE organization_id = v_org AND pack_key = v_key;
  INSERT INTO public.policy_packs(
    organization_id, service_area_id, pack_key, name, description,
    status, version, is_active, created_by
  ) VALUES (v_org, p_service_area_id, v_key, p_name, p_description,
    'draft', v_version, false, p_user_id)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.create_policy_pack(uuid, text, text, text, text) TO anon, authenticated, service_role;

-- ── Add a knowledge document to a pack. ──────────────────────────────────────
CREATE OR REPLACE FUNCTION public.add_policy_pack_document(
  p_policy_pack_id uuid,
  p_knowledge_document_id uuid,
  p_purpose text,
  p_precedence int,
  p_user_id text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_area uuid; v_status text; v_id uuid;
BEGIN
  SELECT service_area_id, status INTO v_area, v_status FROM public.policy_packs WHERE id = p_policy_pack_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Pack not found' USING ERRCODE = '42704'; END IF;
  IF v_status NOT IN ('draft','review') THEN RAISE EXCEPTION 'Cannot modify a % pack', v_status USING ERRCODE = '55000'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);
  INSERT INTO public.policy_pack_documents(policy_pack_id, knowledge_document_id, purpose, precedence)
  VALUES (p_policy_pack_id, p_knowledge_document_id, COALESCE(p_purpose, 'evidence'), COALESCE(p_precedence, 100))
  ON CONFLICT (policy_pack_id, knowledge_document_id) DO UPDATE
    SET purpose = EXCLUDED.purpose, precedence = EXCLUDED.precedence
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.add_policy_pack_document(uuid, uuid, text, int, text) TO anon, authenticated, service_role;

-- ── Remove a document from a pack. ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.remove_policy_pack_document(
  p_policy_pack_id uuid,
  p_knowledge_document_id uuid,
  p_user_id text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_area uuid; v_status text;
BEGIN
  SELECT service_area_id, status INTO v_area, v_status FROM public.policy_packs WHERE id = p_policy_pack_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Pack not found' USING ERRCODE = '42704'; END IF;
  IF v_status NOT IN ('draft','review') THEN RAISE EXCEPTION 'Cannot modify a % pack', v_status USING ERRCODE = '55000'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);
  DELETE FROM public.policy_pack_documents
    WHERE policy_pack_id = p_policy_pack_id AND knowledge_document_id = p_knowledge_document_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.remove_policy_pack_document(uuid, uuid, text) TO anon, authenticated, service_role;

-- ── Publish (activate) a pack — retires previous active pack in same area. ───
CREATE OR REPLACE FUNCTION public.publish_policy_pack(
  p_policy_pack_id uuid,
  p_user_id text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_area uuid;
BEGIN
  SELECT service_area_id INTO v_area FROM public.policy_packs WHERE id = p_policy_pack_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Pack not found' USING ERRCODE = '42704'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);

  -- Retire whichever pack is currently active in this service area.
  UPDATE public.policy_packs
     SET is_active = false, status = 'retired', updated_at = now()
   WHERE service_area_id = v_area AND is_active = true AND id <> p_policy_pack_id;

  UPDATE public.policy_packs
     SET is_active = true, status = 'published',
         approved_by = p_user_id, approved_at = now(), updated_at = now()
   WHERE id = p_policy_pack_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.publish_policy_pack(uuid, text) TO anon, authenticated, service_role;

-- ── Retire a pack (without activating a replacement). ────────────────────────
CREATE OR REPLACE FUNCTION public.retire_policy_pack(
  p_policy_pack_id uuid,
  p_user_id text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_area uuid;
BEGIN
  SELECT service_area_id INTO v_area FROM public.policy_packs WHERE id = p_policy_pack_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Pack not found' USING ERRCODE = '42704'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);
  UPDATE public.policy_packs
     SET is_active = false, status = 'retired', updated_at = now()
   WHERE id = p_policy_pack_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.retire_policy_pack(uuid, text) TO anon, authenticated, service_role;

-- ── Get the currently active pack for a service area (used by bindings). ─────
CREATE OR REPLACE FUNCTION public.get_active_policy_pack(
  p_service_area_id uuid,
  p_user_id text
) RETURNS TABLE(
  pack_id uuid, pack_key text, name text, version int, approved_at timestamptz,
  document_id uuid, document_title text, document_type text, authority_level int,
  binding_status text, source_url text, purpose text, precedence int
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public._policy_pack_assert_member(p_service_area_id, p_user_id);
  RETURN QUERY
    SELECT pp.id, pp.pack_key, pp.name, pp.version, pp.approved_at,
           kd.id, kd.title, kd.document_type, kd.authority_level::int,
           kd.binding_status, kd.source_url, ppd.purpose, ppd.precedence
    FROM public.policy_packs pp
    LEFT JOIN public.policy_pack_documents ppd ON ppd.policy_pack_id = pp.id
    LEFT JOIN public.knowledge_documents kd ON kd.id = ppd.knowledge_document_id
    WHERE pp.service_area_id = p_service_area_id AND pp.is_active = true
    ORDER BY ppd.precedence, kd.title;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_active_policy_pack(uuid, text) TO anon, authenticated, service_role;
