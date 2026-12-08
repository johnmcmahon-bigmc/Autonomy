/**
 * Playbook Stack definitions.
 *
 * Each playbook bundles 4 agents into a strategic stack with a gradient theme,
 * summary, and the list of agent_ids from the star_library table.
 */

export interface PlaybookAgent {
  agent_id: string;
  name: string;
  intent: string;
  integrations: string[];
  roi: string;
  impact: string;
}

export interface Playbook {
  id: string;
  name: string;
  intent: string;
  /** CSS gradient for the card background */
  gradient: string;
  /** Lucide icon name — placeholder until custom SVGs provided */
  iconPlaceholder: string;
  category: string;
  agents: PlaybookAgent[];
}

// ── Color palette from design spec ──────────────────────────────────────────
// Gradients built from the approved palette:
//   #594CE8 (Accent), #323052 (Violete Black), #46446C (Violete Dark),
//   #10141A (Black), #0D4BA8 (Blu)
// Plus extended hues for card variety.

export const PLAYBOOKS: Playbook[] = [
  {
    id: 'product-strategy-engine',
    name: 'The Product Strategy Engine',
    intent: 'Validate feature-market fit, centralise customer feedback, and sync technical roadmaps with revenue goals autonomously.',
    gradient: 'linear-gradient(135deg, rgba(16,80,60,0.85) 0%, rgba(16,20,26,0.95) 100%)',
    iconPlaceholder: 'ClipboardList',
    category: 'Product Strategy',
    agents: [
      {
        agent_id: 'feature-market-fit-validator',
        name: 'Feature Market Fit Validator',
        intent: 'Cross-references customer feature requests with target ICP and revenue data.',
        integrations: ['Productboard', 'HubSpot', 'Stripe'],
        roi: 'Saves 8 hrs/wk',
        impact: 'Product-Market Fit',
      },
      {
        agent_id: 'icp-refinement-analyst',
        name: 'ICP Refinement Analyst',
        intent: 'Continuously refines your Ideal Customer Profile by analysing CRM deal patterns.',
        integrations: ['HubSpot', 'Amplitude', 'Pendo'],
        roi: 'Continuous',
        impact: 'GTM Precision',
      },
      {
        agent_id: 'roadmap-revenue-sync',
        name: 'Roadmap Revenue Sync',
        intent: 'Aligns product roadmap priorities with revenue impact data from CRM and analytics.',
        integrations: ['Productboard', 'HubSpot', 'Linear'],
        roi: 'Saves 6 hrs/wk',
        impact: 'Revenue Alignment',
      },
      {
        agent_id: 'customer-feedback-centraliser',
        name: 'Customer Feedback Centraliser',
        intent: 'Aggregates feedback from support tickets, NPS, and sales calls into a single view.',
        integrations: ['Zendesk', 'HubSpot', 'Slack'],
        roi: 'Saves 10 hrs/wk',
        impact: 'Voice of Customer',
      },
    ],
  },
  {
    id: 'launch-control-centre',
    name: 'The Launch Control Centre',
    intent: 'Execute flawless GTM launches. Automate release notes, trigger video enablement for reps, and track post-launch success metrics.',
    gradient: 'linear-gradient(135deg, rgba(89,76,232,0.6) 0%, rgba(50,48,82,0.9) 50%, rgba(16,20,26,0.95) 100%)',
    iconPlaceholder: 'Rocket',
    category: 'Product Strategy',
    agents: [
      {
        agent_id: 'the-launch-pilot',
        name: 'The Launch Pilot',
        intent: 'Generates a multi-channel launch checklist and distributes to GTM, Sales, and CS teams.',
        integrations: ['Productboard', 'Slack', 'MS Teams'],
        roi: 'Saves 2 days/launch',
        impact: 'Launch Velocity',
      },
      {
        agent_id: 'the-enablement-engine',
        name: 'The Enablement Engine',
        intent: 'Auto-generates sales talking points and HeyGen video upon release, delivered via Slack.',
        integrations: ['Linear', 'HeyGen', 'Slack'],
        roi: 'Saves 5 hrs/release',
        impact: 'Rep Readiness',
      },
      {
        agent_id: 'release-notes-generator',
        name: 'Release Notes Generator',
        intent: 'Compiles completed Linear issues into polished release notes for internal and external use.',
        integrations: ['Linear', 'Notion', 'Slack'],
        roi: 'Saves 3 hrs/sprint',
        impact: 'Stakeholder Comms',
      },
      {
        agent_id: 'post-launch-tracker',
        name: 'Post-Launch Success Tracker',
        intent: 'Monitors adoption metrics, support tickets, and sentiment after each product release.',
        integrations: ['Amplitude', 'Zendesk', 'Slack'],
        roi: 'Continuous',
        impact: 'Launch ROI',
      },
    ],
  },
  {
    id: 'ops-command-suite',
    name: 'The Ops Command Suite',
    intent: 'Unify fragmented operations. Automate cross-department daily standups, triage HR policies, and monitor vendor renewals.',
    gradient: 'linear-gradient(135deg, rgba(70,68,108,0.7) 0%, rgba(50,48,82,0.85) 50%, rgba(16,20,26,0.95) 100%)',
    iconPlaceholder: 'Settings',
    category: 'Exec Operations',
    agents: [
      {
        agent_id: 'daily-operations-command-centre',
        name: 'Daily Operations Command Centre',
        intent: 'Compiles a daily operations briefing from HubSpot, Zendesk, and Linear data.',
        integrations: ['HubSpot', 'Zendesk', 'Linear'],
        roi: 'Saves 1 hr/day',
        impact: 'Ops Visibility',
      },
      {
        agent_id: 'cross-dept-standup',
        name: 'Cross-Department Standup',
        intent: 'Aggregates updates from engineering, sales, and support into a single standup digest.',
        integrations: ['Linear', 'HubSpot', 'Slack'],
        roi: 'Saves 30 min/day',
        impact: 'Team Alignment',
      },
      {
        agent_id: 'vendor-renewal-monitor',
        name: 'Vendor Renewal Monitor',
        intent: 'Tracks vendor contract dates and alerts finance and ops leads before renewals.',
        integrations: ['Notion', 'Slack', 'Google Calendar'],
        roi: 'Prevents overruns',
        impact: 'Cost Control',
      },
      {
        agent_id: 'policy-triage-agent',
        name: 'Policy Triage Agent',
        intent: 'Routes employee policy questions to the right HR knowledge base article or contact.',
        integrations: ['Notion', 'Slack', 'MS Teams'],
        roi: 'Saves 4 hrs/wk',
        impact: 'Employee XP',
      },
    ],
  },
  {
    id: 'pipeline-velocity-engine',
    name: 'The Pipeline Velocity Engine',
    intent: 'Accelerate deal cycles by reviving ghosted pipeline, automating bespoke pitch decks, and arming reps with daily intel.',
    gradient: 'linear-gradient(135deg, rgba(13,75,168,0.6) 0%, rgba(16,80,80,0.5) 50%, rgba(16,20,26,0.95) 100%)',
    iconPlaceholder: 'TrendingUp',
    category: 'Sales & Revenue',
    agents: [
      {
        agent_id: 'the-revenue-sentinel',
        name: 'The Revenue Sentinel',
        intent: 'Cross-references payment delays, usage drops, and ticket sentiment to predict churn.',
        integrations: ['Stripe', 'HubSpot', 'Zendesk'],
        roi: 'Saves 14 hrs/wk',
        impact: 'Protects ARR',
      },
      {
        agent_id: 'pipeline-review-prep-analyst',
        name: 'Pipeline Review Prep Analyst',
        intent: 'Compiles a pre-meeting pipeline briefing from CRM data, surfacing stalled deals.',
        integrations: ['HubSpot', 'Gong', 'Slack'],
        roi: 'Saves 4 hrs/rep',
        impact: 'Accelerates Velocity',
      },
      {
        agent_id: 'board-readiness-agent',
        name: 'Board Readiness Agent',
        intent: 'Synthesises sales, financial, and product data into a polished Board deck.',
        integrations: ['Salesforce', 'Linear', 'Gamma'],
        roi: 'Saves 3 days/mo',
        impact: 'Exec Alignment',
      },
      {
        agent_id: 'ghosted-deal-reviver',
        name: 'Ghosted Deal Reviver',
        intent: 'Identifies stalled deals and auto-generates personalised re-engagement sequences.',
        integrations: ['HubSpot', 'OpenAI', 'Slack'],
        roi: 'Saves 6 hrs/wk',
        impact: 'Pipeline Recovery',
      },
    ],
  },
];

