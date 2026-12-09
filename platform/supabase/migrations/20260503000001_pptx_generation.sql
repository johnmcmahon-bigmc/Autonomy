-- ─────────────────────────────────────────────────────────────────────────
-- PPTX Generation: templates, versions, layout hints, generation audit
--
-- Replaces the placeholder "Asset Generation" PowerPoint node with a real
-- pipeline. Admins upload .pptx master templates; flows consume them to
-- produce branded decks that use the template's own masters, layouts,
-- fonts, and placeholders.
--
-- Four tables:
--   pptx_templates          logical (org-scoped) templates
--   pptx_template_versions  immutable versions; parsed layout metadata
--   pptx_layout_hints       admin-authored hints fed into Claude's prompt
--   pptx_generations        per-run audit (tokens, timing, status)
--
-- Two storage buckets:
--   pptx-templates   private, 50 MB, .pptx only; admin upload / org read
--   pptx-outputs     private, 100 MB, .pptx only; service-role write,
--                    read via signed URL (no direct RLS SELECT by design)
--
-- Feature flag:
--   organizations.feature_flags gains `ff_pptx_generation`. Default off;
--   flipped per-org for rollout.
--
-- Conventions adopted from existing migrations:
--   * `created_by`/`uploaded_by` are TEXT (Clerk user IDs) — matches
--     buyer_room_templates.created_by, not a profiles(id) FK.
--   * RLS uses `get_current_clerk_user_id()` joined via team_members+teams
--     — follows migration 20250928215608_*.sql verbatim.
--   * star_executions(id) is the FK target for flow-run audit (PRD wrote
--     `flow_runs(id)` — that entity doesn't exist in this codebase).
-- ─────────────────────────────────────────────────────────────────────────

-- 0. Feature-flag column on organizations (jsonb so future flags don't
--    require another migration).
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS feature_flags jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.organizations.feature_flags IS
  'Per-org feature toggles. Example: {"ff_pptx_generation": true}. Read from client + edge functions; default empty object.';

-- ─────────────────────────────────────────────────────────────────────────
-- 1. pptx_templates — logical template (org-scoped)
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE public.pptx_templates (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  description     TEXT,
  created_by      TEXT NOT NULL,          -- Clerk user id
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  archived_at     TIMESTAMPTZ
);

CREATE INDEX idx_pptx_templates_org ON public.pptx_templates (organization_id)
  WHERE archived_at IS NULL;

ALTER TABLE public.pptx_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org members view pptx templates"
  ON public.pptx_templates FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id = pptx_templates.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE POLICY "org members manage pptx templates"
  ON public.pptx_templates FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id = pptx_templates.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE TRIGGER update_pptx_templates_updated_at
  BEFORE UPDATE ON public.pptx_templates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ─────────────────────────────────────────────────────────────────────────
-- 2. pptx_template_versions — immutable versions
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE public.pptx_template_versions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id        UUID NOT NULL REFERENCES public.pptx_templates(id) ON DELETE CASCADE,
  version_number     INT  NOT NULL,
  storage_path       TEXT NOT NULL,        -- pptx-templates/{org}/{template}/v{n}.pptx
  file_size_bytes    INT  NOT NULL,
  parsed_metadata    JSONB NOT NULL,        -- see _shared/pptx/schema.ts
  uploaded_by        TEXT NOT NULL,         -- Clerk user id
  uploaded_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (template_id, version_number)
);

CREATE INDEX idx_pptx_template_versions_template_latest
  ON public.pptx_template_versions (template_id, version_number DESC);

ALTER TABLE public.pptx_template_versions ENABLE ROW LEVEL SECURITY;

-- Scoped through the parent template (single source of truth for the
-- org check — cheaper than reproducing the team_members join on every
-- version row).
CREATE POLICY "org members view pptx template versions"
  ON public.pptx_template_versions FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.pptx_templates pt
    JOIN public.team_members tm ON TRUE
    JOIN public.teams t ON t.id = tm.team_id
    WHERE pt.id = pptx_template_versions.template_id
      AND t.organization_id = pt.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE POLICY "org members manage pptx template versions"
  ON public.pptx_template_versions FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.pptx_templates pt
    JOIN public.team_members tm ON TRUE
    JOIN public.teams t ON t.id = tm.team_id
    WHERE pt.id = pptx_template_versions.template_id
      AND t.organization_id = pt.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

-- ─────────────────────────────────────────────────────────────────────────
-- 3. pptx_layout_hints — admin-authored hints (optional)
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE public.pptx_layout_hints (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_version_id UUID NOT NULL REFERENCES public.pptx_template_versions(id) ON DELETE CASCADE,
  layout_id           TEXT NOT NULL,        -- matches parsed_metadata.layouts[].id
  display_label       TEXT,
  usage_hint          TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (template_version_id, layout_id)
);

