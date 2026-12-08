/**
 * Integration Schema Registry
 *
 * Static mapping of (integration, object) → column descriptors.
 * Drives the "Extract Specific Data" checklist in the Data Formatter node.
 * Loaded instantly from memory — zero API calls at runtime.
 *
 * Schema data is derived from Supabase migration files and matches the
 * exact column names stored in the database tables.
 */

export type SchemaFieldType = 'text' | 'numeric' | 'date' | 'bool' | 'jsonb' | 'int' | 'text[]' | 'timestamptz';

export interface SchemaField {
  /** Database column name, e.g. "deal_name" */
  key: string;
  /** Human-friendly label, e.g. "Deal Name" */
  label: string;
  /** Data type — drives type icon in the checklist UI */
  type: SchemaFieldType;
  /** True for system fields (id, integration_id, created_at, updated_at, etc.) */
  isSystem?: boolean;
}

// ── Helper: generate label from snake_case key ────────────────────────────────

function autoLabel(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\bid\b/gi, 'ID')
    .replace(/\burl\b/gi, 'URL')
    .replace(/\butm\b/gi, 'UTM')
    .replace(/\barr\b/gi, 'ARR')
    .replace(/\bmrr\b/gi, 'MRR')
    .replace(/\bapi\b/gi, 'API')
    .replace(/\b\w/g, c => c.toUpperCase());
}

function f(key: string, type: SchemaFieldType, label?: string, isSystem?: boolean): SchemaField {
  return { key, label: label ?? autoLabel(key), type, ...(isSystem ? { isSystem: true } : {}) };
}

// ── System field generators ───────────────────────────────────────────────────

const sys = (key: string, type: SchemaFieldType = 'text'): SchemaField =>
  f(key, type, undefined, true);

const COMMON_SYSTEM = [
  sys('id', 'text'),
  sys('integration_id', 'text'),
  sys('created_at', 'timestamptz'),
  sys('updated_at', 'timestamptz'),
];

// ── HubSpot ───────────────────────────────────────────────────────────────────

const HUBSPOT_DEALS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('hubspot_id'),
  f('deal_name', 'text', 'Deal Name'),
  f('deal_stage', 'text', 'Deal Stage'),
  f('deal_stage_label', 'text', 'Deal Stage Label'),
  f('pipeline', 'text', 'Pipeline'),
  f('pipeline_label', 'text', 'Pipeline Label'),
  f('amount', 'numeric', 'Amount'),
  f('close_date', 'date', 'Close Date'),
  f('deal_owner', 'text', 'Deal Owner'),
  f('owner_name', 'text', 'Owner Name'),
  f('company_name', 'text', 'Company Name'),
  f('company_hubspot_id', 'text', 'Company HubSpot ID'),
  f('deal_type', 'text', 'Deal Type'),
  f('lead_source', 'text', 'Lead Source'),
  f('is_closed_lost', 'bool', 'Is Closed Lost'),
  f('is_closed_won', 'bool', 'Is Closed Won'),
  f('closed_lost_reason', 'text', 'Closed Lost Reason'),
  f('create_date', 'timestamptz', 'Create Date'),
  f('last_modified_date', 'timestamptz', 'Last Modified Date'),
  f('utm_source', 'text', 'UTM Source'),
  f('utm_medium', 'text', 'UTM Medium'),
  f('utm_campaign', 'text', 'UTM Campaign'),
  f('utm_term', 'text', 'UTM Term'),
  f('utm_content', 'text', 'UTM Content'),
  f('first_page_seen', 'text', 'First Page Seen'),
  f('original_referrer', 'text', 'Original Referrer'),
  f('properties', 'jsonb', 'Custom Properties'),
];

const HUBSPOT_CONTACTS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('hubspot_id'),
  f('email', 'text', 'Email'),
  f('first_name', 'text', 'First Name'),
  f('last_name', 'text', 'Last Name'),
  f('company', 'text', 'Company'),
  f('job_title', 'text', 'Job Title'),
  f('phone', 'text', 'Phone'),
  f('lifecycle_stage', 'text', 'Lifecycle Stage'),
  f('lead_status', 'text', 'Lead Status'),
  f('contact_owner', 'text', 'Contact Owner'),
  f('create_date', 'timestamptz', 'Create Date'),
  f('last_modified_date', 'timestamptz', 'Last Modified Date'),
  f('properties', 'jsonb', 'Custom Properties'),
];

