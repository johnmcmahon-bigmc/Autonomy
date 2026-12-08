import { type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useHasPermission } from '@/hooks/useHasPermission';

/**
 * RBAC Phase A — whole-page guard.
 *
 * Usage (in App.tsx routes):
 *   <Route
 *     path="/settings/billing"
 *     element={
 *       <RequirePermission perm="workspace:billing:manage" redirectTo="/">
 *         <BillingPage />
 *       </RequirePermission>
 *     }
 *   />
 *
 * Behaviour:
 *   - Waits for bootstrap to resolve before making a decision. Renders
 *     null in the meantime so the page doesn't flash its content.
 *   - On deny, redirects to the `redirectTo` path (default `/`).
 *   - On allow, renders children.
 *
 * As with `PermissionGate`, this is UX scaffolding only. The real
 * security boundary is the RLS policy on the underlying tables plus the
 * `has_permission` SECURITY DEFINER RPC enforced at the edge-function
 * level for mutations.
 */
interface Props {
  perm: string;
  teamId?: string;
  redirectTo?: string;
  children: ReactNode;
}

export function RequirePermission({
  perm,
  teamId,
  redirectTo = '/',
  children,
}: Props) {
  const { workspaceResolved } = useAppBootstrap();
  const allowed = useHasPermission(perm, teamId ? { teamId } : undefined);

  if (!workspaceResolved) return null;
  if (!allowed) return <Navigate to={redirectTo} replace />;
  return <>{children}</>;
}
