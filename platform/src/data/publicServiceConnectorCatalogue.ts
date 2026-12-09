import {
  CONNECTOR_REGISTRY,
  type Connector,
  type ConnectorCategory,
} from '@/data/connectorRegistry';
import { AUTONOMY_CASES_CONNECTOR } from '@/data/autonomyCasesConnector';
import {
  GENERIC_PUBLIC_SERVICE_CONNECTORS,
  type GenericPublicServiceConnector,
} from '@/data/genericPublicServiceConnectors';

export type PublicServiceConnector =
  | Connector
  | GenericPublicServiceConnector
  | (typeof AUTONOMY_CASES_CONNECTOR & {
      categories: readonly ConnectorCategory[];
    });

/**
 * Brands that exist twice across the two source lists. The generic catalogue
 * entry is the richer model (read objects, inbound messages, delivery events),
 * so the thinner line-of-business duplicate is suppressed rather than shown
 * twice in the Connectors directory and the canvas node palette.
 */
const SUPERSEDED_CONNECTOR_IDS = new Set(['whatsapp_public_sector']);

/**
 * Canonical catalogue consumed by the Public Services experience and the
 * Autonomy canvas. Cross-cutting generic apps live alongside line-of-business
 * systems so Data Source and System Update nodes cannot drift away from the
 * marketplace model.
 */
export const PUBLIC_SERVICE_CONNECTORS: PublicServiceConnector[] = [
  AUTONOMY_CASES_CONNECTOR as PublicServiceConnector,
  ...CONNECTOR_REGISTRY,
  ...GENERIC_PUBLIC_SERVICE_CONNECTORS,
].filter((connector) => !SUPERSEDED_CONNECTOR_IDS.has(connector.id));


export function publicServiceConnectorById(id: string | undefined) {
  return id ? PUBLIC_SERVICE_CONNECTORS.find((connector) => connector.id === id) : undefined;
}

export function publicServiceConnectorsForCategory(category: ConnectorCategory) {
  return PUBLIC_SERVICE_CONNECTORS.filter((connector) => connector.categories.includes(category));
}

export function essentialPublicServiceConnectors() {
  return PUBLIC_SERVICE_CONNECTORS.filter((connector) => connector.essential);
}