const HUBSPOT_COMPANIES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('hubspot_id'),
  f('name', 'text', 'Company Name'),
  f('domain', 'text', 'Domain'),
  f('industry', 'text', 'Industry'),
  f('city', 'text', 'City'),
  f('state', 'text', 'State'),
  f('country', 'text', 'Country'),
  f('number_of_employees', 'int', 'Number of Employees'),
  f('annual_revenue', 'numeric', 'Annual Revenue'),
  f('website', 'text', 'Website'),
  f('phone', 'text', 'Phone'),
  f('company_owner', 'text', 'Company Owner'),
  f('owner_name', 'text', 'Owner Name'),
  f('create_date', 'timestamptz', 'Create Date'),
  f('last_modified_date', 'timestamptz', 'Last Modified Date'),
  f('properties', 'jsonb', 'Custom Properties'),
];

const HUBSPOT_TICKETS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('hubspot_id'),
  f('subject', 'text', 'Subject'),
  f('content', 'text', 'Content'),
  f('pipeline', 'text', 'Pipeline'),
  f('pipeline_stage', 'text', 'Pipeline Stage'),
  f('pipeline_label', 'text', 'Pipeline Label'),
  f('pipeline_stage_label', 'text', 'Pipeline Stage Label'),
  f('priority', 'text', 'Priority'),
  f('category', 'text', 'Category'),
  f('ticket_owner', 'text', 'Ticket Owner'),
  f('owner_name', 'text', 'Owner Name'),
  f('company_hubspot_id', 'text', 'Company HubSpot ID'),
  f('company_name', 'text', 'Company Name'),
  f('create_date', 'timestamptz', 'Create Date'),
  f('closed_date', 'timestamptz', 'Closed Date'),
  f('last_modified_date', 'timestamptz', 'Last Modified Date'),
  f('properties', 'jsonb', 'Custom Properties'),
];

const HUBSPOT_NOTES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('hubspot_id'),
  f('body', 'text', 'Body'),
  f('timestamp', 'timestamptz', 'Timestamp'),
  f('owner_id', 'text', 'Owner ID'),
  f('owner_name', 'text', 'Owner Name'),
  f('deal_hubspot_id', 'text', 'Deal HubSpot ID'),
  f('properties', 'jsonb', 'Custom Properties'),
];

const HUBSPOT_MEETINGS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('hubspot_id'),
  f('title', 'text', 'Title'),
  f('body', 'text', 'Body'),
  f('internal_notes', 'text', 'Internal Notes'),
  f('start_time', 'timestamptz', 'Start Time'),
  f('end_time', 'timestamptz', 'End Time'),
  f('deal_hubspot_id', 'text', 'Deal HubSpot ID'),
  f('properties', 'jsonb', 'Custom Properties'),
];

// ── Productboard ──────────────────────────────────────────────────────────────

const PB_FEATURES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('productboard_id'),
  f('name', 'text', 'Feature Name'),
  f('description', 'text', 'Description'),
  f('status', 'text', 'Status'),
  f('priority', 'int', 'Priority'),
  f('release_id', 'text', 'Release ID'),
  f('component_id', 'text', 'Component ID'),
  f('owner_email', 'text', 'Owner Email'),
  f('owner_name', 'text', 'Owner Name'),
  f('feature_type', 'text', 'Feature Type'),
  f('parent_feature_id', 'text', 'Parent Feature ID'),
  f('tags', 'jsonb', 'Tags'),
  f('custom_fields', 'jsonb', 'Custom Fields'),
  f('score', 'numeric', 'Score'),
  f('effort', 'text', 'Effort'),
  f('timeframe_start', 'date', 'Timeframe Start'),
  f('timeframe_end', 'date', 'Timeframe End'),
  f('url', 'text', 'URL'),
  f('productboard_created_at', 'timestamptz', 'PB Created At'),
  f('productboard_updated_at', 'timestamptz', 'PB Updated At'),
];

