/**
 * Mode-scoped vocabulary map. GTM strings are the defaults used elsewhere in
 * the app; Public Sector variants swap terminology so an APS-style audience
 * reads a familiar picture without any pipeline changes.
 */
import type { WorkspaceMode } from '@/hooks/useWorkspaceMode';

type CopyKey =
  | 'routine'
  | 'routines'
  | 'star'
  | 'stars'
  | 'trigger'
  | 'delivery'
  | 'product'
  | 'products'
  | 'productSwitcherLabel'
  | 'workspaceTitle'
  | 'workspaceSubtitle'
  | 'toggleGtm'
  | 'togglePublicSector';

const gtm: Record<CopyKey, string> = {
  routine: 'Routine',
  routines: 'Routines',
  star: 'STAR',
  stars: 'STARs',
  trigger: 'Trigger',
  delivery: 'Delivery',
  product: 'Product',
  products: 'Products',
  productSwitcherLabel: 'Products',
  workspaceTitle: 'Your GTM workspace',
  workspaceSubtitle: 'Align product, marketing and sales.',
  toggleGtm: 'GTM',
  togglePublicSector: 'Public Sector',
};

const publicSector: Record<CopyKey, string> = {
  routine: 'Procedure',
  routines: 'Procedures',
  star: 'Service Routine',
  stars: 'Service Routines',
  trigger: 'Citizen event',
  delivery: 'Citizen channel',
  product: 'Service',
  products: 'Services',
  productSwitcherLabel: 'Services',
  workspaceTitle: 'Autonomous Public Services',
  workspaceSubtitle: 'Skills, connectors, tools, policies and procedures.',
  toggleGtm: 'GTM',
  togglePublicSector: 'Public Sector',
};

export function modeCopy(mode: WorkspaceMode, key: CopyKey): string {
  return (mode === 'public_sector' ? publicSector : gtm)[key];
}
