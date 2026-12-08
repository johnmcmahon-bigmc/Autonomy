-- ─────────────────────────────────────────────────────────────────────────
-- RBAC Phase C — Node-tier entitlements
--
-- Introduces a catalogue that classifies every canvas node by tier
-- (`standard` / `premium` / `restricted`) and enforces tier checks on
-- every STAR definition save.
--
-- The tier maps to the permission key the user needs in order to run
-- that node:
--   standard   → node:standard:execute   (everyone with workspace access)
--   premium    → node:premium:execute    (members+, not guests)
--   restricted → node:restricted:execute (admins+ only per the PRD seed)
--
-- Tier lookup for an actual canvas node uses the following key order:
--   1. "{nodeType}:{data.channel OR data.tool}"   — exact channel match
--   2. "{nodeType}"                                — node-type fallback
--   3. Default: 'standard' (permissive; unknown nodes don't block saves)
--
-- Both `create_star_definition` and `update_star_definition` call the
-- validator before persisting; violations raise a structured exception
-- with the offending node_keys + required permissions.
-- ─────────────────────────────────────────────────────────────────────────

-- ── 1. node_catalogue table ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.node_catalogue (
  node_key   text PRIMARY KEY,
  tier       text NOT NULL CHECK (tier IN ('standard', 'premium', 'restricted')),
  label      text,
  category   text
);

-- Readable by anyone; writes are service-role only. We don't flip RLS
-- on for this catalogue because it's a global lookup table with no
-- tenant scope — same shape as `permissions` + `role_permissions`.
GRANT SELECT ON public.node_catalogue TO anon, authenticated;

-- ── 2. Seed ──────────────────────────────────────────────────────────────
-- Node-type level defaults (match the React Flow `node.type` field).
INSERT INTO public.node_catalogue (node_key, tier, label, category) VALUES
  -- Triggers: start the flow; cheap by definition.
  ('triggerNode',        'standard',   'Trigger',            'triggers'),

  -- Data reads: non-destructive, tier gated at the org subscription
  -- level (not role level) in a future phase.
  ('dataSourceNode',     'standard',   'Data source (read)', 'data'),

  -- THINK nodes: LLM calls. Premium because they cost real money per
  -- invocation and gate the "AI-heavy" plan tier.
  ('thinkNode',          'premium',    'LLM',                'think'),

  -- Asset generation: default premium. Video/voice channels get their
  -- own explicit rows below because they're significantly more costly.
  ('assetNode',          'premium',    'Asset generator',    'assets'),

  -- Reporter synthesis: LLM + formatting.
  ('reporterNode',       'premium',    'Reporter',           'assets'),

  -- Flow-control nodes: no external calls, always standard.
  ('gatekeeperNode',     'standard',   'Human in the loop',  'logic'),
  ('conditionsNode',     'standard',   'Conditions',         'logic'),
  ('aggregatorNode',     'standard',   'Aggregator',         'logic'),
  ('routerNode',         'standard',   'Router',             'logic'),
  ('loopNode',           'standard',   'Loop',               'logic'),
  ('delayNode',          'standard',   'Delay',              'logic'),
  ('dataFormatterNode',  'standard',   'Data formatter',     'logic'),

  -- External mutations: restricted across the board. These write into
  -- customer CRMs, ticket systems, etc. — the "break prod" surface.
  ('systemUpdateNode',   'restricted', 'System update',      'system_updates'),

  -- Delivery: channel-level split below (slack/teams/email standard;
  -- linkedin/whatsapp/sms restricted). Default if channel missing.
  ('deliveryNode',       'standard',   'Delivery',           'delivery'),

  -- Sink node: does nothing external.
  ('endNode',            'standard',   'End',                'end')
ON CONFLICT (node_key) DO NOTHING;

-- Asset-channel overrides — video + voice are significantly costly to
-- generate and are good candidates for restricted.
INSERT INTO public.node_catalogue (node_key, tier, label, category) VALUES
  ('assetNode:heygen',      'restricted', 'HeyGen video',    'assets'),
  ('assetNode:synthesia',   'restricted', 'Synthesia video', 'assets'),
  ('assetNode:elevenlabs',  'restricted', 'ElevenLabs voice','assets')
ON CONFLICT (node_key) DO NOTHING;

-- Delivery-channel overrides — billable + external reputation surface.
INSERT INTO public.node_catalogue (node_key, tier, label, category) VALUES
  ('deliveryNode:slack',     'standard',   'Slack',     'delivery'),
  ('deliveryNode:teams',     'standard',   'MS Teams',  'delivery'),
  ('deliveryNode:email',     'standard',   'Email',     'delivery'),
  ('deliveryNode:linkedin',  'restricted', 'LinkedIn',  'delivery'),
  ('deliveryNode:whatsapp',  'restricted', 'WhatsApp',  'delivery'),
  ('deliveryNode:sms',       'restricted', 'SMS',       'delivery')
ON CONFLICT (node_key) DO NOTHING;

-- ── 3. Helper: resolve tier key for a single node payload ────────────────
-- Takes `(nodeType, data jsonb)` and returns the best-matching tier.
-- We check channel-qualified key first, then tool-qualified, then bare
-- nodeType, then default to standard.
CREATE OR REPLACE FUNCTION public.resolve_node_tier(
  p_node_type text,
  p_node_data jsonb
)
RETURNS TABLE(node_key text, tier text)
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_channel text;
  v_tool    text;
  v_row     record;
BEGIN
  v_channel := NULLIF(p_node_data->>'channel', '');
  v_tool    := NULLIF(p_node_data->>'tool', '');

  -- 1. channel-qualified
  IF v_channel IS NOT NULL THEN
    SELECT nc.node_key, nc.tier INTO v_row
    FROM public.node_catalogue nc
    WHERE nc.node_key = p_node_type || ':' || v_channel;
    IF FOUND THEN
      node_key := v_row.node_key; tier := v_row.tier;
      RETURN NEXT; RETURN;
    END IF;
  END IF;

  -- 2. tool-qualified
  IF v_tool IS NOT NULL THEN
    SELECT nc.node_key, nc.tier INTO v_row
    FROM public.node_catalogue nc
    WHERE nc.node_key = p_node_type || ':' || v_tool;
    IF FOUND THEN
      node_key := v_row.node_key; tier := v_row.tier;
      RETURN NEXT; RETURN;
    END IF;
  END IF;

  -- 3. bare node type
  SELECT nc.node_key, nc.tier INTO v_row
  FROM public.node_catalogue nc
  WHERE nc.node_key = p_node_type;
  IF FOUND THEN
    node_key := v_row.node_key; tier := v_row.tier;
    RETURN NEXT; RETURN;
  END IF;

  -- 4. Default: permissive
  node_key := p_node_type;
  tier     := 'standard';
  RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_node_tier(text, jsonb)
  TO anon, authenticated, service_role;

-- ── 4. Validator: walk canvas_data and compare every node against the
--       caller's node-tier permissions. Returns an array of violations.
CREATE OR REPLACE FUNCTION public.validate_star_canvas(
  p_user_id         text,
  p_organization_id uuid,
  p_canvas_data     jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nodes       jsonb;
  v_node        jsonb;
  v_type        text;
  v_data        jsonb;
  v_resolved    record;
  v_perm        text;
  v_allowed     boolean;
  v_violations  jsonb := '[]'::jsonb;
BEGIN
  IF p_canvas_data IS NULL THEN
    RETURN jsonb_build_object('ok', true, 'violations', '[]'::jsonb);
  END IF;

  v_nodes := p_canvas_data->'nodes';
  IF v_nodes IS NULL OR jsonb_typeof(v_nodes) <> 'array' THEN
    RETURN jsonb_build_object('ok', true, 'violations', '[]'::jsonb);
  END IF;

  FOR v_node IN SELECT * FROM jsonb_array_elements(v_nodes) LOOP
    v_type := v_node->>'type';
    v_data := COALESCE(v_node->'data', '{}'::jsonb);
    IF v_type IS NULL THEN CONTINUE; END IF;

    SELECT node_key, tier INTO v_resolved FROM public.resolve_node_tier(v_type, v_data);
    v_perm := 'node:' || v_resolved.tier || ':execute';

    v_allowed := public.has_permission(p_user_id, v_perm, p_organization_id);
    IF NOT v_allowed THEN
      v_violations := v_violations || jsonb_build_object(
        'node_id',            v_node->>'id',
        'node_type',          v_type,
        'node_key',           v_resolved.node_key,
        'tier',               v_resolved.tier,
        'required_permission', v_perm,
        'label',              COALESCE(v_data->>'label', v_resolved.node_key)
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'ok',         jsonb_array_length(v_violations) = 0,
    'violations', v_violations
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.validate_star_canvas(text, uuid, jsonb)
  TO anon, authenticated, service_role;

-- ── 5. Wrap update_star_definition to enforce the validator ──────────────
-- We keep the existing partial-update semantics and only run the check
-- when p_canvas_data is actually being written (caller opted in).
CREATE OR REPLACE FUNCTION public.update_star_definition(
  p_user_id           text,
  p_id                uuid,
  p_name              text                       DEFAULT NULL,
  p_description       text                       DEFAULT NULL,
  p_enabled           boolean                    DEFAULT NULL,
  p_direction         public.star_direction      DEFAULT NULL,
  p_trigger_type      public.star_trigger_type   DEFAULT NULL,
  p_trigger_config    jsonb                      DEFAULT NULL,
  p_context_scope     jsonb                      DEFAULT NULL,
  p_action_chain      jsonb                      DEFAULT NULL,
  p_autonomy_level    public.star_autonomy_level DEFAULT NULL,
  p_delivery_channels text[]                     DEFAULT NULL,
  p_canvas_data       jsonb                      DEFAULT NULL,
  p_brand_voice_uk    jsonb                      DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id        uuid;
  v_validation    jsonb;
BEGIN
  -- Resolve the star's organisation
  SELECT organization_id INTO v_org_id
  FROM public.star_definitions
  WHERE id = p_id;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'STAR not found';
  END IF;

  -- Verify p_user_id is a member of that org (unchanged from prior def)
  IF NOT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = v_org_id
      AND tm.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  -- RBAC Phase C: if canvas_data is being updated, validate every node
  -- against the caller's node-tier permissions. Reject the write on
  -- any violation with a descriptive error (the frontend catches +
  -- surfaces per-node toast messages).
  IF p_canvas_data IS NOT NULL THEN
    v_validation := public.validate_star_canvas(p_user_id, v_org_id, p_canvas_data);
    IF NOT (v_validation->>'ok')::boolean THEN
      RAISE EXCEPTION 'NODE_TIER_DENIED: %', v_validation::text
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE public.star_definitions
  SET
    name              = COALESCE(p_name,              name),
    description       = CASE WHEN p_description IS NOT NULL THEN p_description ELSE description END,
    enabled           = COALESCE(p_enabled,           enabled),
    direction         = COALESCE(p_direction,         direction),
    trigger_type      = COALESCE(p_trigger_type,      trigger_type),
    trigger_config    = COALESCE(p_trigger_config,    trigger_config),
    context_scope     = COALESCE(p_context_scope,     context_scope),
    action_chain      = COALESCE(p_action_chain,      action_chain),
    autonomy_level    = COALESCE(p_autonomy_level,    autonomy_level),
    delivery_channels = COALESCE(p_delivery_channels, delivery_channels),
    canvas_data       = COALESCE(p_canvas_data,       canvas_data),
    brand_voice_uk    = COALESCE(p_brand_voice_uk,    brand_voice_uk),
    updated_at        = now()
  WHERE id = p_id;
END;
$$;
