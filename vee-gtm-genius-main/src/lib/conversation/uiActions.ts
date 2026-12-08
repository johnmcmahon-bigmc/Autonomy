export type ConversationInputType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'currency'
  | 'date'
  | 'datetime'
  | 'email'
  | 'telephone'
  | 'postcode'
  | 'address';

export interface BaseUiAction {
  id: string;
  label?: string;
  helpText?: string;
  required?: boolean;
  skippable?: boolean;
  skipLabel?: string;
  taskId?: string;
  echoPolicy?: 'full' | 'summary' | 'redacted' | 'hidden';
  displayLabel?: string;
}

export interface ReviewSummary {
  title: string;
  introduction?: string;
  sections: Array<{
    title: string;
    items: Array<{
      key: string;
      label: string;
      value: unknown;
      valueType?: string;
      editable?: boolean;
      sensitive?: boolean;
    }>;
  }>;
}

export interface GroupedFormField {
  key: string;
  label: string;
  helpText?: string;
  inputType: ConversationInputType;
  required?: boolean;
  placeholder?: string;
  options?: Array<{ value: string; label: string; description?: string }>;
  validation?: {
    minLength?: number;
    maxLength?: number;
    minimum?: number;
    maximum?: number;
    earliestDate?: string;
    latestDate?: string;
    pattern?: string;
  };
  value?: unknown;
}

export type ConversationUiAction =
  | (BaseUiAction & { type: 'select_one'; options: Array<{ value: string; label: string; hint?: string; description?: string }> })
  | (BaseUiAction & { type: 'select_many'; options: Array<{ value: string; label: string; hint?: string; description?: string }>; min?: number; max?: number })
  | (BaseUiAction & {
      type: 'text_input';
      inputType?: ConversationInputType;
      placeholder?: string;
      maxLength?: number;
      minLength?: number;
      minimum?: number;
      maximum?: number;
      earliestDate?: string;
      latestDate?: string;
      pattern?: string;
      value?: unknown;
    })
  | (BaseUiAction & { type: 'grouped_form'; introduction?: string; fields: GroupedFormField[]; values?: Record<string, unknown> })
  | (BaseUiAction & { type: 'file_upload'; accept?: string[]; capture?: 'environment' | 'user'; multiple?: boolean; maxSizeMb?: number })
  | (BaseUiAction & { type: 'confirmation'; confirmLabel?: string; cancelLabel?: string; summary?: string | ReviewSummary })
  | (BaseUiAction & { type: 'identity_check'; method: string; fields: Array<{ key: string; label: string; inputType: ConversationInputType; maxLength?: number }>; values?: Record<string, unknown> })
  | (BaseUiAction & { type: 'appointment'; slots: Array<{ id: string; label: string; startsAt: string; endsAt: string }> })
  | (BaseUiAction & { type: 'payment'; provider: string; amountPence: number; currency?: string })
  | (BaseUiAction & { type: 'human_handoff'; destination?: string; reason?: string });

export interface ResidentCompletionPayload {
  schemaVersion: number;
  status: 'completed' | 'awaiting_review' | 'partially_completed' | 'failed';
  title: string;
  summary: string;
  caseReference?: string;
  workOrderReference?: string;
  priority?: { key: string; label: string; explanation?: string };
  nextAction?: { label: string; owner?: string };
  reviewStatus?: { required: boolean; queueLabel?: string; targetBy?: string };
  appointment?: { status: 'not_required' | 'requested' | 'confirmed'; startAt?: string; endAt?: string; location?: string };
  nextUpdate?: { by?: string; channel?: string; message: string };
  timeline?: Array<{ label: string; status: 'complete' | 'current' | 'upcoming'; timestamp?: string }>;
  documents?: Array<{ label: string; documentId: string }>;
  urgentChangeContact?: { label: string; value: string };
  executionId?: string;
}

export interface ConversationTurnResponse {
  message: { text: string; citations?: Array<{ title: string; source?: string }> };
  uiActions: ConversationUiAction[];
  completion?: ResidentCompletionPayload;
  state: {
    sessionId: string;
    taskId?: string;
    procedureKey?: string;
    phase: string;
    progress?: number;
    contractVersion?: number;
  };
}
