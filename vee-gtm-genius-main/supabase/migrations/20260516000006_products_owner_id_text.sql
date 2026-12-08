-- Fix products.owner_id type: should be text (Clerk IDs), not uuid.
--
-- profiles.id is text (Clerk user IDs like 'user_xxx') so the original
-- migration in 20260516000001 was wrong to declare owner_id as uuid. The FK
-- to profiles(id) silently failed at migration time because the types didn't
-- match, leaving the column unchecked.
--
-- This migration was first applied directly to prod via the Supabase SQL
-- editor as a hotfix. Codifying it so a fresh-install DB ends up in the
-- same state.

-- 1. Drop FK if it exists (it likely never got created, since uuid → text is
--    incompatible).
ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_owner_id_fkey;

-- 2. Change column type. ::text is a no-op when the column is already text
--    (idempotent), so re-running this on an already-fixed DB is safe.
ALTER TABLE public.products
  ALTER COLUMN owner_id TYPE text USING owner_id::text;

-- 3. Recreate the FK now that the types match.
ALTER TABLE public.products
  ADD CONSTRAINT products_owner_id_fkey
  FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

NOTIFY pgrst, 'reload schema';
