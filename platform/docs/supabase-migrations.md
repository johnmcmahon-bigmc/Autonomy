# Supabase migrations — how they reach the database

## The problem this solves

Migrations in `supabase/migrations/` are committed to GitHub, but they were not
being applied to the Supabase database automatically — Lovable does not reliably
run GitHub-authored migrations. That forced us to hand-run SQL in the Supabase
SQL editor several times (service_areas, the create-* RPCs, the
star_definitions anon SELECT policy, etc.).

## The fix

`.github/workflows/supabase-migrations.yml` runs `supabase db push` whenever a
change under `supabase/migrations/**` lands on `main` (and on manual dispatch).
That applies every not-yet-applied migration to the project
(`yehjduqagfajkpawevta`).

### One-time setup

1. **Add repo secrets** (Settings → Secrets and variables → Actions):
   - `SUPABASE_ACCESS_TOKEN` — Supabase dashboard → Account → Access Tokens.
   - `SUPABASE_DB_PASSWORD` — the project's database password (Project settings → Database).

2. **Reconcile the migration history** (because we applied some SQL by hand,
   those migrations are not recorded, so `db push` would try to re-run them and
   fail on "already exists"). From a machine with the Supabase CLI and the
   access token exported:

   ```bash
   supabase link --project-ref yehjduqagfajkpawevta
   supabase migration list          # shows local vs remote (applied) status
   ```

   For each migration whose objects already exist in the DB but shows as
   *not applied* remotely, mark it applied without re-running it:

   ```bash
   supabase migration repair --status applied <migration_version>
   ```

   (`<migration_version>` is the numeric timestamp prefix of the file, e.g.
   `20260718120000`.) Repair the ones we hand-ran:
   `20260718120000`, `20260719210000`, `20260720120000`, `20260720130000`, and
   any others `migration list` shows as already-present-but-unapplied.

   Then a normal `supabase db push` (or the workflow) will only apply genuinely
   new migrations.

### After setup

- New migrations merged to `main` apply automatically.
- To apply on demand, run the **Apply Supabase migrations** workflow via
  *Actions → Run workflow*.

## Relationship to Lovable

This complements Lovable — it does not replace the app deploy. Lovable still
builds and publishes the frontend; this workflow guarantees the database schema
keeps up with the repo so we stop hand-running SQL.
