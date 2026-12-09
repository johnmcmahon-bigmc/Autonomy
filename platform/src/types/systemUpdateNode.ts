/**
 * Data model and configuration for the System Update Node
 * (the "Act Layer" — POST/PATCH operations across the GTM stack)
 */

import type { Segment } from './thinkNode';
import type { AutonomyCreateCaseConfig } from '@/lib/autonomyCaseNode';
import { VEE_OBJECTS, VEE_OBJECT_KEYS, type VeeObjectKey } from '@/lib/veeObjects';

export interface SystemUpdateNodeData {
  label: string;
  channel: string;                    // e.g. 'hubspot' | 'notion' | 'linear' | 'vee' | …
  nodeSubType?: 'update' | 'strategy'; // 'strategy' = Vee internal updates
  primaryObject: string;              // e.g. 'deal', 'page', 'issue'
  logicalAction: string;              // e.g. 'append_note', 'update_property'
  actionBriefSegments: Segment[];     // pill-editor segments (reuses ThinkNode types)
  actionBrief?: string;               // serialised plain-text version (for display)
  placement?: 'append' | 'prepend' | 'overwrite'; // doc-based systems only
  dryRun: boolean;
  /** CX-Feedback only: which survey to trigger. Populated when channel === 'cx_feedback'. */
  surveyId?: string;
  surveyName?: string;
  intentContract?: string;            // computed and cached on save
  title?: string;                     // Notion create_page: custom page title (supports {{token}} syntax)
  titleSegments?: Segment[];          // Notion create_page: pill-editor segments for the title (QA round 11)
  parentId?: string;                  // Notion create_page: parent page ID for nesting
  // ── Vee-only: GTM HQ write config (channel === 'vee') ──────────────────────
  veeWriteConfig?: {
    recordSelector?:
      | { kind: 'singleton' }
      | { kind: 'by_id'; id: string }
      | { kind: 'by_field'; field: string; value: string }
      | { kind: 'token'; token: string };
    writeMode?: 'suggest' | 'draft_version' | 'patch_active';
    fieldPatches?: Record<string, unknown>;
    validateBeforeCommit?: boolean;
  };
  /** Autonomy first-party connector: typed CreateCase mapping. Case types are loaded at runtime per service area. */
  autonomyCaseConfig?: AutonomyCreateCaseConfig;
}

// ── System configuration ─────────────────────────────────────────────────────

export interface ObjectOption {
  id: string;
  label: string;
  description?: string;
}

export interface ActionOption {
  id: string;
  label: string;
  description?: string;
}

export interface SystemConfig {
  displayName: string;
  objects: ObjectOption[];
  actions: ActionOption[];
  /** true for document-based systems that support Append/Prepend/Overwrite */
  hasPlacement: boolean;
}

