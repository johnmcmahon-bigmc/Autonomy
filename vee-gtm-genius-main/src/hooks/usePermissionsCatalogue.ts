import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * RBAC — Permissions catalogue + role matrix fetch hook.
 *
 * The bootstrap context already has the `role_permissions` map keyed by
 * "role:scope" → Set<permission_key>. What it does NOT have is the
 * permission descriptions / categories and the full atom list. Those
 * live in the `permissions` table, which is only read by this page —
 * fetching it at bootstrap would waste bandwidth for users who never
 * open Settings → Roles & Permissions.
 *
 * Cached for 5 minutes because the catalogue changes only when a new
 * RBAC migration ships.
 */

export interface PermissionAtom {
  key: string;
  description: string | null;
  category: string | null;
  scope: 'workspace' | 'team';
}

export interface RolePermissionRow {
  role: string;
  scope: 'workspace' | 'team';
  permission_key: string;
}

export function usePermissionsCatalogue() {
  return useQuery<PermissionAtom[]>({
    queryKey: ['permissions-catalogue'],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('permissions')
        .select('key, description, category, scope')
        .order('category', { ascending: true })
        .order('key', { ascending: true });
      if (error) throw error;
      return (data ?? []) as PermissionAtom[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useRolePermissionsMatrix() {
  return useQuery<RolePermissionRow[]>({
    queryKey: ['role-permissions-matrix'],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('role_permissions')
        .select('role, scope, permission_key');
      if (error) throw error;
      return (data ?? []) as RolePermissionRow[];
    },
    staleTime: 5 * 60 * 1000,
  });
}
