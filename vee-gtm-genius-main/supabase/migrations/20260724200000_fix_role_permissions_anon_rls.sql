-- Fix a universal RBAC lockout: "read permissions" / "read role_permissions" /
-- "read node_catalogue" (added by 20260719203021_...sql, which turned RLS on
-- for three previously-open tables) were scoped `TO authenticated` — but
-- this app has no Supabase Auth session anywhere. Every client connects as
-- the `anon` Postgres role carrying a Clerk JWT (the same convention already
-- fixed once for `routine_library` in 20260514000003_...sql). `authenticated`
-- never matches, so `SELECT * FROM role_permissions` silently returned zero
-- rows for every user, `useHasPermission` (src/hooks/useHasPermission.ts)
-- always evaluated false, and every node-tier gate in the canvas node picker
-- (src/components/stars/canvas/QuickAddMenu.tsx) rendered locked with
-- "Premium node — your current role cannot run this," regardless of the
-- caller's actual role or the node's actual tier — including on Public
-- Sector's own conversation-lane nodes, which were never intended to be
-- gated at all.

DROP POLICY IF EXISTS "read permissions" ON public.permissions;
CREATE POLICY "read permissions" ON public.permissions FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "read role_permissions" ON public.role_permissions;
CREATE POLICY "read role_permissions" ON public.role_permissions FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "read node_catalogue" ON public.node_catalogue;
CREATE POLICY "read node_catalogue" ON public.node_catalogue FOR SELECT TO anon USING (true);