ALTER TABLE public.pptx_layout_hints ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org members view pptx layout hints"
  ON public.pptx_layout_hints FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.pptx_template_versions ptv
    JOIN public.pptx_templates pt ON pt.id = ptv.template_id
    JOIN public.team_members tm ON TRUE
    JOIN public.teams t ON t.id = tm.team_id
    WHERE ptv.id = pptx_layout_hints.template_version_id
      AND t.organization_id = pt.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE POLICY "org members manage pptx layout hints"
  ON public.pptx_layout_hints FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.pptx_template_versions ptv
    JOIN public.pptx_templates pt ON pt.id = ptv.template_id
    JOIN public.team_members tm ON TRUE
    JOIN public.teams t ON t.id = tm.team_id
    WHERE ptv.id = pptx_layout_hints.template_version_id
      AND t.organization_id = pt.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE TRIGGER update_pptx_layout_hints_updated_at
  BEFORE UPDATE ON public.pptx_layout_hints
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ─────────────────────────────────────────────────────────────────────────
-- 4. pptx_generations — per-run audit
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE public.pptx_generations (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id      UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  star_execution_id    UUID REFERENCES public.star_executions(id) ON DELETE SET NULL,
  template_version_id  UUID NOT NULL REFERENCES public.pptx_template_versions(id),
  prompt               TEXT NOT NULL,
  input_payload        JSONB NOT NULL DEFAULT '{}'::jsonb,
  deck_plan            JSONB,                 -- null if failed pre-plan
  output_storage_path  TEXT,                  -- null if failed
  slide_count          INT,
  generation_ms        INT,
  anthropic_tokens_in  INT,
  anthropic_tokens_out INT,
  status               TEXT NOT NULL CHECK (status IN ('success','failed')),
  error                TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_pptx_generations_org_created
  ON public.pptx_generations (organization_id, created_at DESC);

CREATE INDEX idx_pptx_generations_star_execution
  ON public.pptx_generations (star_execution_id)
  WHERE star_execution_id IS NOT NULL;

ALTER TABLE public.pptx_generations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org members view pptx generations"
  ON public.pptx_generations FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id = pptx_generations.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

-- No INSERT/UPDATE via PostgREST: generation audit rows are only written
-- by the pptx-generate edge function using the service role, which
-- bypasses RLS.

-- ─────────────────────────────────────────────────────────────────────────
-- 5. Storage buckets
-- ─────────────────────────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('pptx-templates', 'pptx-templates', false, 52428800,
   ARRAY['application/vnd.openxmlformats-officedocument.presentationml.presentation']),
  ('pptx-outputs',   'pptx-outputs',   false, 104857600,
   ARRAY['application/vnd.openxmlformats-officedocument.presentationml.presentation'])
ON CONFLICT (id) DO NOTHING;

-- Templates bucket: org members may read (path prefix must be an org id
-- they belong to); org members may write/update/delete (the app-level
-- admin check is enforced in the upload edge function — RLS is the
-- belt-and-braces gate).
CREATE POLICY "org members view pptx template files"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'pptx-templates'
    AND EXISTS (
      SELECT 1 FROM public.team_members tm
      JOIN public.teams t ON t.id = tm.team_id
      WHERE t.organization_id::text = (storage.foldername(name))[1]
        AND tm.user_id = get_current_clerk_user_id()
    )
  );

CREATE POLICY "org members upload pptx template files"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'pptx-templates'
    AND EXISTS (
      SELECT 1 FROM public.team_members tm
      JOIN public.teams t ON t.id = tm.team_id
      WHERE t.organization_id::text = (storage.foldername(name))[1]
        AND tm.user_id = get_current_clerk_user_id()
    )
  );

CREATE POLICY "org members update pptx template files"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'pptx-templates'
    AND EXISTS (
      SELECT 1 FROM public.team_members tm
      JOIN public.teams t ON t.id = tm.team_id
      WHERE t.organization_id::text = (storage.foldername(name))[1]
        AND tm.user_id = get_current_clerk_user_id()
    )
  );

CREATE POLICY "org members delete pptx template files"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'pptx-templates'
    AND EXISTS (
      SELECT 1 FROM public.team_members tm
      JOIN public.teams t ON t.id = tm.team_id
      WHERE t.organization_id::text = (storage.foldername(name))[1]
        AND tm.user_id = get_current_clerk_user_id()
    )
  );

-- Outputs bucket: no direct RLS SELECT — reads happen via signed URLs
-- handed out by the edge function. Keeps generated decks from leaking
-- between orgs even if someone enumerates storage paths.
--
-- We still need an INSERT policy for the service role to write; service
-- role bypasses RLS, so no policy is strictly required. A deny-all
-- policy on SELECT for non-service callers is implicit (no SELECT
-- policy exists).

-- ─────────────────────────────────────────────────────────────────────────
-- 6. Helper RPC: next version number for a template
-- Used by pptx-template-upload to atomically claim v{n+1}. Gracefully
-- returns 1 when no versions exist yet.
-- ─────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.next_pptx_template_version(p_template_id UUID)
RETURNS INT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(MAX(version_number), 0) + 1
  FROM public.pptx_template_versions
  WHERE template_id = p_template_id;
$$;

GRANT EXECUTE ON FUNCTION public.next_pptx_template_version(UUID) TO authenticated, service_role;

COMMIT;