const PB_RELEASES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('productboard_id'),
  f('name', 'text', 'Release Name'),
  f('description', 'text', 'Description'),
  f('status', 'text', 'Status'),
  f('start_date', 'date', 'Start Date'),
  f('release_date', 'date', 'Release Date'),
  f('shipped_at', 'timestamptz', 'Shipped At'),
  f('url', 'text', 'URL'),
  f('productboard_created_at', 'timestamptz', 'PB Created At'),
  f('productboard_updated_at', 'timestamptz', 'PB Updated At'),
];

const PB_NOTES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('productboard_id'),
  f('title', 'text', 'Title'),
  f('content', 'text', 'Content'),
  f('source_origin', 'text', 'Source Origin'),
  f('tags', 'jsonb', 'Tags'),
  f('sentiment', 'text', 'Sentiment'),
  f('feature_id', 'text', 'Feature ID'),
  f('company_id', 'text', 'Company ID'),
  f('user_email', 'text', 'User Email'),
  f('url', 'text', 'URL'),
  f('productboard_created_at', 'timestamptz', 'PB Created At'),
  f('productboard_updated_at', 'timestamptz', 'PB Updated At'),
];

const PB_OBJECTIVES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('productboard_id'),
  f('name', 'text', 'Objective Name'),
  f('description', 'text', 'Description'),
  f('status', 'text', 'Status'),
  f('owner_email', 'text', 'Owner Email'),
  f('owner_name', 'text', 'Owner Name'),
  f('progress', 'numeric', 'Progress'),
  f('timeframe_start', 'date', 'Timeframe Start'),
  f('timeframe_end', 'date', 'Timeframe End'),
  f('parent_objective_id', 'text', 'Parent Objective ID'),
  f('url', 'text', 'URL'),
  f('productboard_created_at', 'timestamptz', 'PB Created At'),
  f('productboard_updated_at', 'timestamptz', 'PB Updated At'),
];

const PB_INITIATIVES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('productboard_id'),
  f('name', 'text', 'Initiative Name'),
  f('description', 'text', 'Description'),
  f('status', 'text', 'Status'),
  f('owner_email', 'text', 'Owner Email'),
  f('timeframe_start', 'date', 'Timeframe Start'),
  f('timeframe_end', 'date', 'Timeframe End'),
  f('timeframe_granularity', 'text', 'Timeframe Granularity'),
  f('objective_ids', 'jsonb', 'Objective IDs'),
  f('url', 'text', 'URL'),
  f('productboard_created_at', 'timestamptz', 'PB Created At'),
  f('productboard_updated_at', 'timestamptz', 'PB Updated At'),
];

const PB_COMPONENTS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('productboard_id'),
  f('name', 'text', 'Component Name'),
  f('description', 'text', 'Description'),
  f('parent_id', 'text', 'Parent ID'),
  f('hierarchy_level', 'int', 'Hierarchy Level'),
];

// ── Linear ────────────────────────────────────────────────────────────────────

const LINEAR_ISSUES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('linear_id'),
  f('number', 'int', 'Issue Number'),
  f('title', 'text', 'Title'),
  f('description', 'text', 'Description'),
  f('status', 'text', 'Status'),
  f('state_type', 'text', 'State Type'),
  f('priority', 'int', 'Priority'),
  f('estimate', 'numeric', 'Estimate'),
  f('team_id', 'text', 'Team ID'),
  f('project_id', 'text', 'Project ID'),
  f('release_id', 'text', 'Release ID'),
  f('cycle_id', 'text', 'Cycle ID'),
  f('due_date', 'date', 'Due Date'),
  f('assignee_name', 'text', 'Assignee Name'),
  f('assignee_email', 'text', 'Assignee Email'),
  f('creator_name', 'text', 'Creator Name'),
  f('labels', 'text[]', 'Labels'),
  f('url', 'text', 'URL'),
  f('linear_created_at', 'timestamptz', 'Linear Created At'),
  f('linear_updated_at', 'timestamptz', 'Linear Updated At'),
];

const LINEAR_PROJECTS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('linear_id'),
  f('name', 'text', 'Project Name'),
  f('description', 'text', 'Description'),
  f('status', 'text', 'Status'),
  f('start_date', 'date', 'Start Date'),
  f('target_date', 'date', 'Target Date'),
  f('completed_at', 'timestamptz', 'Completed At'),
  f('team_id', 'text', 'Team ID'),
];

