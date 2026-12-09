export type StarDirection = 'product_to_sales' | 'sales_to_product' | 'marketing_to_product' | 'product_to_marketing' | 'cross_functional';
export type StarTriggerType = 'webhook' | 'schedule' | 'manual' | 'event';
export type StarAutonomyLevel = 'auto' | 'notify' | 'approve';
export type StarEventStatus = 'pending' | 'matched' | 'ignored';
export type StarExecutionStatus = 'queued' | 'running' | 'awaiting_approval' | 'awaiting_async' | 'approved' | 'completed' | 'failed';
export type NodeExecutionStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cached' | 'awaiting_async';

export interface StarDefinition {
  id: string;
  organization_id: string;
  product_id: string | null;
  name: string;
  description: string | null;
  direction: StarDirection;
  trigger_type: StarTriggerType;
  trigger_config: Record<string, unknown>;
  context_scope: string[];
  action_chain: ActionChainStep[];
  autonomy_level: StarAutonomyLevel;
  delivery_channels: string[];
  enabled: boolean;
  canvas_data?: { nodes: unknown[]; edges: unknown[] } | null;
  brand_voice_uk?: boolean | null;
  cover_image_url?: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActionChainStep {
  type: 'ai_generate' | 'deliver' | 'update_battlecards' | 'summarize' | 'gamma_deliver' | 'router' | 'aggregator' | 'routine' | 'policy_gate';
  label: string;
  config?: Record<string, unknown>;
}

export interface StarEvent {
  id: string;
  organization_id: string;
  product_id: string | null;
  source: string;
  event_type: string;
  event_data: Record<string, unknown>;
  matched_star_id: string | null;
  status: StarEventStatus;
  created_at: string;
}

export interface StarExecution {
  id: string;
  star_id: string;
  trigger_event_id: string | null;
  status: StarExecutionStatus;
  outputs: Record<string, unknown>;
  approval_decision: string | null;
  approved_by: string | null;
  rejection_reason: string | null;
  awaiting_async_node: string | null;
  total_cost_usd: number | null;
  credits_used: number | null;
  budget_usd: number | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  star_definitions?: StarDefinition;
}

export interface NodeExecution {
  id: string;
  execution_id: string;
  node_id: string;
  node_type: string;
  status: NodeExecutionStatus;
  input_snapshot: Record<string, unknown> | null;
  output_snapshot: Record<string, unknown> | null;
  error_message: string | null;
  retry_count: number;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface TokenUsageLog {
  id: string;
  execution_id: string;
  node_id: string | null;
  model_id: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  total_cost_usd: number | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface StarTemplate {
  name: string;
  description: string;
  direction: StarDirection;
  trigger_type: StarTriggerType;
  trigger_config: Record<string, unknown>;
  context_scope: string[];
  action_chain: ActionChainStep[];
  autonomy_level: StarAutonomyLevel;
  delivery_channels: string[];
}
