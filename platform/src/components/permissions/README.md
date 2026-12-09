# RBAC Phase A — Permission Gating Conventions

Three patterns. Pick the right one for each surface.

## 1. Hide (for nav entries)

Wrap the element in a conditional render at the parent level. Use this
only when the element's absence won't confuse the user. Canonical
example: the "Integrations" sidebar link for a workspace Guest.

```tsx
const canSeeApps = useHasPermission('app:page:view');
return canSeeApps ? <NavLink to="/integrations">Integrations</NavLink> : null;
```

or, equivalently:

```tsx
<PermissionGate perm="app:page:view" hideWhenDenied>
  <NavLink to="/integrations">Integrations</NavLink>
</PermissionGate>
```

## 2. Disable with tooltip (for primary actions)

The default pattern. The control stays visible so the user learns the
platform's capabilities, but clicks are blocked and a tooltip explains
why. Use for buttons like "New Agent", "Disconnect", "Approve".

```tsx
<PermissionGate perm="agent:xflow:create">
  <Button>New Agent</Button>
</PermissionGate>
```

Custom tooltip copy:

```tsx
<PermissionGate
  perm="gatekeeper:review:approve"
  deniedLabel="Only Team Owners + QA engineers can approve deployments."
>
  <Button variant="destructive">Approve</Button>
</PermissionGate>
```

## 3. Redirect (for whole-page guards)

Use in the route definition so a direct-URL visit bounces.

```tsx
<Route
  path="/settings/billing"
  element={
    <RequirePermission perm="workspace:billing:manage" redirectTo="/">
      <BillingPage />
    </RequirePermission>
  }
/>
```

## Hooks

- **`useCurrentRoles()`** — compact accessor for `workspaceRole`,
  `teamRoles[]`, and convenience booleans (`isWorkspaceOwner`,
  `isWorkspaceAdmin`). Prefer this over reading the bootstrap context
  directly.
- **`useHasPermission(permissionKey, { teamId? })`** — synchronous check
  against the seed snapshot taken at bootstrap. Workspace-scope + team-
  scope both evaluated.

## Reminder: client-side gating is UX only

`PermissionGate` / `RequirePermission` / `useHasPermission` all read
from a snapshot taken at bootstrap. A motivated user can flip flags in
DevTools and render any UI they want. The actual security boundary is:

1. RLS policies on the underlying tables scope reads + writes to the
   current Clerk user.
2. Edge functions call `public.has_permission(user_id, key, org, team?)`
   (or the upcoming `requirePermission` helper) before mutating state.
3. Every permission-sensitive mutation writes an `audit_logs` row via
   `public.log_audit_event(action, resource_type, resource_id, metadata)`.

Treat this folder as scaffolding for the visible UX. Every check
rendered here must have a corresponding server-side enforcement; the
Phase A migration adds the RPCs and seed data needed for that, but the
actual call-site wiring happens in Phase B+.