const LINEAR_CYCLES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('linear_id'),
  f('name', 'text', 'Cycle Name'),
  f('description', 'text', 'Description'),
  f('status', 'text', 'Status'),
  f('start_date', 'date', 'Start Date'),
  f('target_date', 'date', 'Target Date'),
  f('released_at', 'timestamptz', 'Released At'),
  f('project_id', 'text', 'Project ID'),
  f('team_id', 'text', 'Team ID'),
  f('number', 'int', 'Cycle Number'),
  f('progress', 'numeric', 'Progress'),
];

const LINEAR_INITIATIVES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('linear_id'),
  f('name', 'text', 'Initiative Name'),
  f('description', 'text', 'Description'),
  f('status', 'text', 'Status'),
  f('target_date', 'date', 'Target Date'),
  f('completed_at', 'timestamptz', 'Completed At'),
  f('progress', 'numeric', 'Progress'),
  f('owner_name', 'text', 'Owner Name'),
];

// ── Canny ─────────────────────────────────────────────────────────────────────

const CANNY_BOARDS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('canny_id'),
  f('name', 'text', 'Board Name'),
  f('post_count', 'int', 'Post Count'),
  f('url', 'text', 'URL'),
];

const CANNY_POSTS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('canny_id'),
  f('board_id', 'text', 'Board ID'),
  f('title', 'text', 'Title'),
  f('details', 'text', 'Details'),
  f('status', 'text', 'Status'),
  f('score', 'int', 'Score'),
  f('comment_count', 'int', 'Comment Count'),
  f('author_name', 'text', 'Author Name'),
  f('url', 'text', 'URL'),
  f('canny_created_at', 'timestamptz', 'Canny Created At'),
];

// ── Apollo ────────────────────────────────────────────────────────────────────

const APOLLO_CONTACTS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('apollo_id'),
  f('first_name', 'text', 'First Name'),
  f('last_name', 'text', 'Last Name'),
  f('name', 'text', 'Full Name'),
  f('email', 'text', 'Email'),
  f('email_status', 'text', 'Email Status'),
  f('title', 'text', 'Job Title'),
  f('seniority', 'text', 'Seniority'),
  f('headline', 'text', 'Headline'),
  f('linkedin_url', 'text', 'LinkedIn URL'),
  f('photo_url', 'text', 'Photo URL'),
  f('city', 'text', 'City'),
  f('state', 'text', 'State'),
  f('country', 'text', 'Country'),
  f('organization_name', 'text', 'Company Name'),
  f('organization_domain', 'text', 'Company Domain'),
  f('organization_industry', 'text', 'Company Industry'),
  f('organization_employee_count', 'int', 'Company Employees'),
];

const APOLLO_ACCOUNTS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('apollo_id'),
  f('name', 'text', 'Account Name'),
  f('domain', 'text', 'Domain'),
  f('industry', 'text', 'Industry'),
  f('employee_count', 'int', 'Employee Count'),
  f('annual_revenue', 'numeric', 'Annual Revenue'),
  f('city', 'text', 'City'),
  f('country', 'text', 'Country'),
  f('linkedin_url', 'text', 'LinkedIn URL'),
  f('logo_url', 'text', 'Logo URL'),
];

const APOLLO_SEQUENCES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('apollo_id'),
  f('name', 'text', 'Sequence Name'),
  f('active', 'bool', 'Active'),
  f('num_steps', 'int', 'Step Count'),
  f('archived', 'bool', 'Archived'),
  f('user_id', 'text', 'Owner User ID'),
  f('reply_count', 'int', 'Reply Count'),
  f('send_count', 'int', 'Send Count'),
  f('open_count', 'int', 'Open Count'),
  f('click_count', 'int', 'Click Count'),
  f('opt_out_count', 'int', 'Opt-Out Count'),
];

// ── ProdPad ───────────────────────────────────────────────────────────────────

