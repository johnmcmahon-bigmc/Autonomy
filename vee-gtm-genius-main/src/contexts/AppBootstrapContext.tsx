import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import {
  WorkspaceContext,
  WorkspaceRole,
  TeamRoleAssignment,
} from '@/hooks/useBootstrapWorkspace';

/** Compact representation of the role_permissions matrix keyed by
 *  "{role}:{scope}" → Set<permission_key>. Populated once at bootstrap. */
export type RolePermissionMap = Record<string, Set<string>>;

/** Workspace-level preferences fetched from organizations.preferences.
 *  Optional everywhere — UI defaults are applied when keys are missing.
 *  See migrations/20260505000001_persona_and_workspace_preferences.sql. */
export interface WorkspacePreferences {
  base_currency?: string;              // ISO 4217, e.g. 'GBP'
  fiscal_year_start_month?: number;    // 1-12
  default_crm?: string;                // 'hubspot' | 'pipedrive' | 'salesforce'
  default_dev_tracker?: string;        // 'linear' | 'jira' | 'azure_devops'
  default_knowledge_base?: string;     // 'notion' | 'google_drive' | 'confluence'
  default_support_tool?: string;       // 'zendesk' | 'intercom' | 'hubspot_service'
}

/** Job-function tag set per-user-per-workspace. Drives the persona-specific
 *  vocabulary block injected into chat system prompts. Free-text on the
 *  server (no enum constraint) so the UI can introduce new personas without
 *  a migration. */
export type MemberPersona =
  | 'sales_exec'
  | 'sdr'
  | 'customer_success'
  | 'customer_support'
  | 'product_manager'
  | 'product_marketing'
  | 'marketing'
  | 'generalist';

interface AppBootstrapContextType {
  appReady: boolean;
  rlsReady: boolean;
  workspaceResolved: boolean;
  workspace: WorkspaceContext | null;
  /** RBAC Phase A: current user's workspace-level role in the active org. */
  workspaceRole: WorkspaceRole | null;
  /** RBAC Phase A: per-team role rows for the current user within the active org. */
  teamRoles: TeamRoleAssignment[];
  /** RBAC Phase A: role_permissions seed, keyed "role:scope" → permission keys. */
  rolePermissions: RolePermissionMap;
  /** Workspace defaults — currency, fiscal year, default tools per category. */
  workspacePreferences: WorkspacePreferences;
  /** Caller's job-function tag for this workspace, or null if unset. */
  memberPersona: MemberPersona | null;
  /** Persist a partial preferences patch (merged server-side). Owner/admin only. */
  updateWorkspacePreferences: (patch: Partial<WorkspacePreferences>) => Promise<void>;
  /** Persist this user's persona for the active workspace. */
  updateMemberPersona: (persona: MemberPersona) => Promise<void>;
  error: string | null;
  /**
   * Re-fetch the current user's workspace + team role snapshot.
   *
   * Callers that mutate team lifecycle state (create/rename/delete team)
   * need the TeamRoleAssignment list to refresh instantly so the Teams page
   * shows the new team name without a full reload. `teamRoles` lives in
   * React state here (not React Query), so `invalidateQueries` is a no-op
   * for this data — mutations must call `refreshRoles()` directly.
   */
  refreshRoles: () => Promise<void>;
  /**
   * Optimistic in-memory mutation of the teamRoles list. Use when you
   * already know the authoritative shape of the change (e.g. just created
   * a team and the RPC returned its id) and don't want to wait for a
   * second round trip to `get_user_roles` before the UI updates.
   *
   * Still call `refreshRoles()` afterwards so the server stays the source
   * of truth — this is purely a latency hide.
   */
  mutateTeamRoles: (updater: (prev: TeamRoleAssignment[]) => TeamRoleAssignment[]) => void;
}

const AppBootstrapContext = createContext<AppBootstrapContextType | undefined>(undefined);

export function useAppBootstrap() {
  const context = useContext(AppBootstrapContext);
  if (context === undefined) {
    throw new Error('useAppBootstrap must be used within AppBootstrapProvider');
  }
  return context;
}