export const SYSTEM_CONFIGS: Record<string, SystemConfig> = {

  cx_feedback: {
    displayName: 'CX-Feedback',
    objects: [
      { id: 'survey',  label: 'Survey',  description: 'A CX-Feedback survey definition' },
      { id: 'contact', label: 'Contact', description: 'A CX-Feedback survey recipient' },
    ],
    actions: [
      { id: 'trigger_survey',      label: 'Trigger Survey',     description: 'Send a survey invite to a contact via CX-Feedback' },
      { id: 'log_response',        label: 'Log Response',       description: 'Attach a response event to a CX-Feedback survey' },
    ],
    hasPlacement: false,
  },


  // ── Sales & Marketing ────────────────────────────────────────────────────
  hubspot: {
    displayName: 'HubSpot',
    objects: [
      { id: 'deal',    label: 'Deal',    description: 'Active or closed deal record' },
      { id: 'contact', label: 'Contact', description: 'Contact associated with the deal' },
      { id: 'company', label: 'Company', description: 'Company linked to the deal' },
    ],
    actions: [
      { id: 'append_note',      label: 'Append to Notes Timeline', description: 'Add a note to the record timeline' },
      { id: 'update_property',  label: 'Update Property',          description: 'Set a specific field value' },
      { id: 'create_task',      label: 'Create Task',              description: 'Create a follow-up task on the record' },
    ],
    hasPlacement: false,
  },

  apollo: {
    displayName: 'Apollo',
    objects: [
      { id: 'contact',  label: 'Contact',  description: 'Apollo contact record' },
      { id: 'sequence', label: 'Sequence', description: 'Apollo emailer campaign' },
    ],
    actions: [
      { id: 'add_to_sequence', label: 'Add to Sequence', description: 'Enrol contacts in an Apollo sequence (real outbound — defaults to dry run)' },
      { id: 'update_contact',  label: 'Update Contact',  description: 'Update fields or custom fields on an Apollo contact' },
    ],
    hasPlacement: false,
  },

  lightfield: {
    displayName: 'Lightfield',
    objects: [
      { id: 'opportunity',    label: 'Opportunity',    description: 'A deal in a Lightfield pipeline' },
      { id: 'account',        label: 'Account',        description: 'A company record' },
      { id: 'contact',        label: 'Contact',        description: 'A contact linked to an account or opportunity' },
      { id: 'meeting',        label: 'Meeting',        description: 'A meeting record with transcript and intelligence' },
      { id: 'task',           label: 'Task',           description: 'A task on a Lightfield record' },
      { id: 'note',           label: 'Note',           description: 'A free-text note on a Lightfield record' },
      { id: 'workflow',       label: 'Workflow',       description: 'A Lightfield workflow run' },
      { id: 'knowledge_file', label: 'Knowledge File', description: 'A document in a Lightfield knowledge area' },
    ],
    actions: [
      { id: 'append_note',       label: 'Append AI summary',     description: 'Append a generated call summary, battlecard, executive briefing or risk analysis to the record timeline' },
      { id: 'update_property',   label: 'Update property',       description: 'Modify a field on the record (stage, forecast, owner, persona, etc.)' },
      { id: 'update_stage',      label: 'Update stage / risk',   description: 'Move opportunity to a new stage or set a risk flag with a justification' },
      { id: 'create_task',       label: 'Create task',           description: 'Generate a follow-up, renewal, enablement or escalation task' },
      { id: 'trigger_workflow',  label: 'Trigger workflow',      description: 'Launch a Lightfield workflow with the given payload' },
      { id: 'upload_knowledge',  label: 'Upload knowledge',      description: 'Push a generated asset (battlecard, persona, brief) into a Lightfield knowledge area' },
      { id: 'associate_records', label: 'Associate records',     description: 'Link entities together (e.g. attach a meeting to an opportunity)' },
    ],
    hasPlacement: false,
  },

  pipedrive: {
    displayName: 'Pipedrive',
    objects: [
      { id: 'deal',         label: 'Deal',         description: 'A deal in a Pipedrive pipeline' },
      { id: 'person',       label: 'Person',       description: 'A contact person linked to a deal' },
      { id: 'organization', label: 'Organization', description: 'A company/organization record' },
      { id: 'lead',         label: 'Lead',         description: 'An unqualified lead record' },
      { id: 'activity',     label: 'Activity',     description: 'A task, call, meeting or email activity' },
      { id: 'note',         label: 'Note',         description: 'A free-text note on a record' },
    ],
    actions: [
      { id: 'create_deal',       label: 'Create Deal',        description: 'Open a new deal in a pipeline' },
      { id: 'update_deal',       label: 'Update Deal',        description: 'Update fields on an existing deal' },
      { id: 'update_deal_stage', label: 'Move Deal Stage',    description: 'Advance or regress a deal to a new stage' },
      { id: 'create_note',       label: 'Create Note',        description: 'Add a note to a deal, person or org' },
      { id: 'update_note',       label: 'Update Note',        description: 'Edit an existing note' },
      { id: 'create_activity',   label: 'Create Activity',    description: 'Schedule a call, meeting or task' },
      { id: 'update_activity',   label: 'Update Activity',    description: 'Mark done or update an activity' },
      { id: 'create_person',     label: 'Create Person',      description: 'Add a new contact person' },
      { id: 'update_person',     label: 'Update Person',      description: 'Update fields on a person' },
      { id: 'create_organization', label: 'Create Organization', description: 'Add a new organization' },
      { id: 'update_organization', label: 'Update Organization', description: 'Update fields on an organization' },
      { id: 'create_lead',       label: 'Create Lead',        description: 'Add a new lead to the Leads Inbox' },
      { id: 'update_lead',       label: 'Update Lead',        description: 'Update fields on a lead' },
    ],
    hasPlacement: false,
  },

  clay: {
    displayName: 'Clay',
    objects: [
      { id: 'row',       label: 'Row',       description: 'A specific row in a Clay table' },
      { id: 'workspace', label: 'Workspace', description: 'Trigger a workspace action' },
    ],
    actions: [
      { id: 'push_data',       label: 'Push Enriched Data', description: 'Write data to a Clay row' },
      { id: 'trigger_action',  label: 'Trigger Action',     description: 'Trigger a workspace automation' },
    ],
    hasPlacement: false,
  },

  salesforce: {
    displayName: 'Salesforce',
    objects: [
      { id: 'opportunity', label: 'Opportunity', description: 'Sales opportunity record' },
      { id: 'contact',     label: 'Contact',     description: 'Contact person record' },
      { id: 'account',     label: 'Account',     description: 'Company/Account record' },
    ],
    actions: [
      { id: 'update_field', label: 'Update Field',  description: 'Set a field value on the record' },
      { id: 'add_note',     label: 'Add Activity',  description: 'Log an activity or note' },
      { id: 'create_task',  label: 'Create Task',   description: 'Add a follow-up task' },
    ],
    hasPlacement: false,
  },

  // ── Product & Engineering ─────────────────────────────────────────────────
  notion: {
    displayName: 'Notion',
    objects: [
      { id: 'page',     label: 'Page',     description: 'An existing Notion page' },
      { id: 'database', label: 'Database', description: 'A row in a Notion database' },
    ],
    actions: [
      { id: 'append',      label: 'Append',    description: 'Add content to the bottom (default)' },
      { id: 'prepend',     label: 'Prepend',   description: 'Insert content at the top' },
      { id: 'overwrite',   label: 'Overwrite', description: 'Replace all existing content' },
      { id: 'create_page', label: 'New Page',  description: 'Create a new page in a database' },
    ],
    hasPlacement: true,
  },

  linear: {
    displayName: 'Linear',
    objects: [
      { id: 'issue',   label: 'Issue',   description: 'A Linear issue or ticket' },
      { id: 'project', label: 'Project', description: 'A Linear project' },
    ],
    actions: [
      { id: 'create_issue',    label: 'Create Issue',      description: 'Open a new issue in a team' },
      { id: 'post_comment',    label: 'Post Comment',      description: 'Add a comment to an existing issue' },
      { id: 'update_status',   label: 'Update Status',     description: 'Change the issue status (e.g. In Progress → Done)' },
    ],
    hasPlacement: false,
  },

  jira: {
    displayName: 'Jira',
    objects: [
      { id: 'ticket', label: 'Ticket', description: 'A Jira issue or ticket' },
      { id: 'epic',   label: 'Epic',   description: 'A parent epic' },
    ],
    actions: [
      { id: 'create_ticket',   label: 'Create Ticket',      description: 'Open a new Jira issue' },
      { id: 'log_work',        label: 'Log Work',           description: 'Add a work-log entry' },
      { id: 'append_comment',  label: 'Append Comment',     description: 'Add an internal comment with asset URLs' },
    ],
    hasPlacement: false,
  },

  azure_devops: {
    displayName: 'Azure DevOps',
    objects: [
      { id: 'work_item', label: 'Work Item', description: 'An Azure DevOps work item' },
    ],
    actions: [
      { id: 'update_description', label: 'Update Description', description: 'Replace or append to the Description field' },
      { id: 'add_discussion',     label: 'Add to Discussion',  description: 'Post a comment to the Discussion thread' },
    ],
    hasPlacement: false,
  },

  productboard: {
    displayName: 'Productboard',
    objects: [
      { id: 'insight',    label: 'Insight',    description: 'A customer insight note' },
      { id: 'feature',    label: 'Feature',    description: 'A feature record' },
      { id: 'initiative', label: 'Initiative', description: 'A strategic initiative' },
    ],
    actions: [
      { id: 'create_insight',    label: 'Create Customer Insight', description: 'Log a new insight (note) linked to a feature' },
      { id: 'update_feature',    label: 'Update Feature',          description: 'Patch status, tags, or description on a feature' },
      { id: 'create_feature',    label: 'Create Feature',          description: 'Create a new feature from upstream analysis' },
      { id: 'create_initiative', label: 'Create Initiative',       description: 'Create a strategic initiative from identified gaps' },
    ],
    hasPlacement: false,
  },

  prodpad: {
    displayName: 'ProdPad',
    objects: [
      { id: 'idea',     label: 'Idea',     description: 'A product idea' },
      { id: 'feedback', label: 'Feedback', description: 'Customer feedback entry' },
    ],
    actions: [
      { id: 'record_feedback', label: 'Record Feedback', description: 'Add new feedback or a note to an idea' },
      { id: 'update_idea',     label: 'Update Idea',     description: 'Inject GTM context into an existing idea' },
    ],
    hasPlacement: false,
  },

  // ── Support, Success & Communications ────────────────────────────────────
  zendesk: {
    displayName: 'Zendesk',
    objects: [
      { id: 'ticket', label: 'Ticket', description: 'A support ticket' },
      { id: 'user',   label: 'User',   description: 'A customer user profile' },
    ],
    actions: [
      { id: 'add_internal_note',    label: 'Add Internal Note',    description: 'Post an internal note not visible to the customer' },
      { id: 'update_ticket_status', label: 'Update Ticket Status', description: 'Set status or priority based on AI analysis' },
    ],
    hasPlacement: false,
  },

  intercom: {
    displayName: 'Intercom',
    objects: [
      { id: 'conversation', label: 'Conversation', description: 'An active or recent conversation' },
      { id: 'lead',         label: 'Lead',         description: 'A lead or prospect contact' },
    ],
    actions: [
      { id: 'add_note',        label: 'Add Internal Note',    description: 'Add an internal note to a conversation' },
      { id: 'update_attribute', label: 'Update Lead Attribute', description: 'Set a custom attribute on a lead' },
    ],
    hasPlacement: false,
  },

  outlook_calendar: {
    displayName: 'Outlook Calendar',
    objects: [
      { id: 'event', label: 'Event', description: 'A calendar event' },
      { id: 'email', label: 'Email', description: 'An email message' },
    ],
    actions: [
      { id: 'create_event',        label: 'Create Calendar Event',   description: 'Schedule a new meeting or event' },
      { id: 'update_description',  label: 'Update Event Description', description: 'Append briefing content to the event body' },
    ],
    hasPlacement: false,
  },

  google_calendar: {
    displayName: 'Google Workspace',
    objects: [
      { id: 'event', label: 'Event', description: 'A Google Calendar event' },
    ],
    actions: [
      { id: 'create_event',       label: 'Create Calendar Event',    description: 'Schedule a new meeting' },
      { id: 'update_description', label: 'Update Event Description', description: 'Append briefing content to the event body' },
    ],
    hasPlacement: false,
  },

  stripe: {
    displayName: 'Stripe',
    objects: [
      { id: 'customer',     label: 'Customer',     description: 'A Stripe customer record' },
      { id: 'subscription', label: 'Subscription', description: 'A customer subscription' },
    ],
    actions: [
      { id: 'update_metadata', label: 'Update Metadata', description: 'Write key-value metadata to a Stripe object' },
      { id: 'add_note',        label: 'Add Note',        description: 'Append a note to the customer record' },
    ],
    hasPlacement: false,
  },

  // ── Autonomy first-party case management ─────────────────────────────────
  // Stable object/action names live here; service-specific case types and their
  // fields are always loaded from the database by service area.
  autonomy_cases: {
    displayName: 'Autonomy',
    objects: [
      { id: 'Case', label: 'Case', description: 'A durable typed service case' },
    ],
    actions: [
      { id: 'CreateCase', label: 'Create case', description: 'Create a case using a published service-scoped case type' },
      { id: 'UpdateCaseProperties', label: 'Update properties', description: 'Update typed properties on an existing case' },
      { id: 'TransitionCase', label: 'Change status', description: 'Apply a permitted case-type transition' },
      { id: 'AssignCase', label: 'Assign case', description: 'Assign a case to a user or team' },
      { id: 'AddCaseNote', label: 'Add note', description: 'Append an immutable case note' },
      { id: 'AttachEvidence', label: 'Attach evidence', description: 'Link governed evidence to a case' },
    ],
    hasPlacement: false,
  },

  // ── Vee Internal ──────────────────────────────────────────────────────────
  // Objects are derived from the canonical VEE_OBJECTS registry below the
  // SYSTEM_CONFIGS literal — see the post-processing block. Writable artefacts
  // only (market_overview is read-only and surfaces only in the Data Source).
  vee: {
    displayName: 'Vee',
    objects: [], // populated immediately after this object literal
    actions: [
      { id: 'update',       label: 'Update',           description: 'Modify with new intelligence or data' },
      { id: 'create',       label: 'Create',           description: 'Initialise a new record' },
      { id: 'add_asset',    label: 'Add Asset',        description: 'File a generated asset URL into a folder' },
      { id: 'append_info',  label: 'Append Info',      description: 'Add new data points or kill points' },
    ],
    hasPlacement: false,
  },

  // ── UK Public Sector line-of-business apps (Demo mode) ────────────────────
  // Grouped conceptually into: Housing, Revenues & Benefits, Waste, Planning,
  // Environmental Health. Objects/actions are illustrative — sufficient for
  // canvas storytelling, not for real API calls.

  // Housing
  nec_housing: {
    displayName: 'NEC Housing',
    objects: [
      { id: 'tenancy',    label: 'Tenancy' },
      { id: 'property',   label: 'Property' },
      { id: 'work_order', label: 'Work order' },
      { id: 'arrears',    label: 'Arrears case' },
    ],
    actions: [
      { id: 'create', label: 'Create record' },
      { id: 'update', label: 'Update record' },
      { id: 'append_note', label: 'Append case note' },
    ],
    hasPlacement: false,
  },
  aareon_qlx: {
    displayName: 'Aareon QL',
    objects: [
      { id: 'tenancy', label: 'Tenancy' },
      { id: 'repair',  label: 'Repair' },
    ],
    actions: [
      { id: 'raise_repair', label: 'Raise repair' },
      { id: 'update',       label: 'Update record' },
    ],
    hasPlacement: false,
  },
  civica_cx_housing: {
    displayName: 'Civica Cx Housing',
    objects: [
      { id: 'tenancy',    label: 'Tenancy' },
      { id: 'work_order', label: 'Work order' },
    ],
    actions: [
      { id: 'create', label: 'Create' },
      { id: 'update', label: 'Update' },
    ],
    hasPlacement: false,
  },
  mri_housing: {
    displayName: 'MRI Housing (Orchard)',
    objects: [
      { id: 'tenancy',    label: 'Tenancy' },
      { id: 'work_order', label: 'Work order' },
    ],
    actions: [
      { id: 'create', label: 'Create' },
      { id: 'update', label: 'Update' },
    ],
    hasPlacement: false,
  },

  // Revenues & Benefits
  capita_academy: {
    displayName: 'Capita Academy (Revs & Bens)',
    objects: [
      { id: 'claim',        label: 'Claim' },
      { id: 'household',    label: 'Household' },
      { id: 'council_tax',  label: 'Council Tax account' },
    ],
    actions: [
      { id: 'create', label: 'Create' },
      { id: 'update', label: 'Update / recalculate' },
      { id: 'append_note', label: 'Append case note' },
    ],
    hasPlacement: false,
  },
  northgate_revs_bens: {
    displayName: 'NEC Revenues & Benefits',
    objects: [
      { id: 'claim',       label: 'Claim' },
      { id: 'council_tax', label: 'Council Tax account' },
    ],
    actions: [
      { id: 'create', label: 'Create' },
      { id: 'update', label: 'Update' },
    ],
    hasPlacement: false,
  },
  civica_revs_bens: {
    displayName: 'Civica Revenues & Benefits',
    objects: [
      { id: 'claim',       label: 'Claim' },
      { id: 'council_tax', label: 'Council Tax account' },
    ],
    actions: [
      { id: 'create', label: 'Create' },
      { id: 'update', label: 'Update' },
    ],
    hasPlacement: false,
  },

  // Waste
  bartec_collective: {
    displayName: 'Bartec Collective',
    objects: [
      { id: 'collection_round', label: 'Collection round' },
      { id: 'missed_collection', label: 'Missed collection' },
      { id: 'bulky_booking',    label: 'Bulky booking' },
    ],
    actions: [
      { id: 'create', label: 'Log' },
      { id: 'update', label: 'Update' },
    ],
    hasPlacement: false,
  },
  whitespace_waste: {
    displayName: 'Whitespace Waste',
    objects: [
      { id: 'missed_collection', label: 'Missed collection' },
      { id: 'bin_replacement',   label: 'Bin replacement' },
    ],
    actions: [
      { id: 'create', label: 'Log' },
      { id: 'update', label: 'Update' },
    ],
    hasPlacement: false,
  },

  // Planning
  idox_uniform: {
    displayName: 'Idox Uniform',
    objects: [
      { id: 'application', label: 'Planning application' },
      { id: 'site',        label: 'Site' },
      { id: 'consultation', label: 'Consultation' },
    ],
    actions: [
      { id: 'create', label: 'Register' },
      { id: 'update', label: 'Update' },
      { id: 'append_note', label: 'Append officer note' },
    ],
    hasPlacement: false,
  },
  arcus_planning: {
    displayName: 'Arcus Planning',
    objects: [
      { id: 'application', label: 'Planning application' },
    ],
    actions: [
      { id: 'create', label: 'Register' },
      { id: 'update', label: 'Update' },
    ],
    hasPlacement: false,
  },

  // Environmental Health
  civica_apps_eh: {
    displayName: 'Civica APP (Env Health)',
    objects: [
      { id: 'inspection', label: 'Inspection' },
      { id: 'complaint',  label: 'Complaint' },
      { id: 'premises',   label: 'Premises' },
    ],
    actions: [
      { id: 'create', label: 'Log' },
      { id: 'update', label: 'Update' },
    ],
    hasPlacement: false,
  },
  idox_public_protection: {
    displayName: 'Idox Public Protection',
    objects: [
      { id: 'inspection', label: 'Inspection' },
      { id: 'complaint',  label: 'Complaint' },
    ],
    actions: [
      { id: 'create', label: 'Log' },
      { id: 'update', label: 'Update' },
    ],
    hasPlacement: false,
  },
};

