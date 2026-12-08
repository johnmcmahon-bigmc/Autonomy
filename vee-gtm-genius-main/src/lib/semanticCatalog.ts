import { getIntegrationIcon } from '@/lib/integrationIcons';

export type SemanticType = 'system' | 'activity' | 'asset' | 'intent' | 'object' | 'status';
export type BuilderRole = 'trigger' | 'data' | 'intelligence' | 'asset' | 'logic' | 'system_update' | 'delivery';
export type HighlightPolicy = 'always' | 'contextual';

/** Universal meta-states for cross-system status normalisation */
export type MetaState = 'Unstarted' | 'Active' | 'Completed_Success' | 'Completed_Failure';

export interface CatalogEntry {
  id: string;
  canonicalLabel: string;
  type: SemanticType;
  aliases: string[];
  roles: BuilderRole[];
  icon: string | null;
  autoHighlightPolicy: HighlightPolicy;
  priority: number;
  negativePhrases?: string[];
  /** API methods this system supports — not shown to users, used by the executor */
  methods?: ('GET' | 'POST')[];
  /** For type:'object' entries — which system catalog ID this belongs to */
  parentSystem?: string;
  /** For type:'object' entries scoped to a system+object — which object this belongs to */
  parentObject?: string;
  /** For type:'status' entries — universal meta-state for cross-system normalisation */
  metaState?: MetaState;
}

const sys = (
  id: string,
  canonicalLabel: string,
  aliases: string[],
  roles: BuilderRole[],
  policy: HighlightPolicy = 'always',
  priority = 10,
  negativePhrases?: string[],
  methods: ('GET' | 'POST')[] = ['GET', 'POST']
): CatalogEntry => ({
  id,
  canonicalLabel,
  type: 'system',
  aliases: [canonicalLabel.toLowerCase(), ...aliases.map(a => a.toLowerCase())],
  roles,
  icon: (() => { try { return getIntegrationIcon(canonicalLabel); } catch { return null; } })(),
  autoHighlightPolicy: policy,
  priority,
  negativePhrases,
  methods,
});

const act = (id: string, label: string, aliases: string[], roles: BuilderRole[]): CatalogEntry => ({
  id, canonicalLabel: label, type: 'activity',
  aliases: [label.toLowerCase(), ...aliases.map(a => a.toLowerCase())],
  roles, icon: null, autoHighlightPolicy: 'always', priority: 5,
});

const ast = (id: string, label: string, aliases: string[], roles: BuilderRole[]): CatalogEntry => ({
  id, canonicalLabel: label, type: 'asset',
  aliases: [label.toLowerCase(), ...aliases.map(a => a.toLowerCase())],
  roles, icon: null, autoHighlightPolicy: 'always', priority: 5,
});

const intent = (id: string, label: string, aliases: string[], roles: BuilderRole[]): CatalogEntry => ({
  id, canonicalLabel: label, type: 'intent',
  aliases: [label.toLowerCase(), ...aliases.map(a => a.toLowerCase())],
  roles, icon: null, autoHighlightPolicy: 'always', priority: 3,
});

const objGlobal = (id: string, label: string, aliases: string[], roles: BuilderRole[]): CatalogEntry => ({
  id, canonicalLabel: label, type: 'object',
  aliases: [label.toLowerCase(), ...aliases.map(a => a.toLowerCase())],
  roles, icon: null, autoHighlightPolicy: 'always', priority: 5,
});

const status = (id: string, label: string, aliases: string[], roles: BuilderRole[]): CatalogEntry => ({
  id, canonicalLabel: label, type: 'status',
  aliases: [label.toLowerCase(), ...aliases.map(a => a.toLowerCase())],
  roles, icon: null, autoHighlightPolicy: 'always', priority: 5,
});

// Mutable working catalog — starts with the bundled set, can be hydrated from backend
let _workingCatalog: CatalogEntry[] = [];

/** Replace / extend the working catalog with entries fetched from the backend.
 *  Icons are resolved client-side from integrationIcons since the edge function
 *  does not carry CDN URLs. */
export function hydrateCatalog(entries: Omit<CatalogEntry, 'icon'>[]): void {
  _workingCatalog = entries.map(e => ({
    ...e,
    icon: e.type === 'system'
      ? (() => { try { return getIntegrationIcon(e.canonicalLabel); } catch { return null; } })()
      : null,
  }));
}

