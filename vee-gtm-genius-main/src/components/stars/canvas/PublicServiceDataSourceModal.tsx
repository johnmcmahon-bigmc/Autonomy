import { useMemo } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { MriNaturalLanguageDataSourceModal } from './MriNaturalLanguageDataSourceModal';
import { LegacyPublicServiceDataSourceModal } from './LegacyPublicServiceDataSourceModal';
import { connectorAncestorVariables } from './connectorModalUtils';

export {
  connectorAncestorVariables,
  groupedConnectorVariables,
  type ConnectorCapabilityConfig,
  type ConnectorValueMapping,
} from './connectorModalUtils';

interface Props {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

function runtimeCompatibleMriData(data: Record<string, unknown>) {
  const capabilityConfig = data.capabilityConfig as Record<string, any> | undefined;
  if (!capabilityConfig) return data;
  const inputMappings = Object.fromEntries(
    Object.entries(capabilityConfig.inputMappings ?? {}).map(([key, mapping]) => {
      const value = mapping as Record<string, unknown>;
      return [key, value.mode === 'query' ? { mode: 'literal', value: value.value } : value];
    }),
  );
  return {
    ...data,
    capabilityConfig: {
      ...capabilityConfig,
      inputMappings,
      requiredInputs: Object.entries(inputMappings)
        .filter(([, mapping]) => {
          const value = (mapping as Record<string, unknown>).value;
          return value !== undefined && value !== null && String(value).trim() !== '';
        })
        .map(([key]) => key),
    },
  };
}

export function PublicServiceDataSourceModal(props: Props) {
  const connectorId = String((props.node?.data as any)?.connectorId ?? (props.node?.data as any)?.source ?? '');
  const variables = useMemo(
    () => connectorAncestorVariables(props.node, props.nodes, props.edges),
    [props.node, props.nodes, props.edges],
  );

  if (connectorId === 'mri_housing') {
    return (
      <MriNaturalLanguageDataSourceModal
        node={props.node}
        variables={variables}
        open={props.open}
        onClose={props.onClose}
        onSave={(id, data) => props.onSave(id, runtimeCompatibleMriData(data))}
      />
    );
  }

  return <LegacyPublicServiceDataSourceModal {...props} />;
}
