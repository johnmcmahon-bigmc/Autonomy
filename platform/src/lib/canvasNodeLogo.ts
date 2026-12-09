import { getNodeLogo } from '@/lib/integrationIcons';
import mountainsAsset from '@/assets/made-tech-mountains.jpg.asset.json';

/**
 * Canvas-specific logo resolution. Autonomy is a first-party Made Tech system
 * and uses the Made Tech mountains mark (matching the app sidebar brand mark).
 */
export function getCanvasNodeLogo(system: string | null | undefined): string | null {
  if (!system) return null;
  const normalized = system.trim().toLowerCase();
  if (normalized === 'made tech' || normalized === 'autonomy' || normalized === 'autonomy_cases') {
    return mountainsAsset.url;
  }
  return getNodeLogo(system);
}