const PRODPAD_IDEAS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('prodpad_id'),
  f('title', 'text', 'Title'),
  f('description', 'text', 'Description'),
  f('status', 'text', 'Status'),
  f('priority', 'text', 'Priority'),
  f('initiative_id', 'text', 'Initiative ID'),
  f('created_date', 'timestamptz', 'Created Date'),
  f('last_modified_date', 'timestamptz', 'Last Modified Date'),
  f('properties', 'jsonb', 'Custom Properties'),
];

const PRODPAD_ROADMAPS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('prodpad_id'),
  f('name', 'text', 'Roadmap Name'),
  f('description', 'text', 'Description'),
  f('properties', 'jsonb', 'Custom Properties'),
];

const PRODPAD_INITIATIVES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('prodpad_id'),
  f('name', 'text', 'Initiative Name'),
  f('description', 'text', 'Description'),
  f('status', 'text', 'Status'),
  f('start_date', 'date', 'Start Date'),
  f('end_date', 'date', 'End Date'),
  f('properties', 'jsonb', 'Custom Properties'),
];

// ── Lightfield ────────────────────────────────────────────────────────────────
//
// Lightfield is an AI-native CRM whose unique value over HubSpot/Pipedrive is
// the transcript layer: every meeting carries a full transcript plus extracted
// objections / competitors / sentiment / next-actions. These fields are
// surfaced as first-class schema columns so the Data Formatter and downstream
// THINK nodes can extract them without re-parsing the transcript blob.

const LIGHTFIELD_ACCOUNTS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('lightfield_id'),
  f('name', 'text', 'Account Name'),
  f('domain', 'text', 'Domain'),
  f('industry', 'text', 'Industry'),
  f('employees', 'int', 'Employees'),
  f('arr', 'numeric', 'ARR'),
  f('lifecycle_stage', 'text', 'Lifecycle Stage'),
  f('health', 'text', 'Health Status'),
  f('risk_score', 'numeric', 'Risk Score'),
  f('owner_email', 'text', 'Account Owner Email'),
  f('owner_name', 'text', 'Account Owner Name'),
  f('owner_member_id', 'text', 'Account Owner Member ID'),
  f('tags', 'text[]', 'Tags'),
  f('properties', 'jsonb', 'Custom Properties'),
  // Migration 20260522000005
  f('external_url', 'text', 'Lightfield URL'),
  f('external_id', 'text', 'External ID'),
  f('ai_summary', 'text', 'AI Account Summary'),
  f('contact_lightfield_ids', 'text[]', 'Linked Contact IDs'),
  f('opportunity_lightfield_ids', 'text[]', 'Linked Opportunity IDs'),
  f('meeting_lightfield_ids', 'text[]', 'Linked Meeting IDs'),
];

const LIGHTFIELD_CONTACTS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('lightfield_id'),
  f('email', 'text', 'Email'),
  f('first_name', 'text', 'First Name'),
  f('last_name', 'text', 'Last Name'),
  f('role', 'text', 'Role'),
  f('seniority', 'text', 'Seniority'),
  f('buying_committee_role', 'text', 'Buying Committee Role'),
  f('account_lightfield_id', 'text', 'Account Lightfield ID'),
  f('last_meeting_at', 'timestamptz', 'Last Meeting At'),
  f('last_transcript_mention_at', 'timestamptz', 'Last Transcript Mention At'),
  f('engagement_score', 'numeric', 'Engagement Score'),
  f('persona_classification', 'text', 'Persona Classification'),
  f('properties', 'jsonb', 'Custom Properties'),
  // Migration 20260522000005
  f('external_url', 'text', 'Lightfield URL'),
  f('external_id', 'text', 'External ID'),
  f('linkedin_url', 'text', 'LinkedIn URL'),
  f('phone', 'text', 'Phone'),
  f('opportunity_lightfield_ids', 'text[]', 'Linked Opportunity IDs'),
  f('meeting_lightfield_ids', 'text[]', 'Linked Meeting IDs'),
];

