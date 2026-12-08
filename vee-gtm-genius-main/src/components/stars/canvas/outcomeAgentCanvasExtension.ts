import { withCloneButton } from './withCloneButton';
import { OutcomeAgentNode } from './nodes/OutcomeAgentNode';
import { DEFAULT_OUTCOME_AGENT_NODE_DATA } from '@/types/outcomeAgentNode';

export const OUTCOME_AGENT_NODE_TYPE = 'outcomeAgentNode';

export const outcomeAgentNodeTypes = {
  [OUTCOME_AGENT_NODE_TYPE]: withCloneButton(OutcomeAgentNode),
};

export const outcomeAgentLibraryEntry = {
  id: 'agent-outcome',
  label: 'Outcome Agent',
  category: 'think' as const,
  subGroup: 'Agents',
  iconKey: 'Autonomy',
  nodeType: OUTCOME_AGENT_NODE_TYPE,
  data: { ...DEFAULT_OUTCOME_AGENT_NODE_DATA },
  description: 'Achieve a bounded outcome by selecting from approved capabilities inside the governed procedure.',
  mode: 'public_sector' as const,
};

export function isOutcomeAgentNode(type: string | undefined): boolean {
  return type === OUTCOME_AGENT_NODE_TYPE;
}