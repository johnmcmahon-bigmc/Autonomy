/**
 * Single source of truth for all integrations across the Vee marketplace.
 *
 * Each integration is defined ONCE here. Categories reference integrations by
 * key — the same object is used regardless of how many categories it appears in.
 */
import { ElementType } from 'react';
import {
  EssentialsCategoryIcon,
  CrmCategoryIcon,
  DataCategoryIcon,
  EngineeringCategoryIcon,
  AiCategoryIcon,
  MediaCategoryIcon,
  SecurityCategoryIcon,
} from '@/components/integrations/CategoryIcons';

// ── Types ────────────────────────────────────────────────────────────────────

export interface IntegrationDef {
  key: string;
  name: string;
  description: string;
  /** True = not yet available; renders LGDL "Coming Soon" pill instead of Detail button */
  comingSoon?: boolean;
  /** True = baked into the platform, always treated as connected */
  builtIn?: boolean;
}

export interface CategoryDef {
  title: string;
  icon: ElementType;
  /** Ordered list of integration keys that belong to this category */
  keys: string[];
}

// ── Integration Registry ─────────────────────────────────────────────────────

export const INTEGRATION_REGISTRY: Record<string, IntegrationDef> = {
  // ── Essentials ──────────────────────────────────────────────────────────
  hubspot:            { key: 'hubspot',            name: 'HubSpot',           description: 'CRM, marketing automation, and sales pipeline' },
  lightfield:         { key: 'lightfield',         name: 'Lightfield',        description: 'AI-native CRM with transcript intelligence, workflow triggers, and knowledge sync' },
  linear:             { key: 'linear',             name: 'Linear',            description: 'Issue tracking for fast-moving product teams' },
  slack:              { key: 'slack',              name: 'Slack',             description: 'Team messaging, alerts, and notifications' },
  teams:              { key: 'teams',              name: 'Microsoft Teams',   description: 'Enterprise collaboration and video meetings' },
  notion:             { key: 'notion',             name: 'Notion',            description: 'Knowledge management and documentation' },
  jira:               { key: 'jira',               name: 'Jira',              description: 'Issue tracking and project management' },
  github:             { key: 'github',             name: 'GitHub',            description: 'Code repositories, PRs, and CI/CD' },
  openai:             { key: 'openai',             name: 'OpenAI',            description: 'GPT-4 and reasoning models for Think nodes' },
  claude:             { key: 'claude',             name: 'Claude',            description: "Anthropic's Claude for intelligent analysis" },
  salesforce:         { key: 'salesforce',         name: 'Salesforce',        description: 'Enterprise CRM and revenue cloud', comingSoon: true },
  gitlab:             { key: 'gitlab',             name: 'GitLab',            description: 'DevSecOps platform with CI/CD pipelines', comingSoon: true },
  figma:              { key: 'figma',              name: 'Figma',             description: 'Collaborative design and prototyping', comingSoon: true },

  // ── CRM & Customer Experience ────────────────────────────────────────────
  pipedrive:          { key: 'pipedrive',          name: 'Pipedrive',         description: 'Sales CRM with visual pipelines and deal tracking' },
  zendesk:            { key: 'zendesk',            name: 'Zendesk',           description: 'Customer support and help desk platform' },
  intercom:           { key: 'intercom',           name: 'Intercom',          description: 'Customer messaging and support automation' },
  front:              { key: 'front',              name: 'Front',             description: 'Shared inbox and customer communication hub', comingSoon: true },
  canny:              { key: 'canny',              name: 'Canny',             description: 'Customer feedback management and roadmap' },
  productlane:        { key: 'productlane',        name: 'Productlane',       description: 'Connect customer feedback to your roadmap', comingSoon: true },

  // ── Data, Enrichment & Analytics ────────────────────────────────────────
  stripe:             { key: 'stripe',             name: 'Stripe',            description: 'Payment processing and revenue analytics' },
  clay:               { key: 'clay',               name: 'Clay',              description: 'Data enrichment and lead intelligence' },
  apollo:             { key: 'apollo',             name: 'Apollo',            description: 'B2B contact database and sequencing' },
  zoominfo:           { key: 'zoominfo',           name: 'ZoomInfo',          description: 'B2B intelligence and prospecting data' },
  airbyte:            { key: 'airbyte',            name: 'Airbyte',           description: 'Open-source data integration pipelines', comingSoon: true },
  fivetran:           { key: 'fivetran',           name: 'Fivetran',          description: 'Automated data connectors and pipelines', comingSoon: true },
  datadog:            { key: 'datadog',            name: 'Datadog',           description: 'Infrastructure monitoring and observability', comingSoon: true },
  retool:             { key: 'retool',             name: 'Retool',            description: 'Internal tool builder for operational workflows', comingSoon: true },
  jellyfish:          { key: 'jellyfish',          name: 'Jellyfish',         description: 'Engineering intelligence and ROI reporting', comingSoon: true },

  // ── Product & Engineering ────────────────────────────────────────────────
  'azure-devops':     { key: 'azure-devops',       name: 'Azure DevOps',      description: 'Microsoft DevOps platform and CI/CD' },
  productboard:       { key: 'productboard',       name: 'Productboard',      description: 'Product management and roadmapping platform' },
  prodpad:            { key: 'prodpad',            name: 'ProdPad',           description: 'Continuous product discovery and roadmapping' },
  sentry:             { key: 'sentry',             name: 'Sentry',            description: 'Error tracking and performance monitoring', comingSoon: true },
  pagerduty:          { key: 'pagerduty',          name: 'PagerDuty',         description: 'Incident management and on-call scheduling', comingSoon: true },
  'incident-io':      { key: 'incident-io',        name: 'incident.io',       description: 'Modern incident management platform', comingSoon: true },
  vercel:             { key: 'vercel',             name: 'Vercel',            description: 'Frontend deployment and preview environments', comingSoon: true },

  // ── AI & Intelligence Models ─────────────────────────────────────────────
  gemini:             { key: 'gemini',             name: 'Gemini',            description: "Google's multimodal AI reasoning model" },
  cursor:             { key: 'cursor',             name: 'Cursor MCP',        description: 'Connect Vee agents directly to Cursor IDE context', comingSoon: true },
  devin:              { key: 'devin',              name: 'Devin',             description: "Cognition's autonomous software engineer", comingSoon: true },

  // ── Media, Assets & Communication ───────────────────────────────────────
  heygen:             { key: 'heygen',             name: 'HeyGen',            description: 'AI avatar video generation for GTM enablement' },
  synthesia:          { key: 'synthesia',          name: 'Synthesia',         description: 'AI video production at enterprise scale' },
  elevenlabs:         { key: 'elevenlabs',         name: 'ElevenLabs',        description: 'Voice cloning and AI narration' },
  gamma:              { key: 'gamma',              name: 'Gamma',             description: 'AI-powered presentations and documents' },
  outlook:            { key: 'outlook',            name: 'Outlook',           description: 'Microsoft email and calendar integration' },
  'google-workspace': { key: 'google-workspace',   name: 'Google Workspace',  description: 'Gmail, Docs, Sheets, and Drive' },
  linkedin:           { key: 'linkedin',           name: 'LinkedIn',          description: 'Publish thought leadership and company updates' },
  twilio:             { key: 'twilio',             name: 'Twilio',            description: 'SMS and WhatsApp messaging for agentic alerts' },
  powerpoint:         { key: 'powerpoint',         name: 'PowerPoint',        description: 'Create branded decks using your org\'s master templates — battlecards, QBRs, launch packs, and more', builtIn: true },
  sendgrid:           { key: 'sendgrid',           name: 'SendGrid',          description: 'Transactional email with dynamic templates for delivery flows' },
  email:              { key: 'email',              name: 'Email',             description: 'SMTP/IMAP email delivery and parsing', comingSoon: true },
  loom:               { key: 'loom',               name: 'Loom',              description: 'Async video messaging and screen recording', comingSoon: true },
  descript:           { key: 'descript',           name: 'Descript',          description: 'AI-powered video and podcast editing', comingSoon: true },
  discord:            { key: 'discord',            name: 'Discord',           description: 'Community and team communication server', comingSoon: true },
  raycast:            { key: 'raycast',            name: 'Raycast',           description: 'Productivity launcher with AI extensions', comingSoon: true },

  // ── Security & Compliance ────────────────────────────────────────────────
  drata:              { key: 'drata',              name: 'Drata',             description: 'Security compliance automation platform', comingSoon: true },
  vanta:              { key: 'vanta',              name: 'Vanta',             description: 'Automated security and compliance monitoring', comingSoon: true },
  aikido:             { key: 'aikido',             name: 'Aikido Security',   description: 'Developer-first application security platform', comingSoon: true },
  orca:               { key: 'orca',               name: 'Orca Security',     description: 'Cloud security platform and CSPM', comingSoon: true },
};

