// ── Pricing & Credits Data Layer ─────────────────────────────────────────────
// Single source of truth for all pricing page content. Imported by both
// /pricing and /pricing/how-credits-work pages.

// ── Types ────────────────────────────────────────────────────────────────────

export type BillingPeriod = 'monthly' | 'annual';

export interface PricingTier {
  id: 'pro' | 'max' | 'ultra';
  name: string;
  tagline: string;
  priceMonthly: number | null;
  priceAnnual: number | null;
  priceSuffix?: string;
  creditsPerMonth: string;
  overageRate: string;
  ctaText: string;
  ctaVariant: 'primary' | 'outline';
  highlighted: boolean;
  highlightLabel?: string;
  trialInfo?: string;
  gettingStarted: string;
  features: string[];
}

export interface ComparisonFeature {
  name: string;
  tooltip?: string;
  pro: string | boolean;
  max: string | boolean;
  ultra: string | boolean;
}

export interface ComparisonCategory {
  name: string;
  features: ComparisonFeature[];
}

export interface CognitiveEngine {
  tier: string;
  models: string[];
  modelIcons: string[];
  credits: number;
  description: string;
}

export interface PremiumExecutionItem {
  name: string;
  icon: string;
  credits: number | string;
  description: string;
}

export interface PremiumExecutionCategory {
  category: string;
  items: PremiumExecutionItem[];
}

export interface TeardownStep {
  label: string;
  icon?: string;
  credits: number;
}

export interface AgentTeardown {
  id: string;
  name: string;
  totalCredits: number;
  mathExpression: string;
  steps: TeardownStep[];
}

// ── Pricing Tiers ────────────────────────────────────────────────────────────

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'For small/startup teams',
    priceMonthly: 189,
    priceAnnual: 149,
    creditsPerMonth: '10,000',
    overageRate: '$15 per 1,000 credits',
    ctaText: 'Start Free Trial',
    ctaVariant: 'primary',
    highlighted: false,
    trialInfo: '14-Day Free Trial (2,500 Trial Credits)',
    gettingStarted: '14-Day Free Trial (2,500 Trial Credits)',
    features: [
      'Unmetered Connective Tissue',
      'Unlimited Agents & Workflows',
      'Flat-Rate Predictable AI Runs',
      'Premium AI Asset Generation',
      'Unlimited Seats',
      '5 Concurrent Workflow Runs',
    ],
  },
  {
    id: 'max',
    name: 'Max',
    tagline: 'For scaling GTM teams',
    priceMonthly: 599,
    priceAnnual: 499,
    creditsPerMonth: '50,000',
    overageRate: '$12 per 1,000 credits',
    ctaText: 'Get Started',
    ctaVariant: 'primary',
    highlighted: true,
    highlightLabel: 'Recommended',
    gettingStarted: 'Direct Purchase',
    features: [
      'Everything in Pro, plus:',
      '50,000 Monthly Credits',
      'Up to 3 Workspaces',
      '25 Concurrent Workflow Runs',
      'Dynamic Battlecards & ICP',
      'Priority Support',
    ],
  },
  {
    id: 'ultra',
    name: 'Ultra',
    tagline: 'For enterprise scale GTM',
    priceMonthly: 1799,
    priceAnnual: 1499,
    priceSuffix: '+',
    creditsPerMonth: '250,000',
    overageRate: '$10 per 1,000 credits',
    ctaText: 'Get Started',
    ctaVariant: 'outline',
    highlighted: false,
    highlightLabel: 'Enterprise',
    gettingStarted: 'Direct Purchase',
    features: [
      'Everything in Max, plus:',
      '250,000 Monthly Credits',
      'Unlimited Workspaces',
      'Custom / Unlimited Concurrency',
      'SSO / SAML & SCIM',
      'Dedicated CSM & RevOps Expert',
    ],
  },
];

// ── Comparison Matrix ────────────────────────────────────────────────────────

