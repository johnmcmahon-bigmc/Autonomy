import { outcomeAgentLibraryEntry } from './outcomeAgentCanvasExtension';

// Centralised node taxonomy for the Add Node modal
// Each entry maps to a specific nodeType + data payload for addNode()

export type NodeCategory =
  | 'triggers'
  | 'conversation'
  | 'data'
  | 'think'
  | 'agents'
  | 'assets'
  | 'logic'
  | 'system_updates'
  | 'delivery'
  | 'payment'
  | 'end';

export interface NodeLibraryEntry {
  id: string;
  label: string;
  category: NodeCategory;
  subGroup?: string;
  iconKey: string; // key for getNodeLogo / integrationIcons
  nodeType: string;
  data: Record<string, unknown>;
  description?: string;
  /** Optional demo-mode gating. Entries with `mode: 'public_sector'` only
   *  appear in Public Sector mode; entries with `mode: 'gtm'` only appear in
   *  GTM mode; entries without a `mode` field appear in both. */
  mode?: 'gtm' | 'public_sector';
}

export const CATEGORY_META: Record<NodeCategory, { label: string; color: string; description: string }> = {
  triggers:       { label: 'Triggers',       color: '#594CE8', description: 'Start your flow' },
  conversation:   { label: 'Conversation',   color: '#0E7490', description: 'Citizen-facing front door' },
  data:           { label: 'Data',           color: '#0D4BA8', description: 'Read from systems (GET)' },
  think:          { label: 'THINK',          color: '#594CE8', description: 'AI model processing' },
  agents:         { label: 'Agents',         color: '#0F766E', description: 'Bounded outcome agents' },
  assets:         { label: 'Assets',         color: '#0D4BA8', description: 'Generate outputs' },
  logic:          { label: 'Logic',          color: '#594CE8', description: 'Flow control' },
  system_updates: { label: 'System Updates', color: '#594CE8', description: 'Update apps' },
  delivery:       { label: 'Delivery',       color: '#594CE8', description: 'Notifications & messaging' },
  payment:        { label: 'Payment',        color: '#0F766E', description: 'Take a payment from a citizen' },
  end:            { label: 'End',            color: '#c9201d', description: 'Terminate the flow' },
};

/** Derived from the Outcome Agent programme's canonical entry so the palette
 *  never drifts from the canvas registration. Hosted under the THINK category
 *  in an "Agents" sub-group, per QA. */
export const OUTCOME_AGENT_LIBRARY_ENTRY: NodeLibraryEntry = {
  ...(outcomeAgentLibraryEntry as unknown as NodeLibraryEntry),
  category: 'think',
  subGroup: 'Agents',
};