/**
 * Public Sector grouping used by the System Update picker in Public Sector
 * mode. Each entry maps a category label to the SYSTEM_CONFIGS keys that
 * belong to it. Purely presentational — no runtime effect.
 */
export const PUBLIC_SECTOR_SYSTEM_GROUPS: { category: string; systems: string[] }[] = [
  { category: 'Housing',             systems: ['nec_housing', 'aareon_qlx', 'civica_cx_housing', 'mri_housing'] },
  { category: 'Revenues & Benefits', systems: ['capita_academy', 'northgate_revs_bens', 'civica_revs_bens'] },
  { category: 'Waste',               systems: ['bartec_collective', 'whitespace_waste'] },
  { category: 'Planning',            systems: ['idox_uniform', 'arcus_planning'] },
  { category: 'Environmental Health', systems: ['civica_apps_eh', 'idox_public_protection'] },
];

// ── Derive Vee objects from VEE_OBJECTS (single source of truth) ────────────
// Only writable artefacts are surfaced in the Strategy Update picker.
SYSTEM_CONFIGS.vee.objects = VEE_OBJECT_KEYS
  .filter((k) => VEE_OBJECTS[k].write.shape !== 'read_only')
  .map<ObjectOption>((k) => ({
    id: k,
    label: VEE_OBJECTS[k].label,
    description: VEE_OBJECTS[k].description,
  }));