export const COMPARISON_CATEGORIES: ComparisonCategory[] = [
  {
    name: 'Core Execution & AI',
    features: [
      {
        name: 'Unmetered Connective Tissue (Logic/CRM Sync)',
        tooltip:
          'All internal routing, standard API GET/POST requests, and logic gates cost 0 credits. Build complex systems without anxiety.',
        pro: true,
        max: true,
        ultra: true,
      },
      { name: 'Unlimited Agents & Workflows', pro: true, max: true, ultra: true },
      { name: 'Flat-Rate Predictable AI Runs', pro: true, max: true, ultra: true },
      {
        name: 'Premium AI Asset Generation (HeyGen/ElevenLabs)',
        pro: true,
        max: true,
        ultra: true,
      },
      { name: 'Bring Your Own Key (BYOK)', pro: 'Coming Soon', max: 'Coming Soon', ultra: 'Coming Soon' },
    ],
  },
  {
    name: 'The GTM System of Record (Vee Exclusive)',
    features: [
      {
        name: 'Magic Import (AI Ingestion & Auto-Setup)',
        tooltip:
          'Upload PDFs, paste URLs, or connect Notion — Vee auto-populates your ICP, Battlecards, and Value Props.',
        pro: true,
        max: true,
        ultra: true,
      },
      { name: 'ICP & Buyer Persona Central', pro: 'Static Profiles', max: 'AI-Auto Updating', ultra: 'AI-Auto Updating' },
      {
        name: 'Competitor Battlecards & Positioning Canvas',
        pro: true,
        max: 'Dynamic',
        ultra: 'Dynamic',
      },
      { name: 'Product & Service Messaging', pro: true, max: true, ultra: true },
      {
        name: 'Enablement Hub (Sales, Product, Success, Support)',
        pro: '1',
        max: '2',
        ultra: 'All',
      },
      { name: 'Product/Service Launch Plans', pro: false, max: true, ultra: true },
    ],
  },
  {
    name: 'Collaboration & Workspaces',
    features: [
      { name: 'Seats', pro: 'Unlimited', max: 'Unlimited', ultra: 'Unlimited' },
      {
        name: 'Workspaces (Departmental Sandboxes)',
        tooltip: 'Isolate departments with their own agents, credentials, and credit quotas.',
        pro: '1 (Global)',
        max: 'Up to 3',
        ultra: 'Unlimited',
      },
      { name: 'Shared Credentials & Connections', pro: true, max: true, ultra: true },
    ],
  },
  {
    name: 'Workflows & Concurrency',
    features: [
      { name: 'Concurrent Workflow Runs', pro: '5', max: '25', ultra: 'Custom / Unlimited' },
      { name: 'Concurrent Agent Interactions', pro: '10', max: '50', ultra: 'Custom / Unlimited' },
      {
        name: 'Intelligent Workflow Queuing',
        pro: 'Standard',
        max: 'Priority',
        ultra: 'Dedicated Enterprise Queues',
      },
      { name: 'Webhooks', pro: true, max: true, ultra: true },
    ],
  },
  {
    name: 'Admin, Security & Governance',
    features: [
      {
        name: 'Role-Based Access Control (RBAC)',
        pro: 'Basic (Admin / Member)',
        max: 'Granular (Creator, Approver, Analyst)',
        ultra: 'Bespoke Custom Roles',
      },
      {
        name: 'Human-in-the-Loop (HITL) Approval Gates',
        pro: false,
        max: 'Advanced',
        ultra: 'Bespoke Hierarchies',
      },
      {
        name: 'Workspace Credit Quotas (Cost Control)',
        tooltip: 'Set monthly credit limits per workspace to control spend across departments.',
        pro: false,
        max: true,
        ultra: true,
      },
      { name: 'Single Sign-On (SSO / SAML)', pro: false, max: false, ultra: true },
      { name: 'Automated User Provisioning (SCIM)', pro: false, max: false, ultra: true },
      { name: 'Audit Logs', pro: '30 Days', max: '1 Year', ultra: 'Unlimited / Custom Retention' },
    ],
  },
  {
    name: 'Support & Success',
    features: [
      { name: 'Dedicated Onboarding', pro: false, max: true, ultra: 'Bespoke Implementation' },
      { name: 'Support Level', pro: 'Standard Email', max: 'Priority Support', ultra: 'Dedicated CSM' },
      { name: 'Embedded RevOps Expert', pro: false, max: false, ultra: true },
      { name: 'Custom Legal & MSA Review', pro: false, max: false, ultra: true },
    ],
  },
];

// ── Connective Tissue (0 Credits) ───────────────────────────────────────────

