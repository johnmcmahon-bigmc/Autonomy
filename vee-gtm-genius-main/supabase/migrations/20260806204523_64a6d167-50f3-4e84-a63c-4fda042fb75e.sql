DO $do$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT pg_get_functiondef(p.oid) AS def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND p.prosrc LIKE '%ORDER BY draft.version DESC%'
  LOOP
    EXECUTE replace(r.def, 'ORDER BY draft.version DESC',
      'ORDER BY draft.published_at DESC NULLS LAST, draft.created_at DESC');
  END LOOP;
END
$do$;