// ── Category Definitions ─────────────────────────────────────────────────────

export const CATEGORIES: Record<string, CategoryDef> = {
  essentials: {
    title: 'Essentials',
    icon: EssentialsCategoryIcon,
    keys: ['hubspot', 'lightfield', 'slack', 'teams', 'notion', 'github', 'openai', 'claude', 'gemini', 'google-workspace', 'outlook'],
  },
  sales: {
    title: 'Sales',
    icon: CrmCategoryIcon,
    keys: ['hubspot', 'lightfield', 'salesforce', 'pipedrive', 'apollo', 'zoominfo', 'clay', 'stripe', 'linkedin', 'sendgrid', 'front'],
  },
  data: {
    title: 'Data',
    icon: DataCategoryIcon,
    keys: ['clay', 'apollo', 'zoominfo', 'stripe', 'airbyte', 'fivetran', 'datadog', 'retool', 'jellyfish'],
  },
  product: {
    title: 'Product',
    icon: EngineeringCategoryIcon,
    keys: ['linear', 'jira', 'azure-devops', 'github', 'productboard', 'prodpad', 'gitlab', 'sentry', 'pagerduty', 'incident-io', 'vercel', 'figma', 'canny', 'productlane', 'zendesk', 'intercom'],
  },
  intelligence: {
    title: 'Intelligence',
    icon: AiCategoryIcon,
    keys: ['openai', 'claude', 'gemini', 'lightfield', 'cursor', 'devin'],
  },
  media: {
    title: 'Media',
    icon: MediaCategoryIcon,
    keys: ['heygen', 'synthesia', 'elevenlabs', 'gamma', 'powerpoint', 'loom', 'descript', 'twilio', 'sendgrid', 'email', 'discord', 'raycast', 'linkedin', 'outlook', 'google-workspace'],
  },
  security: {
    title: 'Security',
    icon: SecurityCategoryIcon,
    keys: ['drata', 'vanta', 'aikido', 'orca'],
  },
};