// ── Intent Contract templates ────────────────────────────────────────────────

/**
 * Templates use {{object}} and {{brief}} as placeholders.
 * buildIntentContract() substitutes them at render time.
 */
export const INTENT_TEMPLATES: Record<string, Record<string, string>> = {
  hubspot: {
    append_note:     'In HubSpot, I will locate the {{object}} associated with the current context and append a note to its timeline containing {{brief}}.',
    update_property: 'In HubSpot, I will find the {{object}} and update its property with the value derived from {{brief}}.',
    create_task:     'In HubSpot, I will create a new follow-up Task linked to the {{object}} with the details: {{brief}}.',
  },
  apollo: {
    add_to_sequence: 'In Apollo, I will enrol the matched {{object}} into the selected Apollo sequence using: {{brief}}.',
    update_contact:  'In Apollo, I will update the {{object}} record (fields or custom fields) with: {{brief}}.',
  },
  lightfield: {
    append_note:       'In Lightfield, I will append an AI summary to the {{object}} timeline containing: {{brief}}.',
    update_property:   'In Lightfield, I will update a property on the {{object}} with the value derived from {{brief}}.',
    update_stage:      'In Lightfield, I will move the {{object}} to a new stage and record a risk flag based on: {{brief}}.',
    create_task:       'In Lightfield, I will create a follow-up task on the {{object}} with the details: {{brief}}.',
    trigger_workflow:  'In Lightfield, I will trigger a workflow on the {{object}} with the payload from: {{brief}}.',
    upload_knowledge:  'In Lightfield, I will upload a generated asset into the {{object}} knowledge area derived from: {{brief}}.',
    associate_records: 'In Lightfield, I will associate the {{object}} with related records identified in: {{brief}}.',
  },
  pipedrive: {
    create_deal:         'In Pipedrive, I will create a new {{object}} using the details from {{brief}}.',
    update_deal:         'In Pipedrive, I will update the {{object}} fields based on {{brief}}.',
    update_deal_stage:   'In Pipedrive, I will move the {{object}} to the stage indicated by {{brief}}.',
    create_note:         'In Pipedrive, I will add a note to the {{object}} with the content: {{brief}}.',
    update_note:         'In Pipedrive, I will edit the existing note on the {{object}} with: {{brief}}.',
    create_activity:     'In Pipedrive, I will schedule a new {{object}} with the details: {{brief}}.',
    update_activity:     'In Pipedrive, I will update the {{object}} (mark done or edit) based on: {{brief}}.',
    create_person:       'In Pipedrive, I will create a new {{object}} using: {{brief}}.',
    update_person:       'In Pipedrive, I will update the {{object}} fields from: {{brief}}.',
    create_organization: 'In Pipedrive, I will create a new {{object}} record using: {{brief}}.',
    update_organization: 'In Pipedrive, I will update the {{object}} fields from: {{brief}}.',
    create_lead:         'In Pipedrive, I will create a new {{object}} in the Leads Inbox using: {{brief}}.',
    update_lead:         'In Pipedrive, I will update the {{object}} fields from: {{brief}}.',
  },
  clay: {
    push_data:      'In Clay, I will locate the matching {{object}} and push the enriched data from {{brief}}.',
    trigger_action: 'In Clay, I will trigger the {{object}} action using {{brief}} as the input payload.',
  },
  salesforce: {
    update_field: 'In Salesforce, I will update the {{object}} field with the value from {{brief}}.',
    add_note:     'In Salesforce, I will log an activity on the {{object}} with the content: {{brief}}.',
    create_task:  'In Salesforce, I will create a follow-up Task on the {{object}}: {{brief}}.',
  },
  notion: {
    append:      'In Notion, I will locate the {{object}} and append {{brief}} to the bottom of the page.',
    prepend:     'In Notion, I will locate the {{object}} and insert {{brief}} at the top of the page.',
    overwrite:   'In Notion, I will replace all existing content on {{object}} with {{brief}}.',
    create_page: 'In Notion, I will create a new {{object}} containing {{brief}}.',
  },
  linear: {
    create_issue:  'In Linear, I will open a new {{object}} with the content: {{brief}}.',
    post_comment:  'In Linear, I will add a comment to the {{object}} with the following: {{brief}}.',
    update_status: 'In Linear, I will update the status of the {{object}} based on: {{brief}}.',
  },
  jira: {
    create_ticket:  'In Jira, I will create a new {{object}} with the details: {{brief}}.',
    log_work:       'In Jira, I will log work on the {{object}}: {{brief}}.',
    append_comment: 'In Jira, I will append an internal comment to the {{object}} with asset links from: {{brief}}.',
  },
  azure_devops: {
    update_description: 'In Azure DevOps, I will update the Description field of the {{object}} with the technical summary from {{brief}}.',
    add_discussion:     'In Azure DevOps, I will post to the Discussion thread of the {{object}}: {{brief}}.',
  },
  productboard: {
    create_insight:    'In Productboard, I will create a new Customer Insight linked to the {{object}} with the content: {{brief}}.',
    update_feature:    'In Productboard, I will update the {{object}} with: {{brief}}.',
    create_feature:    'In Productboard, I will create a new {{object}} based on: {{brief}}.',
    create_initiative: 'In Productboard, I will create a new {{object}} from the identified gaps in: {{brief}}.',
  },
  prodpad: {
    record_feedback: 'In ProdPad, I will record new feedback on the {{object}}: {{brief}}.',
    update_idea:     'In ProdPad, I will update the {{object}} with GTM intelligence from: {{brief}}.',
  },
  zendesk: {
    add_internal_note:    'In Zendesk, I will add an internal note to the {{object}} (not visible to the customer): {{brief}}.',
    update_ticket_status: 'In Zendesk, I will update the status of the {{object}} based on the AI analysis: {{brief}}.',
  },
  intercom: {
    add_note:         'In Intercom, I will add an internal note to the {{object}} conversation: {{brief}}.',
    update_attribute: 'In Intercom, I will update an attribute on the {{object}} with: {{brief}}.',
  },
  outlook_calendar: {
    create_event:       'In Outlook Calendar, I will create a new {{object}} with the briefing: {{brief}}.',
    update_description: 'In Outlook Calendar, I will update the body of the {{object}} by appending: {{brief}}.',
  },
  google_calendar: {
    create_event:       'In Google Calendar, I will create a new {{object}} with the briefing: {{brief}}.',
    update_description: 'In Google Calendar, I will append {{brief}} to the description of the {{object}}.',
  },
  stripe: {
    update_metadata: 'In Stripe, I will write metadata to the {{object}} record derived from: {{brief}}.',
    add_note:        'In Stripe, I will append a note to the {{object}}: {{brief}}.',
  },
  autonomy_cases: {
    CreateCase: 'In Autonomy, I will create a typed case using the selected published case type and the configured field mappings.',
    UpdateCaseProperties: 'In Autonomy, I will update the selected case properties from mapped procedure data.',
    TransitionCase: 'In Autonomy, I will move the selected case through a permitted case-type transition.',
    AssignCase: 'In Autonomy, I will assign the selected case to the configured user or team.',
    AddCaseNote: 'In Autonomy, I will append an immutable note to the selected case.',
    AttachEvidence: 'In Autonomy, I will attach governed evidence produced by this procedure.',
  },
  vee: {
    update:      'In Vee, I will update the {{object}} with new intelligence from {{brief}}.',
    create:      'In Vee, I will create a new {{object}} using the data from {{brief}}.',
    add_asset:   'In Vee, I will file the asset URL from {{brief}} into the {{object}} for team access.',
    append_info: 'In Vee, I will append new information to the {{object}} based on {{brief}}.',
  },
};

