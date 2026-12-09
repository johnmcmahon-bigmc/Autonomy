-- ============================================================================
-- Autonomy platform — Phase 1: Service Area registry + Procedure metadata
-- overlay on the existing star_definitions/star_versions engine.
-- ============================================================================
-- `service_areas` gives the "Public Services" demo (src/data/serviceAreaRegistry.ts)
-- a real, org-scoped backing table.
--
-- `service_area_procedures` is a thin 1:1 overlay on `star_definitions` that
-- carries the Autonomy-domain fields a generic GTM automation row has no
-- room for (owner role, SLA, policy bindings, signals, evidence kinds).
-- Versioning is NOT duplicated here — `star_versions`/`publish_star_version`
-- (see 20260514000002_star_versions.sql) already covers that; a Procedure's
-- live canvas is simply its `star_definitions.canvas_data`.
--
-- RLS follows the confirmed-correct pattern for this app: there is no
-- Supabase Auth session anywhere — the client connects as `anon` carrying a
-- Clerk JWT, and identity resolves via public.get_current_clerk_user_id()
-- (see 20260514000003_routine_library_anon_rls.sql, which documents the
-- silent-failure bug this exact mistake caused when a migration targeted
-- `authenticated`/`auth.uid()` instead).
-- ============================================================================

-- ── service_areas ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.service_areas (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  slug               TEXT NOT NULL,
  name               TEXT NOT NULL,
  description        TEXT DEFAULT '',
  -- Owning organisation shown above the workspace name (e.g. "Ministry of
  -- Justice"). Null falls back to the tenant's default branding.
  organisation_label TEXT,
  domain             TEXT NOT NULL,
  domain_pack        TEXT DEFAULT '',
  tenant_overlay     TEXT DEFAULT '',
  accent             TEXT DEFAULT '#0F766E',
  channels           TEXT[] DEFAULT '{}',
  connected_systems  TEXT[] DEFAULT '{}',
  -- {tone, readingAge, answerLength}
  guidance           JSONB DEFAULT '{}'::jsonb,
  escalation_routes  TEXT[] DEFAULT '{}',
  deployment_posture TEXT DEFAULT '',
  outcome_metrics    TEXT[] DEFAULT '{}',
  ready              BOOLEAN NOT NULL DEFAULT false,
  created_by         TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_service_areas_org
  ON public.service_areas(organization_id);

CREATE TRIGGER set_service_areas_updated_at
  BEFORE UPDATE ON public.service_areas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;

CREATE POLICY service_areas_service_bypass ON public.service_areas
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE POLICY service_areas_anon_select ON public.service_areas
  FOR SELECT TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY service_areas_anon_insert ON public.service_areas
  FOR INSERT TO anon
  WITH CHECK (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY service_areas_anon_update ON public.service_areas
  FOR UPDATE TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  )
  WITH CHECK (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY service_areas_anon_delete ON public.service_areas
  FOR DELETE TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- ── service_area_procedures ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.service_area_procedures (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_area_id    UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  star_definition_id UUID NOT NULL REFERENCES public.star_definitions(id) ON DELETE CASCADE,
  -- Stable slug the frontend addresses (e.g. 'proc-damp-mould'); independent
  -- of the star_definitions row's display name, which may change.
  procedure_key      TEXT NOT NULL,
  intent             TEXT DEFAULT '',
  status             TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'staged', 'live')),
  owner_role         TEXT DEFAULT '',
  sla_hours          INTEGER,
  -- [{id, title, ref}]
  policy_bindings    JSONB DEFAULT '[]'::jsonb,
  -- [{label, value, hint}]
  signals            JSONB DEFAULT '[]'::jsonb,
  evidence_kinds     TEXT[] DEFAULT '{}',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(service_area_id, procedure_key),
  UNIQUE(star_definition_id)
);

CREATE INDEX IF NOT EXISTS idx_service_area_procedures_area
  ON public.service_area_procedures(service_area_id);
CREATE INDEX IF NOT EXISTS idx_service_area_procedures_star
  ON public.service_area_procedures(star_definition_id);

CREATE TRIGGER set_service_area_procedures_updated_at
  BEFORE UPDATE ON public.service_area_procedures
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.service_area_procedures ENABLE ROW LEVEL SECURITY;

CREATE POLICY service_area_procedures_service_bypass ON public.service_area_procedures
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE POLICY service_area_procedures_anon_select ON public.service_area_procedures
  FOR SELECT TO anon
  USING (
    service_area_id IN (
      SELECT sa.id FROM public.service_areas sa
      WHERE sa.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );

CREATE POLICY service_area_procedures_anon_insert ON public.service_area_procedures
  FOR INSERT TO anon
  WITH CHECK (
    service_area_id IN (
      SELECT sa.id FROM public.service_areas sa
      WHERE sa.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );

CREATE POLICY service_area_procedures_anon_update ON public.service_area_procedures
  FOR UPDATE TO anon
  USING (
    service_area_id IN (
      SELECT sa.id FROM public.service_areas sa
      WHERE sa.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  )
  WITH CHECK (
    service_area_id IN (
      SELECT sa.id FROM public.service_areas sa
      WHERE sa.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );

CREATE POLICY service_area_procedures_anon_delete ON public.service_area_procedures
  FOR DELETE TO anon
  USING (
    service_area_id IN (
      SELECT sa.id FROM public.service_areas sa
      WHERE sa.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );
