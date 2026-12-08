
-- 1) Main document: one per launch
CREATE TABLE IF NOT EXISTS public.release_notes_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  launch_id uuid NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'draft', -- draft | in_review | approved | published
  current_version integer NOT NULL DEFAULT 0,
  generated_from_hash text,             -- optional: last generation input hash
  created_by text,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (launch_id)
);

-- 2) Versions: saved versions and a single rolling autosave per document
CREATE TABLE IF NOT EXISTS public.release_notes_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.release_notes_documents(id) ON DELETE CASCADE,
  version integer,                      -- NULL for autosave rows
  is_autosave boolean NOT NULL DEFAULT false,
  title text,
  sections jsonb NOT NULL DEFAULT '{}'::jsonb,  -- structured sections {headline, whats_new[], improvements[], why_it_matters, cta}
  content_html text,                   -- editor-rendered (TipTap) HTML
  content_md text,                     -- normalized Markdown (for export/preview)
  ai_model text,
  prompt text,
  input_hash text,                     -- generation cache key (items+tone)
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT release_notes_versions_shape CHECK (
    (is_autosave = false AND version IS NOT NULL)
    OR
    (is_autosave = true  AND version IS NULL)
  )
);

-- Unique version numbers only for non-autosave rows
CREATE UNIQUE INDEX IF NOT EXISTS release_note_versions_unique_version
  ON public.release_notes_versions (document_id, version)
  WHERE (is_autosave = false);

-- Only one autosave row per document
CREATE UNIQUE INDEX IF NOT EXISTS release_note_versions_single_autosave
  ON public.release_notes_versions (document_id)
  WHERE (is_autosave = true);

-- 3) Audits: append-only
CREATE TABLE IF NOT EXISTS public.release_notes_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.release_notes_documents(id) ON DELETE CASCADE,
  version integer,                      -- may be NULL for actions like generate/preview
  action text NOT NULL,                 -- generate | autosave | save_version | approve | publish | preview | export
  actor_user_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4) Updated_at triggers
DROP TRIGGER IF EXISTS trg_rn_documents_updated_at ON public.release_notes_documents;
CREATE TRIGGER trg_rn_documents_updated_at
  BEFORE UPDATE ON public.release_notes_documents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_rn_versions_updated_at ON public.release_notes_versions;
CREATE TRIGGER trg_rn_versions_updated_at
  BEFORE UPDATE ON public.release_notes_versions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5) Versioning helpers
CREATE OR REPLACE FUNCTION public.rn_versions_before_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- auto-assign next version when inserting a non-autosave row without explicit version
  IF NEW.is_autosave = false AND NEW.version IS NULL THEN
    SELECT d.current_version + 1
      INTO NEW.version
      FROM public.release_notes_documents d
     WHERE d.id = NEW.document_id;
    IF NEW.version IS NULL THEN
      NEW.version := 1;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rn_versions_before_insert ON public.release_notes_versions;
CREATE TRIGGER trg_rn_versions_before_insert
  BEFORE INSERT ON public.release_notes_versions
  FOR EACH ROW EXECUTE FUNCTION public.rn_versions_before_insert();

CREATE OR REPLACE FUNCTION public.rn_versions_after_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- bump document.current_version on real saved versions
  IF NEW.is_autosave = false THEN
    UPDATE public.release_notes_documents
       SET current_version = NEW.version,
           updated_at = now(),
           updated_by = COALESCE(NEW.created_by, updated_by)
     WHERE id = NEW.document_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rn_versions_after_insert ON public.release_notes_versions;
CREATE TRIGGER trg_rn_versions_after_insert
  AFTER INSERT ON public.release_notes_versions
  FOR EACH ROW EXECUTE FUNCTION public.rn_versions_after_insert();

-- 6) Row Level Security
ALTER TABLE public.release_notes_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_notes_versions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_notes_audits    ENABLE ROW LEVEL SECURITY;

-- Membership helper condition (org members for the launch's product)
-- We mirror patterns already used in competitors/executive_summaries tables.
-- Documents
DROP POLICY IF EXISTS rn_docs_select ON public.release_notes_documents;
CREATE POLICY rn_docs_select
  ON public.release_notes_documents
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
        FROM public.launches l
        JOIN public.products   pr ON pr.id = l.product_id
        JOIN public.portfolios pf ON pf.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = pf.team_id
       WHERE l.id = release_notes_documents.launch_id
         AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS rn_docs_insert ON public.release_notes_documents;
CREATE POLICY rn_docs_insert
  ON public.release_notes_documents
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
        FROM public.launches l
        JOIN public.products   pr ON pr.id = l.product_id
        JOIN public.portfolios pf ON pf.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = pf.team_id
       WHERE l.id = release_notes_documents.launch_id
         AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS rn_docs_update ON public.release_notes_documents;
CREATE POLICY rn_docs_update
  ON public.release_notes_documents
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
        FROM public.launches l
        JOIN public.products   pr ON pr.id = l.product_id
        JOIN public.portfolios pf ON pf.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = pf.team_id
       WHERE l.id = release_notes_documents.launch_id
         AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS rn_docs_delete ON public.release_notes_documents;
CREATE POLICY rn_docs_delete
  ON public.release_notes_documents
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
        FROM public.launches l
        JOIN public.products   pr ON pr.id = l.product_id
        JOIN public.portfolios pf ON pf.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = pf.team_id
       WHERE l.id = release_notes_documents.launch_id
         AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Versions (join through document -> launch)
DROP POLICY IF EXISTS rn_vers_select ON public.release_notes_versions;
CREATE POLICY rn_vers_select
  ON public.release_notes_versions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
        FROM public.release_notes_documents d
        JOIN public.launches l ON l.id = d.launch_id
        JOIN public.products   pr ON pr.id = l.product_id
        JOIN public.portfolios pf ON pf.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = pf.team_id
       WHERE d.id = release_notes_versions.document_id
         AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS rn_vers_insert ON public.release_notes_versions;
CREATE POLICY rn_vers_insert
  ON public.release_notes_versions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
        FROM public.release_notes_documents d
        JOIN public.launches l ON l.id = d.launch_id
        JOIN public.products   pr ON pr.id = l.product_id
        JOIN public.portfolios pf ON pf.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = pf.team_id
       WHERE d.id = release_notes_versions.document_id
         AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS rn_vers_update ON public.release_notes_versions;
CREATE POLICY rn_vers_update
  ON public.release_notes_versions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
        FROM public.release_notes_documents d
        JOIN public.launches l ON l.id = d.launch_id
        JOIN public.products   pr ON pr.id = l.product_id
        JOIN public.portfolios pf ON pf.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = pf.team_id
       WHERE d.id = release_notes_versions.document_id
         AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS rn_vers_delete ON public.release_notes_versions;
CREATE POLICY rn_vers_delete
  ON public.release_notes_versions
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
        FROM public.release_notes_documents d
        JOIN public.launches l ON l.id = d.launch_id
        JOIN public.products   pr ON pr.id = l.product_id
        JOIN public.portfolios pf ON pf.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = pf.team_id
       WHERE d.id = release_notes_versions.document_id
         AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Audits (append-only; allow insert/select; block update/delete)
DROP POLICY IF EXISTS rn_audits_select ON public.release_notes_audits;
CREATE POLICY rn_audits_select
  ON public.release_notes_audits
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
        FROM public.release_notes_documents d
        JOIN public.launches l ON l.id = d.launch_id
        JOIN public.products   pr ON pr.id = l.product_id
        JOIN public.portfolios pf ON pf.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = pf.team_id
       WHERE d.id = release_notes_audits.document_id
         AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS rn_audits_insert ON public.release_notes_audits;
CREATE POLICY rn_audits_insert
  ON public.release_notes_audits
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
        FROM public.release_notes_documents d
        JOIN public.launches l ON l.id = d.launch_id
        JOIN public.products   pr ON pr.id = l.product_id
        JOIN public.portfolios pf ON pf.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = pf.team_id
       WHERE d.id = release_notes_audits.document_id
         AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS rn_audits_update ON public.release_notes_audits;
CREATE POLICY rn_audits_update
  ON public.release_notes_audits
  FOR UPDATE
  USING (false);

DROP POLICY IF EXISTS rn_audits_delete ON public.release_notes_audits;
CREATE POLICY rn_audits_delete
  ON public.release_notes_audits
  FOR DELETE
  USING (false);