export const SEMANTIC_CATALOG: CatalogEntry[] = [
  // ── Systems ──
  // ── Engineering ──
  sys('jira', 'Jira', ['atlassian jira'], ['data', 'system_update']),
  sys('linear', 'Linear', [], ['data', 'system_update'], 'contextual', 10, ['linear growth', 'linear regression', 'linear relationship', 'linear scale', 'linear fashion', 'linear progression']),
  sys('github', 'GitHub', ['gh', 'git hub'], ['data', 'trigger']),
  sys('azure_devops', 'Azure DevOps', ['ado', 'azure devops'], ['data', 'system_update']),
  sys('sentry', 'Sentry', [], ['data', 'trigger'], 'contextual', 10, ['sentry duty', 'standing sentry']),
  sys('pagerduty', 'PagerDuty', ['pager duty', 'pd'], ['delivery', 'trigger']),

  // ── Product ──
  sys('productboard', 'Productboard', ['product board'], ['data', 'system_update']),
  sys('prodpad', 'ProdPad', ['prod pad'], ['data', 'system_update']),
  sys('canny', 'Canny', [], ['data'], 'always', 10, [], ['GET']),
  sys('amplitude', 'Amplitude', [], ['data'], 'always', 10, [], ['GET']),
  sys('pendo', 'Pendo', [], ['data'], 'always', 10, [], ['GET']),

  // ── Sales ──
  sys('hubspot_sales', 'HubSpot Sales', ['hubspot sales', 'hs sales', 'hubspot crm', 'hubspot deals', 'hubspot pipeline'], ['data', 'trigger', 'system_update']),
  sys('hubspot_marketing', 'HubSpot Marketing', ['hubspot marketing', 'hs marketing', 'hubspot campaigns', 'hubspot lists'], ['data', 'system_update']),
  sys('hubspot_service', 'HubSpot Service', ['hubspot service', 'hs service', 'hubspot tickets', 'hubspot support', 'hub spot'], ['data', 'system_update']),
  sys('salesforce', 'Salesforce', ['sfdc', 'sf crm', 'salesforce crm'], ['data', 'trigger', 'system_update']),
  sys('pipedrive', 'Pipedrive', [], ['data', 'trigger', 'system_update']),
  sys('clay', 'Clay', [], ['data', 'system_update'], 'contextual', 10, ['clay model', 'clay sculpture', 'made of clay']),
  sys('apollo', 'Apollo', ['apollo.io'], ['data']),
  sys('zoominfo', 'ZoomInfo', ['zoom info'], ['data'], 'always', 10, [], ['GET']),
  sys('gong', 'Gong', ['gong.io'], ['data'], 'always', 10, [], ['GET']),

  // ── Marketing ──
  sys('marketo', 'Marketo', ['marketo engage'], ['data', 'system_update']),

  // ── Success & Support ──
  sys('zendesk', 'Zendesk', ['zen desk'], ['data', 'system_update']),
  sys('intercom', 'Intercom', [], ['data', 'system_update']),
  sys('gainsight', 'Gainsight', [], ['data', 'system_update']),

  // ── Content & Knowledge ──
  sys('notion', 'Notion', [], ['data', 'delivery', 'system_update'], 'contextual', 10, ['the notion of', 'notion that', 'a notion', 'this notion', 'any notion']),
  sys('confluence', 'Confluence', [], ['data', 'delivery']),

  // ── Delivery & Comms ──
  sys('slack', 'Slack', [], ['delivery', 'trigger']),
  sys('teams', 'Teams', ['ms teams', 'microsoft teams'], ['delivery'], 'contextual', 10, ['teams of', 'team members', 'the team']),
  sys('email', 'Email', ['e-mail', 'gmail', 'mailto'], ['delivery']),
  sys('whatsapp', 'WhatsApp', ['whats app', 'whatsapp message', 'wa'], ['delivery']),
  sys('sms', 'SMS', ['text message', 'text'], ['delivery'], 'contextual', 10, ['sms-based', 'sms gateway as a noun']),
  sys('linkedin', 'LinkedIn', ['linked in', 'li post'], ['delivery']),
  sys('twilio', 'Twilio', [], ['delivery']),
  sys('sendgrid', 'SendGrid', [], ['delivery']),
  sys('discord', 'Discord', [], ['delivery'], 'contextual', 10, ['discord music', 'in discord with']),

  // ── Calendar ──
  sys('google_calendar', 'Google Calendar', ['gcal', 'google cal'], ['data', 'trigger']),
  sys('outlook_calendar', 'Outlook Calendar', ['outlook cal', 'outlook'], ['data', 'trigger']),

  // ── Finance ──
  sys('stripe', 'Stripe', [], ['data', 'trigger'], 'contextual', 10, ['stripe pattern', 'stripe of', 'racing stripe']),

  // ── Media / Asset generation ──
  sys('heygen', 'HeyGen', ['hey gen'], ['asset']),
  sys('gamma', 'Gamma', [], ['asset'], 'contextual', 10, ['gamma ray', 'gamma radiation', 'gamma function']),
  sys('synthesia', 'Synthesia', [], ['asset']),
  sys('elevenlabs', 'ElevenLabs', ['eleven labs', '11labs'], ['asset']),
  sys('powerpoint', 'PowerPoint', ['ppt', 'pptx', 'ms powerpoint', 'microsoft powerpoint'], ['asset']),
  sys('word', 'Word', ['ms word', 'microsoft word', 'docx'], ['asset']),
  sys('loom', 'Loom', ['loom video', 'loom recording'], ['asset']),
  sys('figma', 'Figma', [], ['asset', 'data']),

  // ── Internal ──
  sys('vee', 'Vee', [], ['intelligence'], 'contextual', 10, []),

  // ── Intelligence engines ──
  sys('openai', 'OpenAI', ['chatgpt', 'gpt'], ['intelligence']),
  sys('claude', 'Claude', ['anthropic'], ['intelligence']),
  sys('gemini', 'Gemini', ['google gemini'], ['intelligence'], 'contextual', 10, ['gemini sign', 'gemini constellation']),

  // ── Activities ──
  act('meetings', 'meetings', ['meeting', 'calls', 'call', 'syncs', 'sync'], ['data']),

  // ── Objects (global) ──
  objGlobal('tickets', 'tickets', ['ticket', 'issues', 'issue', 'bugs', 'bug'], ['data']),
  objGlobal('feedback', 'feedback', ['user feedback', 'customer feedback'], ['data']),
  objGlobal('release_notes', 'release notes', ['changelog', 'change log', 'releases'], ['asset', 'data']),
  objGlobal('deals', 'deals', ['deal', 'opportunities', 'opportunity', 'pipeline'], ['data']),
  objGlobal('attendees', 'attendees', ['attendee', 'participants', 'participant'], ['data']),
  objGlobal('contacts', 'contacts', ['contact', 'leads', 'lead', 'prospects'], ['data']),
  objGlobal('tasks', 'tasks', ['task', 'to-dos', 'action items'], ['data']),

  // ── Teams (organisational audiences) ──
  objGlobal('team_sales',     'sales team',             ['sales reps', 'sales org', 'reps'],                  ['delivery']),
  objGlobal('team_cs',        'customer success team',  ['cs', 'customer success', 'csm', 'csms'],            ['delivery']),
  objGlobal('team_marketing', 'marketing team',         ['marketers', 'demand gen', 'demand generation'],     ['delivery']),
  objGlobal('team_product',   'product team',           ['pm', 'pms', 'product managers'],                    ['delivery']),
  objGlobal('team_pmm',       'product marketing team', ['pmm', 'pmms', 'product marketing'],                 ['delivery']),
  objGlobal('team_revops',    'RevOps',                 ['revops', 'revenue ops', 'revenue operations'],      ['delivery']),
  objGlobal('team_support',   'support team',           ['cx', 'customer support', 'customer experience'],    ['delivery']),

  // ── Assets ──
  ast('slide_deck', 'slide deck', ['slides', 'presentation', 'deck'], ['asset']),
  ast('video', 'video', ['videos', 'recording', 'recordings'], ['asset']),
  ast('document', 'document', ['doc', 'docs'], ['asset']),
  ast('pdf', 'PDF', ['pdfs'], ['asset']),
  ast('brief', 'brief', ['briefs', 'briefing'], ['asset']),
  ast('report', 'report', ['reports', 'summary'], ['asset']),
  ast('battle_card', 'battle card', ['battle cards', 'battlecard', 'battlecards'], ['asset']),

  // ── Intents ──
  intent('summarize', 'summarize', ['summarise', 'summary', 'recap'], ['intelligence']),
  intent('classify', 'classify', ['categorize', 'categorise', 'label', 'tag'], ['intelligence']),
  intent('analyze', 'analyze', ['analyse', 'analysis', 'evaluate'], ['intelligence']),
  intent('draft', 'draft', ['write', 'compose', 'generate', 'create'], ['intelligence', 'asset']),
  intent('send', 'send', ['deliver', 'push', 'post', 'publish'], ['delivery']),
  intent('notify', 'notify', ['alert', 'notification', 'ping'], ['delivery']),
  intent('update', 'update', ['sync', 'refresh', 'modify'], ['system_update']),
  intent('route', 'route', ['forward', 'redirect', 'dispatch'], ['logic']),
  intent('approve', 'approve', ['review', 'sign off', 'confirm'], ['logic']),
  intent('monitor', 'monitor', ['watch', 'track', 'observe'], ['trigger', 'data']),
];

