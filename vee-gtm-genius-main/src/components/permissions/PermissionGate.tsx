import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { useHasPermission } from '@/hooks/useHasPermission';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';

/**
 * RBAC Phase A — wrap a primary action so the surface stays visible but
 * becomes unclickable + carries an explanatory tooltip when the current
 * user lacks the permission.
 *
 * This is the "disable with tooltip" pattern from the PRD:
 *
 *   <PermissionGate perm="agent:xflow:create">
 *     <Button>New Agent</Button>
 *   </PermissionGate>
 *
 * - Does NOT hide the child (the UI affordance stays visible so users
 *   learn the platform's capabilities even when restricted).
 * - Sets `disabled` + `aria-disabled` + `data-rbac-denied` on the child.
 * - Wraps the child in a Tooltip explaining the role needed.
 *
 * Prefer `hide` behavior (conditional render in the parent) for nav
 * entries that would confuse users by lingering. See `RequirePermission`
 * for whole-page guards.
 */
interface Props {
  /** Permission key from the `permissions` catalogue (e.g. 'agent:xflow:create'). */
  perm: string;
  /** Optional team scope; omit for workspace-level checks. */
  teamId?: string;
  /** The tooltip message shown when denied. */
  deniedLabel?: string;
  /**
   * Set to `true` to hide the child entirely when denied, instead of
   * disabling. Use only for nav entries where absence won't cause
   * user confusion ("Integrations" for a Guest, etc.).
   */
  hideWhenDenied?: boolean;
  children: ReactElement | ReactNode;
}

export function PermissionGate({
  perm,
  teamId,
  deniedLabel,
  hideWhenDenied = false,
  children,
}: Props) {
  const allowed = useHasPermission(perm, teamId ? { teamId } : undefined);

  if (allowed) return <>{children}</>;

  if (hideWhenDenied) return null;

  const message =
    deniedLabel ??
    `Your current role doesn't permit this action. Contact your Workspace Admin or Team Owner to request access.`;

  // If the child is a single React element we clone it and attach the
  // disabled + aria attributes. Non-element children (strings, fragments)
  // are wrapped in a span so the tooltip trigger still works.
  const child = isValidElement(children)
    ? cloneElement(children as ReactElement<any>, {
        disabled: true,
        'aria-disabled': true,
        'data-rbac-denied': true,
        style: {
          ...((children as ReactElement<any>).props.style ?? {}),
          opacity: 0.5,
          cursor: 'not-allowed',
        },
        onClick: (e: React.MouseEvent) => {
          e.preventDefault();
          e.stopPropagation();
        },
      })
    : (
      <span
        aria-disabled="true"
        data-rbac-denied="true"
        style={{ opacity: 0.5, cursor: 'not-allowed' }}
      >
        {children}
      </span>
    );

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span style={{ display: 'inline-block' }}>{child}</span>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs text-xs">
          {message}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
