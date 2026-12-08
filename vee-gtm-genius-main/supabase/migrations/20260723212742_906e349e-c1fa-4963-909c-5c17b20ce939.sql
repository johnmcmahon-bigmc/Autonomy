-- PRD 07: immutable execution context for a single, live XFlow experience.
-- Depends on the generic case core migration for primary_case_id.

ALTER TABLE public.star_executions
  ADD COLUMN IF NOT EXISTS canvas_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS service_area_id uuid REFERENCES public.service_areas(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS service_area_procedure_id uuid REFERENCES public.service_area_procedures(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS procedure_version text,
  ADD COLUMN IF NOT EXISTS primary_case_id uuid REFERENCES public.service_cases(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_star_executions_service_area_created
  ON public.star_executions(service_area_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_star_executions_primary_case
  ON public.star_executions(primary_case_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.pin_star_execution_observability_context()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_canvas jsonb;
  v_procedure record;
BEGIN
  IF NEW.canvas_snapshot IS NULL THEN
    SELECT canvas_data INTO v_canvas FROM public.star_definitions WHERE id=NEW.star_id;
    NEW.canvas_snapshot := coalesce(v_canvas,'{"nodes":[],"edges":[]}'::jsonb);
  END IF;

  IF NEW.service_area_id IS NULL OR NEW.service_area_procedure_id IS NULL THEN
    SELECT sap.id,sap.service_area_id,sap.procedure_key,sap.status
    INTO v_procedure
    FROM public.service_area_procedures sap
    WHERE sap.star_definition_id=NEW.star_id
    ORDER BY CASE sap.status WHEN 'live' THEN 0 WHEN 'staged' THEN 1 ELSE 2 END
    LIMIT 1;
    IF v_procedure.id IS NOT NULL THEN
      NEW.service_area_id := coalesce(NEW.service_area_id,v_procedure.service_area_id);
      NEW.service_area_procedure_id := coalesce(NEW.service_area_procedure_id,v_procedure.id);
      NEW.procedure_version := coalesce(NEW.procedure_version,v_procedure.procedure_key);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pin_star_execution_observability_context ON public.star_executions;
CREATE TRIGGER pin_star_execution_observability_context
  BEFORE INSERT ON public.star_executions
  FOR EACH ROW EXECUTE FUNCTION public.pin_star_execution_observability_context();

UPDATE public.star_executions se
SET canvas_snapshot=coalesce(se.canvas_snapshot,sd.canvas_data,'{"nodes":[],"edges":[]}'::jsonb)
FROM public.star_definitions sd
WHERE sd.id=se.star_id AND se.canvas_snapshot IS NULL;

UPDATE public.star_executions se
SET service_area_id=coalesce(se.service_area_id,sap.service_area_id),
    service_area_procedure_id=coalesce(se.service_area_procedure_id,sap.id),
    procedure_version=coalesce(se.procedure_version,sap.procedure_key)
FROM public.service_area_procedures sap
WHERE sap.star_definition_id=se.star_id
  AND se.service_area_procedure_id IS NULL;

CREATE OR REPLACE FUNCTION public.link_execution_primary_case()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.star_executions
  SET primary_case_id=NEW.case_id
  WHERE id=NEW.execution_id
    AND (
      primary_case_id IS NULL
      OR NEW.relationship IN ('created','primary')
    );
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS link_execution_primary_case ON public.case_execution_links;
CREATE TRIGGER link_execution_primary_case
  AFTER INSERT OR UPDATE OF case_id,relationship ON public.case_execution_links
  FOR EACH ROW EXECUTE FUNCTION public.link_execution_primary_case();

UPDATE public.star_executions se
SET primary_case_id = (
  SELECT l.case_id
  FROM public.case_execution_links l
  WHERE l.execution_id=se.id
  ORDER BY CASE l.relationship WHEN 'created' THEN 0 WHEN 'primary' THEN 1 ELSE 2 END,l.created_at
  LIMIT 1
)
WHERE se.primary_case_id IS NULL
  AND EXISTS (
    SELECT 1 FROM public.case_execution_links l WHERE l.execution_id=se.id
  );

DROP FUNCTION IF EXISTS public.get_execution_canvas_for_user(uuid,uuid);
DROP FUNCTION IF EXISTS public.get_execution_canvas_for_user(text,uuid);
CREATE OR REPLACE FUNCTION public.get_execution_canvas_for_user(
  p_user_id text,
  p_execution_id uuid
)
RETURNS TABLE(star_id uuid,canvas_data jsonb)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT se.star_id,coalesce(se.canvas_snapshot,sd.canvas_data,'{"nodes":[],"edges":[]}'::jsonb)
  FROM public.star_executions se
  JOIN public.star_definitions sd ON sd.id=se.star_id
  WHERE se.id=p_execution_id
    AND sd.organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id=t.id
      WHERE tm.user_id=p_user_id
    );
$$;

REVOKE ALL ON FUNCTION public.get_execution_canvas_for_user(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_execution_canvas_for_user(text,uuid) TO anon, authenticated, service_role;

ALTER TABLE public.star_executions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='star_executions'
      AND policyname='Anon users can read star_executions for their org'
  ) THEN
    CREATE POLICY "Anon users can read star_executions for their org"
      ON public.star_executions FOR SELECT TO anon
      USING (star_id IN (
        SELECT id FROM public.star_definitions WHERE organization_id IN (
          SELECT t.organization_id FROM public.teams t
          JOIN public.team_members tm ON tm.team_id=t.id
          WHERE tm.user_id = (current_setting('app.current_user_id', true))
        )
      ));
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='star_executions'
      AND policyname='Anon users can insert star_executions for their org'
  ) THEN
    CREATE POLICY "Anon users can insert star_executions for their org"
      ON public.star_executions FOR INSERT TO anon
      WITH CHECK (star_id IN (
        SELECT id FROM public.star_definitions WHERE organization_id IN (
          SELECT t.organization_id FROM public.teams t
          JOIN public.team_members tm ON tm.team_id=t.id
          WHERE tm.user_id = (current_setting('app.current_user_id', true))
        )
      ));
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='star_executions'
      AND policyname='Anon users can update star_executions for their org'
  ) THEN
    CREATE POLICY "Anon users can update star_executions for their org"
      ON public.star_executions FOR UPDATE TO anon
      USING (star_id IN (
        SELECT id FROM public.star_definitions WHERE organization_id IN (
          SELECT t.organization_id FROM public.teams t
          JOIN public.team_members tm ON tm.team_id=t.id
          WHERE tm.user_id = (current_setting('app.current_user_id', true))
        )
      ));
  END IF;
END
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.star_executions TO authenticated;
GRANT ALL ON public.star_executions TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.star_executions TO anon;