// Build a lookup for quick search
// Uses the backend-hydrated catalog when available, otherwise falls back to the bundled one.
export function getActiveCatalog(): CatalogEntry[] {
  return _workingCatalog.length > 0 ? _workingCatalog : SEMANTIC_CATALOG;
}

export function searchCatalog(query: string): CatalogEntry[] {
  const q = query.toLowerCase();
  return getActiveCatalog().filter(e =>
    e.aliases.some(a => a.startsWith(q) || a.includes(q))
  ).sort((a, b) => b.priority - a.priority);
}

// Get icon URL for a catalog entry
export function getCatalogIcon(entry: CatalogEntry): string | null {
  if (entry.icon) return entry.icon;
  if (entry.type === 'system') {
    try { return getIntegrationIcon(entry.canonicalLabel); } catch { return null; }
  }
  return null;
}

// ── Contextual object catalog ─────────────────────────────────────────────────
// Objects are scoped to their parent system. They only appear in the suggestion
// dropdown AFTER the user has already inserted a system chip — never in the
// flat global catalog. This keeps the dropdown to ≤8 options at all times.

function obj(
  id: string,
  parentSystem: string,
  canonicalLabel: string,
  aliases: string[],
): CatalogEntry {
  return {
    id,
    canonicalLabel,
    type: 'object',
    aliases: [canonicalLabel.toLowerCase(), ...aliases.map(a => a.toLowerCase())],
    roles: ['data'],
    icon: null,
    autoHighlightPolicy: 'always',
    priority: 8,
    parentSystem,
  };
}

