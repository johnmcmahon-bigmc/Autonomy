import type { AssuranceLevel } from './procedureManifest';

export type ConversationEvent =
  | { type: 'message'; text: string }
  | { type: 'start_capability'; procedureKey: string; residentLabel?: string }
  | { type: 'submit_action'; actionId: string; value: unknown }
  | { type: 'attach_evidence'; actionId?: string; attachmentId: string; fileName: string; mimeType: string }
  | { type: 'switch_task'; taskId: string }
  | { type: 'cancel_task'; taskId: string; reason?: string };

export type ConversationTaskPhase =
  | 'routing'
  | 'collecting'
  | 'authenticating'
  | 'executing'
  | 'waiting_for_input'
  | 'waiting_for_external_event'
  | 'awaiting_human'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface ConversationTaskSnapshot {
  taskId: string;
  procedureKey: string;
  phase: ConversationTaskPhase;
  title: string;
  createdAt: string;
  updatedAt: string;
  starExecutionId?: string;
}

export interface SessionAssuranceSnapshot {
  level: AssuranceLevel;
  scopes: string[];
  verifiedAt?: string;
  expiresAt?: string;
}

export interface ConversationRuntimeState {
  sessionId: string;
  activeTaskId?: string;
  tasks: ConversationTaskSnapshot[];
  assurance: SessionAssuranceSnapshot;
}