const LIGHTFIELD_OPPORTUNITIES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('lightfield_id'),
  f('name', 'text', 'Opportunity Name'),
  f('stage', 'text', 'Stage'),
  f('forecast_category', 'text', 'Forecast Category'),
  f('value', 'numeric', 'Value'),
  f('win_probability', 'numeric', 'Win Probability'),
  f('risk_flags', 'text[]', 'Risk Flags'),
  f('account_lightfield_id', 'text', 'Account Lightfield ID'),
  f('owner_email', 'text', 'Owner Email'),
  f('owner_name', 'text', 'Owner Name'),
  f('close_date', 'date', 'Close Date'),
  f('competitors_mentioned', 'text[]', 'Competitors Mentioned'),
  f('last_meeting_at', 'timestamptz', 'Last Meeting At'),
  f('sentiment_trajectory', 'numeric', 'Sentiment Trajectory'),
  f('days_in_stage', 'int', 'Days in Stage'),
  f('properties', 'jsonb', 'Custom Properties'),
  // Migration 20260522000005
  f('next_step', 'text', 'Next Step'),
  f('close_reason', 'text', 'Close Reason'),
  f('ai_summary', 'text', 'AI Deal Summary'),
  f('external_url', 'text', 'Lightfield URL'),
  f('external_id', 'text', 'External ID'),
  f('owner_member_id', 'text', 'Owner Member ID'),
  f('created_by_member_id', 'text', 'Created By Member ID'),
  f('contact_lightfield_ids', 'text[]', 'Linked Contact IDs'),
  f('meeting_lightfield_ids', 'text[]', 'Linked Meeting IDs'),
  f('note_lightfield_ids', 'text[]', 'Linked Note IDs'),
  f('task_lightfield_ids', 'text[]', 'Linked Task IDs'),
  f('buying_committee', 'jsonb', 'Buying Committee (champion, evaluator, procurement, budget_holder, contract_signer, final_decision_maker, implementation_partner, legal)'),
];

const LIGHTFIELD_MEETINGS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('lightfield_id'),
  f('title', 'text', 'Meeting Title'),
  f('participants', 'jsonb', 'Participants'),
  f('start_time', 'timestamptz', 'Start Time'),
  f('end_time', 'timestamptz', 'End Time'),
  f('recording_url', 'text', 'Recording URL'),
  f('summary', 'text', 'AI Summary'),
  f('topics', 'text[]', 'Topics'),
  f('sentiment_score', 'numeric', 'Sentiment Score'),
  f('account_lightfield_id', 'text', 'Account Lightfield ID'),
  f('opportunity_lightfield_id', 'text', 'Opportunity Lightfield ID'),
  // Migration 20260522000005
  f('external_url', 'text', 'Lightfield URL'),
  f('external_id', 'text', 'External ID'),
  f('owner_member_id', 'text', 'Owner Member ID'),
];

const LIGHTFIELD_TRANSCRIPTS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('lightfield_id'),
  f('meeting_lightfield_id', 'text', 'Meeting Lightfield ID'),
  f('transcript', 'text', 'Full Transcript'),
  f('summary', 'text', 'AI Summary'),
  f('topics', 'text[]', 'Topics Discussed'),
  f('objections', 'text[]', 'Objections'),
  f('competitors_mentioned', 'text[]', 'Competitors Mentioned'),
  f('next_actions', 'text[]', 'Next Actions'),
  f('feature_requests', 'text[]', 'Feature Requests'),
  f('churn_signals', 'text[]', 'Churn Signals'),
  f('expansion_signals', 'text[]', 'Expansion Signals'),
  f('sentiment_score', 'numeric', 'Sentiment Score'),
  f('sentiment_trajectory', 'jsonb', 'Sentiment Trajectory'),
];

const LIGHTFIELD_NOTES: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('lightfield_id'),
  f('body', 'text', 'Body'),
  f('note_type', 'text', 'Note Type'),
  f('timestamp', 'timestamptz', 'Timestamp'),
  f('author_email', 'text', 'Author Email'),
  f('author_name', 'text', 'Author Name'),
  f('record_lightfield_id', 'text', 'Linked Record ID'),
  f('record_type', 'text', 'Linked Record Type'),
  // Migration 20260522000005
  f('external_url', 'text', 'Lightfield URL'),
  f('external_id', 'text', 'External ID'),
  f('author_member_id', 'text', 'Author Member ID'),
];