export const SYSTEM_OBJECTS: Record<string, CatalogEntry[]> = {
  hubspot_sales: [
    obj('hs_deal',     'hubspot_sales', 'deal',     ['deals', 'opportunity', 'opportunities']),
    obj('hs_contact',  'hubspot_sales', 'contact',  ['contacts', 'prospect', 'prospects']),
    obj('hs_company',  'hubspot_sales', 'company',  ['companies', 'account', 'accounts']),
    obj('hs_quote',    'hubspot_sales', 'quote',    ['quotes']),
    obj('hs_pipeline', 'hubspot_sales', 'pipeline', ['pipelines']),
  ],
  hubspot_marketing: [
    obj('hm_campaign', 'hubspot_marketing', 'campaign',        ['campaigns']),
    obj('hm_list',     'hubspot_marketing', 'contact list',    ['lists', 'list', 'contact lists']),
    obj('hm_email',    'hubspot_marketing', 'email',           ['emails', 'email campaign']),
    obj('hm_form',     'hubspot_marketing', 'form submission', ['form', 'forms', 'form submissions']),
  ],
  hubspot_service: [
    obj('hsvc_ticket',   'hubspot_service', 'ticket',   ['tickets', 'support ticket', 'support tickets']),
    obj('hsvc_feedback', 'hubspot_service', 'feedback', ['feedback submission', 'csat', 'nps']),
    obj('hsvc_sla',      'hubspot_service', 'SLA',      ['sla', 'service level']),
  ],
  salesforce: [
    obj('sf_opportunity', 'salesforce', 'opportunity', ['opportunities', 'opp', 'opps', 'deal']),
    obj('sf_account',     'salesforce', 'account',     ['accounts']),
    obj('sf_lead',        'salesforce', 'lead',        ['leads']),
    obj('sf_case',        'salesforce', 'case',        ['cases', 'support case']),
    obj('sf_campaign',    'salesforce', 'campaign',    ['campaigns']),
  ],
  linear: [
    obj('lin_issue',     'linear', 'issue',     ['issues']),
    obj('lin_project',   'linear', 'project',   ['projects']),
    obj('lin_cycle',     'linear', 'cycle',     ['cycles', 'sprint', 'sprints']),
    obj('lin_milestone', 'linear', 'milestone', ['milestones']),
  ],
  jira: [
    obj('jira_epic',   'jira', 'epic',        ['epics']),
    obj('jira_story',  'jira', 'story',       ['stories', 'user story', 'user stories']),
    obj('jira_bug',    'jira', 'bug',         ['bugs']),
    obj('jira_sprint', 'jira', 'sprint',      ['sprints']),
    obj('jira_task',   'jira', 'task',        ['tasks', 'subtask', 'subtasks']),
  ],
  github: [
    obj('gh_issue', 'github', 'issue',        ['issues']),
    obj('gh_pr',    'github', 'pull request', ['pull requests', 'pr', 'prs']),
    obj('gh_commit','github', 'commit',       ['commits']),
  ],
  productboard: [
    obj('pb_feature',    'productboard', 'feature',    ['features']),
    obj('pb_objective',  'productboard', 'objective',  ['objectives', 'goal', 'goals']),
    obj('pb_release',    'productboard', 'release',    ['releases']),
    obj('pb_insight',    'productboard', 'insight',    ['insights', 'feedback']),
    obj('pb_note',       'productboard', 'note',       ['notes', 'customer note', 'customer notes']),
    obj('pb_initiative', 'productboard', 'initiative', ['initiatives']),
    obj('pb_component',  'productboard', 'component',  ['components', 'product area', 'product areas']),
  ],
  zendesk: [
    obj('zd_ticket',  'zendesk', 'ticket',  ['tickets']),
    obj('zd_article', 'zendesk', 'article', ['articles', 'knowledge base', 'kb']),
    obj('zd_macro',   'zendesk', 'macro',   ['macros']),
  ],
  intercom: [
    obj('ic_conversation', 'intercom', 'conversation', ['conversations']),
    obj('ic_user',         'intercom', 'user',         ['users', 'contact', 'contacts']),
    obj('ic_article',      'intercom', 'article',      ['articles', 'help article']),
  ],
  gong: [
    obj('gong_call',       'gong', 'call',        ['calls', 'recording', 'recordings']),
    obj('gong_transcript', 'gong', 'transcript',  ['transcripts']),
    obj('gong_deal',       'gong', 'deal tracker',['deal trackers', 'deal intelligence']),
    obj('gong_scorecard',  'gong', 'scorecard',   ['scorecards']),
  ],
  amplitude: [
    obj('amp_event',  'amplitude', 'event',  ['events', 'event stream']),
    obj('amp_funnel', 'amplitude', 'funnel', ['funnels']),
    obj('amp_cohort', 'amplitude', 'cohort', ['cohorts']),
  ],
  pendo: [
    obj('pendo_page',    'pendo', 'page',    ['pages']),
    obj('pendo_feature', 'pendo', 'feature', ['features', 'feature flag']),
    obj('pendo_guide',   'pendo', 'guide',   ['guides', 'in-app guide']),
    obj('pendo_visitor', 'pendo', 'visitor', ['visitors', 'user', 'users']),
  ],
  notion: [
    obj('notion_page',     'notion', 'page',     ['pages']),
    obj('notion_database', 'notion', 'database', ['databases', 'db']),
    obj('notion_block',    'notion', 'block',    ['blocks']),
  ],
  slack: [
    obj('sl_channel', 'slack', 'channel',        ['channels']),
    obj('sl_dm',      'slack', 'direct message', ['dm', 'dms', 'direct messages']),
    obj('sl_thread',  'slack', 'thread',         ['threads']),
  ],
  teams: [
    obj('teams_channel', 'teams', 'channel', ['channels']),
    obj('teams_message', 'teams', 'message', ['messages', 'post', 'posts']),
    obj('teams_meeting', 'teams', 'meeting', ['meetings', 'call', 'calls']),
  ],
  gainsight: [
    obj('gs_health',    'gainsight', 'health score',      ['health scores', 'csm score']),
    obj('gs_cta',       'gainsight', 'call to action',    ['cta', 'ctas']),
    obj('gs_timeline',  'gainsight', 'timeline activity', ['timeline activities', 'activity']),
    obj('gs_success',   'gainsight', 'success plan',      ['success plans']),
  ],
  canny: [
    obj('canny_post',     'canny', 'post',     ['posts', 'feedback', 'feature request']),
    obj('canny_board',    'canny', 'board',    ['boards']),
    obj('canny_changelog','canny', 'changelog',['changelogs', 'change log']),
  ],
  prodpad: [
    obj('pp_idea',     'prodpad', 'idea',     ['ideas', 'feature', 'features']),
    obj('pp_roadmap',  'prodpad', 'roadmap',  ['roadmaps']),
    obj('pp_feedback', 'prodpad', 'feedback', ['user feedback']),
  ],
};

