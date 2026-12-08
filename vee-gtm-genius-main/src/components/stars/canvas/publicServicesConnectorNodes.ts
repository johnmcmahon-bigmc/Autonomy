import type { NodeLibraryEntry } from './nodeLibrary';
import { NODE_LIBRARY } from './nodeLibrary';
import {
  PUBLIC_SERVICE_CONNECTORS,
  type PublicServiceConnector,
} from '@/data/publicServiceConnectorCatalogue';
import { CONNECTOR_CATEGORY_META } from '@/data/connectorRegistry';

const PUBLIC_TRIGGER_IDS = new Set([
  'trigger-system-change',
  'trigger-schedule',
  'trigger-webhook',
  'trigger-twilio',
]);

const HIDDEN_PUBLIC_SERVICE_NODE_TYPES = new Set([
  'conversationTriggerNode',
  'intentRouterNode',
  'captureClarifyNode',
  'conversationHandbackNode',
  'conversationResponseNode',
  'conversationEscalationNode',
]);

function connectorSubGroup(connector: PublicServiceConnector): string {
  if ('canvasGroup' in connector && typeof connector.canvasGroup === 'string') {
    return connector.canvasGroup;
  }
  const firstCategory = connector.categories[0];
  return firstCategory ? CONNECTOR_CATEGORY_META[firstCategory] : 'Public Services';
}

function readDescription(connector: PublicServiceConnector): string {
  const objects = connector.readObjects.slice(0, 4).join(', ');
  return objects ? `Read ${objects}` : `Read from ${connector.name}`;
}

function writeDescription(connector: PublicServiceConnector): string {
  const actions = connector.actions
    .filter((action) => action.write)
    .slice(0, 3)
    .map((action) => action.name)
    .join(', ');
  return actions ? actions : `Update ${connector.name}`;
}

/**
 * Generate Data Source and System Update nodes from the same connector model
 * that drives the Public Services connector catalogue.
 */
export function publicServiceConnectorNodes(): NodeLibraryEntry[] {
  const entries: NodeLibraryEntry[] = [];
  for (const connector of PUBLIC_SERVICE_CONNECTORS) {
    const subGroup = connectorSubGroup(connector);
    const status = connector.status;
    const isFirstParty = 'firstParty' in connector && connector.firstParty === true;
    const isAutonomy = connector.id === 'autonomy_cases';

    if (connector.readObjects.length > 0 || connector.actions.some((action) => !action.write)) {
      entries.push({
        id: `ps-registry-data-${connector.id}`,
        label: connector.name,
        category: 'data',
        subGroup,
        iconKey: connector.iconKey,
        nodeType: 'dataSourceNode',
        mode: 'public_sector',
        description: readDescription(connector),
        data: {
          label: connector.name,
          source: connector.id,
          connectorId: connector.id,
          objects: [],
          availableObjects: connector.readObjects,
          availableActions: connector.actions
            .filter((action) => !action.write)
            .map((action) => action.name),
          connectorStatus: status,
          firstParty: isFirstParty,
        },
      });
    }

    const writeActions = connector.actions.filter((action) => action.write);
    if (connector.writeObjects.length > 0 || writeActions.length > 0) {
      entries.push({
        id: `ps-registry-update-${connector.id}`,
        label: connector.name,
        category: 'system_updates',
        subGroup,
        iconKey: connector.iconKey,
        nodeType: 'systemUpdateNode',
        mode: 'public_sector',
        description: writeDescription(connector),
        data: {
          label: isAutonomy ? 'Create Autonomy case' : `Update ${connector.name}`,
          channel: connector.id,
          connectorId: connector.id,
          nodeSubType: 'update',
          primaryObject: isAutonomy ? 'Case' : (connector.writeObjects[0] ?? 'record'),
          logicalAction: isAutonomy ? 'CreateCase' : (writeActions[0]?.name ?? 'update'),
          availableObjects: connector.writeObjects,
          availableActions: writeActions.map((action) => ({
            name: action.name,
            dryRunRequired: action.dryRunRequired,
          })),
          actionBriefSegments: [],
          dryRun: writeActions.some((action) => action.dryRunRequired),
          connectorStatus: status,
          firstParty: isFirstParty,
        },
      });
    }
  }
  return entries;
}