export const NODE_LIBRARY: NodeLibraryEntry[] = [
  OUTCOME_AGENT_LIBRARY_ENTRY,

  // ── Triggers ──────────────────────────────────────────────────────────────
  { id: 'trigger-system-change', label: 'System Data Change', category: 'triggers', iconKey: 'Trigger', nodeType: 'triggerNode', data: { triggerType: 'event', label: 'System Data Change', sublabel: '' }, description: 'Triggered by an external app event' },
  { id: 'trigger-schedule', label: 'Schedule', category: 'triggers', iconKey: 'Schedule', nodeType: 'triggerNode', data: { triggerType: 'schedule', label: 'Schedule', sublabel: '' }, description: 'Cron / time-based trigger' },
  { id: 'trigger-webhook', label: 'Webhook', category: 'triggers', iconKey: 'Webhook', nodeType: 'triggerNode', data: { triggerType: 'webhook', label: 'Webhook', sublabel: '' }, description: 'Catch an external payload' },
  { id: 'trigger-twilio', label: 'Twilio Message', category: 'triggers', iconKey: 'Twilio', nodeType: 'triggerNode', data: { triggerType: 'event', eventSource: 'twilio', label: 'Twilio Message Received', sublabel: 'twilio' }, description: 'Triggered when SMS or WhatsApp arrives' },
  { id: 'trigger-pipedrive', label: 'Pipedrive Change', category: 'triggers', iconKey: 'Pipedrive', nodeType: 'triggerNode', data: { triggerType: 'event', eventSource: 'pipedrive', label: 'Pipedrive Change', sublabel: 'pipedrive' }, description: 'Triggered when a Pipedrive deal, person, org, activity or note changes' },
  // Lightfield exposes before/after deltas on every record change, plus
  // transcript- and workflow-completion events — so a single trigger covers
  // lifecycle, workflow and meeting signals (PRD 4).
  { id: 'trigger-lightfield', label: 'Lightfield Event', category: 'triggers', iconKey: 'Lightfield', nodeType: 'triggerNode', data: { triggerType: 'event', eventSource: 'lightfield', label: 'Lightfield Event', sublabel: 'lightfield' }, description: 'Triggered by Lightfield lifecycle events: stage change, meeting completed, risk score updated, workflow completed, or transcript signal (competitor mention, churn language, expansion intent)' },

  // ── Data (GET) ────────────────────────────────────────────────────────────
  // Sales
  { id: 'data-hubspot-sales', label: 'HubSpot', category: 'data', subGroup: 'Sales', iconKey: 'HubSpot', nodeType: 'dataSourceNode', data: { label: 'HubSpot', source: 'HubSpot', objects: [] } },
  { id: 'data-pipedrive-sales', label: 'Pipedrive', category: 'data', subGroup: 'Sales', iconKey: 'Pipedrive', nodeType: 'dataSourceNode', data: { label: 'Pipedrive', source: 'Pipedrive', objects: [] } },
  { id: 'data-lightfield-sales', label: 'Lightfield', category: 'data', subGroup: 'Sales', iconKey: 'Lightfield', nodeType: 'dataSourceNode', data: { label: 'Lightfield', source: 'Lightfield', objects: [] }, description: 'Read accounts, contacts, opportunities, meetings and transcripts from Lightfield — including semantic transcript retrieval (objections, competitors, sentiment)' },
  { id: 'data-stripe', label: 'Stripe', category: 'data', subGroup: 'Sales', iconKey: 'Stripe', nodeType: 'dataSourceNode', data: { label: 'Stripe', source: 'Stripe', objects: [] } },
  { id: 'data-clay-sales', label: 'Clay', category: 'data', subGroup: 'Sales', iconKey: 'Clay', nodeType: 'dataSourceNode', data: { label: 'Clay', source: 'Clay', objects: [] } },
  { id: 'data-apollo', label: 'Apollo', category: 'data', subGroup: 'Sales', iconKey: 'Apollo', nodeType: 'dataSourceNode', data: { label: 'Apollo', source: 'Apollo', objects: [] } },
  { id: 'data-zoominfo', label: 'ZoomInfo', category: 'data', subGroup: 'Sales', iconKey: 'ZoomInfo', nodeType: 'dataSourceNode', data: { label: 'ZoomInfo', source: 'ZoomInfo', objects: [] } },
  { id: 'data-outlook-cal', label: 'Outlook Calendar', category: 'data', subGroup: 'Sales', iconKey: 'Outlook', nodeType: 'dataSourceNode', data: { label: 'Outlook Calendar', source: 'Outlook Calendar', objects: [] } },
  { id: 'data-google-cal', label: 'Google Calendar', category: 'data', subGroup: 'Sales', iconKey: 'Google Calendar', nodeType: 'dataSourceNode', data: { label: 'Google Calendar', source: 'Google Calendar', objects: [] } },
  // Marketing
  { id: 'data-hubspot-mktg', label: 'HubSpot', category: 'data', subGroup: 'Marketing', iconKey: 'HubSpot', nodeType: 'dataSourceNode', data: { label: 'HubSpot', source: 'HubSpot', objects: [] } },
  { id: 'data-pipedrive-mktg', label: 'Pipedrive', category: 'data', subGroup: 'Marketing', iconKey: 'Pipedrive', nodeType: 'dataSourceNode', data: { label: 'Pipedrive', source: 'Pipedrive', objects: [] } },
  { id: 'data-notion-mktg', label: 'Notion', category: 'data', subGroup: 'Marketing', iconKey: 'Notion', nodeType: 'dataSourceNode', data: { label: 'Notion', source: 'Notion', objects: [] } },
  { id: 'data-vee-mktg', label: 'Vee', category: 'data', subGroup: 'Marketing', iconKey: 'Vee', nodeType: 'dataSourceNode', data: { label: 'Vee', source: 'Vee', objects: [] } },
  // Product
  { id: 'data-productboard', label: 'Productboard', category: 'data', subGroup: 'Product', iconKey: 'Productboard', nodeType: 'dataSourceNode', data: { label: 'Productboard', source: 'Productboard', objects: [] } },
  { id: 'data-prodpad', label: 'ProdPad', category: 'data', subGroup: 'Product', iconKey: 'ProdPad', nodeType: 'dataSourceNode', data: { label: 'ProdPad', source: 'ProdPad', objects: [] } },
  { id: 'data-linear-prod', label: 'Linear', category: 'data', subGroup: 'Product', iconKey: 'Linear', nodeType: 'dataSourceNode', data: { label: 'Linear', source: 'Linear', objects: [] } },
  { id: 'data-vee-prod', label: 'Vee', category: 'data', subGroup: 'Product', iconKey: 'Vee', nodeType: 'dataSourceNode', data: { label: 'Vee', source: 'Vee', objects: [] } },
  // Product (Feedback)
  { id: 'data-canny', label: 'Canny', category: 'data', subGroup: 'Product', iconKey: 'Canny', nodeType: 'dataSourceNode', data: { label: 'Canny', source: 'Canny', objects: [] }, description: 'Pull feature requests and feedback from Canny boards' },
  // Customer eXperience
  { id: 'data-cx-feedback', label: 'CX-Feedback', category: 'data', subGroup: 'Customer eXperience', iconKey: 'CX-Feedback', nodeType: 'dataSourceNode', data: { label: 'CX-Feedback', source: 'CX-Feedback', objects: [] }, description: 'Read surveys, responses and contacts from CX-Feedback' },
  // Support
  { id: 'data-hubspot-support', label: 'HubSpot', category: 'data', subGroup: 'Support', iconKey: 'HubSpot', nodeType: 'dataSourceNode', data: { label: 'HubSpot', source: 'HubSpot', objects: [] } },
  // Success
  { id: 'data-hubspot-success', label: 'HubSpot', category: 'data', subGroup: 'Success', iconKey: 'HubSpot', nodeType: 'dataSourceNode', data: { label: 'HubSpot', source: 'HubSpot', objects: [] } },
  { id: 'data-pipedrive-success', label: 'Pipedrive', category: 'data', subGroup: 'Success', iconKey: 'Pipedrive', nodeType: 'dataSourceNode', data: { label: 'Pipedrive', source: 'Pipedrive', objects: [] } },
  { id: 'data-lightfield-success', label: 'Lightfield', category: 'data', subGroup: 'Success', iconKey: 'Lightfield', nodeType: 'dataSourceNode', data: { label: 'Lightfield', source: 'Lightfield', objects: [] }, description: 'Read renewal risk signals, churn-language hits, and meeting sentiment from Lightfield to power retention playbooks' },
  // Engineering
  { id: 'data-linear-eng', label: 'Linear', category: 'data', subGroup: 'Engineering', iconKey: 'Linear', nodeType: 'dataSourceNode', data: { label: 'Linear', source: 'Linear', objects: [] } },
  { id: 'data-jira', label: 'Jira', category: 'data', subGroup: 'Engineering', iconKey: 'Jira', nodeType: 'dataSourceNode', data: { label: 'Jira', source: 'Jira', objects: [] } },
  { id: 'data-ado', label: 'Azure DevOps', category: 'data', subGroup: 'Engineering', iconKey: 'Azure DevOps', nodeType: 'dataSourceNode', data: { label: 'Azure DevOps', source: 'Azure DevOps', objects: [] } },
  { id: 'data-github', label: 'GitHub', category: 'data', subGroup: 'Engineering', iconKey: 'GitHub', nodeType: 'dataSourceNode', data: { label: 'GitHub', source: 'GitHub', objects: [] } },

  // ── THINK ──────────────────────────────────────────────────────────────────
  { id: 'intel-claude', label: 'Claude', category: 'think', iconKey: 'Claude', nodeType: 'thinkNode', data: { label: 'Claude', tool: 'claude', provider: 'anthropic', model: 'claude-sonnet-4-6', instructionSegments: [], creativity: 0.7, systemBrief: '' } },
  { id: 'intel-openai', label: 'OpenAI', category: 'think', iconKey: 'OpenAI', nodeType: 'thinkNode', data: { label: 'OpenAI', tool: 'openai', provider: 'openai', model: 'gpt-5.6-terra', instructionSegments: [], creativity: 0.7, systemBrief: '' } },
  { id: 'intel-gemini', label: 'Gemini', category: 'think', iconKey: 'Gemini', nodeType: 'thinkNode', data: { label: 'Gemini', tool: 'gemini', provider: 'google', model: 'gemini-3.6-flash', instructionSegments: [], creativity: 0.7, systemBrief: '' } },

  // ── Assets ────────────────────────────────────────────────────────────────
  // Slides
  { id: 'asset-gamma', label: 'Gamma', category: 'assets', subGroup: 'Slides', iconKey: 'Gamma', nodeType: 'assetNode', data: { label: 'Slides (Gamma)', assetType: 'slides', tool: 'gamma' } },
  { id: 'asset-pptx', label: 'PowerPoint', category: 'assets', subGroup: 'Slides', iconKey: 'PowerPoint', nodeType: 'assetNode', data: { label: 'Slides (PowerPoint)', assetType: 'slides', tool: 'powerpoint', provider: 'powerpoint', slideRange: { min: 6, max: 12 } } },
  // Docs
  { id: 'asset-notion-doc', label: 'Notion', category: 'assets', subGroup: 'Docs', iconKey: 'Notion', nodeType: 'assetNode', data: { label: 'Doc (Notion)', assetType: 'document', tool: 'notion' } },
  { id: 'asset-word', label: 'Word', category: 'assets', subGroup: 'Docs', iconKey: 'Word', nodeType: 'assetNode', data: { label: 'Doc (Word)', assetType: 'document', tool: 'word' } },
  { id: 'asset-pdf', label: 'PDF', category: 'assets', subGroup: 'Docs', iconKey: 'PDF', nodeType: 'assetNode', data: { label: 'Doc (PDF)', assetType: 'document', tool: 'pdf' } },
  // Videos
  { id: 'asset-heygen', label: 'HeyGen', category: 'assets', subGroup: 'Videos', iconKey: 'HeyGen', nodeType: 'assetNode', data: { label: 'Video (HeyGen)', assetType: 'video', tool: 'heygen' } },
  { id: 'asset-synthesia', label: 'Synthesia', category: 'assets', subGroup: 'Videos', iconKey: 'Synthesia', nodeType: 'assetNode', data: { label: 'Video (Synthesia)', assetType: 'video', tool: 'synthesia' } },
  // Voice
  { id: 'asset-elevenlabs', label: 'ElevenLabs', category: 'assets', subGroup: 'Voice', iconKey: 'ElevenLabs', nodeType: 'assetNode', data: { label: 'Voice (ElevenLabs)', assetType: 'voice', tool: 'elevenlabs' } },
  // Research
  { id: 'asset-claude-r', label: 'Claude', category: 'assets', subGroup: 'Research', iconKey: 'Claude', nodeType: 'assetNode', data: { label: 'Report (Claude)', assetType: 'report', tool: 'claude' } },
  { id: 'asset-openai-r', label: 'OpenAI', category: 'assets', subGroup: 'Research', iconKey: 'OpenAI', nodeType: 'assetNode', data: { label: 'Report (OpenAI)', assetType: 'report', tool: 'openai' } },
  { id: 'asset-gemini-r', label: 'Gemini', category: 'assets', subGroup: 'Research', iconKey: 'Gemini', nodeType: 'assetNode', data: { label: 'Report (Gemini)', assetType: 'report', tool: 'gemini' } },

  // ── Synthesis ─────────────────────────────────────────────────────────────
  // QA round 5 — Reporter uses its own brand squircle (Vee reporter mark) in
  // the sidebar/library tiles so the icon matches the purple node head on
  // the canvas. The old 'DataFormatter' key pulled the generic document-
  // with-shield glyph, which looked nothing like the on-canvas node.
  { id: 'synth-reporter', label: 'Reporter', category: 'assets', subGroup: 'Synthesis', iconKey: 'Reporter', nodeType: 'reporterNode', data: { label: 'Reporter', objective: '', objectiveSegments: [], audience: 'gtm', formatOverride: 'auto', visualsEnabled: true, dataDensity: 'essential' }, description: 'Automatically generate clear, audience-ready reports. Vee handles the formatting so it looks brilliant wherever you send it.' },

  // ── Logic ─────────────────────────────────────────────────────────────────
  { id: 'logic-hitl', label: 'Human in the Loop', category: 'logic', iconKey: 'HumanInTheLoop', nodeType: 'gatekeeperNode', data: { autonomyLevel: 'approve' }, description: 'Manual approval gate' },
  { id: 'logic-conditions', label: 'Conditions (If/Else)', category: 'logic', iconKey: 'Conditions', nodeType: 'conditionsNode', data: { label: 'If / Else', condition: '' }, description: 'Binary TRUE / FALSE gate' },
  { id: 'logic-aggregator', label: 'Aggregator', category: 'logic', iconKey: 'Aggregator', nodeType: 'aggregatorNode', data: { label: 'Merge Inputs', inputCount: 3 }, description: 'Merge multiple inputs' },
  { id: 'logic-router', label: 'Router', category: 'logic', iconKey: 'Router', nodeType: 'routerNode', data: { label: 'Router Logic', branches: [{ id: 'branch-default', handleLabel: 'Condition met', conditionLogic: 'AND' as const, conditions: [], isOtherwise: false as const }, { id: 'otherwise', handleLabel: 'Otherwise', isOtherwise: true as const }], routes: ['Condition met', 'Otherwise'] }, description: 'Route the flow across up to 20 named branches based on data conditions' },
  { id: 'logic-loop', label: 'Loop / Iterator', category: 'logic', iconKey: 'Loop', nodeType: 'loopNode', data: { label: 'Loop', iterateOver: '' }, description: 'Iterate over a list' },
  { id: 'logic-delay', label: 'Delay / Wait', category: 'logic', iconKey: 'Wait', nodeType: 'delayNode', data: { label: 'Wait', delayMinutes: 5 }, description: 'Pause flow execution' },
  { id: 'logic-formatter', label: 'Data Formatter', category: 'logic', iconKey: 'DataFormatter', nodeType: 'dataFormatterNode', data: { label: 'Format Data', template: '' }, description: 'Transform, extract, or filter data' },

  // ── System Updates (POST) ─────────────────────────────────────────────────
  // Sales
  { id: 'update-hubspot-sales', label: 'HubSpot', category: 'system_updates', subGroup: 'Sales', iconKey: 'HubSpot', nodeType: 'systemUpdateNode', data: { label: 'Update HubSpot', channel: 'hubspot', nodeSubType: 'update', primaryObject: 'deal', logicalAction: 'append_note', actionBriefSegments: [], dryRun: false } },
  { id: 'update-pipedrive-sales', label: 'Pipedrive', category: 'system_updates', subGroup: 'Sales', iconKey: 'Pipedrive', nodeType: 'systemUpdateNode', data: { label: 'Update Pipedrive', channel: 'pipedrive', nodeSubType: 'update', primaryObject: 'deal', logicalAction: 'append_note', actionBriefSegments: [], dryRun: false } },
  { id: 'update-lightfield-sales', label: 'Lightfield', category: 'system_updates', subGroup: 'Sales', iconKey: 'Lightfield', nodeType: 'systemUpdateNode', data: { label: 'Update Lightfield', channel: 'lightfield', nodeSubType: 'update', primaryObject: 'opportunity', logicalAction: 'append_note', actionBriefSegments: [], dryRun: false }, description: 'Append AI summaries, flag risk, update stage/forecast, create tasks, or trigger a Lightfield workflow' },
  // Apollo: dryRun defaults TRUE because Sequence Add enrols real prospects in real outbound — opt-in to live sends.
  { id: 'update-apollo-sales', label: 'Apollo', category: 'system_updates', subGroup: 'Sales', iconKey: 'Apollo', nodeType: 'systemUpdateNode', data: { label: 'Update Apollo', channel: 'apollo', nodeSubType: 'update', primaryObject: 'contact', logicalAction: 'add_to_sequence', actionBriefSegments: [], dryRun: true } },
  { id: 'update-clay-sales', label: 'Clay', category: 'system_updates', subGroup: 'Sales', iconKey: 'Clay', nodeType: 'systemUpdateNode', data: { label: 'Update Clay', channel: 'clay', nodeSubType: 'update', primaryObject: 'row', logicalAction: 'push_data', actionBriefSegments: [], dryRun: false } },
  { id: 'update-notion-sales', label: 'Notion', category: 'system_updates', subGroup: 'Sales', iconKey: 'Notion', nodeType: 'systemUpdateNode', data: { label: 'Update Notion', channel: 'notion', nodeSubType: 'update', primaryObject: 'page', logicalAction: 'append', actionBriefSegments: [], placement: 'append', dryRun: false } },
  // Marketing
  { id: 'update-hubspot-mktg', label: 'HubSpot', category: 'system_updates', subGroup: 'Marketing', iconKey: 'HubSpot', nodeType: 'systemUpdateNode', data: { label: 'Update HubSpot', channel: 'hubspot', nodeSubType: 'update', primaryObject: 'contact', logicalAction: 'update_property', actionBriefSegments: [], dryRun: false } },
  { id: 'update-pipedrive-mktg', label: 'Pipedrive', category: 'system_updates', subGroup: 'Marketing', iconKey: 'Pipedrive', nodeType: 'systemUpdateNode', data: { label: 'Update Pipedrive', channel: 'pipedrive', nodeSubType: 'update', primaryObject: 'person', logicalAction: 'update_person', actionBriefSegments: [], dryRun: false } },
  { id: 'update-clay-mktg', label: 'Clay', category: 'system_updates', subGroup: 'Marketing', iconKey: 'Clay', nodeType: 'systemUpdateNode', data: { label: 'Update Clay', channel: 'clay', nodeSubType: 'update', primaryObject: 'row', logicalAction: 'push_data', actionBriefSegments: [], dryRun: false } },
  { id: 'update-notion-mktg', label: 'Notion', category: 'system_updates', subGroup: 'Marketing', iconKey: 'Notion', nodeType: 'systemUpdateNode', data: { label: 'Update Notion', channel: 'notion', nodeSubType: 'update', primaryObject: 'page', logicalAction: 'append', actionBriefSegments: [], placement: 'append', dryRun: false } },
  // Product
  { id: 'update-productboard', label: 'Productboard', category: 'system_updates', subGroup: 'Product', iconKey: 'Productboard', nodeType: 'systemUpdateNode', data: { label: 'Update Productboard', channel: 'productboard', nodeSubType: 'update', primaryObject: 'insight', logicalAction: 'create_insight', actionBriefSegments: [], dryRun: false } },
  { id: 'update-prodpad', label: 'ProdPad', category: 'system_updates', subGroup: 'Product', iconKey: 'ProdPad', nodeType: 'systemUpdateNode', data: { label: 'Update ProdPad', channel: 'prodpad', nodeSubType: 'update', primaryObject: 'idea', logicalAction: 'record_feedback', actionBriefSegments: [], dryRun: false } },
  { id: 'update-linear-prod', label: 'Linear', category: 'system_updates', subGroup: 'Product', iconKey: 'Linear', nodeType: 'systemUpdateNode', data: { label: 'Update Linear', channel: 'linear', nodeSubType: 'update', primaryObject: 'issue', logicalAction: 'post_comment', actionBriefSegments: [], dryRun: false } },
  { id: 'update-notion-prod', label: 'Notion', category: 'system_updates', subGroup: 'Product', iconKey: 'Notion', nodeType: 'systemUpdateNode', data: { label: 'Update Notion', channel: 'notion', nodeSubType: 'update', primaryObject: 'page', logicalAction: 'append', actionBriefSegments: [], placement: 'append', dryRun: false } },
  { id: 'update-canny', label: 'Canny', category: 'system_updates', subGroup: 'Product', iconKey: 'Canny', nodeType: 'systemUpdateNode', data: { label: 'Update Canny', channel: 'canny', nodeSubType: 'update', primaryObject: 'post', logicalAction: 'create_post', actionBriefSegments: [], dryRun: false }, description: 'Create or update feature requests in Canny' },
  // Customer eXperience — surveys
  { id: 'update-cx-feedback-survey', label: 'CX-Feedback', category: 'system_updates', subGroup: 'Customer eXperience', iconKey: 'CX-Feedback', nodeType: 'systemUpdateNode', data: { label: 'Trigger CX-Feedback Survey', channel: 'cx_feedback', nodeSubType: 'update', primaryObject: 'survey', logicalAction: 'trigger_survey', actionBriefSegments: [], dryRun: true }, description: 'Trigger a CX-Feedback survey to a contact from anywhere in the flow' },
  // Support
  { id: 'update-hubspot-support', label: 'HubSpot', category: 'system_updates', subGroup: 'Support', iconKey: 'HubSpot', nodeType: 'systemUpdateNode', data: { label: 'Update HubSpot', channel: 'hubspot', nodeSubType: 'update', primaryObject: 'contact', logicalAction: 'append_note', actionBriefSegments: [], dryRun: false } },
  { id: 'update-zendesk', label: 'Zendesk', category: 'system_updates', subGroup: 'Support', iconKey: 'Zendesk', nodeType: 'systemUpdateNode', data: { label: 'Update Zendesk', channel: 'zendesk', nodeSubType: 'update', primaryObject: 'ticket', logicalAction: 'add_internal_note', actionBriefSegments: [], dryRun: false } },
  { id: 'update-intercom', label: 'Intercom', category: 'system_updates', subGroup: 'Support', iconKey: 'Intercom', nodeType: 'systemUpdateNode', data: { label: 'Update Intercom', channel: 'intercom', nodeSubType: 'update', primaryObject: 'conversation', logicalAction: 'add_note', actionBriefSegments: [], dryRun: false } },
  { id: 'update-notion-support', label: 'Notion', category: 'system_updates', subGroup: 'Support', iconKey: 'Notion', nodeType: 'systemUpdateNode', data: { label: 'Update Notion', channel: 'notion', nodeSubType: 'update', primaryObject: 'page', logicalAction: 'append', actionBriefSegments: [], placement: 'append', dryRun: false } },
  // Success
  { id: 'update-hubspot-success', label: 'HubSpot', category: 'system_updates', subGroup: 'Success', iconKey: 'HubSpot', nodeType: 'systemUpdateNode', data: { label: 'Update HubSpot', channel: 'hubspot', nodeSubType: 'update', primaryObject: 'deal', logicalAction: 'update_property', actionBriefSegments: [], dryRun: false } },
  { id: 'update-pipedrive-success', label: 'Pipedrive', category: 'system_updates', subGroup: 'Success', iconKey: 'Pipedrive', nodeType: 'systemUpdateNode', data: { label: 'Update Pipedrive', channel: 'pipedrive', nodeSubType: 'update', primaryObject: 'deal', logicalAction: 'update_deal', actionBriefSegments: [], dryRun: false } },
  { id: 'update-lightfield-success', label: 'Lightfield', category: 'system_updates', subGroup: 'Success', iconKey: 'Lightfield', nodeType: 'systemUpdateNode', data: { label: 'Update Lightfield', channel: 'lightfield', nodeSubType: 'update', primaryObject: 'account', logicalAction: 'update_property', actionBriefSegments: [], dryRun: false }, description: 'Tag accounts with health/risk flags, append renewal briefs, or create churn-recovery tasks' },
  { id: 'update-notion-success', label: 'Notion', category: 'system_updates', subGroup: 'Success', iconKey: 'Notion', nodeType: 'systemUpdateNode', data: { label: 'Update Notion', channel: 'notion', nodeSubType: 'update', primaryObject: 'page', logicalAction: 'append', actionBriefSegments: [], placement: 'append', dryRun: false } },
  // Engineering
  { id: 'update-linear-eng', label: 'Linear', category: 'system_updates', subGroup: 'Engineering', iconKey: 'Linear', nodeType: 'systemUpdateNode', data: { label: 'Update Linear', channel: 'linear', nodeSubType: 'update', primaryObject: 'issue', logicalAction: 'create_issue', actionBriefSegments: [], dryRun: false } },
  { id: 'update-jira', label: 'Jira', category: 'system_updates', subGroup: 'Engineering', iconKey: 'Jira', nodeType: 'systemUpdateNode', data: { label: 'Update Jira', channel: 'jira', nodeSubType: 'update', primaryObject: 'ticket', logicalAction: 'append_comment', actionBriefSegments: [], dryRun: false } },
  { id: 'update-ado', label: 'Azure DevOps', category: 'system_updates', subGroup: 'Engineering', iconKey: 'Azure DevOps', nodeType: 'systemUpdateNode', data: { label: 'Update Azure DevOps', channel: 'azure_devops', nodeSubType: 'update', primaryObject: 'work_item', logicalAction: 'add_discussion', actionBriefSegments: [], dryRun: false } },
  { id: 'update-notion-eng', label: 'Notion', category: 'system_updates', subGroup: 'Engineering', iconKey: 'Notion', nodeType: 'systemUpdateNode', data: { label: 'Update Notion', channel: 'notion', nodeSubType: 'update', primaryObject: 'page', logicalAction: 'append', actionBriefSegments: [], placement: 'append', dryRun: false } },
  // Calendar
  { id: 'update-outlook-cal', label: 'Outlook', category: 'system_updates', subGroup: 'Calendar', iconKey: 'Outlook', nodeType: 'systemUpdateNode', data: { label: 'Update Outlook Calendar', channel: 'outlook_calendar', nodeSubType: 'update', primaryObject: 'event', logicalAction: 'create_event', actionBriefSegments: [], dryRun: false } },
  { id: 'update-google-ws', label: 'Google Workspace', category: 'system_updates', subGroup: 'Calendar', iconKey: 'Google Workspace', nodeType: 'systemUpdateNode', data: { label: 'Update Google Calendar', channel: 'google_calendar', nodeSubType: 'update', primaryObject: 'event', logicalAction: 'create_event', actionBriefSegments: [], dryRun: false } },
  // Internal (Vee Strategy)
  { id: 'update-vee', label: 'Vee', category: 'system_updates', subGroup: 'Internal', iconKey: 'Vee', nodeType: 'systemUpdateNode', data: { label: 'Vee Strategy Update', channel: 'vee', nodeSubType: 'strategy', primaryObject: 'icp', logicalAction: 'update', actionBriefSegments: [], dryRun: false }, description: 'Update Vee internal GTM intelligence' },

  // ── Delivery ──────────────────────────────────────────────────────────────
  { id: 'delivery-slack', label: 'Slack', category: 'delivery', iconKey: 'Slack', nodeType: 'deliveryNode', data: { label: 'Deliver to Slack', channel: 'slack' } },
  { id: 'delivery-teams', label: 'MS Teams', category: 'delivery', iconKey: 'MS Teams', nodeType: 'deliveryNode', data: { label: 'Deliver to Teams', channel: 'teams' } },
  { id: 'delivery-email', label: 'Email', category: 'delivery', iconKey: 'Email', nodeType: 'deliveryNode', data: { label: 'Deliver via Email', channel: 'email' } },
  { id: 'delivery-linkedin', label: 'LinkedIn', category: 'delivery', iconKey: 'LinkedIn', nodeType: 'deliveryNode', data: { label: 'Post to LinkedIn', channel: 'linkedin' } },
  { id: 'delivery-whatsapp', label: 'WhatsApp', category: 'delivery', iconKey: 'WhatsApp', nodeType: 'deliveryNode', data: { label: 'Send WhatsApp', channel: 'whatsapp', twilioTo: '', messageSegments: [] } },
  { id: 'delivery-sms', label: 'SMS', category: 'delivery', iconKey: 'SMS', nodeType: 'deliveryNode', data: { label: 'Send SMS', channel: 'sms', twilioTo: '', messageSegments: [] } },

  // ── End ───────────────────────────────────────────────────────────────────
  { id: 'end-node', label: 'End', category: 'end', iconKey: 'End', nodeType: 'endNode', data: { label: 'End' }, description: 'Terminate the flow at this point' },

  // ═══════════════════════════════════════════════════════════════════════════
  // Public Sector demo palette. `mode: 'public_sector'` gates these to Public
  // Sector mode only; the AddNodeModal filters entries by workspace mode.
  // ═══════════════════════════════════════════════════════════════════════════

  // Data (READ) — line-of-business systems commonly seen in UK local & central gov
  { id: 'ps-data-nec-housing', label: 'NEC Housing', category: 'data', subGroup: 'Housing', iconKey: 'NEC Housing', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'NEC Housing', source: 'nec_housing', objects: [] }, description: 'Tenancy, property, work orders, arrears' },
  { id: 'ps-data-aareon', label: 'Aareon QL', category: 'data', subGroup: 'Housing', iconKey: 'Aareon', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Aareon QL', source: 'aareon_qlx', objects: [] } },
  { id: 'ps-data-civica-hs', label: 'Civica Cx Housing', category: 'data', subGroup: 'Housing', iconKey: 'Civica', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Civica Cx Housing', source: 'civica_cx_housing', objects: [] } },
  { id: 'ps-data-mri', label: 'MRI Housing', category: 'data', subGroup: 'Housing', iconKey: 'MRI', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'MRI Housing', source: 'mri_housing', objects: [] }, description: 'Tenancy, property, repairs and asset records' },
  { id: 'ps-data-capita', label: 'Capita Academy', category: 'data', subGroup: 'Revenues & Benefits', iconKey: 'Capita', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Capita Academy', source: 'capita_academy', objects: [] }, description: 'Council Tax, HB and CTR case records' },
  { id: 'ps-data-northgate', label: 'Northgate Revs & Bens', category: 'data', subGroup: 'Revenues & Benefits', iconKey: 'Northgate', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Northgate Revs & Bens', source: 'northgate_revs_bens', objects: [] } },
  { id: 'ps-data-bartec', label: 'Bartec Collective', category: 'data', subGroup: 'Waste', iconKey: 'Bartec', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Bartec Collective', source: 'bartec_collective', objects: [] }, description: 'Collections, missed bins, in-cab reports' },
  { id: 'ps-data-whitespace', label: 'Whitespace Waste', category: 'data', subGroup: 'Waste', iconKey: 'Whitespace', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Whitespace Waste', source: 'whitespace_waste', objects: [] } },
  { id: 'ps-data-idox', label: 'Idox Uniform', category: 'data', subGroup: 'Planning', iconKey: 'Idox', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Idox Uniform', source: 'idox_uniform', objects: [] }, description: 'Planning applications, consultees, site history' },
  { id: 'ps-data-arcus', label: 'Arcus Planning', category: 'data', subGroup: 'Planning', iconKey: 'Arcus', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Arcus Planning', source: 'arcus_planning', objects: [] } },
  { id: 'ps-data-civica-eh', label: 'Civica APP Env. Health', category: 'data', subGroup: 'Environmental Health', iconKey: 'Civica', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Civica APP EH', source: 'civica_apps_eh', objects: [] } },
  { id: 'ps-data-idox-eh', label: 'Idox Public Protection', category: 'data', subGroup: 'Environmental Health', iconKey: 'Idox', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Idox Public Protection', source: 'idox_public_protection', objects: [] } },

  // System Updates (WRITE) — mirror the PS data sources
  { id: 'ps-update-nec-housing', label: 'NEC Housing', category: 'system_updates', subGroup: 'Housing', iconKey: 'NEC Housing', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Raise Work Order', channel: 'nec_housing', nodeSubType: 'update', primaryObject: 'work_order', logicalAction: 'create', actionBriefSegments: [], dryRun: false }, description: 'Raise a repair, update tenancy or arrears record' },
  { id: 'ps-update-aareon', label: 'Aareon QL', category: 'system_updates', subGroup: 'Housing', iconKey: 'Aareon', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update Aareon', channel: 'aareon_qlx', nodeSubType: 'update', primaryObject: 'tenancy', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-civica-hs', label: 'Civica Cx Housing', category: 'system_updates', subGroup: 'Housing', iconKey: 'Civica', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update Civica Cx', channel: 'civica_cx_housing', nodeSubType: 'update', primaryObject: 'case', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-mri', label: 'MRI Housing', category: 'system_updates', subGroup: 'Housing', iconKey: 'MRI', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update MRI Housing', channel: 'mri_housing', nodeSubType: 'update', primaryObject: 'work_order', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-capita', label: 'Capita Academy', category: 'system_updates', subGroup: 'Revenues & Benefits', iconKey: 'Capita', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Adjust Award', channel: 'capita_academy', nodeSubType: 'update', primaryObject: 'claim', logicalAction: 'update', actionBriefSegments: [], dryRun: false }, description: 'Recalculate & post an entitlement adjustment' },
  { id: 'ps-update-northgate', label: 'Northgate Revs & Bens', category: 'system_updates', subGroup: 'Revenues & Benefits', iconKey: 'Northgate', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update Northgate', channel: 'northgate_revs_bens', nodeSubType: 'update', primaryObject: 'claim', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-bartec', label: 'Bartec Collective', category: 'system_updates', subGroup: 'Waste', iconKey: 'Bartec', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Log Missed Bin', channel: 'bartec_collective', nodeSubType: 'update', primaryObject: 'job', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-whitespace', label: 'Whitespace Waste', category: 'system_updates', subGroup: 'Waste', iconKey: 'Whitespace', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update Whitespace', channel: 'whitespace_waste', nodeSubType: 'update', primaryObject: 'job', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-idox', label: 'Idox Uniform', category: 'system_updates', subGroup: 'Planning', iconKey: 'Idox', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Register Application', channel: 'idox_uniform', nodeSubType: 'update', primaryObject: 'application', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-arcus', label: 'Arcus Planning', category: 'system_updates', subGroup: 'Planning', iconKey: 'Arcus', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update Arcus', channel: 'arcus_planning', nodeSubType: 'update', primaryObject: 'application', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-civica-eh', label: 'Civica APP EH', category: 'system_updates', subGroup: 'Environmental Health', iconKey: 'Civica', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Log EH Case', channel: 'civica_apps_eh', nodeSubType: 'update', primaryObject: 'case', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-idox-eh', label: 'Idox Public Protection', category: 'system_updates', subGroup: 'Environmental Health', iconKey: 'Idox', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Log Public Protection Case', channel: 'idox_public_protection', nodeSubType: 'update', primaryObject: 'case', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },

  // Data (READ) + System Updates (WRITE) — corrected Connectors taxonomy
  // (12 categories). Mirrors src/data/connectorRegistry.ts one-for-one:
  // every connector with bi-directional (read+write) capability gets a
  // matching pair here, using its exact connector `id` as source/channel.
  // Notifications and Communications + Payments connectors are excluded —
  // already better represented by the dedicated deliveryNode/paymentNode
  // entries above (GOV.UK Notify/govDelivery/Teams/Slack/WhatsApp,
  // Adelante/Civica Pay/GOV.UK Pay/Pay360).

  // Customer Services
  { id: 'ps-data-dynamics365', label: 'Dynamics 365', category: 'data', subGroup: 'Customer Services', iconKey: 'Microsoft Dynamics', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Dynamics 365', source: 'dynamics365_customer', objects: [] }, description: 'Case, contact and activity records' },
  { id: 'ps-data-govservice', label: 'govService', category: 'data', subGroup: 'Customer Services', iconKey: 'govService', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'govService', source: 'govservice', objects: [] }, description: 'Service requests and applicant details' },
  { id: 'ps-data-jadu', label: 'Jadu', category: 'data', subGroup: 'Customer Services', iconKey: 'Jadu', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Jadu', source: 'jadu', objects: [] }, description: 'Forms, cases and contact records' },
  { id: 'ps-data-netcall', label: 'Netcall', category: 'data', subGroup: 'Customer Services', iconKey: 'Netcall', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Netcall', source: 'netcall', objects: [] }, description: 'Contact centre interaction records' },
  { id: 'ps-update-dynamics365', label: 'Dynamics 365', category: 'system_updates', subGroup: 'Customer Services', iconKey: 'Microsoft Dynamics', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update Dynamics 365', channel: 'dynamics365_customer', nodeSubType: 'update', primaryObject: 'case', logicalAction: 'create', actionBriefSegments: [], dryRun: false }, description: 'Create a case or log an activity' },
  { id: 'ps-update-govservice', label: 'govService', category: 'system_updates', subGroup: 'Customer Services', iconKey: 'govService', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Create Service Request', channel: 'govservice', nodeSubType: 'update', primaryObject: 'service_request', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-jadu', label: 'Jadu', category: 'system_updates', subGroup: 'Customer Services', iconKey: 'Jadu', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Create Jadu Case', channel: 'jadu', nodeSubType: 'update', primaryObject: 'case', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-netcall', label: 'Netcall', category: 'system_updates', subGroup: 'Customer Services', iconKey: 'Netcall', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Log Interaction', channel: 'netcall', nodeSubType: 'update', primaryObject: 'interaction', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },

  // Education and SEND
  { id: 'ps-data-ehc-hub', label: 'EHC Hub', category: 'data', subGroup: 'Education and SEND', iconKey: 'EHC Hub', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'EHC Hub', source: 'ehc_hub', objects: [] }, description: 'EHC plans, assessments and person records' },
  { id: 'ps-data-eyes', label: 'EYES', category: 'data', subGroup: 'Education and SEND', iconKey: 'EYES', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'EYES', source: 'eyes_education', objects: [] }, description: 'Early years placements and provider records' },
  { id: 'ps-data-mri-education', label: 'MRI Education', category: 'data', subGroup: 'Education and SEND', iconKey: 'MRI Education', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'MRI Education', source: 'mri_education', objects: [] }, description: 'Student placement and attendance records' },
  { id: 'ps-data-synergy', label: 'Synergy', category: 'data', subGroup: 'Education and SEND', iconKey: 'Synergy', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Synergy', source: 'synergy_education', objects: [] }, description: 'Student placement and attendance records' },
  { id: 'ps-update-ehc-hub', label: 'EHC Hub', category: 'system_updates', subGroup: 'Education and SEND', iconKey: 'EHC Hub', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update EHC Plan', channel: 'ehc_hub', nodeSubType: 'update', primaryObject: 'ehc_plan', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-eyes', label: 'EYES', category: 'system_updates', subGroup: 'Education and SEND', iconKey: 'EYES', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update Placement', channel: 'eyes_education', nodeSubType: 'update', primaryObject: 'placement', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-mri-education', label: 'MRI Education', category: 'system_updates', subGroup: 'Education and SEND', iconKey: 'MRI Education', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update Placement', channel: 'mri_education', nodeSubType: 'update', primaryObject: 'placement', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-synergy', label: 'Synergy', category: 'system_updates', subGroup: 'Education and SEND', iconKey: 'Synergy', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update Placement', channel: 'synergy_education', nodeSubType: 'update', primaryObject: 'placement', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },

  // Field Service Management (Civica Cx already listed under Housing)
  { id: 'ps-data-oneserve', label: 'Oneserve', category: 'data', subGroup: 'Field Service', iconKey: 'Oneserve', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Oneserve', source: 'oneserve', objects: [] }, description: 'Jobs, engineers and schedules' },
  { id: 'ps-data-rocc', label: 'ROCC', category: 'data', subGroup: 'Field Service', iconKey: 'ROCC', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'ROCC', source: 'rocc_fsm', objects: [] }, description: 'Jobs, engineers and schedules' },
  { id: 'ps-data-totalmobile', label: 'Totalmobile', category: 'data', subGroup: 'Field Service', iconKey: 'Totalmobile', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Totalmobile', source: 'totalmobile', objects: [] }, description: 'Jobs, engineers and schedules' },
  { id: 'ps-update-oneserve', label: 'Oneserve', category: 'system_updates', subGroup: 'Field Service', iconKey: 'Oneserve', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Schedule Job', channel: 'oneserve', nodeSubType: 'update', primaryObject: 'job', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-rocc', label: 'ROCC', category: 'system_updates', subGroup: 'Field Service', iconKey: 'ROCC', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Schedule Job', channel: 'rocc_fsm', nodeSubType: 'update', primaryObject: 'job', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-totalmobile', label: 'Totalmobile', category: 'system_updates', subGroup: 'Field Service', iconKey: 'Totalmobile', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Schedule Job', channel: 'totalmobile', nodeSubType: 'update', primaryObject: 'job', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },

  // Highways, Place and Asset Management
  { id: 'ps-data-alloy', label: 'Alloy', category: 'data', subGroup: 'Highways & Assets', iconKey: 'Alloy', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Alloy', source: 'alloy', objects: [] }, description: 'Assets, inspections and jobs' },
  { id: 'ps-data-confirm', label: 'Confirm', category: 'data', subGroup: 'Highways & Assets', iconKey: 'Confirm', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Confirm', source: 'confirm_asset', objects: [] }, description: 'Assets, inspections and work orders' },
  { id: 'ps-data-civica-pm', label: 'Civica Property Management', category: 'data', subGroup: 'Highways & Assets', iconKey: 'Civica Property Management', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Civica Property Management', source: 'civica_property_management', objects: [] }, description: 'Assets, property and work orders' },
  { id: 'ps-data-mri-horizon', label: 'MRI Horizon', category: 'data', subGroup: 'Highways & Assets', iconKey: 'MRI Horizon', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'MRI Horizon', source: 'mri_horizon', objects: [] }, description: 'Assets, property and work orders' },
  { id: 'ps-data-symology', label: 'Symology', category: 'data', subGroup: 'Highways & Assets', iconKey: 'Symology', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Symology', source: 'symology', objects: [] }, description: 'Assets, inspections and work orders' },
  { id: 'ps-update-alloy', label: 'Alloy', category: 'system_updates', subGroup: 'Highways & Assets', iconKey: 'Alloy', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Log Asset Job', channel: 'alloy', nodeSubType: 'update', primaryObject: 'job', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-confirm', label: 'Confirm', category: 'system_updates', subGroup: 'Highways & Assets', iconKey: 'Confirm', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Create Work Order', channel: 'confirm_asset', nodeSubType: 'update', primaryObject: 'work_order', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-civica-pm', label: 'Civica Property Management', category: 'system_updates', subGroup: 'Highways & Assets', iconKey: 'Civica Property Management', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Create Work Order', channel: 'civica_property_management', nodeSubType: 'update', primaryObject: 'work_order', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-mri-horizon', label: 'MRI Horizon', category: 'system_updates', subGroup: 'Highways & Assets', iconKey: 'MRI Horizon', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Create Work Order', channel: 'mri_horizon', nodeSubType: 'update', primaryObject: 'work_order', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-symology', label: 'Symology', category: 'system_updates', subGroup: 'Highways & Assets', iconKey: 'Symology', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Create Work Order', channel: 'symology', nodeSubType: 'update', primaryObject: 'work_order', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },

  // Housing (NEC/Aareon/Civica Cx/MRI already listed above)
  { id: 'ps-data-rubixx', label: 'Rubixx', category: 'data', subGroup: 'Housing', iconKey: 'Rubixx', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Rubixx', source: 'rubixx_housing', objects: [] }, description: 'Tenancy, property and repair order records' },
  { id: 'ps-update-rubixx', label: 'Rubixx', category: 'system_updates', subGroup: 'Housing', iconKey: 'Rubixx', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Raise Repair Order', channel: 'rubixx_housing', nodeSubType: 'update', primaryObject: 'repair_order', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },

  // Planning and Building Control / Regulatory and Public Protection (Idox
  // Uniform/Idox Public Protection/Arcus/Civica APP EH already listed above)
  { id: 'ps-data-mastergov', label: 'MasterGov', category: 'data', subGroup: 'Planning', iconKey: 'MasterGov', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'MasterGov', source: 'mastergov', objects: [] }, description: 'Planning and regulatory case records' },
  { id: 'ps-data-nec-planning', label: 'NEC Regulatory Services', category: 'data', subGroup: 'Planning', iconKey: 'NEC Housing', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'NEC Regulatory Services', source: 'nec_planning', objects: [] }, description: 'Planning and regulatory case records' },
  { id: 'ps-data-planning-portal', label: 'Planning Portal', category: 'data', subGroup: 'Planning', iconKey: 'Planning Portal', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Planning Portal', source: 'planning_portal', objects: [] }, description: 'Planning applications and consultee records' },
  { id: 'ps-update-mastergov', label: 'MasterGov', category: 'system_updates', subGroup: 'Planning', iconKey: 'MasterGov', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Register Application', channel: 'mastergov', nodeSubType: 'update', primaryObject: 'application', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-nec-planning', label: 'NEC Regulatory Services', category: 'system_updates', subGroup: 'Planning', iconKey: 'NEC Housing', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Register Application', channel: 'nec_planning', nodeSubType: 'update', primaryObject: 'application', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-planning-portal', label: 'Planning Portal', category: 'system_updates', subGroup: 'Planning', iconKey: 'Planning Portal', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Update Application', channel: 'planning_portal', nodeSubType: 'update', primaryObject: 'application', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },

  // Revenues and Benefits
  { id: 'ps-data-civica-rb', label: 'Civica Revenues & Benefits', category: 'data', subGroup: 'Revenues & Benefits', iconKey: 'Civica', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Civica Revenues & Benefits', source: 'civica_revenues_benefits', objects: [] }, description: 'Claims, households and awards' },
  { id: 'ps-data-mri-rb', label: 'MRI Revenues & Benefits', category: 'data', subGroup: 'Revenues & Benefits', iconKey: 'MRI', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'MRI Revenues & Benefits', source: 'mri_revenues_benefits', objects: [] }, description: 'Claims, households and awards' },
  { id: 'ps-data-nec-rb', label: 'NEC Revenues & Benefits', category: 'data', subGroup: 'Revenues & Benefits', iconKey: 'NEC Housing', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'NEC Revenues & Benefits', source: 'nec_revenues_benefits', objects: [] }, description: 'Claims, households and awards' },
  { id: 'ps-update-civica-rb', label: 'Civica Revenues & Benefits', category: 'system_updates', subGroup: 'Revenues & Benefits', iconKey: 'Civica', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Adjust Award', channel: 'civica_revenues_benefits', nodeSubType: 'update', primaryObject: 'claim', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-mri-rb', label: 'MRI Revenues & Benefits', category: 'system_updates', subGroup: 'Revenues & Benefits', iconKey: 'MRI', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Adjust Award', channel: 'mri_revenues_benefits', nodeSubType: 'update', primaryObject: 'claim', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-nec-rb', label: 'NEC Revenues & Benefits', category: 'system_updates', subGroup: 'Revenues & Benefits', iconKey: 'NEC Housing', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Adjust Award', channel: 'nec_revenues_benefits', nodeSubType: 'update', primaryObject: 'claim', logicalAction: 'update', actionBriefSegments: [], dryRun: false } },

  // Social Care
  { id: 'ps-data-caredirector', label: 'CareDirector', category: 'data', subGroup: 'Social Care', iconKey: 'CareDirector', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'CareDirector', source: 'caredirector', objects: [] }, description: 'Case records, assessments and person details' },
  { id: 'ps-data-carefirst', label: 'CareFirst', category: 'data', subGroup: 'Social Care', iconKey: 'Carefirst', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'CareFirst', source: 'carefirst_social_care', objects: [] }, description: 'Case records, assessments and person details' },
  { id: 'ps-data-eclipse', label: 'Eclipse', category: 'data', subGroup: 'Social Care', iconKey: 'Eclipse', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Eclipse', source: 'eclipse_social_care', objects: [] }, description: 'Case records, assessments and person details' },
  { id: 'ps-data-liquidlogic', label: 'Liquidlogic', category: 'data', subGroup: 'Social Care', iconKey: 'Liquid Logic', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Liquidlogic', source: 'liquid_logic', objects: [] }, description: 'Case records, assessments and person details' },
  { id: 'ps-data-mosaic', label: 'Mosaic', category: 'data', subGroup: 'Social Care', iconKey: 'Mosaic', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Mosaic', source: 'mosaic_social_care', objects: [] }, description: 'Case records, assessments and person details' },
  { id: 'ps-update-caredirector', label: 'CareDirector', category: 'system_updates', subGroup: 'Social Care', iconKey: 'CareDirector', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Create Assessment', channel: 'caredirector', nodeSubType: 'update', primaryObject: 'assessment', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-carefirst', label: 'CareFirst', category: 'system_updates', subGroup: 'Social Care', iconKey: 'Carefirst', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Create Assessment', channel: 'carefirst_social_care', nodeSubType: 'update', primaryObject: 'assessment', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-eclipse', label: 'Eclipse', category: 'system_updates', subGroup: 'Social Care', iconKey: 'Eclipse', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Create Assessment', channel: 'eclipse_social_care', nodeSubType: 'update', primaryObject: 'assessment', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-liquidlogic', label: 'Liquidlogic', category: 'system_updates', subGroup: 'Social Care', iconKey: 'Liquid Logic', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Create Assessment', channel: 'liquid_logic', nodeSubType: 'update', primaryObject: 'assessment', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-mosaic', label: 'Mosaic', category: 'system_updates', subGroup: 'Social Care', iconKey: 'Mosaic', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Create Assessment', channel: 'mosaic_social_care', nodeSubType: 'update', primaryObject: 'assessment', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },

  // Waste and Environmental Operations (Alloy/Bartec/Whitespace already listed above)
  { id: 'ps-data-amcs', label: 'AMCS', category: 'data', subGroup: 'Waste', iconKey: 'AMCS', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'AMCS', source: 'amcs', objects: [] }, description: 'Collections, rounds and jobs' },
  { id: 'ps-data-routeware', label: 'Routeware', category: 'data', subGroup: 'Waste', iconKey: 'Routeware', nodeType: 'dataSourceNode', mode: 'public_sector', data: { label: 'Routeware', source: 'routeware', objects: [] }, description: 'Collections, rounds and jobs' },
  { id: 'ps-update-amcs', label: 'AMCS', category: 'system_updates', subGroup: 'Waste', iconKey: 'AMCS', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Log Job', channel: 'amcs', nodeSubType: 'update', primaryObject: 'job', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },
  { id: 'ps-update-routeware', label: 'Routeware', category: 'system_updates', subGroup: 'Waste', iconKey: 'Routeware', nodeType: 'systemUpdateNode', mode: 'public_sector', data: { label: 'Log Job', channel: 'routeware', nodeSubType: 'update', primaryObject: 'job', logicalAction: 'create', actionBriefSegments: [], dryRun: false } },

  // Delivery — GOV.UK Notify + citizen channels
  { id: 'ps-delivery-notify-sms', label: 'GOV.UK Notify · SMS', category: 'delivery', subGroup: 'Citizen', iconKey: 'GOV.UK Notify', nodeType: 'deliveryNode', mode: 'public_sector', data: { label: 'Send SMS via Notify', channel: 'govuk_notify', veeDestinations: ['sms'] } },
  { id: 'ps-delivery-notify-email', label: 'GOV.UK Notify · Email', category: 'delivery', subGroup: 'Citizen', iconKey: 'GOV.UK Notify', nodeType: 'deliveryNode', mode: 'public_sector', data: { label: 'Send Email via Notify', channel: 'govuk_notify', veeDestinations: ['email'] } },
  { id: 'ps-delivery-notify-letter', label: 'GOV.UK Notify · Letter', category: 'delivery', subGroup: 'Citizen', iconKey: 'GOV.UK Notify', nodeType: 'deliveryNode', mode: 'public_sector', data: { label: 'Send Letter via Notify', channel: 'govuk_notify', veeDestinations: ['letter'] } },

  // Logic — the Policy Gate is the PS-specific "must / must not" guardrail
  { id: 'ps-logic-policy-gate', label: 'Policy Gate', category: 'logic', subGroup: 'Guardrails', iconKey: 'Conditions', nodeType: 'policyGateNode', mode: 'public_sector', data: { label: 'Policy Gate', policyId: '', policyName: 'Select a policy' }, description: 'Enforce a statutory duty, data policy or safeguarding rule' },

  // Payment — a dedicated category (not grouped under Delivery) so councils
  // can pick the payment provider they actually hold a merchant account
  // with. GOV.UK Pay (Phase 10) is the only one with a real star-executor
  // handler today (govuk-pay-create-payment/govuk-pay-webhook); the rest
  // are common UK public-sector payment providers surfaced in the palette
  // ahead of their own connectors, same precedent as many dataSourceNode
  // entries that exist before a real backend branch is wired for them.
  { id: 'ps-payment-govuk-pay', label: 'Take Payment (GOV.UK Pay)', category: 'payment', subGroup: 'Provider', iconKey: 'GOV.UK Pay', nodeType: 'paymentNode', mode: 'public_sector', data: { label: 'Take payment', provider: 'govuk_pay', amountPence: 0, description: 'Payment', notifyChannel: 'sms', notifyTemplateId: '' }, description: 'Create a real GOV.UK Pay payment and wait for the outcome' },
  { id: 'ps-payment-adelante', label: 'Take Payment (Adelante)', category: 'payment', subGroup: 'Provider', iconKey: 'Adelante', nodeType: 'paymentNode', mode: 'public_sector', data: { label: 'Take payment', provider: 'adelante', amountPence: 0, description: 'Payment', notifyChannel: 'sms', notifyTemplateId: '' }, description: 'Take a payment via Adelante SmartPay' },
  { id: 'ps-payment-civica-pay', label: 'Take Payment (Civica Pay)', category: 'payment', subGroup: 'Provider', iconKey: 'Civica Pay', nodeType: 'paymentNode', mode: 'public_sector', data: { label: 'Take payment', provider: 'civica_pay', amountPence: 0, description: 'Payment', notifyChannel: 'sms', notifyTemplateId: '' }, description: 'Take a payment via Civica Pay' },
  { id: 'ps-payment-pay360', label: 'Take Payment (Pay360)', category: 'payment', subGroup: 'Provider', iconKey: 'Pay360', nodeType: 'paymentNode', mode: 'public_sector', data: { label: 'Take payment', provider: 'pay360', amountPence: 0, description: 'Payment', notifyChannel: 'sms', notifyTemplateId: '' }, description: 'Take a payment via Pay360' },

  // Conversation node family (PRD 5) — the citizen-facing synchronous front
  // door. `mode: 'public_sector'` gates these to Public Sector mode.
  { id: 'ps-conv-trigger', label: 'Resident Message', category: 'conversation', iconKey: 'ConversationTrigger', nodeType: 'conversationTriggerNode', mode: 'public_sector', data: { label: 'Resident message', channel: 'web_chat', actor: 'Resident' }, description: 'A resident starts a conversation on any channel' },
  { id: 'ps-conv-router', label: 'Intent Router', category: 'conversation', iconKey: 'IntentRouter', nodeType: 'intentRouterNode', mode: 'public_sector', data: { label: 'Route conversation', serviceArea: 'Housing', confidenceThreshold: 0.82, candidateProcedures: [] }, description: 'Classify intent and retrieve a candidate procedure' },
  { id: 'ps-conv-capture', label: 'Capture / Clarify', category: 'conversation', iconKey: 'CaptureClarify', nodeType: 'captureClarifyNode', mode: 'public_sector', data: { label: 'Collect details', procedureId: 'proc-damp-mould' }, description: 'Collect required information, consent and evidence' },
  { id: 'ps-conv-invoke', label: 'Procedure Invocation', category: 'conversation', iconKey: 'ProcedureInvocation', nodeType: 'procedureInvocationNode', mode: 'public_sector', data: { label: 'Start governed procedure', procedureId: 'proc-damp-mould' }, description: 'Hand off from conversation to the governed DAG' },
  { id: 'ps-conv-handback', label: 'Conversation Handback', category: 'conversation', iconKey: 'ConversationHandback', nodeType: 'conversationHandbackNode', mode: 'public_sector', data: { label: 'Ask resident mid-flow', handbackType: 'Evidence request', recipient: 'Resident' }, description: 'Pause the DAG and ask the resident or staff for information' },
  { id: 'ps-conv-response', label: 'Conversation Response', category: 'conversation', iconKey: 'ConversationResponse', nodeType: 'conversationResponseNode', mode: 'public_sector', data: { label: 'Reply to resident', tone: 'Plain English', grounded: true }, description: 'A grounded, plain-English reply from approved knowledge' },
  { id: 'ps-conv-escalation', label: 'Conversation Escalation', category: 'conversation', iconKey: 'ConversationEscalation', nodeType: 'conversationEscalationNode', mode: 'public_sector', data: { label: 'Transfer to a human', destination: 'Damp & mould specialist queue', slaTarget: '2 hours' }, description: 'Transfer responsibility for a live case to a human or team' },

  // Triggers — citizen-facing intake channels
  { id: 'ps-trigger-webform', label: 'Citizen Web Form', category: 'triggers', iconKey: 'Trigger', nodeType: 'triggerNode', mode: 'public_sector', data: { triggerType: 'event', label: 'Citizen web form submitted', sublabel: 'citizen_form' }, description: 'A citizen submits an online service form' },
  { id: 'ps-trigger-ivr', label: 'Phone / IVR', category: 'triggers', iconKey: 'Trigger', nodeType: 'triggerNode', mode: 'public_sector', data: { triggerType: 'event', label: 'Citizen phone / IVR', sublabel: 'ivr' } },
  { id: 'ps-trigger-letter', label: 'Scanned Letter', category: 'triggers', iconKey: 'Trigger', nodeType: 'triggerNode', mode: 'public_sector', data: { triggerType: 'event', label: 'Scanned inbound letter', sublabel: 'letter_scan' } },
];

/** Get all unique sub-groups for a category */
export function getSubGroups(category: NodeCategory): string[] {
  const groups = new Set<string>();
  for (const entry of NODE_LIBRARY) {
    if (entry.category === category && entry.subGroup) groups.add(entry.subGroup);
  }
  return Array.from(groups);
}

/** Compact JSON payload for the edge function schema registry (< 4 KB) */
export function getNodeRegistryPayload() {
  return NODE_LIBRARY.map(e => ({
    id: e.id,
    label: e.label,
    category: e.category,
    subGroup: e.subGroup || null,
    nodeType: e.nodeType,
    dataKeys: Object.keys(e.data),
  }));
}

/** Filter library by search term across label, category, subGroup */
export function searchNodes(query: string): NodeLibraryEntry[] {
  if (!query.trim()) return [];
  const lower = query.toLowerCase();
  return NODE_LIBRARY.filter(
    (e) =>
      e.label.toLowerCase().includes(lower) ||
      e.category.toLowerCase().includes(lower) ||
      (e.subGroup?.toLowerCase().includes(lower) ?? false) ||
      (e.description?.toLowerCase().includes(lower) ?? false)
  );
}