/** Return object-level suggestions scoped to the systems already in the editor.
 *  Filters by query; returns at most 8 results across all inserted systems. */
export function searchObjectsForSystems(systemIds: string[], query: string): CatalogEntry[] {
  const q = query.toLowerCase();
  const results: CatalogEntry[] = [];
  for (const id of systemIds) {
    const objects = SYSTEM_OBJECTS[id] ?? [];
    for (const entry of objects) {
      if (!q || entry.aliases.some(a => a.startsWith(q) || a.includes(q))) {
        results.push(entry);
      }
    }
  }
  return results.slice(0, 8);
}

// ── Context-scoped status catalog ────────────────────────────────────────────
// Statuses are the third level: System → Object → Status. They only appear
// after both a system chip AND an object chip are present in the editor.

function sts(
  id: string,
  parentSystem: string,
  parentObject: string,
  canonicalLabel: string,
  aliases: string[],
  metaState: MetaState,
): CatalogEntry {
  return {
    id,
    canonicalLabel,
    type: 'status',
    aliases: [canonicalLabel.toLowerCase(), ...aliases.map(a => a.toLowerCase())],
    roles: ['data'],
    icon: null,
    autoHighlightPolicy: 'always',
    priority: 6,
    parentSystem,
    parentObject,
    metaState,
  };
}