/** Category definitions for the interactive filter */
export const CATEGORIES = [
  { id: 'sales-revenue',     label: 'Sales & Revenue',    iconPlaceholder: 'TrendingUp' },
  { id: 'product-strategy',  label: 'Product Strategy',   iconPlaceholder: 'Layers' },
  { id: 'customer-success',  label: 'Customer Success',   iconPlaceholder: 'Shield' },
  { id: 'exec-operations',   label: 'Exec Operations',    iconPlaceholder: 'Activity' },
] as const;

export type CategoryId = typeof CATEGORIES[number]['id'];

/** Map a category label to its filter ID */
export function categoryLabelToId(label: string): CategoryId | null {
  const map: Record<string, CategoryId> = {
    'Sales & Revenue': 'sales-revenue',
    'Product Strategy': 'product-strategy',
    'Customer Success': 'customer-success',
    'Exec Operations': 'exec-operations',
  };
  return map[label] ?? null;
}

/** Check if an agent matches a category filter */
export function agentMatchesCategory(agent: { category: string; target_roles?: string[] | null }, categoryId: CategoryId): boolean {
  const catLabel = CATEGORIES.find(c => c.id === categoryId)?.label;
  if (!catLabel) return false;
  if (agent.category === catLabel) return true;
  // Also check target_roles for broader matching
  const roles = (agent.target_roles ?? []) as string[];
  return roles.some(r => r.toLowerCase().includes(catLabel.toLowerCase().split(' ')[0].toLowerCase()));
}