export const CONNECTIVE_TISSUE_APPS = [
  { name: 'HubSpot', category: 'Systems of Record' },
  { name: 'HubSpot Service', category: 'Systems of Record', displayName: 'HubSpot Service' },
  { name: 'Salesforce', category: 'Systems of Record' },
  { name: 'Stripe', category: 'Systems of Record' },
  { name: 'Jira', category: 'Systems of Record' },
  { name: 'Linear', category: 'Systems of Record' },
  { name: 'Productboard', category: 'Systems of Record' },
  { name: 'Pipedrive', category: 'Systems of Record' },
  { name: 'Canny', category: 'Systems of Record' },
  { name: 'Azure DevOps', category: 'Systems of Record' },
  { name: 'Vee', category: 'Systems of Record' },
  { name: 'Outlook', category: 'Systems of Record' },
  { name: 'Notion', category: 'Systems of Record' },
  { name: 'ProdPad', category: 'Systems of Record' },
  { name: 'Zendesk', category: 'Systems of Record' },
  { name: 'GitHub', category: 'Systems of Record' },
  { name: 'Slack', category: 'Communications' },
  { name: 'MS Teams', category: 'Communications' },
  { name: 'Google Workspace', category: 'Communications' },
  { name: 'LinkedIn', category: 'Social' },
  { name: 'Intercom', category: 'Communications' },
  { name: 'Figma', category: 'Systems of Record' },
  { name: 'SendGrid', category: 'Communications' },
];

// ── Cognitive Engines ────────────────────────────────────────────────────────

export const COGNITIVE_ENGINES: CognitiveEngine[] = [
  {
    tier: 'Fast AI',
    models: ['OpenAI (GPT5-nano)', 'Gemini (2.5 Flash)', 'Claude (Haiku 4.5)'],
    modelIcons: ['OpenAI', 'Gemini', 'Claude'],
    credits: 2,
    description: 'Used for rapid triage, data formatting, and basic conditional logic.',
  },
  {
    tier: 'Balanced AI',
    models: ['OpenAI (GPT5-mini)', 'Gemini (2.5 Pro)', 'Claude (Sonnet 4.6)'],
    modelIcons: ['OpenAI', 'Gemini', 'Claude'],
    credits: 10,
    description: 'Used for standard drafting, summarisation, and routine synthesis.',
  },
  {
    tier: 'Smart AI',
    models: ['OpenAI (GPT5)', 'Gemini (3.1 Pro)', 'Claude (Opus 4.7)'],
    modelIcons: ['OpenAI', 'Gemini', 'Claude'],
    credits: 40,
    description: 'Used for deep strategic reasoning, code generation, and complex analysis.',
  },
];

// ── Premium Execution ────────────────────────────────────────────────────────

export const PREMIUM_EXECUTION: PremiumExecutionCategory[] = [
  {
    category: 'Premium Data',
    items: [
      {
        name: 'Clay',
        icon: 'Clay',
        credits: 50,
        description: 'Agents query third-party databases to append missing B2B firmographics (per contact, read or write).',
      },
      {
        name: 'Apollo',
        icon: 'Apollo',
        credits: 50,
        description: 'Agents query third-party databases to append missing B2B firmographics (per contact, read or write).',
      },
      {
        name: 'ZoomInfo',
        icon: 'ZoomInfo',
        credits: 50,
        description: 'Agents query third-party databases to append missing B2B firmographics (per contact, read or write).',
      },
    ],
  },
  {
    category: 'Premium Delivery',
    items: [
      {
        name: 'Twilio (SMS)',
        icon: 'Twilio',
        credits: 30,
        description: 'Agents bypass inboxes to deliver direct-to-device alerts and outreach.',
      },
      {
        name: 'Twilio (WhatsApp)',
        icon: 'WhatsApp',
        credits: 25,
        description: 'Captures Meta\'s pass-through template fees for WhatsApp delivery.',
      },
      {
        name: 'Email',
        icon: 'Email',
        credits: 5,
        description: 'Personalised, deliverable email sends — covers infrastructure, deliverability, and warm-up.',
      },
    ],
  },
  {
    category: 'Generative Assets',
    items: [
      {
        name: 'ElevenLabs (Voice)',
        icon: 'ElevenLabs',
        credits: 75,
        description: 'Agents clone voices to drop hyper-personalised audio messages (per 30s).',
      },
      {
        name: 'Gamma (Pitch Decks)',
        icon: 'Gamma',
        credits: 150,
        description: 'Replaces hours of manual formatting with instant commercial collateral (per deck).',
      },
      {
        name: 'PowerPoint (Decks)',
        icon: 'PowerPoint',
        credits: 100,
        description: 'Branded decks rendered against your org\'s master templates — battlecards, QBRs, launch packs (per deck).',
      },
      {
        name: 'HeyGen / Synthesia (Video)',
        icon: 'HeyGen',
        credits: 200,
        description: 'Agents render photorealistic sales avatars for outbound prospecting (per minute).',
      },
    ],
  },
];