/** Key format: "{systemId}:{objectId}" */
export const SYSTEM_OBJECT_STATUSES: Record<string, CatalogEntry[]> = {
  // ── HubSpot Sales — Deals ──
  'hubspot_sales:hs_deal': [
    sts('hs_deal_appointment', 'hubspot_sales', 'hs_deal', 'appointment scheduled', ['appointment'],                'Active'),
    sts('hs_deal_qualified',   'hubspot_sales', 'hs_deal', 'qualified',             ['qualified to buy'],            'Active'),
    sts('hs_deal_contract',    'hubspot_sales', 'hs_deal', 'contract sent',         ['contract'],                    'Active'),
    sts('hs_deal_won',         'hubspot_sales', 'hs_deal', 'closed won',            ['closed-won', 'won'],           'Completed_Success'),
    sts('hs_deal_lost',        'hubspot_sales', 'hs_deal', 'closed lost',           ['closed-lost', 'lost', 'churn'],'Completed_Failure'),
  ],

  // ── HubSpot Service — Tickets ──
  'hubspot_service:hsvc_ticket': [
    sts('hsvc_new',         'hubspot_service', 'hsvc_ticket', 'new',                [],                 'Unstarted'),
    sts('hsvc_waiting',     'hubspot_service', 'hsvc_ticket', 'waiting on contact', ['waiting'],        'Active'),
    sts('hsvc_waiting_us',  'hubspot_service', 'hsvc_ticket', 'waiting on us',      ['in progress'],    'Active'),
    sts('hsvc_closed',      'hubspot_service', 'hsvc_ticket', 'closed',             ['resolved'],       'Completed_Success'),
  ],

  // ── Salesforce — Opportunities ──
  'salesforce:sf_opportunity': [
    sts('sf_opp_prospecting',   'salesforce', 'sf_opportunity', 'prospecting',   ['prospect'],             'Active'),
    sts('sf_opp_qualification', 'salesforce', 'sf_opportunity', 'qualification', ['qualifying'],           'Active'),
    sts('sf_opp_proposal',      'salesforce', 'sf_opportunity', 'proposal',      ['proposal/price quote'], 'Active'),
    sts('sf_opp_negotiation',   'salesforce', 'sf_opportunity', 'negotiation',   ['negotiation/review'],   'Active'),
    sts('sf_opp_closed_won',    'salesforce', 'sf_opportunity', 'closed won',    ['closed-won', 'won'],    'Completed_Success'),
    sts('sf_opp_closed_lost',   'salesforce', 'sf_opportunity', 'closed lost',   ['closed-lost', 'lost'],  'Completed_Failure'),
  ],

  // ── Linear — Issues ──
  'linear:lin_issue': [
    sts('lin_backlog',     'linear', 'lin_issue', 'backlog',     ['triage'],           'Unstarted'),
    sts('lin_planned',     'linear', 'lin_issue', 'planned',     ['todo', 'to do'],    'Unstarted'),
    sts('lin_in_progress', 'linear', 'lin_issue', 'in progress', ['doing', 'wip'],     'Active'),
    sts('lin_completed',   'linear', 'lin_issue', 'completed',   ['done', 'complete'], 'Completed_Success'),
    sts('lin_cancelled',   'linear', 'lin_issue', 'cancelled',   ['canceled'],         'Completed_Failure'),
  ],

  // ── Linear — Projects ──
  'linear:lin_project': [
    sts('lin_proj_backlog',     'linear', 'lin_project', 'backlog',     [],               'Unstarted'),
    sts('lin_proj_planned',     'linear', 'lin_project', 'planned',     [],               'Unstarted'),
    sts('lin_proj_in_progress', 'linear', 'lin_project', 'in progress', ['started'],      'Active'),
    sts('lin_proj_completed',   'linear', 'lin_project', 'completed',   ['done'],         'Completed_Success'),
    sts('lin_proj_cancelled',   'linear', 'lin_project', 'cancelled',   ['canceled'],     'Completed_Failure'),
  ],

  // ── Jira — Stories/Bugs/Tasks (shared workflow) ──
  'jira:jira_story': [
    sts('jira_story_todo',    'jira', 'jira_story', 'to do',       ['open', 'backlog'], 'Unstarted'),
    sts('jira_story_prog',    'jira', 'jira_story', 'in progress', ['doing'],           'Active'),
    sts('jira_story_review',  'jira', 'jira_story', 'in review',   ['review'],          'Active'),
    sts('jira_story_done',    'jira', 'jira_story', 'done',        ['completed'],       'Completed_Success'),
  ],
  'jira:jira_bug': [
    sts('jira_bug_todo', 'jira', 'jira_bug', 'to do',       ['open'],       'Unstarted'),
    sts('jira_bug_prog', 'jira', 'jira_bug', 'in progress', ['fixing'],     'Active'),
    sts('jira_bug_review','jira','jira_bug',  'in review',   ['review'],     'Active'),
    sts('jira_bug_done', 'jira', 'jira_bug', 'done',        ['resolved'],   'Completed_Success'),
  ],
  'jira:jira_task': [
    sts('jira_task_todo', 'jira', 'jira_task', 'to do',       ['open'],       'Unstarted'),
    sts('jira_task_prog', 'jira', 'jira_task', 'in progress', [],             'Active'),
    sts('jira_task_done', 'jira', 'jira_task', 'done',        ['completed'],  'Completed_Success'),
  ],
  'jira:jira_epic': [
    sts('jira_epic_todo', 'jira', 'jira_epic', 'to do',       ['open'],       'Unstarted'),
    sts('jira_epic_prog', 'jira', 'jira_epic', 'in progress', [],             'Active'),
    sts('jira_epic_done', 'jira', 'jira_epic', 'done',        ['completed'],  'Completed_Success'),
  ],

  // ── GitHub — Issues ──
  'github:gh_issue': [
    sts('gh_issue_open',   'github', 'gh_issue', 'open',   [],         'Active'),
    sts('gh_issue_closed', 'github', 'gh_issue', 'closed', ['done'],   'Completed_Success'),
  ],
  // ── GitHub — Pull Requests ──
  'github:gh_pr': [
    sts('gh_pr_open',   'github', 'gh_pr', 'open',   ['pending'],   'Active'),
    sts('gh_pr_draft',  'github', 'gh_pr', 'draft',  [],            'Unstarted'),
    sts('gh_pr_merged', 'github', 'gh_pr', 'merged', [],            'Completed_Success'),
    sts('gh_pr_closed', 'github', 'gh_pr', 'closed', ['rejected'],  'Completed_Failure'),
  ],

  // ── Zendesk — Tickets ──
  'zendesk:zd_ticket': [
    sts('zd_new',     'zendesk', 'zd_ticket', 'new',     [],              'Unstarted'),
    sts('zd_open',    'zendesk', 'zd_ticket', 'open',    ['in progress'], 'Active'),
    sts('zd_pending', 'zendesk', 'zd_ticket', 'pending', ['waiting'],     'Active'),
    sts('zd_onhold',  'zendesk', 'zd_ticket', 'on-hold', ['on hold'],     'Active'),
    sts('zd_solved',  'zendesk', 'zd_ticket', 'solved',  ['resolved'],    'Completed_Success'),
    sts('zd_closed',  'zendesk', 'zd_ticket', 'closed',  [],              'Completed_Success'),
  ],

  // ── Canny — Feedback/Posts ──
  'canny:canny_post': [
    sts('canny_open',     'canny', 'canny_post', 'open',         [],               'Unstarted'),
    sts('canny_review',   'canny', 'canny_post', 'under review', ['reviewing'],     'Active'),
    sts('canny_planned',  'canny', 'canny_post', 'planned',      [],               'Active'),
    sts('canny_progress', 'canny', 'canny_post', 'in progress',  ['doing'],         'Active'),
    sts('canny_complete', 'canny', 'canny_post', 'complete',     ['completed'],     'Completed_Success'),
    sts('canny_closed',   'canny', 'canny_post', 'closed',       [],               'Completed_Failure'),
  ],

  // ── Productboard — Features ──
  'productboard:pb_feature': [
    sts('pb_new_idea',  'productboard', 'pb_feature', 'new idea',    ['new'],          'Unstarted'),
    sts('pb_candidate', 'productboard', 'pb_feature', 'candidate',   [],               'Unstarted'),
    sts('pb_backlog',   'productboard', 'pb_feature', 'backlog',     [],               'Unstarted'),
    sts('pb_planned',   'productboard', 'pb_feature', 'planned',     [],               'Active'),
    sts('pb_progress',  'productboard', 'pb_feature', 'in progress', ['doing'],        'Active'),
    sts('pb_released',  'productboard', 'pb_feature', 'released',    ['shipped'],      'Completed_Success'),
  ],

  // ── ProdPad — Ideas ──
  'prodpad:pp_idea': [
    sts('pp_unsorted',    'prodpad', 'pp_idea', 'unsorted',       [],              'Unstarted'),
    sts('pp_discovery',   'prodpad', 'pp_idea', 'in discovery',   ['discovery'],   'Active'),
    sts('pp_design',      'prodpad', 'pp_idea', 'in design',      ['design'],      'Active'),
    sts('pp_development', 'prodpad', 'pp_idea', 'in development', ['development'], 'Active'),
    sts('pp_released',    'prodpad', 'pp_idea', 'released',       ['shipped'],     'Completed_Success'),
    sts('pp_dropped',     'prodpad', 'pp_idea', 'dropped',        ['rejected'],    'Completed_Failure'),
  ],

  // ── Intercom — Conversations ──
  'intercom:ic_conversation': [
    sts('ic_open',    'intercom', 'ic_conversation', 'open',    [],           'Active'),
    sts('ic_snoozed', 'intercom', 'ic_conversation', 'snoozed', ['deferred'], 'Active'),
    sts('ic_closed',  'intercom', 'ic_conversation', 'closed',  ['resolved'], 'Completed_Success'),
  ],
};