/**
 * Delivery primitives already shared by both workspace modes remain canonical.
 * A generic connector may add a delivery channel only where no shared node
 * exists; currently this is used for X while Slack, Teams, LinkedIn, WhatsApp,
 * SMS and email continue to use their existing delivery nodes.
 */
function supplementalDeliveryNodes(): NodeLibraryEntry[] {
  const existingChannels = new Set(
    NODE_LIBRARY
      .filter((entry) => entry.category === 'delivery')
      .map((entry) => String(entry.data.channel ?? '')),
  );

  return PUBLIC_SERVICE_CONNECTORS.flatMap((connector) => {
    if (!('deliveryChannel' in connector) || typeof connector.deliveryChannel !== 'string') {
      return [];
    }
    if (existingChannels.has(connector.deliveryChannel)) return [];

    const deliveryLabel =
      'deliveryLabel' in connector && typeof connector.deliveryLabel === 'string'
        ? connector.deliveryLabel
        : `Deliver via ${connector.name}`;

    return [{
      id: `ps-registry-delivery-${connector.id}`,
      label: connector.name,
      category: 'delivery' as const,
      subGroup: connectorSubGroup(connector),
      iconKey: connector.iconKey,
      nodeType: 'deliveryNode',
      mode: 'public_sector' as const,
      description: `Publish approved content through ${connector.name}`,
      data: {
        label: deliveryLabel,
        channel: connector.deliveryChannel,
        connectorId: connector.id,
        messageSegments: [],
      },
    }];
  });
}

function publicServiceAuthoringEntry(entry: NodeLibraryEntry): NodeLibraryEntry | null {
  if (HIDDEN_PUBLIC_SERVICE_NODE_TYPES.has(entry.nodeType)) return null;
  if (entry.nodeType === 'policyGateNode') {
    return {
      ...entry,
      label: 'Policy check',
      description: 'Apply approved controls to one business decision',
      data: { ...entry.data, label: 'Policy check' },
    };
  }
  if (entry.nodeType === 'procedureInvocationNode') {
    return {
      ...entry,
      label: 'Start another procedure',
      description: 'Hand off this case to another staged or live procedure',
      data: { ...entry.data, label: 'Start another procedure', procedureId: '' },
    };
  }
  return entry;
}

/**
 * Public Services uses a strict allow-list. Data and write nodes are generated
 * from the connector catalogue. Shared reasoning, control, asset, delivery,
 * payment and evidence primitives remain available; GTM-only integrations do
 * not leak through merely because they have no explicit mode flag.
 */
export function nodeLibraryForMode(mode: 'gtm' | 'public_sector'): NodeLibraryEntry[] {
  if (mode === 'gtm') {
    return NODE_LIBRARY.filter((entry) => entry.mode !== 'public_sector');
  }

  const shared = NODE_LIBRARY.flatMap((entry) => {
    if (entry.category === 'data' || entry.category === 'system_updates') return [];
    if (entry.mode === 'gtm') return [];
    if (entry.mode !== 'public_sector' && entry.category === 'triggers' && !PUBLIC_TRIGGER_IDS.has(entry.id)) return [];
    if (entry.mode !== 'public_sector' && !['think', 'logic', 'assets', 'delivery', 'payment', 'end'].includes(entry.category)) return [];
    const authoringEntry = publicServiceAuthoringEntry(entry);
    return authoringEntry ? [authoringEntry] : [];
  });

  const generated = [
    ...publicServiceConnectorNodes(),
    ...supplementalDeliveryNodes(),
  ];
  const seen = new Set<string>();
  return [...shared, ...generated].filter((entry) => {
    if (seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  });
}