// ── Agent Teardowns (Worked Examples) ────────────────────────────────────────

export const AGENT_TEARDOWNS: AgentTeardown[] = [
  {
    id: 'bug-ticket-triage',
    name: 'Bug Ticket Triage & Labelling',
    totalCredits: 2,
    mathExpression: '0 + 2 + 0 = 2',
    steps: [
      { label: 'Trigger (Zendesk)', icon: 'Zendesk', credits: 0 },
      { label: 'Fast AI (Classify severity)', icon: 'OpenAI', credits: 2 },
      { label: 'POST (Jira)', icon: 'Jira', credits: 0 },
    ],
  },
  {
    id: 'ghosted-pipeline-reviver',
    name: 'The Ghosted Pipeline Reviver',
    totalCredits: 10,
    mathExpression: '0 + 0 + 10 + 0 = 10',
    steps: [
      { label: 'Trigger (HubSpot)', icon: 'HubSpot', credits: 0 },
      { label: 'GET (News)', credits: 0 },
      { label: 'Balanced AI (Draft email)', icon: 'OpenAI', credits: 10 },
      { label: 'POST (HubSpot Drafts)', icon: 'HubSpot', credits: 0 },
    ],
  },
  {
    id: 'payment-failure-router',
    name: 'Real-Time Payment Failure Router',
    totalCredits: 32,
    mathExpression: '0 + 0 + 2 + 30 = 32',
    steps: [
      { label: 'Trigger (Stripe)', icon: 'Stripe', credits: 0 },
      { label: 'GET (HubSpot)', icon: 'HubSpot', credits: 0 },
      { label: 'Fast AI (Draft alert)', icon: 'OpenAI', credits: 2 },
      { label: 'Delivery (Twilio SMS)', icon: 'Twilio', credits: 30 },
    ],
  },
  {
    id: 'strategic-feedback-review',
    name: 'Strategic Feedback Review',
    totalCredits: 40,
    mathExpression: '0 + 0 + 0 + 40 + 0 + 0 = 40',
    steps: [
      { label: 'Trigger', credits: 0 },
      { label: '4x Data GET (HubSpot, Notion, Productboard)', icon: 'HubSpot', credits: 0 },
      { label: 'Formatters + Aggregator', credits: 0 },
      { label: 'Smart AI (Strategic Synthesis)', icon: 'OpenAI', credits: 40 },
      { label: 'Gatekeeper', credits: 0 },
      { label: 'Delivery (Teams)', icon: 'MS Teams', credits: 0 },
    ],
  },
  {
    id: 'pipeline-review-prep',
    name: 'Pipeline Review Prep Analyst',
    totalCredits: 40,
    mathExpression: '0 + 0 + 40 + 0 = 40',
    steps: [
      { label: 'Trigger (Schedule)', credits: 0 },
      { label: 'GET (HubSpot deals)', icon: 'HubSpot', credits: 0 },
      { label: 'Smart AI (Synthesise risk/talking points)', icon: 'OpenAI', credits: 40 },
      { label: 'POST (Notion)', icon: 'Notion', credits: 0 },
    ],
  },
  {
    id: 'incident-post-mortem',
    name: 'Incident Post-Mortem Drafter',
    totalCredits: 40,
    mathExpression: '0 + 0 + 40 + 0 = 40',
    steps: [
      { label: 'Trigger (Jira)', icon: 'Jira', credits: 0 },
      { label: 'GET (GitHub, Slack)', icon: 'GitHub', credits: 0 },
      { label: 'Smart AI (Compile RCA)', icon: 'OpenAI', credits: 40 },
      { label: 'POST (Notion)', icon: 'Notion', credits: 0 },
    ],
  },
  {
    id: 'welcome-voicemail',
    name: 'Automated Welcome Voicemail',
    totalCredits: 77,
    mathExpression: '0 + 2 + 75 + 0 = 77',
    steps: [
      { label: 'Trigger (Inbound)', credits: 0 },
      { label: 'Fast AI (Personalise script)', icon: 'OpenAI', credits: 2 },
      { label: 'ElevenLabs (Generate audio)', icon: 'ElevenLabs', credits: 75 },
      { label: 'Delivery (CRM)', icon: 'HubSpot', credits: 0 },
    ],
  },
  {
    id: 'abm-hunter',
    name: 'The ABM Hunter',
    totalCredits: 90,
    mathExpression: '0 + 50 + 40 + 0 = 90',
    steps: [
      { label: 'Trigger (Intent)', credits: 0 },
      { label: 'GET (Apollo/Clay)', icon: 'Clay', credits: 50 },
      { label: 'Smart AI (Analyse pain points)', icon: 'OpenAI', credits: 40 },
      { label: 'Delivery (Slack)', icon: 'Slack', credits: 0 },
    ],
  },
  {
    id: 'battlecard-builder',
    name: 'Battlecard Builder (PowerPoint)',
    totalCredits: 145,
    mathExpression: '0 + 0 + 40 + 100 + 5 = 145',
    steps: [
      { label: 'Trigger (Schedule)', credits: 0 },
      { label: 'GET (HubSpot, Productboard)', icon: 'HubSpot', credits: 0 },
      { label: 'Smart AI (Synthesise positioning)', icon: 'OpenAI', credits: 40 },
      { label: 'PowerPoint (Generate deck)', icon: 'PowerPoint', credits: 100 },
      { label: 'Delivery (Email)', icon: 'Email', credits: 5 },
    ],
  },
  {
    id: 'board-readiness',
    name: 'Board Readiness Agent',
    totalCredits: 195,
    mathExpression: '0 + 0 + 40 + 150 + 5 = 195',
    steps: [
      { label: 'Trigger (Schedule)', credits: 0 },
      { label: 'GET (Stripe, Jira, CRM)', icon: 'Stripe', credits: 0 },
      { label: 'Smart AI (Synthesise)', icon: 'OpenAI', credits: 40 },
      { label: 'Gamma (Generate deck)', icon: 'Gamma', credits: 150 },
      { label: 'Delivery (Email)', icon: 'Email', credits: 5 },
    ],
  },
  {
    id: 'ai-video-sdr',
    name: 'Personalised AI Video SDR',
    totalCredits: 295,
    mathExpression: '0 + 50 + 40 + 200 + 5 = 295',
    steps: [
      { label: 'Trigger (HubSpot Lead)', icon: 'HubSpot', credits: 0 },
      { label: 'GET (Clay)', icon: 'Clay', credits: 50 },
      { label: 'Smart AI (Hyper-personalise script)', icon: 'OpenAI', credits: 40 },
      { label: 'HeyGen (1-min video)', icon: 'HeyGen', credits: 200 },
      { label: 'Delivery (Email)', icon: 'Email', credits: 5 },
    ],
  },
  {
    id: 'sales-manager-briefing',
    name: 'Sales Manager Briefing — Max Path',
    totalCredits: 339,
    mathExpression: '2 + 40 + 20 + 200 + 75 + 2 + 0 = 339',
    steps: [
      { label: 'Fast AI (Condition)', icon: 'OpenAI', credits: 2 },
      { label: 'Smart AI (Full Briefing)', icon: 'OpenAI', credits: 40 },
      { label: '2x Balanced AI (Video + Voice Scripts)', icon: 'OpenAI', credits: 20 },
      { label: 'HeyGen (Render video)', icon: 'HeyGen', credits: 200 },
      { label: 'ElevenLabs (Voice)', icon: 'ElevenLabs', credits: 75 },
      { label: 'Fast AI (Title)', icon: 'OpenAI', credits: 2 },
      { label: 'Delivery (Notion + Teams)', icon: 'Notion', credits: 0 },
    ],
  },
  {
    id: 'weekly-sales-video',
    name: 'Weekly Sales Video Briefing',
    totalCredits: 440,
    mathExpression: '0 + 0 + 40 + 400 + 0 = 440',
    steps: [
      { label: 'Trigger (Schedule)', credits: 0 },
      { label: 'GET (HubSpot)', icon: 'HubSpot', credits: 0 },
      { label: 'Smart AI (Summarise)', icon: 'OpenAI', credits: 40 },
      { label: 'HeyGen (2-min VP avatar video)', icon: 'HeyGen', credits: 400 },
      { label: 'Delivery (Teams)', icon: 'MS Teams', credits: 0 },
    ],
  },
];

// ── Helper ───────────────────────────────────────────────────────────────────

export function getPrice(tier: PricingTier, period: BillingPeriod): string {
  const price = period === 'annual' ? tier.priceAnnual : tier.priceMonthly;
  if (price === null) return 'Custom';
  return `$${price.toLocaleString()}`;
}