const DEFAULT_INTENT_TEMPLATE =
  'I will update the {{object}} record with the content from the Action Brief: {{brief}}.';

/** Build the real-time Intent Contract sentence */
export function buildIntentContract(
  channel: string,
  primaryObject: string,
  logicalAction: string,
  briefText: string,
): string {
  const sysConfig = SYSTEM_CONFIGS[channel];
  const template =
    INTENT_TEMPLATES[channel]?.[logicalAction] ?? DEFAULT_INTENT_TEMPLATE;
  const objectLabel =
    sysConfig?.objects.find(o => o.id === primaryObject)?.label ?? primaryObject;
  const briefSnippet =
    briefText.trim().slice(0, 100) + (briefText.trim().length > 100 ? '…' : '');
  return template
    .replace(/\{\{object\}\}/g, objectLabel)
    .replace(/\{\{brief\}\}/g, briefSnippet || '[no brief yet]');
}

/** Default node data when a system update node is first placed */
export function defaultSystemUpdateData(channel: string): SystemUpdateNodeData {
  const cfg = SYSTEM_CONFIGS[channel];
  return {
    label:               cfg ? `Update ${cfg.displayName}` : 'System Update',
    channel,
    nodeSubType:         channel === 'vee' ? 'strategy' : 'update',
    primaryObject:       cfg?.objects[0]?.id ?? '',
    logicalAction:       cfg?.actions[0]?.id ?? '',
    actionBriefSegments: [],
    actionBrief:         '',
    placement:           'append',
    dryRun:              false,
  };
}