// ── Derived helpers ──────────────────────────────────────────────────────────

/** Flat array of all unique integration definitions, deduped by key */
export const ALL_INTEGRATIONS: IntegrationDef[] = Object.values(INTEGRATION_REGISTRY);

/** Get all integrations for a given category, resolved from registry */
export function getCategoryIntegrations(categoryKey: string): IntegrationDef[] {
  const cat = CATEGORIES[categoryKey];
  if (!cat) return [];
  return cat.keys.map(k => INTEGRATION_REGISTRY[k]).filter(Boolean);
}

// Canonical "is connected" rule for an integration: a row exists in the DB
// OR the registry def is marked builtIn (baked-in by the platform). Both the
// Apps page and the Workspace landing read through this so their counts can't
// silently drift apart again.
export function isIntegrationConnected(
  def: IntegrationDef,
  connectedTypes: Set<string>,
): boolean {
  return connectedTypes.has(def.key) || !!def.builtIn;
}

// Flat list of slugs the user has connected — DB rows first, then any builtIn
// registry entries that weren't already in the DB. Order preserved so the
// landing's AppsConnectedBar shows DB-connected apps before built-ins.
export function getConnectedIntegrationKeys(connectedTypes: Set<string>): string[] {
  const dbConnected = Array.from(connectedTypes);
  const builtInKeys = ALL_INTEGRATIONS
    .filter(i => i.builtIn && !connectedTypes.has(i.key))
    .map(i => i.key);
  return [...dbConnected, ...builtInKeys];
}