const LIGHTFIELD_TASKS: SchemaField[] = [
  ...COMMON_SYSTEM,
  sys('lightfield_id'),
  f('title', 'text', 'Task Title'),
  f('description', 'text', 'Description'),
  f('task_type', 'text', 'Task Type'),
  f('status', 'text', 'Status'),
  f('due_date', 'date', 'Due Date'),
  f('owner_email', 'text', 'Owner Email'),
  f('owner_name', 'text', 'Owner Name'),
  f('record_lightfield_id', 'text', 'Linked Record ID'),
  f('record_type', 'text', 'Linked Record Type'),
  // Migration 20260522000005
  f('external_url', 'text', 'Lightfield URL'),
  f('external_id', 'text', 'External ID'),
  f('owner_member_id', 'text', 'Owner Member ID'),
];

// ── Master Registry ───────────────────────────────────────────────────────────

/**
 * Nested lookup: INTEGRATION_SCHEMAS['HubSpot']['Deals'] → SchemaField[]
 *
 * Object keys match the SOURCE_REGISTRY object names used in the DataSource
 * node's `parsedQuery.object` or `queryConfig.object`. Both titlecase ("Deals")
 * and lowercase ("deals") are handled by getSchemaFields().
 */
export const INTEGRATION_SCHEMAS: Record<string, Record<string, SchemaField[]>> = {
  HubSpot: {
    Deals: HUBSPOT_DEALS,
    Contacts: HUBSPOT_CONTACTS,
    Companies: HUBSPOT_COMPANIES,
    Tickets: HUBSPOT_TICKETS,
    Notes: HUBSPOT_NOTES,
    Meetings: HUBSPOT_MEETINGS,
  },
  Productboard: {
    Features: PB_FEATURES,
    Releases: PB_RELEASES,
    Notes: PB_NOTES,
    Objectives: PB_OBJECTIVES,
    Initiatives: PB_INITIATIVES,
    Components: PB_COMPONENTS,
  },
  Linear: {
    Issues: LINEAR_ISSUES,
    Projects: LINEAR_PROJECTS,
    Cycles: LINEAR_CYCLES,
    Initiatives: LINEAR_INITIATIVES,
  },
  Canny: {
    Boards: CANNY_BOARDS,
    Posts: CANNY_POSTS,
  },
  Apollo: {
    Contacts: APOLLO_CONTACTS,
    Accounts: APOLLO_ACCOUNTS,
    Sequences: APOLLO_SEQUENCES,
  },
  ProdPad: {
    Ideas: PRODPAD_IDEAS,
    'Roadmap Items': PRODPAD_ROADMAPS,
    Initiatives: PRODPAD_INITIATIVES,
  },
  Lightfield: {
    Accounts:      LIGHTFIELD_ACCOUNTS,
    Contacts:      LIGHTFIELD_CONTACTS,
    Opportunities: LIGHTFIELD_OPPORTUNITIES,
    Meetings:      LIGHTFIELD_MEETINGS,
    Transcripts:   LIGHTFIELD_TRANSCRIPTS,
    Notes:         LIGHTFIELD_NOTES,
    Tasks:         LIGHTFIELD_TASKS,
  },
};

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Look up the full schema (including system fields) for a given integration
 * and object. Case-insensitive object matching.
 */
export function getSchemaFields(source: string, object: string): SchemaField[] | null {
  const integ = INTEGRATION_SCHEMAS[source];
  if (!integ) return null;

  // Exact match first
  if (integ[object]) return integ[object];

  // Case-insensitive match (HubSpot stores "deals", SOURCE_REGISTRY stores "Deals")
  const lower = object.toLowerCase();
  for (const [key, fields] of Object.entries(integ)) {
    if (key.toLowerCase() === lower) return fields;
  }

  return null;
}

/**
 * Return only non-system fields, sorted alphabetically by label.
 * This is the default checklist view in the "Extract Specific Data" UI.
 */
export function getUserFields(source: string, object: string): SchemaField[] {
  const all = getSchemaFields(source, object);
  if (!all) return [];
  return all
    .filter(f => !f.isSystem)
    .sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Get all available object names for a given integration.
 */
export function getObjectNames(source: string): string[] {
  const integ = INTEGRATION_SCHEMAS[source];
  if (!integ) return [];
  return Object.keys(integ);
}