export function AppBootstrapProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoaded } = useUser();
  const [rlsReady, setRlsReady] = useState(false);
  const [workspaceResolved, setWorkspaceResolved] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceContext | null>(null);
  const [workspaceRole, setWorkspaceRole] = useState<WorkspaceRole | null>(null);
  const [teamRoles, setTeamRoles] = useState<TeamRoleAssignment[]>([]);
  const [rolePermissions, setRolePermissions] = useState<RolePermissionMap>({});
  const [workspacePreferences, setWorkspacePreferences] = useState<WorkspacePreferences>({});
  const [memberPersona, setMemberPersona] = useState<MemberPersona | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Keep a stable ref to the active workspace so refreshRoles() can read
  // the current org id without re-creating the callback on every bootstrap
  // tick (which would thrash consumers' effect deps).
  const workspaceRef = useRef<WorkspaceContext | null>(null);
  useEffect(() => { workspaceRef.current = workspace; }, [workspace]);

  /**
   * Shared role-fetch helper — used by both the initial bootstrap and
   * `refreshRoles()` so the projection logic lives in exactly one place.
   * Best-effort: failure never blocks the app, it just leaves the last
   * good snapshot in place.
   */
  const fetchRoles = useCallback(async (userId: string, organizationId: string) => {
    try {
      const rolesRes = await (supabase as any).rpc('get_user_roles', {
        p_user_id: userId,
        p_organization_id: organizationId,
      });
      if (!rolesRes.error && rolesRes.data) {
        const wsRole = (rolesRes.data.workspace_role as WorkspaceRole | undefined) ?? 'member';
        const tRoles = (rolesRes.data.team_roles as TeamRoleAssignment[] | undefined) ?? [];
        setWorkspaceRole(wsRole);
        setTeamRoles(tRoles);
      } else if (rolesRes.error) {
        console.warn('[bootstrap] get_user_roles failed (non-fatal):', rolesRes.error.message);
      }
    } catch (err) {
      console.warn('[bootstrap] fetchRoles failed (non-fatal):', err);
    }
  }, []);

  const refreshRoles = useCallback(async () => {
    const uid = user?.id;
    const org = workspaceRef.current?.organization_id;
    if (!uid || !org) return;
    await fetchRoles(uid, org);
  }, [user?.id, fetchRoles]);

  const mutateTeamRoles = useCallback(
    (updater: (prev: TeamRoleAssignment[]) => TeamRoleAssignment[]) => {
      setTeamRoles((prev) => updater(prev));
    },
    [],
  );

  /**
   * Fetch workspace preferences + caller's persona for the active org.
   * Best-effort — failure leaves the last good snapshot in place so the app
   * keeps booting without persona/preferences context.
   */
  const fetchExtras = useCallback(async (userId: string, organizationId: string) => {
    try {
      const res = await (supabase as any).rpc('get_workspace_extras', {
        p_user_id: userId,
        p_organization_id: organizationId,
      });
      if (res.error) {
        console.warn('[bootstrap] get_workspace_extras failed (non-fatal):', res.error.message);
        return;
      }
      const data = (res.data ?? {}) as { preferences?: WorkspacePreferences; persona?: string | null };
      setWorkspacePreferences((data.preferences ?? {}) as WorkspacePreferences);
      setMemberPersona((data.persona ?? null) as MemberPersona | null);
    } catch (err) {
      console.warn('[bootstrap] fetchExtras failed (non-fatal):', err);
    }
  }, []);

  const updateWorkspacePreferences = useCallback(async (patch: Partial<WorkspacePreferences>) => {
    const uid = user?.id;
    const org = workspaceRef.current?.organization_id;
    if (!uid || !org) throw new Error('No active workspace');
    const res = await (supabase as any).rpc('update_workspace_preferences', {
      p_user_id: uid,
      p_organization_id: org,
      p_preferences: patch,
    });
    if (res.error) throw new Error(res.error.message);
    // Server returns the merged object; trust it as the new source of truth.
    setWorkspacePreferences((res.data ?? {}) as WorkspacePreferences);
  }, [user?.id]);

  const updateMemberPersona = useCallback(async (persona: MemberPersona) => {
    const uid = user?.id;
    const org = workspaceRef.current?.organization_id;
    if (!uid || !org) throw new Error('No active workspace');
    const res = await (supabase as any).rpc('update_member_persona', {
      p_user_id: uid,
      p_organization_id: org,
      p_persona: persona,
    });
    if (res.error) throw new Error(res.error.message);
    setMemberPersona(persona);
  }, [user?.id]);

  useEffect(() => {
    const bootstrap = async () => {
      console.log('[bootstrap] Starting bootstrap process');
      
      // Step 1: Wait for Clerk
      if (!isLoaded) {
        console.log('[bootstrap] Waiting for Clerk to load');
        return;
      }

      if (!user?.id) {
        console.log('[bootstrap] No user, skipping bootstrap');
        setRlsReady(false);
        setWorkspaceResolved(true); // Mark as resolved even without user
        return;
      }

      try {
        // Step 2: Ensure RLS context with retry
        console.log('[bootstrap] Setting RLS context for user:', user.id);
        const rlsSuccess = await ensureRLSContext(user.id);
        
        if (!rlsSuccess) {
          console.error('[bootstrap] Failed to set RLS context after retries');
          setError('Failed to authenticate with database');
          setRlsReady(false);
          setWorkspaceResolved(true);
          return;
        }
        
        console.log('[bootstrap] RLS context set successfully');
        setRlsReady(true);

        // Step 3: Bootstrap workspace
        console.log('[bootstrap] Fetching workspace data');
        const { data: workspaceData, error: workspaceError } = await supabase
          .rpc('bootstrap_workspace', { p_user_id: user.id });

        if (workspaceError) {
          console.error('[bootstrap] Workspace bootstrap error:', workspaceError);
          
          // Try to create workspace as fallback
          console.log('[bootstrap] Attempting to create workspace');
          const { data: fallbackData, error: fallbackError } = await supabase
            .rpc('ensure_workspace_for_user_clerk', {
              user_id: user.id,
              org_name: user.fullName ? `${user.fullName}'s Organization` : 'My Organization',
              product_name: 'Primary Product'
            });

          if (fallbackError) {
            console.error('[bootstrap] Failed to create workspace:', fallbackError);
            setError('Failed to set up your workspace');
            setWorkspaceResolved(true);
            return;
          }
          
          // Reload to bootstrap again with new workspace
          console.log('[bootstrap] Workspace created, reloading');
          window.location.reload();
          return;
        }

        if (!workspaceData || workspaceData.length === 0) {
          console.error('[bootstrap] No workspace data returned');
          setError('No workspace found');
          setWorkspaceResolved(true);
          return;
        }

        const ws = workspaceData[0] as WorkspaceContext;
        console.log('[bootstrap] Workspace resolved:', ws.current_product_name);
        setWorkspace(ws);

        // ── RBAC Phase A: fetch roles + permission seed in parallel ────
        // Best-effort: if either call fails we still let the app boot so
        // pre-RBAC features keep working; permission gates default to
        // denying, which is the safe direction.
        try {
          const [, permsRes] = await Promise.all([
            fetchRoles(user.id, ws.organization_id),
            (supabase as any)
              .from('role_permissions')
              .select('role, scope, permission_key'),
            fetchExtras(user.id, ws.organization_id),
          ]);

          if (!permsRes.error && Array.isArray(permsRes.data)) {
            const map: RolePermissionMap = {};
            for (const row of permsRes.data as Array<{ role: string; scope: string; permission_key: string }>) {
              const key = `${row.role}:${row.scope}`;
              if (!map[key]) map[key] = new Set<string>();
              map[key].add(row.permission_key);
            }
            setRolePermissions(map);
          } else if (permsRes.error) {
            console.warn('[bootstrap] role_permissions fetch failed (non-fatal):', permsRes.error.message);
          }
        } catch (rbacErr) {
          console.warn('[bootstrap] RBAC fetch failed (non-fatal):', rbacErr);
        }

        setWorkspaceResolved(true);
        setError(null);
      } catch (err: any) {
        console.error('[bootstrap] Bootstrap error:', err);
        setError(err.message || 'Bootstrap failed');
        setWorkspaceResolved(true);
      }
    };

    bootstrap();
  }, [user?.id, isLoaded, fetchRoles, fetchExtras]);

  const appReady = isLoaded && (workspaceResolved || !user);

  const value: AppBootstrapContextType = {
    appReady,
    rlsReady,
    workspaceResolved,
    workspace,
    workspaceRole,
    teamRoles,
    rolePermissions,
    workspacePreferences,
    memberPersona,
    updateWorkspacePreferences,
    updateMemberPersona,
    error,
    refreshRoles,
    mutateTeamRoles,
  };

  console.log('[bootstrap] Context state:', {
    appReady,
    rlsReady,
    workspaceResolved,
    hasWorkspace: !!workspace,
    hasUser: !!user,
    isLoaded
  });

  return (
    <AppBootstrapContext.Provider value={value}>
      {children}
    </AppBootstrapContext.Provider>
  );
}
