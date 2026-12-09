-- Autonomy Service Builder PRDs 02, 04 and 05.
-- Stores the evidence and result of generating a suggested procedure directly
-- into the existing Procedure Canvas. Generation never publishes a procedure.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.procedure_generation_runs (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id       uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  procedure_id          uuid NOT NULL REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  generation_kind       text NOT NULL DEFAULT 'initial' CHECK (generation_kind IN ('initial','improvement','regeneration')),
  status                text NOT NULL DEFAULT 'completed' CHECK (status IN ('queued','running','completed','failed','applied','superseded')),
  input_manifest        jsonb NOT NULL DEFAULT '{}'::jsonb,
  generated_canvas      jsonb NOT NULL,
  generation_summary    jsonb NOT NULL DEFAULT '{}'::jsonb,
  readiness_gaps        jsonb NOT NULL DEFAULT '[]'::jsonb,
  model_provider        text,
  model_name            text,
  prompt_version        text,
  source_manifest_hash  text,
  canvas_hash           text,
  created_by            text NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  applied_at            timestamptz,
  superseded_at         timestamptz
);

CREATE INDEX IF NOT EXISTS idx_procedure_generation_runs_procedure
  ON public.procedure_generation_runs(procedure_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_procedure_generation_runs_area
  ON public.procedure_generation_runs(service_area_id, created_at DESC);

ALTER TABLE public.procedure_generation_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY procedure_generation_runs_service_bypass
  ON public.procedure_generation_runs
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE POLICY procedure_generation_runs_anon_select
  ON public.procedure_generation_runs
  FOR SELECT TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Applies a deterministically validated suggested Canvas only to a draft that
-- still has no nodes. Existing or live authoring is deliberately handled by the
-- later change-proposal workflow, not by destructive replacement.
CREATE OR REPLACE FUNCTION public.apply_suggested_procedure_canvas(
  p_procedure_id uuid,
  p_canvas jsonb,
  p_input_manifest jsonb DEFAULT '{}'::jsonb,
  p_generation_summary jsonb DEFAULT '{}'::jsonb,
  p_readiness_gaps jsonb DEFAULT '[]'::jsonb,
  p_source_manifest_hash text DEFAULT NULL,
  p_user_id text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_procedure public.service_area_procedures;
  v_star public.star_definitions;
  v_org_id uuid;
  v_run_id uuid;
  v_nodes jsonb;
  v_edges jsonb;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT sap, sa.organization_id
  INTO v_procedure, v_org_id
  FROM public.service_area_procedures sap
  JOIN public.service_areas sa ON sa.id = sap.service_area_id
  WHERE sap.id = p_procedure_id
  FOR UPDATE OF sap;

  IF v_procedure.id IS NULL THEN
    RAISE EXCEPTION 'Procedure not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = v_org_id
      AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  IF v_procedure.status <> 'draft' THEN
    RAISE EXCEPTION 'Suggested generation can only be applied to a draft procedure';
  END IF;

  SELECT * INTO v_star
  FROM public.star_definitions
  WHERE id = v_procedure.star_definition_id
  FOR UPDATE;

  IF jsonb_array_length(coalesce(v_star.canvas_data->'nodes', '[]'::jsonb)) > 0 THEN
    RAISE EXCEPTION 'This procedure already has a Canvas. Use change proposals rather than replacing it.';
  END IF;

  v_nodes := coalesce(p_canvas->'nodes', '[]'::jsonb);
  v_edges := coalesce(p_canvas->'edges', '[]'::jsonb);
  IF jsonb_typeof(v_nodes) <> 'array' OR jsonb_typeof(v_edges) <> 'array' THEN
    RAISE EXCEPTION 'Canvas must contain node and edge arrays';
  END IF;
  IF jsonb_array_length(v_nodes) < 2 THEN
    RAISE EXCEPTION 'A suggested Canvas must contain at least an entry and completion node';
  END IF;

  INSERT INTO public.procedure_generation_runs(
    organization_id,
    service_area_id,
    procedure_id,
    generation_kind,
    status,
    input_manifest,
    generated_canvas,
    generation_summary,
    readiness_gaps,
    source_manifest_hash,
    canvas_hash,
    created_by,
    applied_at
  ) VALUES (
    v_org_id,
    v_procedure.service_area_id,
    v_procedure.id,
    'initial',
    'applied',
    coalesce(p_input_manifest, '{}'::jsonb),
    p_canvas,
    coalesce(p_generation_summary, '{}'::jsonb),
    coalesce(p_readiness_gaps, '[]'::jsonb),
    p_source_manifest_hash,
    encode(digest(convert_to(p_canvas::text, 'UTF8'), 'sha256'), 'hex'),
    v_user_id,
    now()
  ) RETURNING id INTO v_run_id;

  UPDATE public.star_definitions
  SET canvas_data = p_canvas,
      updated_at = now()
  WHERE id = v_procedure.star_definition_id;

  RETURN v_run_id;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_suggested_procedure_canvas(uuid,jsonb,jsonb,jsonb,jsonb,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_suggested_procedure_canvas(uuid,jsonb,jsonb,jsonb,jsonb,text,text)
  TO anon, authenticated, service_role;
