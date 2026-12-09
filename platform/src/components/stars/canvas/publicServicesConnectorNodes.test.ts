import { describe, expect, it } from 'vitest';
import { nodeLibraryForMode } from './publicServicesConnectorNodes';

const DUAL_SURFACE_CONNECTORS = [
  // Documents and knowledge
  'sharepoint',
  'onedrive',
  'box',
  'google_drive',
  'dropbox_business',
  'notion',
  'confluence',
  // Content generation
  'gamma',
  'microsoft_powerpoint',
  'microsoft_word',
  'adobe_pdf_services',
  'heygen',
  'synthesia',
  'elevenlabs',
  // Communications and delivery
  'twilio_sms',
  'twilio_whatsapp',
  'sendgrid',
  'linkedin',
  'x_social',
  // Existing canonical collaboration connectors
  'ms_teams_public_sector',
  'slack_public_sector',
] as const;

describe('Autonomy canvas nodes', () => {
  it('exposes Autonomy as both a Data Source and System Update in Public Services mode', () => {
    const nodes = nodeLibraryForMode('public_sector');
    const autonomyNodes = nodes.filter((node) => node.data.connectorId === 'autonomy_cases');

    expect(autonomyNodes).toHaveLength(2);
    expect(autonomyNodes.some((node) => node.category === 'data' && node.nodeType === 'dataSourceNode')).toBe(true);
    expect(autonomyNodes.some((node) => node.category === 'system_updates' && node.nodeType === 'systemUpdateNode')).toBe(true);
    expect(autonomyNodes.every((node) => node.label === 'Autonomy')).toBe(true);
    expect(autonomyNodes.every((node) => node.iconKey === 'Made Tech')).toBe(true);
  });

  it.each(DUAL_SURFACE_CONNECTORS)('exposes %s as both a Data Source and System Update', (connectorId) => {
    const nodes = nodeLibraryForMode('public_sector');
    const connectorNodes = nodes.filter((node) => node.data.connectorId === connectorId);

    expect(connectorNodes.some((node) => node.category === 'data' && node.nodeType === 'dataSourceNode')).toBe(true);
    expect(connectorNodes.some((node) => node.category === 'system_updates' && node.nodeType === 'systemUpdateNode')).toBe(true);
  });

  it('adds X as a delivery primitive without duplicating existing shared delivery nodes', () => {
    const nodes = nodeLibraryForMode('public_sector');
    const xDelivery = nodes.filter(
      (node) => node.category === 'delivery' && node.data.connectorId === 'x_social',
    );

    expect(xDelivery).toHaveLength(1);
    expect(xDelivery[0]?.data.channel).toBe('x');
    expect(nodes.filter((node) => node.id === 'delivery-slack')).toHaveLength(1);
    expect(nodes.filter((node) => node.id === 'delivery-teams')).toHaveLength(1);
    expect(nodes.filter((node) => node.id === 'delivery-linkedin')).toHaveLength(1);
    expect(nodes.filter((node) => node.id === 'delivery-whatsapp')).toHaveLength(1);
    expect(nodes.filter((node) => node.id === 'delivery-sms')).toHaveLength(1);
  });

  it('keeps every shared Asset and Delivery primitive available in Public Services mode', () => {
    const gtmNodes = nodeLibraryForMode('gtm');
    const publicSectorNodeIds = new Set(nodeLibraryForMode('public_sector').map((node) => node.id));
    const sharedPrimitiveIds = gtmNodes
      .filter((node) => node.category === 'assets' || node.category === 'delivery')
      .map((node) => node.id);

    expect(sharedPrimitiveIds.length).toBeGreaterThan(0);
    for (const nodeId of sharedPrimitiveIds) {
      expect(publicSectorNodeIds.has(nodeId), `${nodeId} should be available in Public Services mode`).toBe(true);
    }
  });

  it('does not expose Public Services connector stubs in GTM mode', () => {
    const nodes = nodeLibraryForMode('gtm');
    expect(nodes.some((node) => node.data.connectorId === 'autonomy_cases')).toBe(false);
    expect(nodes.some((node) => node.data.connectorId === 'sharepoint')).toBe(false);
    expect(nodes.some((node) => node.data.connectorId === 'twilio_whatsapp')).toBe(false);
  });

  it('hides front-door and non-executable conversation primitives from ordinary procedure authoring', () => {
    const nodes = nodeLibraryForMode('public_sector');
    const hiddenTypes = [
      'conversationTriggerNode',
      'intentRouterNode',
      'captureClarifyNode',
      'conversationHandbackNode',
      'conversationResponseNode',
      'conversationEscalationNode',
    ];

    for (const nodeType of hiddenTypes) {
      expect(nodes.some((node) => node.nodeType === nodeType), `${nodeType} should be hidden`).toBe(false);
    }
  });

  it('keeps the real cross-procedure hand-off and presents human-readable policy language', () => {
    const nodes = nodeLibraryForMode('public_sector');
    const invocation = nodes.find((node) => node.nodeType === 'procedureInvocationNode');
    const policyCheck = nodes.find((node) => node.nodeType === 'policyGateNode');

    expect(invocation?.label).toBe('Start another procedure');
    expect(invocation?.data.procedureId).toBe('');
    expect(policyCheck?.label).toBe('Policy check');
    expect(policyCheck?.description).toContain('business decision');
  });
});