/** Return status-level suggestions scoped to specific system + object pairs.
 *  Filters by query; returns at most 8 results. */
export function searchStatusesForSystemObject(
  systemIds: string[],
  objectIds: string[],
  query: string,
): CatalogEntry[] {
  const q = query.toLowerCase();
  const results: CatalogEntry[] = [];
  for (const sysId of systemIds) {
    for (const objId of objectIds) {
      const key = `${sysId}:${objId}`;
      const statuses = SYSTEM_OBJECT_STATUSES[key] ?? [];
      for (const entry of statuses) {
        if (!q || entry.aliases.some(a => a.startsWith(q) || a.includes(q))) {
          results.push(entry);
        }
      }
    }
  }
  return results.slice(0, 8);
}

/** Normalise any system-specific status to its canonical MetaState. */
export function normalizeToMetaState(entry: CatalogEntry): MetaState | undefined {
  return entry.metaState;
}

/** Get all statuses for a system+object pair that map to a given meta-state. */
export function getStatusesByMetaState(
  systemId: string,
  objectId: string,
  metaState: MetaState,
): CatalogEntry[] {
  const key = `${systemId}:${objectId}`;
  const statuses = SYSTEM_OBJECT_STATUSES[key] ?? [];
  return statuses.filter(s => s.metaState === metaState);
}
