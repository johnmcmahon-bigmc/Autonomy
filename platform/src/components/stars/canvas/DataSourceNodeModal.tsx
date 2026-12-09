import { useState, useCallback, useEffect, useRef } from 'react';
import type { Node } from '@xyflow/react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { X, AlertCircle } from "@/components/icons/ds";
import { Settings2 } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { DataIcon } from './icons/FlowIcons';
import { getNodeLogo } from '@/lib/integrationIcons';
import { cn } from '@/lib/utils';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { setRLSContext } from '@/lib/supabaseRLS';
import { useApolloEnrichmentPreview, useApolloDiscoveryPreview } from '@/hooks/useApolloPreview';
import { VEE_OBJECTS, VEE_OBJECT_KEYS, canonicalObjectKey, type VeeObjectKey, type SelectorSpec } from '@/lib/veeObjects';
import { RecordSelectorPicker } from './RecordSelectorPicker';

// ── Types ─────────────────────────────────────────────────────────────────────

interface DataSourceNodeModalProps {
  node: Node | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

interface ParsedCondition {
  field: string;
  operator: string;
  value: string;
  /** Linear only: maps the user's words to an immutable state category */
  linearStateGroup?: 'completed' | 'started' | 'unstarted' | 'canceled' | 'paused' | 'delayed';
}

interface ParsedQuery {
  object: string;
  conditions: ParsedCondition[];
  maxResults: number;
  lookback: string;
  /** Linear only: which date column to filter on */
  dateField?: 'completed_at' | 'target_date' | 'linear_created_at' | 'created_at' | 'updated_at' | 'due_date' | 'start_date';
  /** Linear only: ISO 8601 date range for the temporal filter */
  temporalBounds?: { from?: string; to?: string };
  /** Linear only: 0 = flat, 1 = include child Issues on Projects */
  relationalDepth?: number;
  /** Linear only: target_date < now AND status not completed/canceled */
  isDelayed?: boolean;
  /** Apollo only: API-shape query payload built by the NL parser, sent
   *  verbatim to the apollo-search edge function. Conditions[] above is
   *  the human-readable mirror used to render the Query tab. */
  apolloQuery?: {
    person_titles?: string[];
    person_seniorities?: string[];
    organization_locations?: string[];
    q_keywords?: string;
  };
}

/** Enrichment-mode input bundle. Apollo's only mode (besides Discovery)
 *  is single-record lookup via /people/match — no NL textarea, just a
 *  small set of fields the user fills directly. */
interface EnrichmentInput {
  email?: string;
  domain?: string;
  first_name?: string;
  last_name?: string;
  company_name?: string;
  linkedin_url?: string;
}

type PreviewRow = Record<string, string>;

interface SourceObject {
  mockColumns: string[];
  mockRows: PreviewRow[];
}

interface SourceConfig {
  color: string;
  subtitle: string;
  placeholder: string;
  objects: Record<string, SourceObject>;
  /**
   * Optional source-level modes. Apollo (and future ZoomInfo/Clay) split
   * between Enrichment (single-record lookup) and Discovery (boolean
   * search). When present, the modal renders a mode selector; when absent
   * the source uses the default NL → parsedQuery flow.
   */
  modes?: Array<'enrichment' | 'discovery'>;
  /** Discovery cap. Apollo: { default: 25, max: 100 } (4 pages × 25). */
  maxResults?: { default: number; max: number };
}

// ── MetaLabel ─────────────────────────────────────────────────────────────────

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── Source Registry ───────────────────────────────────────────────────────────

const SOURCE_REGISTRY: Record<string, SourceConfig> = {
  Linear: {
    color: '#594CE8',
    subtitle: 'Query engineering data with natural language',
    placeholder: "Find all Projects in the 'Launch' or 'Ready to Ship' state due within the next 14 days, within the Core Product team.",
    objects: {
      Issues: {
        mockColumns: ['Title', 'Status', 'Priority', 'Assignee'],
        mockRows: [
          { Title: 'Fix auth token expiry on mobile', Status: 'In Progress', Priority: 'High', Assignee: 'Alice Chen' },
          { Title: 'Resolve pagination bug in dashboard', Status: 'In Review', Priority: 'Medium', Assignee: 'Ben Marsh' },
          { Title: 'Update API rate limit headers', Status: 'Todo', Priority: 'Low', Assignee: 'Claire Liu' },
          { Title: 'Add retry logic to webhook handler', Status: 'In Progress', Priority: 'High', Assignee: 'Dan Park' },
          { Title: 'Migrate legacy endpoints to v2', Status: 'Backlog', Priority: 'Medium', Assignee: 'Elise Turner' },
        ],
      },
      Projects: {
        mockColumns: ['Name', 'State', 'Team', 'Target Date'],
        mockRows: [
          { Name: 'Mobile App Rewrite', State: 'In Progress', Team: 'Core Product', 'Target Date': '2026-04-15' },
          { Name: 'API Gateway Migration', State: 'Ready to Ship', Team: 'Platform', 'Target Date': '2026-03-30' },
          { Name: 'Billing Overhaul', State: 'Launch', Team: 'Growth', 'Target Date': '2026-04-01' },
          { Name: 'Data Pipeline Refactor', State: 'Planned', Team: 'Data', 'Target Date': '2026-05-10' },
          { Name: 'SSO Integration', State: 'In Progress', Team: 'Core Product', 'Target Date': '2026-04-20' },
        ],
      },
      Cycles: {
        mockColumns: ['Name', 'Status', 'Start Date', 'End Date'],
        mockRows: [
          { Name: 'Sprint 42', Status: 'Active', 'Start Date': '2026-03-17', 'End Date': '2026-03-28' },
          { Name: 'Sprint 41', Status: 'Completed', 'Start Date': '2026-03-03', 'End Date': '2026-03-14' },
          { Name: 'Sprint 43', Status: 'Upcoming', 'Start Date': '2026-03-31', 'End Date': '2026-04-11' },
          { Name: 'Sprint 40', Status: 'Completed', 'Start Date': '2026-02-17', 'End Date': '2026-02-28' },
          { Name: 'Sprint 44', Status: 'Planned', 'Start Date': '2026-04-14', 'End Date': '2026-04-25' },
        ],
      },
      Initiatives: {
        mockColumns: ['Title', 'Status', 'Progress', 'Owner'],
        mockRows: [
          { Title: 'Platform Reliability', Status: 'In Progress', Progress: '62%', Owner: 'Alice Chen' },
          { Title: 'Developer Experience', Status: 'Planned', Progress: '10%', Owner: 'Ben Marsh' },
          { Title: 'Mobile First', Status: 'In Progress', Progress: '45%', Owner: 'Claire Liu' },
          { Title: 'Data Observability', Status: 'In Review', Progress: '80%', Owner: 'Dan Park' },
          { Title: 'Security Hardening', Status: 'Active', Progress: '55%', Owner: 'Elise Turner' },
        ],
      },
    },
  },

  Productboard: {
    color: '#594CE8',
    subtitle: 'Fetch product strategy and customer feedback',
    placeholder: "Find all features with status 'in progress' in the Integrations component.",
    objects: {
      Features: {
        mockColumns: ['Name', 'Status', 'Owner', 'Component'],
        mockRows: [
          { Name: 'Zapier Integration', Status: 'In Progress', Owner: 'Alice Chen', Component: 'Integrations' },
          { Name: 'Bulk Export to CSV', Status: 'Planned', Owner: 'Ben Marsh', Component: 'Data' },
          { Name: 'Custom Role Permissions', Status: 'Released', Owner: 'Claire Liu', Component: 'Admin' },
          { Name: 'Real-time Notifications', Status: 'In Review', Owner: 'Dan Park', Component: 'Engagement' },
          { Name: 'Dark Mode', Status: 'New Idea', Owner: 'Elise Turner', Component: 'UI/UX' },
        ],
      },
      Releases: {
        mockColumns: ['Name', 'Status', 'Release Date', 'Start Date'],
        mockRows: [
          { Name: 'Q1 2026 Release', Status: 'Released', 'Release Date': '2026-03-31', 'Start Date': '2026-01-05' },
          { Name: 'Q2 2026 Release', Status: 'In Progress', 'Release Date': '2026-06-30', 'Start Date': '2026-04-01' },
          { Name: 'Hotfix 4.2.1', Status: 'Released', 'Release Date': '2026-03-15', 'Start Date': '2026-03-12' },
          { Name: 'Enterprise Launch', Status: 'Planned', 'Release Date': '2026-05-15', 'Start Date': '2026-04-10' },
          { Name: 'Mobile v2', Status: 'Planned', 'Release Date': '2026-07-01', 'Start Date': '2026-05-01' },
        ],
      },
      Notes: {
        mockColumns: ['Title', 'Source', 'Sentiment', 'Date'],
        mockRows: [
          { Title: 'Customer frustrated with CSV limits', Source: 'intercom', Sentiment: 'Negative', Date: '2026-03-18' },
          { Title: 'User loves new dashboard layout', Source: 'typeform', Sentiment: 'Positive', Date: '2026-03-19' },
          { Title: 'Request for Slack integration', Source: 'sales_call', Sentiment: 'Neutral', Date: '2026-03-20' },
          { Title: 'Onboarding feels too complex', Source: 'support', Sentiment: 'Negative', Date: '2026-03-21' },
          { Title: 'Great improvement on load times', Source: 'nps', Sentiment: 'Positive', Date: '2026-03-22' },
        ],
      },
      Components: {
        mockColumns: ['Name', 'Description'],
        mockRows: [
          { Name: 'Integrations', Description: 'Third-party integrations and API' },
          { Name: 'Admin & Security', Description: 'Permissions, SSO, audit logs' },
          { Name: 'Data Pipeline', Description: 'Import, export, ETL' },
          { Name: 'UI/UX', Description: 'Frontend experience and design' },
          { Name: 'Analytics', Description: 'Dashboards, reports, metrics' },
        ],
      },
      Objectives: {
        mockColumns: ['Name', 'Status', 'Owner', 'Progress'],
        mockRows: [
          { Name: 'Increase activation rate to 65%', Status: 'In Progress', Owner: 'Sarah Kim', Progress: '48%' },
          { Name: 'Launch Enterprise tier by Q2', Status: 'On Track', Owner: 'Mark Torres', Progress: '72%' },
          { Name: 'Reduce churn below 2%', Status: 'At Risk', Owner: 'Jess Nguyen', Progress: '30%' },
          { Name: 'Expand to EMEA market', Status: 'Planned', Owner: 'Tom Clark', Progress: '15%' },
          { Name: 'Achieve SOC 2 compliance', Status: 'In Progress', Owner: 'Priya Patel', Progress: '60%' },
        ],
      },
      Initiatives: {
        mockColumns: ['Name', 'Status', 'Timeframe Start', 'Timeframe End'],
        mockRows: [
          { Name: 'Enterprise Readiness', Status: 'In Progress', 'Timeframe Start': '2026-01-01', 'Timeframe End': '2026-06-30' },
          { Name: 'Self-Serve Growth', Status: 'Planned', 'Timeframe Start': '2026-04-01', 'Timeframe End': '2026-06-30' },
          { Name: 'Platform API v2', Status: 'In Progress', 'Timeframe Start': '2026-01-01', 'Timeframe End': '2026-03-31' },
          { Name: 'EMEA Expansion', Status: 'Planned', 'Timeframe Start': '2026-07-01', 'Timeframe End': '2026-09-30' },
          { Name: 'Mobile First', Status: 'Not Started', 'Timeframe Start': '2026-10-01', 'Timeframe End': '2026-12-31' },
        ],
      },
    },
  },

  ProdPad: {
    color: '#46446C',
    subtitle: 'Fetch product ideas and roadmap context',
    placeholder: "Get all Ideas with 'High' impact that are currently in review.",
    objects: {
      Ideas: {
        mockColumns: ['Title', 'Status', 'Impact', 'Votes'],
        mockRows: [
          { Title: 'AI-generated release notes', Status: 'In Review', Impact: 'High', Votes: '42' },
          { Title: 'Bulk user import via CSV', Status: 'Accepted', Impact: 'Medium', Votes: '29' },
          { Title: 'Custom webhook events', Status: 'In Review', Impact: 'High', Votes: '61' },
          { Title: 'Two-factor authentication', Status: 'Shipped', Impact: 'High', Votes: '88' },
          { Title: 'Kanban view for backlog', Status: 'Considering', Impact: 'Low', Votes: '14' },
        ],
      },
      'Roadmap Items': {
        mockColumns: ['Title', 'Phase', 'Status', 'Quarter'],
        mockRows: [
          { Title: 'Enterprise SSO', Phase: 'Build', Status: 'In Progress', Quarter: 'Q1 2026' },
          { Title: 'Advanced Analytics Dashboard', Phase: 'Design', Status: 'Planned', Quarter: 'Q2 2026' },
          { Title: 'API v3 Launch', Phase: 'Ship', Status: 'Ready', Quarter: 'Q1 2026' },
          { Title: 'Mobile App Beta', Phase: 'Build', Status: 'In Progress', Quarter: 'Q2 2026' },
          { Title: 'Partner Marketplace', Phase: 'Discovery', Status: 'Research', Quarter: 'Q3 2026' },
        ],
      },
      Personas: {
        mockColumns: ['Name', 'Role', 'Pain Points', 'Goals'],
        mockRows: [
          { Name: 'The Power User', Role: 'Senior Product Manager', 'Pain Points': 'Manual reporting', Goals: 'Faster insights' },
          { Name: 'The Executive', Role: 'VP of Product', 'Pain Points': 'Lack of visibility', Goals: 'Strategic alignment' },
          { Name: 'The Builder', Role: 'Software Engineer', 'Pain Points': 'Poor API docs', Goals: 'Seamless integrations' },
        ],
      },
    },
  },

  Notion: {
    color: '#46446C',
    subtitle: 'Fetch pages and structured databases',
    placeholder: "Fetch the 'Brand Voice Guidelines' page and the 'Target Audience' database from the Marketing Wiki.",
    objects: {
      Pages: {
        mockColumns: ['Title', 'Last Edited', 'Author', 'Space'],
        mockRows: [
          { Title: 'Brand Voice Guidelines', 'Last Edited': '2026-03-21', Author: 'Maya Patel', Space: 'Marketing Wiki' },
          { Title: 'Q2 2026 OKRs', 'Last Edited': '2026-03-19', Author: 'James Ford', Space: 'Strategy' },
          { Title: 'Onboarding Checklist', 'Last Edited': '2026-03-10', Author: 'Rachel Green', Space: 'People Ops' },
          { Title: 'Product Roadmap Overview', 'Last Edited': '2026-03-18', Author: 'Sam Cho', Space: 'Product' },
          { Title: 'Engineering Runbook', 'Last Edited': '2026-03-05', Author: 'Dev Bot', Space: 'Engineering' },
        ],
      },
      'Database Records': {
        mockColumns: ['Title', 'Status', 'Date', 'Tags'],
        mockRows: [
          { Title: 'Target Audience Segments', Status: 'Published', Date: '2026-03-15', Tags: 'Marketing, ICP' },
          { Title: 'Competitor Matrix', Status: 'In Progress', Date: '2026-03-20', Tags: 'Strategy' },
          { Title: 'Feature Requests Tracker', Status: 'Active', Date: '2026-03-22', Tags: 'Product, Feedback' },
          { Title: 'Launch Checklist Q2', Status: 'Draft', Date: '2026-03-18', Tags: 'Launch, GTM' },
          { Title: 'Budget Tracker 2026', Status: 'Published', Date: '2026-03-01', Tags: 'Finance' },
        ],
      },
    },
  },

  Vee: {
    color: '#594CE8',
    subtitle: 'Retrieve your Vee strategy sections',
    placeholder: "Retrieve our current Ideal Customer Profile (ICP) and Persona details for the Mid-Market Finance segment.",
    // Objects are derived from the canonical VEE_OBJECTS registry below the
    // SOURCE_REGISTRY literal — see the post-processing block.
    objects: {},
  },

  Lightfield: {
    color: '#1a1a1a',
    subtitle: 'Query CRM, meetings and transcripts with natural language',
    placeholder: "Find all Enterprise opportunities where the last meeting mentioned procurement delays or pricing concerns.",
    objects: {
      Accounts: {
        mockColumns: ['Name', 'Industry', 'ARR', 'Health'],
        mockRows: [
          { Name: 'Acme Corp',     Industry: 'SaaS',         ARR: '£480,000', Health: 'Green' },
          { Name: 'BrightData',    Industry: 'Analytics',    ARR: '£312,000', Health: 'Amber' },
          { Name: 'TechNova Ltd',  Industry: 'Cybersecurity', ARR: '£196,000', Health: 'Green' },
          { Name: 'GlobalEdge Inc', Industry: 'Logistics',   ARR: '£612,000', Health: 'Red'   },
          { Name: 'SeedCo',        Industry: 'Fintech',      ARR: '£74,500',  Health: 'Green' },
        ],
      },
      Contacts: {
        mockColumns: ['Name', 'Role', 'Seniority', 'Last Mention'],
        mockRows: [
          { Name: 'Claire Desmond', Role: 'VP Engineering', Seniority: 'Executive', 'Last Mention': '2026-05-10' },
          { Name: 'Reuben Okafor',  Role: 'Head of Data',   Seniority: 'Director',  'Last Mention': '2026-05-08' },
          { Name: 'Liang Wen',      Role: 'CISO',           Seniority: 'Executive', 'Last Mention': '2026-05-07' },
          { Name: 'Sofia Ricci',    Role: 'Procurement',    Seniority: 'Manager',   'Last Mention': '2026-05-09' },
          { Name: 'Ethan Fry',      Role: 'Founder',        Seniority: 'Executive', 'Last Mention': '2026-05-06' },
        ],
      },
      Opportunities: {
        mockColumns: ['Name', 'Stage', 'Value', 'Risk'],
        mockRows: [
          { Name: 'Acme Corp — Enterprise Expansion', Stage: 'Procurement',       Value: '£48,000', Risk: 'Legal Hold' },
          { Name: 'BrightData — Platform Upgrade',    Stage: 'Negotiation',       Value: '£72,500', Risk: 'Low' },
          { Name: 'TechNova — Renewal',               Stage: 'Closed Won',        Value: '£36,000', Risk: 'Low' },
          { Name: 'GlobalEdge — New Logo',            Stage: 'Demo Scheduled',    Value: '£54,200', Risk: 'Competitor' },
          { Name: 'SeedCo — Trial Conversion',        Stage: 'Qualification',     Value: '£12,800', Risk: 'Low' },
        ],
      },
      Meetings: {
        mockColumns: ['Title', 'Account', 'Date', 'Sentiment'],
        mockRows: [
          { Title: 'Enterprise Deal Review',    Account: 'Acme Corp',    Date: '2026-05-10', Sentiment: '0.82' },
          { Title: 'Pricing Discussion',        Account: 'BrightData',   Date: '2026-05-09', Sentiment: '0.41' },
          { Title: 'Procurement Sync',          Account: 'GlobalEdge',   Date: '2026-05-08', Sentiment: '0.28' },
          { Title: 'Renewal Health-Check',      Account: 'TechNova Ltd', Date: '2026-05-07', Sentiment: '0.74' },
          { Title: 'Discovery Call',            Account: 'SeedCo',       Date: '2026-05-06', Sentiment: '0.69' },
        ],
      },
      Transcripts: {
        mockColumns: ['Meeting', 'Topic', 'Competitor Mention', 'Excerpt'],
        mockRows: [
          { Meeting: 'Enterprise Deal Review',  Topic: 'Pricing',       'Competitor Mention': 'Salesforce', Excerpt: '"…we\'re seeing similar quotes from Salesforce."' },
          { Meeting: 'Pricing Discussion',      Topic: 'Discount',      'Competitor Mention': '—',          Excerpt: '"…can you get us 15% off on a 2-year commit?"' },
          { Meeting: 'Procurement Sync',        Topic: 'Legal',         'Competitor Mention': '—',          Excerpt: '"Legal review is causing delay until end-of-month."' },
          { Meeting: 'Renewal Health-Check',    Topic: 'Expansion',     'Competitor Mention': '—',          Excerpt: '"…interested in rolling this out to the support team."' },
          { Meeting: 'Discovery Call',          Topic: 'Pain',          'Competitor Mention': 'HubSpot',    Excerpt: '"HubSpot reporting is killing our ops team."' },
        ],
      },
      Notes: {
        mockColumns: ['Record', 'Excerpt', 'Author', 'Added'],
        mockRows: [
          { Record: 'Acme Corp — Enterprise Expansion', Excerpt: 'Champion confirmed legal review next Tue…', Author: 'Priya Shah',  Added: '2026-05-10' },
          { Record: 'BrightData — Platform Upgrade',    Excerpt: 'Procurement asked for redlines by Fri…',    Author: 'Marcus Lee',  Added: '2026-05-09' },
          { Record: 'GlobalEdge — New Logo',            Excerpt: 'Mentioned active Salesforce evaluation…',    Author: 'Nora Wallace', Added: '2026-05-08' },
          { Record: 'TechNova — Renewal',               Excerpt: 'Strong NPS — renewal locked…',               Author: 'Priya Shah',  Added: '2026-05-07' },
          { Record: 'SeedCo — Trial Conversion',        Excerpt: 'Trial usage ticked up 40% WoW…',             Author: 'Marcus Lee',  Added: '2026-05-06' },
        ],
      },
      Tasks: {
        mockColumns: ['Title', 'Owner', 'Due', 'Status'],
        mockRows: [
          { Title: 'Send rebuttal deck — Salesforce competitive', Owner: 'Priya Shah',  Due: '2026-05-12', Status: 'Open' },
          { Title: 'Legal escalation — GlobalEdge MSA',           Owner: 'Nora Wallace', Due: '2026-05-13', Status: 'In Progress' },
          { Title: 'Build expansion proposal — TechNova',          Owner: 'Marcus Lee',  Due: '2026-05-15', Status: 'Open' },
          { Title: 'Renewal QBR prep — Acme Corp',                 Owner: 'Priya Shah',  Due: '2026-05-16', Status: 'Open' },
          { Title: 'Discovery follow-up — SeedCo',                 Owner: 'Marcus Lee',  Due: '2026-05-11', Status: 'Done' },
        ],
      },
    },
  },

  Pipedrive: {
    color: '#52c49d',
    subtitle: 'Query Pipedrive CRM data with natural language',
    placeholder: "Show me all open Deals in the 'Enterprise EMEA' pipeline worth over £25k that were updated in the last 14 days.",
    objects: {
      Deals: {
        mockColumns: ['Title', 'Stage', 'Value', 'Owner'],
        mockRows: [
          { Title: 'Acme Corp — Enterprise Expansion', Stage: 'Proposal Made', Value: '£48,000', Owner: 'Priya Shah' },
          { Title: 'BrightData — Platform Upgrade', Stage: 'Negotiation', Value: '£72,500', Owner: 'Marcus Lee' },
          { Title: 'TechNova — Renewal', Stage: 'Won', Value: '£36,000', Owner: 'Priya Shah' },
          { Title: 'GlobalEdge — New Logo', Stage: 'Demo Scheduled', Value: '£54,200', Owner: 'Nora Wallace' },
          { Title: 'SeedCo — Trial Conversion', Stage: 'Qualification', Value: '£12,800', Owner: 'Marcus Lee' },
        ],
      },
      Persons: {
        mockColumns: ['Name', 'Email', 'Organization', 'Owner'],
        mockRows: [
          { Name: 'Claire Desmond', Email: 'claire@acme.com', Organization: 'Acme Corp', Owner: 'Priya Shah' },
          { Name: 'Reuben Okafor', Email: 'reuben@brightdata.io', Organization: 'BrightData', Owner: 'Marcus Lee' },
          { Name: 'Liang Wen', Email: 'liang@technova.com', Organization: 'TechNova Ltd', Owner: 'Priya Shah' },
          { Name: 'Sofia Ricci', Email: 'sofia@globaledge.com', Organization: 'GlobalEdge Inc', Owner: 'Nora Wallace' },
          { Name: 'Ethan Fry', Email: 'ethan@seedco.io', Organization: 'SeedCo', Owner: 'Marcus Lee' },
        ],
      },
      Organizations: {
        mockColumns: ['Name', 'Industry', 'Open Deals', 'Owner'],
        mockRows: [
          { Name: 'Acme Corp', Industry: 'SaaS', 'Open Deals': '3', Owner: 'Priya Shah' },
          { Name: 'BrightData', Industry: 'Analytics', 'Open Deals': '2', Owner: 'Marcus Lee' },
          { Name: 'TechNova Ltd', Industry: 'Cybersecurity', 'Open Deals': '1', Owner: 'Priya Shah' },
          { Name: 'GlobalEdge Inc', Industry: 'Logistics', 'Open Deals': '4', Owner: 'Nora Wallace' },
          { Name: 'SeedCo', Industry: 'Fintech', 'Open Deals': '1', Owner: 'Marcus Lee' },
        ],
      },
      Activities: {
        mockColumns: ['Subject', 'Type', 'Due Date', 'Done'],
        mockRows: [
          { Subject: 'Discovery call — Acme Corp', Type: 'Call', 'Due Date': '2026-04-11', Done: 'No' },
          { Subject: 'Demo — BrightData exec team', Type: 'Meeting', 'Due Date': '2026-04-12', Done: 'No' },
          { Subject: 'Follow-up — TechNova renewal', Type: 'Email', 'Due Date': '2026-04-10', Done: 'Yes' },
          { Subject: 'Contract review — GlobalEdge', Type: 'Task', 'Due Date': '2026-04-14', Done: 'No' },
          { Subject: 'Kickoff — SeedCo onboarding', Type: 'Meeting', 'Due Date': '2026-04-09', Done: 'Yes' },
        ],
      },
      Leads: {
        mockColumns: ['Title', 'Person', 'Value', 'Owner'],
        mockRows: [
          { Title: 'Inbound — Helix AI', Person: 'Joaquin Rivera', Value: '£18,000', Owner: 'Marcus Lee' },
          { Title: 'Inbound — Northlight Co', Person: 'Mei Tanaka', Value: '£9,500', Owner: 'Priya Shah' },
          { Title: 'Referral — Lumen Labs', Person: 'Idris Okonkwo', Value: '£24,000', Owner: 'Nora Wallace' },
          { Title: 'Outbound — Orbital Bio', Person: 'Hannah Weiss', Value: '£31,000', Owner: 'Marcus Lee' },
          { Title: 'Inbound — Tessera Finance', Person: 'Diego Alvarez', Value: '£14,200', Owner: 'Priya Shah' },
        ],
      },
      Notes: {
        mockColumns: ['Deal', 'Excerpt', 'Author', 'Added'],
        mockRows: [
          { Deal: 'Acme Corp — Enterprise Expansion', Excerpt: 'Security review scheduled for next Tue…', Author: 'Priya Shah', Added: '2026-04-08' },
          { Deal: 'BrightData — Platform Upgrade', Excerpt: 'Champion confirmed budget locked…', Author: 'Marcus Lee', Added: '2026-04-07' },
          { Deal: 'GlobalEdge — New Logo', Excerpt: 'Requested proposal + redlines by Fri…', Author: 'Nora Wallace', Added: '2026-04-06' },
          { Deal: 'SeedCo — Trial Conversion', Excerpt: 'Trial usage ticked up 40% WoW…', Author: 'Marcus Lee', Added: '2026-04-05' },
          { Deal: 'TechNova — Renewal', Excerpt: 'Signed — handover to CS on Mon…', Author: 'Priya Shah', Added: '2026-04-04' },
        ],
      },
    },
  },

  Stripe: {
    color: '#594CE8',
    subtitle: 'Query revenue and billing data',
    placeholder: 'Get all active subscriptions with MRR over £5k created in the last 90 days.',
    objects: {
      Subscriptions: {
        mockColumns: ['Customer', 'Plan', 'MRR', 'Status'],
        mockRows: [
          { Customer: 'Acme Corp', Plan: 'Enterprise', MRR: '£12,500', Status: 'Active' },
          { Customer: 'Bright Analytics', Plan: 'Growth', MRR: '£3,200', Status: 'Active' },
          { Customer: 'TechNova Ltd', Plan: 'Enterprise', MRR: '£9,800', Status: 'Active' },
          { Customer: 'SeedCo', Plan: 'Starter', MRR: '£490', Status: 'Past Due' },
          { Customer: 'GlobalEdge Inc', Plan: 'Growth', MRR: '£5,600', Status: 'Active' },
        ],
      },
      Invoices: {
        mockColumns: ['Customer', 'Amount', 'Status', 'Date'],
        mockRows: [
          { Customer: 'Acme Corp', Amount: '£12,500', Status: 'Paid', Date: '2026-03-01' },
          { Customer: 'TechNova Ltd', Amount: '£9,800', Status: 'Paid', Date: '2026-03-01' },
          { Customer: 'SeedCo', Amount: '£490', Status: 'Overdue', Date: '2026-02-15' },
          { Customer: 'Bright Analytics', Amount: '£3,200', Status: 'Paid', Date: '2026-03-01' },
          { Customer: 'GlobalEdge Inc', Amount: '£5,600', Status: 'Open', Date: '2026-03-18' },
        ],
      },
      Customers: {
        mockColumns: ['Name', 'Email', 'MRR', 'Created'],
        mockRows: [
          { Name: 'Acme Corp', Email: 'billing@acme.com', MRR: '£12,500', Created: '2024-06-10' },
          { Name: 'TechNova Ltd', Email: 'finance@technova.io', MRR: '£9,800', Created: '2024-09-04' },
          { Name: 'GlobalEdge Inc', Email: 'ops@globaledge.com', MRR: '£5,600', Created: '2025-01-22' },
          { Name: 'Bright Analytics', Email: 'admin@bright.ai', MRR: '£3,200', Created: '2025-03-11' },
          { Name: 'SeedCo', Email: 'hello@seedco.io', MRR: '£490', Created: '2025-11-05' },
        ],
      },
      Products: {
        mockColumns: ['Name', 'Price', 'Active', 'Interval'],
        mockRows: [
          { Name: 'Enterprise Plan', Price: '£12,500', Active: 'Yes', Interval: 'Monthly' },
          { Name: 'Growth Plan', Price: '£3,200', Active: 'Yes', Interval: 'Monthly' },
          { Name: 'Starter Plan', Price: '£490', Active: 'Yes', Interval: 'Monthly' },
          { Name: 'Enterprise Annual', Price: '£120,000', Active: 'Yes', Interval: 'Yearly' },
          { Name: 'Legacy Pro', Price: '£1,800', Active: 'No', Interval: 'Monthly' },
        ],
      },
    },
  },

  Jira: {
    color: '#0D4BA8',
    subtitle: 'Fetch engineering tasks and sprint data',
    placeholder: 'Find all high-priority bugs assigned to the backend team in the current sprint.',
    objects: {
      Issues: {
        mockColumns: ['Key', 'Summary', 'Status', 'Assignee'],
        mockRows: [
          { Key: 'PLAT-412', Summary: 'API timeout under load', Status: 'In Progress', Assignee: 'Dan Park' },
          { Key: 'CORE-889', Summary: 'Login fails on Safari 17', Status: 'Open', Assignee: 'Alice Chen' },
          { Key: 'DATA-201', Summary: 'Pipeline drops records on retry', Status: 'In Review', Assignee: 'Sam Cho' },
          { Key: 'PLAT-399', Summary: 'Memory leak in worker process', Status: 'In Progress', Assignee: 'Ben Marsh' },
          { Key: 'CORE-901', Summary: 'Webhook signature mismatch', Status: 'Open', Assignee: 'Elise Turner' },
        ],
      },
      Epics: {
        mockColumns: ['Key', 'Name', 'Status', 'Progress'],
        mockRows: [
          { Key: 'PLAT-300', Name: 'Infrastructure Reliability', Status: 'In Progress', Progress: '68%' },
          { Key: 'CORE-700', Name: 'Auth & Security Overhaul', Status: 'In Progress', Progress: '40%' },
          { Key: 'DATA-100', Name: 'Data Pipeline v2', Status: 'Planned', Progress: '12%' },
          { Key: 'MOB-50', Name: 'Mobile App Beta', Status: 'In Progress', Progress: '55%' },
        ],
      },
      Sprints: {
        mockColumns: ['Name', 'Status', 'Start', 'End'],
        mockRows: [
          { Name: 'Sprint 24 — Core', Status: 'Active', Start: '2026-03-17', End: '2026-03-28' },
          { Name: 'Sprint 24 — Platform', Status: 'Active', Start: '2026-03-17', End: '2026-03-28' },
          { Name: 'Sprint 23 — Core', Status: 'Closed', Start: '2026-03-03', End: '2026-03-14' },
        ],
      },
    },
  },

  'Azure DevOps': {
    color: '#0D4BA8',
    subtitle: 'Query work items and CI/CD pipelines',
    placeholder: "Get all active work items in the 'Platform' area path with high priority.",
    objects: {
      'Work Items': {
        mockColumns: ['ID', 'Title', 'State', 'Assigned To'],
        mockRows: [
          { ID: '4821', Title: 'Upgrade Kubernetes cluster to 1.29', State: 'Active', 'Assigned To': 'Liam Brooks' },
          { ID: '4834', Title: 'Fix CORS policy on staging', State: 'Active', 'Assigned To': 'Nina Vasquez' },
          { ID: '4856', Title: 'Implement distributed tracing', State: 'New', 'Assigned To': 'Kai Jensen' },
          { ID: '4799', Title: 'Deprecate old auth endpoint', State: 'Resolved', 'Assigned To': 'Omar Said' },
          { ID: '4811', Title: 'Database index optimisation', State: 'Active', 'Assigned To': 'Priya Patel' },
        ],
      },
      Pipelines: {
        mockColumns: ['Name', 'Status', 'Last Run', 'Branch'],
        mockRows: [
          { Name: 'platform-api-deploy', Status: 'Succeeded', 'Last Run': '2026-03-22 14:32', Branch: 'main' },
          { Name: 'frontend-ci', Status: 'Failed', 'Last Run': '2026-03-23 09:10', Branch: 'feature/auth-refactor' },
          { Name: 'data-pipeline-nightly', Status: 'Succeeded', 'Last Run': '2026-03-23 02:00', Branch: 'main' },
          { Name: 'mobile-beta-build', Status: 'In Progress', 'Last Run': '2026-03-23 11:45', Branch: 'release/2.1.0' },
        ],
      },
    },
  },

  GitHub: {
    color: '#323052',
    subtitle: 'Fetch code, issues and deployment data',
    placeholder: 'Find all open pull requests assigned to me that are ready for review.',
    objects: {
      Issues: {
        mockColumns: ['Number', 'Title', 'Status', 'Labels'],
        mockRows: [
          { Number: '#1204', Title: 'Memory usage spikes on large imports', Status: 'Open', Labels: 'bug, performance' },
          { Number: '#1198', Title: 'Add pagination to /users endpoint', Status: 'Open', Labels: 'enhancement' },
          { Number: '#1190', Title: 'Docs: update auth flow diagram', Status: 'Closed', Labels: 'documentation' },
          { Number: '#1185', Title: 'Rate limiter not applying to webhooks', Status: 'Open', Labels: 'bug, security' },
          { Number: '#1176', Title: 'Support OAuth 2.0 PKCE flow', Status: 'Open', Labels: 'enhancement, auth' },
        ],
      },
      'Pull Requests': {
        mockColumns: ['Number', 'Title', 'Author', 'Status'],
        mockRows: [
          { Number: '#676597', Title: 'Refactor token refresh logic', Author: 'alice-chen', Status: 'Ready for review' },
          { Number: '#918EB1', Title: 'Add E2E tests for checkout flow', Author: 'ben-marsh', Status: 'Draft' },
          { Number: '#676597', Title: 'Fix memory leak in event handler', Author: 'dan-park', Status: 'Ready for review' },
          { Number: '#676597', Title: 'Update dependency: axios 1.7.x', Author: 'dependabot', Status: 'Approved' },
          { Number: '#676597', Title: 'Migrate to Vitest from Jest', Author: 'elise-turner', Status: 'Changes requested' },
        ],
      },
      Repos: {
        mockColumns: ['Name', 'Visibility', 'Stars', 'Last Push'],
        mockRows: [
          { Name: 'vee-gtm-genius', Visibility: 'Private', Stars: '—', 'Last Push': '2026-03-23' },
          { Name: 'vee-api', Visibility: 'Private', Stars: '—', 'Last Push': '2026-03-22' },
          { Name: 'vee-data-pipeline', Visibility: 'Private', Stars: '—', 'Last Push': '2026-03-20' },
          { Name: 'vee-sdk-js', Visibility: 'Public', Stars: '214', 'Last Push': '2026-03-18' },
        ],
      },
    },
  },

  Clay: {
    color: '#10141A',
    subtitle: 'Fetch enriched contact and company data',
    placeholder: 'Find all companies in the SaaS vertical with 100–500 employees in EMEA.',
    objects: {
      People: {
        mockColumns: ['Name', 'Title', 'Company', 'Email'],
        mockRows: [
          { Name: 'Sarah Kim', Title: 'VP of Sales', Company: 'Acme Corp', Email: 'sarah@acme.com' },
          { Name: 'Marcus Lee', Title: 'Head of Growth', Company: 'TechNova', Email: 'marcus@technova.io' },
          { Name: 'Isabelle Roux', Title: 'CRO', Company: 'BrightScale', Email: 'i.roux@brightscale.fr' },
          { Name: 'Tom Willis', Title: 'RevOps Manager', Company: 'Loop Software', Email: 'twillis@loopsw.com' },
          { Name: 'Priya Kapoor', Title: 'Director of Marketing', Company: 'Finova', Email: 'priya@finova.co.uk' },
        ],
      },
      Companies: {
        mockColumns: ['Name', 'Industry', 'Employees', 'HQ'],
        mockRows: [
          { Name: 'Acme Corp', Industry: 'SaaS', Employees: '320', HQ: 'London, UK' },
          { Name: 'TechNova', Industry: 'SaaS', Employees: '185', HQ: 'Amsterdam, NL' },
          { Name: 'BrightScale', Industry: 'SaaS', Employees: '450', HQ: 'Paris, FR' },
          { Name: 'Loop Software', Industry: 'SaaS', Employees: '210', HQ: 'Berlin, DE' },
          { Name: 'Finova', Industry: 'FinTech', Employees: '380', HQ: 'Manchester, UK' },
        ],
      },
    },
  },

  Apollo: {
    color: '#0D4BA8',
    subtitle: 'Query prospects and outreach sequences',
    placeholder: "Find VPs of Engineering at SaaS companies with 200-1000 employees in Berlin.",
    modes: ['enrichment', 'discovery'],
    maxResults: { default: 25, max: 100 },
    objects: {
      Contacts: {
        mockColumns: ['Name', 'Title', 'Company', 'Sequence'],
        mockRows: [
          { Name: 'James Ford', Title: 'VP Sales', Company: 'EdgeCloud', Sequence: 'Outbound Enterprise Q1' },
          { Name: 'Clara Shaw', Title: 'Head of RevOps', Company: 'Driftly', Sequence: 'RevOps Nurture' },
          { Name: 'Arjun Mehta', Title: 'CRO', Company: 'Procella', Sequence: 'C-Suite Outbound' },
          { Name: 'Tina Walsh', Title: 'Marketing Director', Company: 'Stackly', Sequence: 'MQL Follow-up' },
          { Name: 'Leo Stein', Title: 'Founder', Company: 'Launchr', Sequence: 'Founder Cold Outreach' },
        ],
      },
      Accounts: {
        mockColumns: ['Name', 'Industry', 'Owner', 'Status'],
        mockRows: [
          { Name: 'EdgeCloud', Industry: 'SaaS', Owner: 'Alice Chen', Status: 'Actively Outreaching' },
          { Name: 'Procella', Industry: 'FinTech', Owner: 'Ben Marsh', Status: 'Replied' },
          { Name: 'Driftly', Industry: 'Marketing Tech', Owner: 'Claire Liu', Status: 'No Reply' },
          { Name: 'Stackly', Industry: 'SaaS', Owner: 'Dan Park', Status: 'Actively Outreaching' },
          { Name: 'Launchr', Industry: 'Startup Tools', Owner: 'Elise Turner', Status: 'Bounced' },
        ],
      },
      Sequences: {
        mockColumns: ['Name', 'Active', 'Step Count', 'Reply Rate'],
        mockRows: [
          { Name: 'Outbound Enterprise Q1', Active: 'Yes', 'Step Count': '6', 'Reply Rate': '12%' },
          { Name: 'RevOps Nurture', Active: 'Yes', 'Step Count': '4', 'Reply Rate': '18%' },
          { Name: 'C-Suite Outbound', Active: 'Yes', 'Step Count': '5', 'Reply Rate': '9%' },
          { Name: 'MQL Follow-up', Active: 'No', 'Step Count': '3', 'Reply Rate': '22%' },
        ],
      },
    },
  },

  ZoomInfo: {
    color: '#594CE8',
    subtitle: 'Fetch firmographic and intent data',
    placeholder: 'Find companies in FinTech with 500+ employees showing buying intent for CRM software.',
    objects: {
      Contacts: {
        mockColumns: ['Name', 'Title', 'Company', 'Phone'],
        mockRows: [
          { Name: 'Rachel Byrne', Title: 'CFO', Company: 'Finanova', Phone: '+44 7700 900124' },
          { Name: 'David Osei', Title: 'VP Finance', Company: 'ClearPay UK', Phone: '+44 7700 900256' },
          { Name: 'Natasha Ivanova', Title: 'Head of Operations', Company: 'Moneytree', Phone: '+44 7700 900389' },
          { Name: 'Chris Adeola', Title: 'CTO', Company: 'PayBridge', Phone: '+44 7700 900512' },
          { Name: 'Sophie Laurent', Title: 'COO', Company: 'Krypton Finance', Phone: '+33 6 12 34 56 78' },
        ],
      },
      Companies: {
        mockColumns: ['Name', 'Industry', 'Revenue', 'Intent Score'],
        mockRows: [
          { Name: 'Finanova', Industry: 'FinTech', Revenue: '£42M', 'Intent Score': '94' },
          { Name: 'ClearPay UK', Industry: 'FinTech', Revenue: '£120M', 'Intent Score': '88' },
          { Name: 'Moneytree', Industry: 'FinTech', Revenue: '£28M', 'Intent Score': '72' },
          { Name: 'PayBridge', Industry: 'FinTech', Revenue: '£65M', 'Intent Score': '81' },
          { Name: 'Krypton Finance', Industry: 'FinTech', Revenue: '£55M', 'Intent Score': '76' },
        ],
      },
    },
  },

  'Outlook Calendar': {
    color: '#0D4BA8',
    subtitle: 'Fetch calendar events and meeting data',
    placeholder: 'Get all meetings with external attendees scheduled in the next 7 days.',
    objects: {
      Events: {
        mockColumns: ['Subject', 'Start', 'Attendees', 'Location'],
        mockRows: [
          { Subject: 'Q2 Planning Review', Start: '2026-03-25 10:00', Attendees: '8', Location: 'Conf Room A' },
          { Subject: 'Customer Discovery — Acme', Start: '2026-03-25 14:00', Attendees: '4', Location: 'Zoom' },
          { Subject: 'Board Prep Session', Start: '2026-03-26 09:00', Attendees: '6', Location: 'Conf Room B' },
          { Subject: 'Product Demo — TechNova', Start: '2026-03-27 11:00', Attendees: '3', Location: 'Teams' },
          { Subject: 'Weekly Leadership Sync', Start: '2026-03-28 08:30', Attendees: '10', Location: 'Conf Room A' },
        ],
      },
      Meetings: {
        mockColumns: ['Title', 'Organiser', 'Date', 'Duration'],
        mockRows: [
          { Title: 'Q2 Planning Review', Organiser: 'James Ford', Date: '2026-03-25', Duration: '60 min' },
          { Title: 'Customer Discovery — Acme', Organiser: 'Alice Chen', Date: '2026-03-25', Duration: '45 min' },
          { Title: 'Board Prep Session', Organiser: 'Sarah Kim', Date: '2026-03-26', Duration: '90 min' },
          { Title: 'Product Demo — TechNova', Organiser: 'Dan Park', Date: '2026-03-27', Duration: '30 min' },
          { Title: 'Weekly Leadership Sync', Organiser: 'Ben Marsh', Date: '2026-03-28', Duration: '30 min' },
        ],
      },
    },
  },

  'Google Calendar': {
    color: '#0D4BA8',
    subtitle: 'Query calendar events and scheduling data',
    placeholder: 'Get all team standups and product review meetings for this week.',
    objects: {
      Events: {
        mockColumns: ['Summary', 'Start', 'Attendees', 'Status'],
        mockRows: [
          { Summary: 'Daily Standup — Platform', Start: '2026-03-24 09:00', Attendees: '7', Status: 'Confirmed' },
          { Summary: 'Product Review', Start: '2026-03-24 14:00', Attendees: '12', Status: 'Confirmed' },
          { Summary: 'Investor Update Call', Start: '2026-03-25 16:00', Attendees: '5', Status: 'Tentative' },
          { Summary: 'Sprint Retro', Start: '2026-03-26 11:00', Attendees: '8', Status: 'Confirmed' },
          { Summary: 'Customer Interview — Finova', Start: '2026-03-27 13:00', Attendees: '3', Status: 'Confirmed' },
        ],
      },
      Meetings: {
        mockColumns: ['Title', 'Owner', 'Date', 'Duration'],
        mockRows: [
          { Title: 'Daily Standup — Platform', Owner: 'Alice Chen', Date: '2026-03-24', Duration: '15 min' },
          { Title: 'Product Review', Owner: 'Sam Cho', Date: '2026-03-24', Duration: '60 min' },
          { Title: 'Investor Update Call', Owner: 'Sarah Kim', Date: '2026-03-25', Duration: '45 min' },
          { Title: 'Sprint Retro', Owner: 'Ben Marsh', Date: '2026-03-26', Duration: '45 min' },
          { Title: 'Customer Interview — Finova', Owner: 'Maya Patel', Date: '2026-03-27', Duration: '30 min' },
        ],
      },
    },
  },
};

// ── Populate SOURCE_REGISTRY.Vee.objects from the canonical VEE_OBJECTS ─────
// Mock rows live here for the design-time preview; real data is fetched at
// runtime by star-executor (Phase 2 adds live preview).
const MOCK_VEE_PREVIEWS: Partial<Record<VeeObjectKey, SourceObject>> = {
  icp: {
    mockColumns: ['Dimension', 'Filled', 'Examples'],
    mockRows: [
      { Dimension: 'Firmographics', Filled: 'Industries, sizes, geographies', Examples: 'SaaS · 50–500 FTE · UK/US' },
      { Dimension: 'Technographics', Filled: 'Stack signals', Examples: 'Snowflake, HubSpot, Notion' },
      { Dimension: 'Buying process', Filled: 'Stages, committee, triggers', Examples: 'CFO sign-off, security review' },
      { Dimension: 'Psychographics', Filled: 'Values, pains', Examples: 'Speed-to-insight, audit risk' },
    ],
  },
  personas: {
    mockColumns: ['Name', 'Role', 'Goals', 'Pain Points'],
    mockRows: [
      { Name: 'The Strategic Seller', Role: 'VP of Sales', Goals: 'Hit quarterly revenue targets', 'Pain Points': 'Lack of pipeline visibility' },
      { Name: 'The Ops Owner', Role: 'Revenue Operations Manager', Goals: 'Clean data and process efficiency', 'Pain Points': 'Manual CRM hygiene' },
      { Name: 'The Growth Hacker', Role: 'Head of Growth', Goals: 'Scale acquisition channels', 'Pain Points': 'Attribution complexity' },
      { Name: 'The Exec Sponsor', Role: 'CRO', Goals: 'Predictable growth', 'Pain Points': 'Misaligned sales and marketing' },
    ],
  },
  positioning: {
    mockColumns: ['Differentiator', 'Target Segment', 'Message', 'Evidence'],
    mockRows: [
      { Differentiator: 'AI-native GTM execution', 'Target Segment': 'Mid-Market SaaS', Message: 'Move from strategy to execution in hours', Evidence: '3x faster launch cycles' },
      { Differentiator: 'Unified data + strategy layer', 'Target Segment': 'Enterprise RevOps', Message: 'One source of truth for your GTM', Evidence: '40% reduction in tool sprawl' },
      { Differentiator: 'No-code workflow builder', 'Target Segment': 'Growth startups', Message: 'GTM automation without engineers', Evidence: 'Deploy in under 1 hour' },
    ],
  },
  value_proposition: {
    mockColumns: ['Pain', 'Reliever', 'Gain', 'Creator'],
    mockRows: [
      { Pain: 'Manual reporting', Reliever: 'Auto-generated GTM dashboards', Gain: 'Hours back per week', Creator: 'Real-time alignment' },
      { Pain: 'Siloed teams', Reliever: 'Shared canvas', Gain: 'Aligned launches', Creator: 'One source of truth' },
      { Pain: 'Slow decisions', Reliever: 'AI-assisted analysis', Gain: 'Faster cycle time', Creator: 'Confident calls' },
    ],
  },
  messaging: {
    mockColumns: ['Theme', 'Message', 'Supporting Points', 'Last Updated'],
    mockRows: [
      { Theme: 'Speed', Message: 'Go from brief to live campaign in minutes', 'Supporting Points': 'AI drafts, instant approvals, one-click publish', 'Last Updated': '2026-03-12' },
      { Theme: 'Intelligence', Message: 'Every decision backed by real-time market data', 'Supporting Points': 'Market signals, competitor monitoring', 'Last Updated': '2026-03-08' },
      { Theme: 'Alignment', Message: 'Sales and Marketing on the same page, finally', 'Supporting Points': 'Shared GTM canvas, live sync', 'Last Updated': '2026-03-15' },
    ],
  },
  battlecards: {
    mockColumns: ['Competitor', 'Weakness', 'Win Theme', 'Last Updated'],
    mockRows: [
      { Competitor: 'Gong', Weakness: 'No GTM strategy layer', 'Win Theme': 'Full-funnel intelligence', 'Last Updated': '2026-03-10' },
      { Competitor: 'Clari', Weakness: 'Revenue ops only', 'Win Theme': 'Execution + insights unified', 'Last Updated': '2026-03-01' },
      { Competitor: 'Salesloft', Weakness: 'Lacks strategic planning', 'Win Theme': 'AI-native GTM canvas', 'Last Updated': '2026-02-22' },
      { Competitor: 'HubSpot', Weakness: 'Bloated for GTM teams', 'Win Theme': 'Speed to insight', 'Last Updated': '2026-03-15' },
    ],
  },
  launch_plans: {
    mockColumns: ['Initiative', 'Status', 'Owner', 'Launch Date'],
    mockRows: [
      { Initiative: 'Q2 Product Launch', Status: 'In Progress', Owner: 'Maya Patel', 'Launch Date': '2026-04-01' },
      { Initiative: 'EMEA Expansion', Status: 'Planning', Owner: 'Tom Clark', 'Launch Date': '2026-05-15' },
      { Initiative: 'Enterprise Tier GA', Status: 'In Review', Owner: 'Sarah Kim', 'Launch Date': '2026-04-22' },
      { Initiative: 'Partner Program Launch', Status: 'Draft', Owner: 'James Ford', 'Launch Date': '2026-06-01' },
    ],
  },
  enablement: {
    mockColumns: ['Asset Type', 'Title', 'Target Audience', 'Stage'],
    mockRows: [
      { 'Asset Type': 'One-pager', Title: 'Vee for Revenue Teams', 'Target Audience': 'VP Sales', Stage: 'Awareness' },
      { 'Asset Type': 'Case Study', Title: 'How Acme scaled GTM 3x', 'Target Audience': 'CRO', Stage: 'Consideration' },
      { 'Asset Type': 'Battle Card', Title: 'Vee vs Clari', 'Target Audience': 'AE', Stage: 'Decision' },
      { 'Asset Type': 'Demo Script', Title: 'Mid-Market Finance Demo', 'Target Audience': 'AE / SE', Stage: 'Demo' },
    ],
  },
  market_overview: {
    mockColumns: ['Signal', 'Source', 'Detected'],
    mockRows: [
      { Signal: 'Competitor X raised Series B', Source: 'TechCrunch', Detected: '2026-05-10' },
      { Signal: 'New buyer persona emerging in Fintech', Source: 'HubSpot deals', Detected: '2026-05-08' },
      { Signal: 'CFO buying-committee shift', Source: 'Sales call analysis', Detected: '2026-05-05' },
    ],
  },
};

for (const key of VEE_OBJECT_KEYS) {
  const spec = VEE_OBJECTS[key];
  // Use canonical label as the picker key so the data preview tab matches the label
  SOURCE_REGISTRY.Vee.objects[spec.label] = MOCK_VEE_PREVIEWS[key] ?? {
    mockColumns: ['Field', 'Value'],
    mockRows: spec.tokens.slice(0, 5).map((t) => ({ Field: t.label, Value: `({{datasource.<node>.${t.path}}})` })),
  };
}

// ── Source Logo ───────────────────────────────────────────────────────────────

function SourceLogo({ source, color }: { source: string; color: string }) {
  const logoUrl = getNodeLogo(source);

  if (logoUrl) {
    return (
      <div className="w-9 h-9 rounded-ds-12 bg-white border border-black/8 shadow-[0_4px_12px_rgba(0,0,0,0.08)] flex items-center justify-center p-1.5">
        <img src={logoUrl} alt={source} className="w-full h-full object-contain" />
      </div>
    );
  }

  if (source === 'Vee') {
    return (
      <div
        className="w-9 h-9 rounded-ds-12 flex items-center justify-center text-corp-violet-white text-sm font-black shadow-[0_4px_12px_rgba(0,0,0,0.08)]"
        style={{ backgroundColor: color }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className="w-9 h-9 rounded-ds-12 flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.08)]"
      style={{ backgroundColor: color }}
    >
      <DataIcon className="w-5 h-5 text-corp-violet-white" />
    </div>
  );
}

// ── Display Formatter ─────────────────────────────────────────────────────────

/** Converts snake_case / technical values like "in_progress" to "In Progress" */
function formatConditionValue(value: string): string {
  if (!value) return value;
  // If the value already looks human-readable (contains spaces and capitals), leave it
  if (/^[A-Z]/.test(value) && value.includes(' ')) return value;
  // Convert snake_case / kebab-case to Title Case
  return value
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

// ── NL Parsing ────────────────────────────────────────────────────────────────

function parseDataBrief(text: string, source: string): ParsedQuery | null {
  if (text.trim().length < 15) return null;

  const lower = text.toLowerCase();
  const config = SOURCE_REGISTRY[source];
  if (!config) return null;

  const objectKeys = Object.keys(config.objects);

  // Detect target object
  let detectedObject: string | null = null;

  const objectDetectors: Record<string, Array<[RegExp, string]>> = {
    Linear: [
      [/project/, 'Projects'],
      [/cycle|sprint/, 'Cycles'],
      [/initiative/, 'Initiatives'],
      [/issue|bug|task/, 'Issues'],
    ],
    Productboard: [
      [/feature/, 'Features'],
      [/release|shipment|launch\s*date/, 'Releases'],
      [/note/, 'Notes'],
      [/objective/, 'Objectives'],
      [/insight|feedback/, 'Insights'],
      [/component|product\s*area/, 'Components'],
      [/initiative|strategic/, 'Initiatives'],
    ],
    ProdPad: [
      [/idea/, 'Ideas'],
      [/roadmap/, 'Roadmap Items'],
      [/persona/, 'Personas'],
    ],
    Notion: [
      [/database|db|table|record/, 'Database Records'],
      [/page|doc|wiki/, 'Pages'],
    ],
    Vee: [
      [/icp|ideal customer/, VEE_OBJECTS.icp.label],
      [/battlecard|competitor/, VEE_OBJECTS.battlecards.label],
      [/persona/, VEE_OBJECTS.personas.label],
      [/positioning/, VEE_OBJECTS.positioning.label],
      [/messaging house|message/, VEE_OBJECTS.messaging.label],
      [/value prop|value proposition|pain|gain/, VEE_OBJECTS.value_proposition.label],
      [/sales enablement|enablement|asset folder/, VEE_OBJECTS.enablement.label],
      [/launch|gtm launch/, VEE_OBJECTS.launch_plans.label],
      [/market\s*(overview|intel|signal)/, VEE_OBJECTS.market_overview.label],
    ],
    Stripe: [
      [/subscription|mrr/, 'Subscriptions'],
      [/invoice/, 'Invoices'],
      [/customer/, 'Customers'],
      [/product/, 'Products'],
    ],
    Pipedrive: [
      [/deal|opportunity|pipeline/, 'Deals'],
      [/person|contact/, 'Persons'],
      [/organisation|organization|company|account/, 'Organizations'],
      [/activity|task|call|meeting/, 'Activities'],
      [/lead/, 'Leads'],
      [/note/, 'Notes'],
    ],
    Lightfield: [
      // Order matters — more-specific matchers first. "Opportunities" must
      // win over "account" when both words appear ("Find opportunities at
      // accounts in EMEA…").
      [/opportunit|deal|pipeline|forecast/, 'Opportunities'],
      [/transcript|recording|spoken|said|mention/, 'Transcripts'],
      [/meeting|call|sync/, 'Meetings'],
      [/contact|person|persona|champion|stakeholder/, 'Contacts'],
      [/account|compan|organization|organisation|customer/, 'Accounts'],
      [/note|comment/, 'Notes'],
      [/task|follow.?up|action item/, 'Tasks'],
    ],
    Jira: [
      [/epic/, 'Epics'],
      [/sprint/, 'Sprints'],
      [/issue|bug|story|task/, 'Issues'],
    ],
    'Azure DevOps': [
      [/pipeline/, 'Pipelines'],
      [/work item|task|bug|story/, 'Work Items'],
    ],
    GitHub: [
      [/pull request|pr/, 'Pull Requests'],
      [/repo|repository/, 'Repos'],
      [/issue/, 'Issues'],
    ],
    Clay: [
      [/compan|organization|account/, 'Companies'],
      [/people|person|contact/, 'People'],
    ],
    Apollo: [
      [/account|compan/, 'Accounts'],
      [/sequence/, 'Sequences'],
      [/contact|prospect|lead/, 'Contacts'],
    ],
    ZoomInfo: [
      [/compan/, 'Companies'],
      [/contact/, 'Contacts'],
    ],
    'Outlook Calendar': [
      [/meeting|call/, 'Meetings'],
      [/event/, 'Events'],
    ],
    'Google Calendar': [
      [/meeting|standup|call|sync/, 'Meetings'],
      [/event/, 'Events'],
    ],
  };

  const detectors = objectDetectors[source] ?? [];
  for (const [pattern, name] of detectors) {
    if (pattern.test(lower)) {
      if (objectKeys.includes(name)) {
        detectedObject = name;
        break;
      }
    }
  }

  if (!detectedObject) {
    detectedObject = objectKeys[0] ?? null;
  }

  if (!detectedObject) return null;

  // ── Apollo: dedicated extraction (titles, locations, keywords) ──────────────
  // Discovery mode parses an NL brief into Apollo's mixed_people/search shape.
  // Heuristic-only — no LLM call. Good enough for common GTM phrasings like
  //   "Sales Directors or Head of RevOps in London, UK working in B2B SaaS"
  // Edge cases that fall through to free-text q_keywords are still useful:
  // Apollo's own server-side relevance scoring covers the gap.
  if (source === 'Apollo') {
    const apolloConditions: ParsedCondition[] = [];
    const apolloQuery: NonNullable<ParsedQuery['apolloQuery']> = {};

    // ── Titles ──
    // Capture phrases and also join-aware splits ("X or Y", "X and Y").
    const titleSet = new Set<string>();
    const titlePatterns: RegExp[] = [
      /\b(VPs?\s+of\s+[A-Z][\w&]+(?:\s+[A-Z][\w&]+)?)\b/g,
      /\b(Heads?\s+of\s+[A-Z][\w&]+(?:\s+[A-Z][\w&]+)?)\b/g,
      /\b(Directors?\s+of\s+[A-Z][\w&]+(?:\s+[A-Z][\w&]+)?)\b/g,
      /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+Directors?)\b/g,
      /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+Managers?)\b/g,
      /\b(C[A-Z]O)\b/g,                       // CEO / CTO / CFO / CMO / COO
      /\b(Founders?|Co-founders?)\b/g,
      /\b(Chief\s+\w+\s+Officer)\b/g,
    ];
    const depluralise = (s: string) =>
      s.replace(/\b(Directors|Managers|Heads|VPs|Founders|Co-founders)\b/g, m => ({
        Directors: 'Director', Managers: 'Manager', Heads: 'Head',
        VPs: 'VP', Founders: 'Founder', 'Co-founders': 'Co-founder',
      } as Record<string, string>)[m] ?? m).trim();
    for (const pat of titlePatterns) {
      let m: RegExpExecArray | null;
      pat.lastIndex = 0;
      while ((m = pat.exec(text)) !== null) {
        titleSet.add(depluralise(m[1]));
      }
    }
    if (titleSet.size > 0) {
      const titles = Array.from(titleSet);
      apolloQuery.person_titles = titles;
      apolloConditions.push({
        field: 'Title',
        operator: titles.length > 1 ? 'is one of' : 'is',
        value: titles.join(', '),
      });
    }

    // ── Locations ──
    // "in <City>" and "in <City>, <Country>". Avoid matching "in B2B SaaS"
    // by requiring the city to start with a capital letter and not be
    // followed by "companies"/"sector"/"industry".
    const locationMatches: string[] = [];
    const locRe = /\bin\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)(?:,\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?))?(?!\s+(?:compan|industry|sector|space|tech))/g;
    let lm: RegExpExecArray | null;
    while ((lm = locRe.exec(text)) !== null) {
      const city = lm[1];
      const country = lm[2];
      // Skip B2B / SaaS-like patterns that look like cities.
      if (/^(B2B|B2C|SaaS|FinTech|MarTech|EdTech|AdTech)$/i.test(city)) continue;
      locationMatches.push(country ? `${city}, ${country}` : city);
    }
    if (locationMatches.length > 0) {
      apolloQuery.organization_locations = locationMatches;
      apolloConditions.push({
        field: 'Location',
        operator: 'is',
        value: locationMatches.join(', '),
      });
    }

    // ── Keywords / industry ──
    // "working in <X>", "in the <X> space/sector/industry", or "<X> companies"
    const keywordPatterns: RegExp[] = [
      /(?:working\s+(?:in|at|for))\s+([A-Z0-9][\w-]*(?:\s+[A-Z0-9][\w-]*)*?)\s+(?:compan|industry|sector|space|tech|startups?)/i,
      /\bin\s+(?:the\s+)?([A-Z0-9][\w-]*(?:\s+[A-Z0-9][\w-]*)*?)\s+(?:industry|sector|space|tech)/i,
      /\b([A-Z0-9][\w-]*(?:\s+[A-Z0-9][\w-]*)*?)\s+companies?\b/i,
    ];
    for (const pat of keywordPatterns) {
      const m = text.match(pat);
      if (m && m[1]) {
        const kw = m[1].trim();
        if (kw.length > 1 && !/^(in|the|all|new)$/i.test(kw)) {
          apolloQuery.q_keywords = kw;
          apolloConditions.push({ field: 'Keyword', operator: 'contains', value: kw });
          break;
        }
      }
    }

    return {
      object: detectedObject!,
      conditions: apolloConditions,
      maxResults: SOURCE_REGISTRY.Apollo?.maxResults?.default ?? 25,
      lookback: 'all',
      apolloQuery,
    };
  }

  // ── Linear: dedicated semantic extraction ───────────────────────────────────
  if (source === 'Linear') {
    const linConditions: ParsedCondition[] = [];
    const obj = detectedObject!;
    const isCycles = obj === 'Cycles';
    const isInitiatives = obj === 'Initiatives';
    const isProjects = obj === 'Projects';
    // Issues is the default

    // ── Helper: compute temporal bounds ────────────────────────────────────
    function computeLinearTemporalBounds(lower: string, isDelayed: boolean): { from?: string; to?: string } | undefined {
      const now = new Date();
      if (isDelayed) return { to: now.toISOString() };

      // ── "last N weeks/days/months" patterns (most specific first) ──
      const lastNWeeksMatch = lower.match(/last\s+(\d+)\s+weeks?/);
      const lastNDaysMatch  = lower.match(/last\s+(\d+)\s+days?/);
      const lastNMonthsMatch = lower.match(/last\s+(\d+)\s+months?/);
      const nextNWeeksMatch = lower.match(/next\s+(\d+)\s+weeks?/);
      const nextNDaysMatch  = lower.match(/next\s+(\d+)\s+days?/);
      const nextNMonthsMatch = lower.match(/next\s+(\d+)\s+months?/);

      if (lastNWeeksMatch) {
        const n = parseInt(lastNWeeksMatch[1]);
        return { from: new Date(now.getTime() - n * 7 * 86_400_000).toISOString() };
      } else if (/last\s+week\b/.test(lower) && !lastNWeeksMatch) {
        const day = now.getDay();
        const lastMon = new Date(now); lastMon.setDate(now.getDate() - day - 6); lastMon.setHours(0, 0, 0, 0);
        const lastSun = new Date(lastMon); lastSun.setDate(lastMon.getDate() + 6); lastSun.setHours(23, 59, 59, 999);
        return { from: lastMon.toISOString(), to: lastSun.toISOString() };
      } else if (lastNDaysMatch) {
        return { from: new Date(now.getTime() - parseInt(lastNDaysMatch[1]) * 86_400_000).toISOString() };
      } else if (lastNMonthsMatch) {
        const n = parseInt(lastNMonthsMatch[1]);
        const from = new Date(now.getFullYear(), now.getMonth() - n, now.getDate());
        return { from: from.toISOString() };
      } else if (/last\s+month\b/.test(lower) && !lastNMonthsMatch) {
        const firstLast = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const lastLast = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        return { from: firstLast.toISOString(), to: lastLast.toISOString() };
      } else if (/this\s+week/.test(lower)) {
        const day = now.getDay();
        const mon = new Date(now); mon.setDate(now.getDate() - (day === 0 ? 6 : day - 1)); mon.setHours(0, 0, 0, 0);
        return { from: mon.toISOString() };
      } else if (/this\s+month/.test(lower)) {
        return { from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString() };
      } else if (/this\s+quarter/.test(lower)) {
        const q = Math.floor(now.getMonth() / 3);
        return { from: new Date(now.getFullYear(), q * 3, 1).toISOString() };
      } else if (nextNWeeksMatch) {
        const n = parseInt(nextNWeeksMatch[1]);
        return { to: new Date(now.getTime() + n * 7 * 86_400_000).toISOString() };
      } else if (nextNMonthsMatch) {
        const n = parseInt(nextNMonthsMatch[1]);
        const to = new Date(now.getFullYear(), now.getMonth() + n, now.getDate(), 23, 59, 59, 999);
        return { to: to.toISOString() };
      } else if (/next\s+month\b/.test(lower) && !nextNMonthsMatch) {
        const firstNext = new Date(now.getFullYear(), now.getMonth() + 1, 1);
        const lastNext = new Date(now.getFullYear(), now.getMonth() + 2, 0, 23, 59, 59, 999);
        return { from: firstNext.toISOString(), to: lastNext.toISOString() };
      } else if (nextNDaysMatch) {
        return { to: new Date(now.getTime() + parseInt(nextNDaysMatch[1]) * 86_400_000).toISOString() };
      } else if (/yesterday/.test(lower)) {
        const y = new Date(now); y.setDate(now.getDate() - 1); y.setHours(0, 0, 0, 0);
        const ye = new Date(y); ye.setHours(23, 59, 59, 999);
        return { from: y.toISOString(), to: ye.toISOString() };
      } else if (/\btoday\b/.test(lower)) {
        const t = new Date(now); t.setHours(0, 0, 0, 0);
        return { from: t.toISOString() };
      }
      return undefined;
    }

    function computeLinearLookback(lower: string): string {
      // Convert to equivalent days for the dropdown
      const lastNWeeks = lower.match(/last\s+(\d+)\s+weeks?/);
      const lastNDays  = lower.match(/last\s+(\d+)\s+days?/);
      const lastNMonths = lower.match(/last\s+(\d+)\s+months?/);
      let days = 30; // default
      if (lastNWeeks) days = parseInt(lastNWeeks[1]) * 7;
      else if (lastNDays) days = parseInt(lastNDays[1]);
      else if (lastNMonths) days = parseInt(lastNMonths[1]) * 30;
      else if (/last\s+week\b/.test(lower)) days = 7;
      else if (/last\s+month\b/.test(lower)) days = 30;
      else if (/last\s+quarter/.test(lower)) days = 90;
      else return '30d';

      if (days <= 7) return '7d'; if (days <= 14) return '14d'; if (days <= 30) return '30d';
      if (days <= 90) return '90d'; if (days <= 180) return '180d'; return '365d';
    }

    // ── CYCLES ─────────────────────────────────────────────────────────────
    if (isCycles) {
      // Cycle status: active / completed / upcoming / past
      if (/\bactive\b|currently\s+running|current\s+cycle|current\s+sprint/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Active', linearStateGroup: 'started' });
      } else if (/\b(completed?|done|finished|ended)\b/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Completed', linearStateGroup: 'completed' });
      } else if (/upcoming|next\s+cycle|next\s+sprint|future/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Upcoming', linearStateGroup: 'unstarted' });
      }

      // Date routing: "starting this week" → start_date; "ending next month" → target_date (ends_at)
      let cycleDateField: ParsedQuery['dateField'] = 'start_date' as any;
      if (/end|ends|ending|finish|due/.test(lower)) cycleDateField = 'target_date';
      else if (/start|starts|starting|begin/.test(lower)) cycleDateField = 'start_date' as any;

      const isDelayed = /delayed|overdue/.test(lower);
      const temporalBounds = computeLinearTemporalBounds(lower, isDelayed);

      // Team detection
      const linTeamMatchC = lower.match(/(?:within the|in the|for the)\s+([\w\s]+?)\s+team/);
      if (linTeamMatchC) {
        const tn = linTeamMatchC[1].split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        linConditions.push({ field: 'Team', operator: 'is', value: tn });
      }

      return {
        object: obj,
        conditions: linConditions,
        maxResults: 50,
        lookback: computeLinearLookback(lower),
        ...(temporalBounds ? { dateField: cycleDateField, temporalBounds } : {}),
      };
    }

    // ── INITIATIVES ────────────────────────────────────────────────────────
    if (isInitiatives) {
      // Initiative status words — Linear uses display names like "In Progress", "Planned", "Completed"
      if (/\b(done|completed|shipped|finished)\b/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Completed', linearStateGroup: 'completed' });
      } else if (/in[\s-]progress|active|started|working/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'In Progress', linearStateGroup: 'started' });
      } else if (/planned|upcoming|not\s+started/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Planned', linearStateGroup: 'unstarted' });
      } else if (/cancell?ed|dropped|abandoned/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Cancelled', linearStateGroup: 'canceled' });
      } else if (/paused|on\s+hold/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Paused', linearStateGroup: 'paused' });
      }

      // Date routing: target_date or completed_at
      let initDateField: ParsedQuery['dateField'];
      if (/\b(completed|finished|done)\b/.test(lower) && /\b(last|this|week|month|ago)\b/.test(lower)) initDateField = 'completed_at';
      else if (/\b(due|target|deadline|by)\b/.test(lower)) initDateField = 'target_date';

      const isDelayed = /delayed|overdue|behind/.test(lower);
      const temporalBounds = computeLinearTemporalBounds(lower, isDelayed);

      return {
        object: obj,
        conditions: linConditions,
        maxResults: 50,
        lookback: computeLinearLookback(lower),
        ...(initDateField && temporalBounds ? { dateField: initDateField, temporalBounds } : {}),
        ...(isDelayed ? { isDelayed } : {}),
      };
    }

    // ── PROJECTS ───────────────────────────────────────────────────────────
    if (isProjects) {
      let isDelayed = false;
      if (/delayed|overdue|past\s+due|behind\s+schedule/.test(lower)) {
        isDelayed = true;
        linConditions.push({ field: 'Status', operator: 'is not', value: 'Completed or Cancelled', linearStateGroup: 'delayed' });
      } else if (/\b(done|completed|shipped|finished|released|launched)\b/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Completed', linearStateGroup: 'completed' });
      } else if (/in[\s-]progress|in[\s-]review|in[\s-]development|active|started|working/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'In Progress', linearStateGroup: 'started' });
      } else if (/planned|to[\s-]?do|backlog|open|not\s+started/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Planned', linearStateGroup: 'unstarted' });
      } else if (/cancell?ed|dropped|abandoned/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Cancelled', linearStateGroup: 'canceled' });
      } else if (/paused|on\s+hold|blocked|stalled/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Paused', linearStateGroup: 'paused' });
      }

      // Team detection
      const linTeamMatchP = lower.match(/(?:within the|in the)\s+([\w\s]+?)\s+team/);
      if (linTeamMatchP) {
        const tn = linTeamMatchP[1].split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        linConditions.push({ field: 'Team', operator: 'is', value: tn });
      }

      // Relational depth (include child issues)
      const relationalDepth = /with\s+(?:\w+\s+)*issues|including\s+(?:\w+\s+)*issues|and\s+(?:\w+\s+)*issues|their\s+(?:\w+\s+)*issues|child\s+issues|project.*issue|issues?\s+(?:for|from|under|in)\s+/.test(lower) ? 1 : 0;

      // Smart date field routing
      let dateField: ParsedQuery['dateField'];
      if (isDelayed) dateField = 'target_date';
      else if (/\b(completed|shipped|done|finished|released|launched)\b/.test(lower) && /\b(last|this|ago|week|month|quarter|year|yesterday|today)\b/.test(lower)) dateField = 'completed_at';
      else if (/\b(due|deadline|target|expected)\b/.test(lower)) dateField = 'target_date';
      else if (/\b(created|added|opened|raised)\b/.test(lower)) dateField = 'linear_created_at';

      const temporalBounds = computeLinearTemporalBounds(lower, isDelayed);

      return {
        object: obj,
        conditions: linConditions,
        maxResults: 50,
        lookback: computeLinearLookback(lower),
        ...(dateField && temporalBounds ? { dateField, temporalBounds } : {}),
        ...(relationalDepth > 0 ? { relationalDepth } : {}),
        ...(isDelayed ? { isDelayed } : {}),
      };
    }

    // ── ISSUES (default) ───────────────────────────────────────────────────
    {
      let isDelayed = false;
      if (/delayed|overdue|past\s+due|behind\s+schedule/.test(lower)) {
        isDelayed = true;
        linConditions.push({ field: 'Status', operator: 'is not', value: 'Completed or Cancelled', linearStateGroup: 'delayed' });
      } else if (/\b(done|completed|shipped|finished|released|launched)\b/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Completed', linearStateGroup: 'completed' });
      } else if (/in[\s-]progress|in[\s-]review|in[\s-]development|active|started|working/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'In Progress', linearStateGroup: 'started' });
      } else if (/planned|to[\s-]?do|backlog|open|not\s+started/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Planned', linearStateGroup: 'unstarted' });
      } else if (/cancell?ed|dropped|abandoned/.test(lower)) {
        linConditions.push({ field: 'Status', operator: 'is', value: 'Cancelled', linearStateGroup: 'canceled' });
      }

      // Priority detection (issues only)
      const linPriorityMap: Array<[RegExp, string]> = [
        [/urgent|critical|blocker/, 'Urgent'],
        [/\bhigh\b/, 'High'],
        [/\bmedium\b/, 'Medium'],
        [/\blow\b/, 'Low'],
      ];
      for (const [pat, val] of linPriorityMap) {
        if (pat.test(lower)) { linConditions.push({ field: 'Priority', operator: 'is', value: val }); break; }
      }

      // Team detection
      const linTeamMatchI = lower.match(/(?:within the|in the)\s+([\w\s]+?)\s+team/);
      if (linTeamMatchI) {
        const tn = linTeamMatchI[1].split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        linConditions.push({ field: 'Team', operator: 'is', value: tn });
      }

      // Smart date field routing for issues
      // Issues have: linear_created_at, linear_updated_at (= updated recently), due_date
      let dateField: ParsedQuery['dateField'];
      if (isDelayed) dateField = 'due_date' as any;
      else if (/\b(updated|modified|changed|recently)\b/.test(lower)) dateField = 'updated_at';
      else if (/\b(created|added|opened|raised)\b/.test(lower)) dateField = 'linear_created_at';
      else if (/\b(due|deadline)\b/.test(lower)) dateField = 'due_date' as any;

      const temporalBounds = computeLinearTemporalBounds(lower, isDelayed);

      return {
        object: obj,
        conditions: linConditions,
        maxResults: 50,
        lookback: computeLinearLookback(lower),
        ...(dateField && temporalBounds ? { dateField, temporalBounds } : {}),
        ...(isDelayed ? { isDelayed } : {}),
      };
    }
  }

  // ── Productboard: dedicated semantic extraction ─────────────────────────────
  if (source === 'Productboard') {
    const pbConditions: ParsedCondition[] = [];
    // Map "Insights" (which has no SOURCE_REGISTRY entry) to "Notes"
    let obj = detectedObject!;
    if (obj === 'Insights') obj = 'Notes';

    // ── Status detection (Productboard-specific values) ───────────────────
    const pbStatusMap: Array<[RegExp, string]> = [
      [/new\s*idea|idea/, 'new_idea'],
      [/candidate/, 'candidate'],
      [/\bplanned\b|to[\s-]?do|backlog/, 'planned'],
      [/in[\s-]progress|in[\s-]development|active|started/, 'in_progress'],
      [/in[\s-]review|under\s+review/, 'in_review'],
      [/shipped|released|done|completed|launched/, 'released'],
      [/won't\s*do|rejected|cancelled|canceled/, 'wont_do'],
    ];
    for (const [pat, val] of pbStatusMap) {
      if (pat.test(lower)) {
        pbConditions.push({ field: 'Status', operator: 'is', value: val });
        break;
      }
    }

    // ── Priority detection (features — DB stores as integer: 1=Urgent..4=Low) ──
    if (obj === 'Features') {
      const pbPriorityMap: Array<[RegExp, string]> = [
        [/urgent|critical|blocker/, 'Urgent'],
        [/\bhigh\b/, 'High'],
        [/\bmedium\b/, 'Medium'],
        [/\blow\b/, 'Low'],
      ];
      for (const [pat, val] of pbPriorityMap) {
        if (pat.test(lower)) {
          pbConditions.push({ field: 'Priority', operator: 'is', value: val });
          break;
        }
      }
    }

    // ── Owner detection (features, objectives, initiatives) ──────────────
    if (obj === 'Features' || obj === 'Objectives' || obj === 'Initiatives') {
      const ownerMatch = lower.match(/(?:owned by|assigned to|owner(?:\s+is)?|by)\s+['"]?([\w\s]+?)['"]?(?:\s*$|,|\s+(?:in|with|from|and|that|who|which))/);
      if (ownerMatch) {
        const ownerName = ownerMatch[1].trim().split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        if (ownerName.length > 1) {
          pbConditions.push({ field: 'Owner', operator: 'is', value: ownerName });
        }
      }
    }

    // ── Component / product area (features) ──────────────────────────────
    if (obj === 'Features') {
      const componentMatch = lower.match(/(?:in|from|under|within)\s+(?:the\s+)?['"]?([\w\s&-]+?)['"]?\s+(?:component|area|module)/);
      if (componentMatch) {
        const compName = componentMatch[1].trim().split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        pbConditions.push({ field: 'Component', operator: 'is', value: compName });
      }
    }

    // ── Feature type (features) ──────────────────────────────────────────
    if (obj === 'Features') {
      const typeMatch = lower.match(/(?:feature\s+)?type\s+(?:is\s+)?['"]?([\w\s-]+?)['"]?(?:\s|$|,)/);
      if (typeMatch) {
        pbConditions.push({ field: 'Feature Type', operator: 'is', value: typeMatch[1].trim() });
      }
    }

    // ── Score detection (features) ───────────────────────────────────────
    if (obj === 'Features') {
      const scoreMatch = lower.match(/score\s*(?:above|over|greater than|>=?|>)\s*(\d+)/);
      if (scoreMatch) {
        pbConditions.push({ field: 'Score', operator: '>', value: scoreMatch[1] });
      }
      const scoreBelowMatch = lower.match(/score\s*(?:below|under|less than|<=?|<)\s*(\d+)/);
      if (!scoreMatch && scoreBelowMatch) {
        pbConditions.push({ field: 'Score', operator: '<', value: scoreBelowMatch[1] });
      }
    }

    // ── Effort detection (features) ──────────────────────────────────────
    if (obj === 'Features') {
      if (/\bhigh\s+effort\b/.test(lower)) {
        pbConditions.push({ field: 'Effort', operator: 'is', value: 'high' });
      } else if (/\blow\s+effort\b/.test(lower)) {
        pbConditions.push({ field: 'Effort', operator: 'is', value: 'low' });
      } else if (/\bmedium\s+effort\b/.test(lower)) {
        pbConditions.push({ field: 'Effort', operator: 'is', value: 'medium' });
      }
    }

    // ── Progress detection (objectives) ──────────────────────────────────
    if (obj === 'Objectives') {
      const progressAbove = lower.match(/progress\s*(?:above|over|greater than|>=?|>)\s*(\d+)%?/);
      if (progressAbove) {
        pbConditions.push({ field: 'Progress', operator: '>', value: `${progressAbove[1]}%` });
      }
      const progressBelow = lower.match(/progress\s*(?:below|under|less than|<=?|<)\s*(\d+)%?/);
      if (!progressAbove && progressBelow) {
        pbConditions.push({ field: 'Progress', operator: '<', value: `${progressBelow[1]}%` });
      }
    }

    // ── Source origin (notes) ────────────────────────────────────────────
    if (obj === 'Notes') {
      const sourceMatch = lower.match(/(?:from|source(?:\s+is)?|via|through)\s+['"]?([\w\s-]+?)['"]?(?:\s*$|,|\s+(?:in|with|that|and|which|last|this))/);
      if (sourceMatch) {
        const src = sourceMatch[1].trim().toLowerCase();
        if (!/^(last|this|the|next)\b/.test(src) && src.length > 1) {
          pbConditions.push({ field: 'Source', operator: 'is', value: src });
        }
      }
    }

    // ── Sentiment (notes) ────────────────────────────────────────────────
    if (obj === 'Notes') {
      if (/\bnegative\b|frustrated|unhappy|complaint/.test(lower)) {
        pbConditions.push({ field: 'Sentiment', operator: 'is', value: 'negative' });
      } else if (/\bpositive\b|happy|love|great/.test(lower)) {
        pbConditions.push({ field: 'Sentiment', operator: 'is', value: 'positive' });
      } else if (/\bneutral\b/.test(lower)) {
        pbConditions.push({ field: 'Sentiment', operator: 'is', value: 'neutral' });
      }
    }

    // ── Keyword / quoted text (all entities) ─────────────────────────────
    const quotedPb = text.match(/['"]([^'"]+)['"]/);
    if (quotedPb) {
      pbConditions.push({ field: 'Keyword', operator: 'contains', value: quotedPb[1] });
    }

    // ── Unquoted keyword: "mentioning X" / "about X" ────────────────────
    if (!quotedPb) {
      const mentionMatch = lower.match(/(?:mention(?:ing)?|about|regarding|containing|related to)\s+([\w\s-]{2,30})(?:\s|$|,|\.)/);
      if (mentionMatch) {
        const kw = mentionMatch[1].trim();
        if (!/^(the|a|an|this|that|it|all|any|some)\b/.test(kw) && kw.length > 2) {
          pbConditions.push({ field: 'Keyword', operator: 'contains', value: kw });
        }
      }
    }

    // ── Tag detection (features, notes) ──────────────────────────────────
    const tagMatch = lower.match(/(?:tagged|tag|label)\s+['"]?([\w\s-]+?)['"]?(?:\s|$|,)/);
    if (tagMatch) {
      pbConditions.push({ field: 'Tag', operator: 'contains', value: tagMatch[1].trim() });
    }

    // ── Temporal lookback ─────────────────────────────────────────────────
    function computePbLookback(txt: string): string {
      const lastNWeeks = txt.match(/last\s+(\d+)\s+weeks?/);
      const lastNDays = txt.match(/last\s+(\d+)\s+days?/);
      const lastNMonths = txt.match(/last\s+(\d+)\s+months?/);
      let days = 30;
      if (lastNWeeks) days = parseInt(lastNWeeks[1]) * 7;
      else if (lastNDays) days = parseInt(lastNDays[1]);
      else if (lastNMonths) days = parseInt(lastNMonths[1]) * 30;
      else if (/last\s+week\b/.test(txt)) days = 7;
      else if (/last\s+month\b/.test(txt)) days = 30;
      else if (/last\s+quarter/.test(txt)) days = 90;
      else if (/this\s+week/.test(txt)) days = 7;
      else if (/this\s+month/.test(txt)) days = 30;
      else if (/this\s+quarter/.test(txt)) days = 90;
      else return '30d';
      if (days <= 7) return '7d'; if (days <= 14) return '14d'; if (days <= 30) return '30d';
      if (days <= 90) return '90d'; if (days <= 180) return '180d'; return '365d';
    }

    // ── Creation date lookback (all entities: "created/added last N days") ─
    const lastNDaysPb = lower.match(/last\s+(\d+)\s+days?/);
    const lastNWeeksPb = lower.match(/last\s+(\d+)\s+weeks?/);
    const lastNMonthsPb = lower.match(/last\s+(\d+)\s+months?/);
    if (/\b(created|added|submitted|logged)\b/.test(lower)) {
      let lookbackDays: number | null = null;
      if (lastNDaysPb) lookbackDays = parseInt(lastNDaysPb[1]);
      else if (lastNWeeksPb) lookbackDays = parseInt(lastNWeeksPb[1]) * 7;
      else if (lastNMonthsPb) lookbackDays = parseInt(lastNMonthsPb[1]) * 30;
      else if (/last\s+week\b/.test(lower)) lookbackDays = 7;
      else if (/last\s+month\b/.test(lower)) lookbackDays = 30;
      else if (/last\s+quarter/.test(lower)) lookbackDays = 90;
      if (lookbackDays) {
        pbConditions.push({ field: 'Created', operator: '>', value: `${lookbackDays} days ago` });
      }
    }
    if (/\b(updated|modified|changed)\b/.test(lower)) {
      let lookbackDays: number | null = null;
      if (lastNDaysPb) lookbackDays = parseInt(lastNDaysPb[1]);
      else if (lastNWeeksPb) lookbackDays = parseInt(lastNWeeksPb[1]) * 7;
      else if (lastNMonthsPb) lookbackDays = parseInt(lastNMonthsPb[1]) * 30;
      else if (/last\s+week\b/.test(lower)) lookbackDays = 7;
      else if (/last\s+month\b/.test(lower)) lookbackDays = 30;
      else if (/recently/.test(lower)) lookbackDays = 7;
      if (lookbackDays) {
        pbConditions.push({ field: 'Updated', operator: '>', value: `${lookbackDays} days ago` });
      }
    }

    // ── Forward date range for releases / initiatives / features / objectives ──
    const dateFieldLabel = (obj === 'Releases') ? 'Release Date' : 'Timeframe End';
    const nextDaysMatchPb = lower.match(/next\s+(\d+)\s+days?/);
    const nextWeeksMatchPb = lower.match(/next\s+(\d+)\s+weeks?/);
    const nextMonthMatchPb = lower.match(/next\s+(\d+)\s+months?/);
    if (nextDaysMatchPb) {
      pbConditions.push({ field: dateFieldLabel, operator: '<', value: `${nextDaysMatchPb[1]} days from today` });
    } else if (nextWeeksMatchPb) {
      pbConditions.push({ field: dateFieldLabel, operator: '<', value: `${parseInt(nextWeeksMatchPb[1]) * 7} days from today` });
    } else if (nextMonthMatchPb) {
      pbConditions.push({ field: dateFieldLabel, operator: '<', value: `${parseInt(nextMonthMatchPb[1]) * 30} days from today` });
    } else if (/next\s+month\b/.test(lower)) {
      pbConditions.push({ field: dateFieldLabel, operator: '<', value: '30 days from today' });
    } else if (/this\s+quarter/.test(lower)) {
      pbConditions.push({ field: dateFieldLabel, operator: '<', value: '90 days from today' });
    } else if (/\b(due|complete|ship|deliver)\b/.test(lower) && /\b(next|within|upcoming)\b/.test(lower)) {
      pbConditions.push({ field: dateFieldLabel, operator: '<', value: '14 days from today' });
    }

    return {
      object: obj,
      conditions: pbConditions,
      maxResults: 50,
      lookback: computePbLookback(lower),
    };
  }

  // Extract conditions
  const conditions: ParsedCondition[] = [];

  // Status detection
  const statusMap: Array<[RegExp, string]> = [
    [/in progress/, 'In Progress'],
    [/planned|to do|todo|open|backlog/, 'Planned'],
    [/done|completed|shipped|closed/, 'Done'],
    [/cancelled|canceled/, 'Cancelled'],
    [/in review|in development/, 'In Review'],
  ];
  for (const [pat, val] of statusMap) {
    if (pat.test(lower)) {
      conditions.push({ field: 'Status', operator: 'is', value: val });
      break;
    }
  }

  // Priority detection
  const priorityMap: Array<[RegExp, string]> = [
    [/urgent|critical|blocker/, 'Urgent'],
    [/\bhigh\b/, 'High'],
    [/\bmedium\b/, 'Medium'],
    [/\blow\b/, 'Low'],
  ];
  for (const [pat, val] of priorityMap) {
    if (pat.test(lower)) {
      conditions.push({ field: 'Priority', operator: 'is', value: val });
      break;
    }
  }

  // Date patterns
  const nextDaysMatch = lower.match(/next\s+(\d+)\s+days?/);
  const lastDaysMatch = lower.match(/last\s+(\d+)\s+days?/);
  if (nextDaysMatch) {
    conditions.push({ field: 'Target Date', operator: '<', value: `${nextDaysMatch[1]} days from today` });
  } else if (/this week/.test(lower)) {
    conditions.push({ field: 'Target Date', operator: '<', value: '7 days from today' });
  }
  if (lastDaysMatch) {
    conditions.push({ field: 'Created Date', operator: '>', value: `${lastDaysMatch[1]} days ago` });
  }
  if (/overdue/.test(lower)) {
    conditions.push({ field: 'Target Date', operator: '<', value: 'today' });
  }

  // Team detection (Linear-specific)
  if (source === 'Linear') {
    const teamMatch = lower.match(/(?:within the|in the)\s+([\w\s]+?)\s+team/);
    if (teamMatch) {
      const teamName = teamMatch[1]
        .split(' ')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      conditions.push({ field: 'Team', operator: 'is', value: teamName });
    }
  }

  // Financial amount
  const amountMatch = text.match(/[£$€](\d+)(k?)/i);
  if (amountMatch) {
    const num = parseInt(amountMatch[1]) * (amountMatch[2].toLowerCase() === 'k' ? 1000 : 1);
    const symbol = text.match(/[£$€]/)?.[0] ?? '£';
    conditions.push({ field: 'Amount', operator: '>', value: `${symbol}${num.toLocaleString()}` });
  }

  // Keyword mentions (quoted text)
  const quotedMatch = text.match(/['"]([^'"]+)['"]/);
  if (quotedMatch && (source === 'Productboard' || source === 'Notion')) {
    conditions.push({ field: 'Keyword', operator: 'contains', value: quotedMatch[1] });
  }

  // Segment mentions (Vee)
  if (source === 'Vee') {
    const segMatch = lower.match(/(?:for the|segment[:\s]+)([\w\s\-]+?)(?:\s+segment|$|\.)/i);
    if (segMatch) {
      const seg = segMatch[1].trim()
        .split(' ')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      if (seg.length > 2) {
        conditions.push({ field: 'Segment', operator: 'is', value: seg });
      }
    }
  }

  // Detect lookback from last N days
  let lookback = '30d';
  if (lastDaysMatch) {
    const n = parseInt(lastDaysMatch[1]);
    if (n <= 7) lookback = '7d';
    else if (n <= 14) lookback = '14d';
    else if (n <= 30) lookback = '30d';
    else if (n <= 90) lookback = '90d';
    else if (n <= 180) lookback = '180d';
    else lookback = '365d';
  }

  if (!detectedObject && conditions.length === 0) return null;

  return {
    object: detectedObject!,
    conditions,
    maxResults: 50,
    lookback,
  };
}

// ── Main Modal Component ──────────────────────────────────────────────────────

export function DataSourceNodeModal({ node, open, onClose, onSave }: DataSourceNodeModalProps) {
  const source = (node?.data as Record<string, unknown>)?.source as string ?? '';
  const config = SOURCE_REGISTRY[source];
  const { workspace } = useAppBootstrap();
  const { user } = useUser();

  const [nlBrief, setNlBrief] = useState('');
  const [taskLabel, setTaskLabel] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [parsedQuery, setParsedQuery] = useState<ParsedQuery | null>(null);

  // ── Vee-only: record selector (lifted from veeQueryConfig.recordSelector) ─
  const [veeRecordSelector, setVeeRecordSelector] = useState<SelectorSpec | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<'structure' | 'preview'>('structure');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // ── Mode state (Apollo/multi-mode sources) ──────────────────────────────────
  // For sources with `config.modes` set, the user toggles between modes (e.g.
  // Enrichment vs Discovery for Apollo). For single-mode sources this stays
  // null and the existing NL textarea flow is used.
  const [mode, setMode] = useState<'enrichment' | 'discovery' | null>(null);
  const [enrichmentInput, setEnrichmentInput] = useState<EnrichmentInput>({});

  // Apollo live preview mutations (only invoked when source === 'Apollo'; for
  // other sources these mutations are constructed but unused, which is cheap).
  const apolloEnrichmentMutation = useApolloEnrichmentPreview();
  const apolloDiscoveryMutation = useApolloDiscoveryPreview();

  // ── Live Data Preview state (Linear + Productboard + Lightfield) ────────────
  const [previewRows, setPreviewRows] = useState<Record<string, string>[]>([]);
  const [previewColumns, setPreviewColumns] = useState<string[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const previewFetchedRef = useRef<string | null>(null); // tracks last query fingerprint
  // Lightfield-only: the LLM-derived "applied filters" summary, rendered as
  // chips above the preview table so users see what got translated from
  // their brief.
  const [lightfieldAppliedFilters, setLightfieldAppliedFilters] = useState<string[]>([]);

  useEffect(() => {
    if (node) {
      const d = node.data as Record<string, unknown>;
      setNlBrief((d.nlBrief as string) ?? '');
      setTaskLabel((d.taskLabel as string) ?? '');
      setParsedQuery((d.parsedQuery as ParsedQuery) ?? null);
      setActiveTab('structure');
      // Restore Vee record selector
      const savedVeeCfg = d.veeQueryConfig as { recordSelector?: SelectorSpec } | undefined;
      setVeeRecordSelector(savedVeeCfg?.recordSelector);
      // Reset live preview when node changes
      setPreviewRows([]);
      setPreviewColumns([]);
      setPreviewError(null);
      setLightfieldAppliedFilters([]);
      previewFetchedRef.current = null;
      // Restore mode + enrichment inputs (only relevant for sources with modes).
      const savedMode = d.mode as 'enrichment' | 'discovery' | undefined;
      setMode(savedMode ?? config?.modes?.[0] ?? null);
      setEnrichmentInput((d.enrichmentInput as EnrichmentInput) ?? {});
      apolloEnrichmentMutation.reset();
      apolloDiscoveryMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node?.id]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    e.preventDefault();
    if (nlBrief.trim().length < 15) return;

    // Vee sources: prefer the LLM-backed translator over the regex parser.
    // Falls back to the regex parser if the edge function is unavailable.
    if (source === 'Vee') {
      setIsGenerating(true);
      (async () => {
        try {
          // Pick the best canonical object guess from the brief so the
          // translator knows which spec to operate against.
          const guess = parseDataBrief(nlBrief, source);
          const canonical = guess?.object ? canonicalObjectKey(guess.object) : null;
          if (!canonical) {
            // Couldn't even guess an object — fall back to regex result.
            setParsedQuery(guess);
            if (guess) setActiveTab('structure');
            return;
          }
          const { data, error } = await supabase.functions.invoke('vee-brief-translator', {
            body: { mode: 'read', objectKey: canonical, brief: nlBrief },
          });
          if (error || !data || (data as { error?: string }).error) {
            // Translator unavailable — keep regex result so the UI still updates.
            setParsedQuery(guess);
          } else {
            const t = data as { object?: string; recordSelector?: SelectorSpec; lookback?: string; maxResults?: number };
            setParsedQuery({
              object: VEE_OBJECTS[canonical].label,
              conditions: guess?.conditions ?? [],
              maxResults: t.maxResults ?? 50,
              lookback: t.lookback ?? '30d',
            });
            if (t.recordSelector) {
              setVeeRecordSelector(t.recordSelector);
            }
          }
          setActiveTab('structure');
        } finally {
          setIsGenerating(false);
        }
      })();
      return;
    }

    // Non-Vee sources: existing regex-based parser.
    setIsGenerating(true);
    setTimeout(() => {
      const result = parseDataBrief(nlBrief, source);
      setParsedQuery(result);
      setIsGenerating(false);
      if (result) setActiveTab('structure');
    }, 400);
  }, [nlBrief, source]);

  const handleSave = useCallback(() => {
    if (!node) return;
    // For Vee sources, build a structured veeQueryConfig so star-executor
    // can do a real read (replaces the legacy mock-only flow).
    let veeQueryConfig: Record<string, unknown> | undefined;
    if (source === 'Vee' && parsedQuery?.object) {
      // The picker label is e.g. 'ICP' — canonicalise to a VeeObjectKey.
      const canonical = canonicalObjectKey(parsedQuery.object);
      if (canonical) {
        const spec = VEE_OBJECTS[canonical];
        veeQueryConfig = {
          object: canonical,
          recordSelector: veeRecordSelector ?? (spec.read.cardinality === 'singleton' ? { kind: 'singleton' } : undefined),
          lookback: parsedQuery.lookback,
          maxResults: parsedQuery.maxResults,
        };
      }
    }
    onSave(node.id, {
      ...(node.data as Record<string, unknown>),
      nlBrief,
      parsedQuery: parsedQuery ?? undefined,
      taskLabel,
      label: taskLabel || (node.data as Record<string, unknown>).source as string || 'Data Source',
      mode: mode ?? undefined,
      enrichmentInput: mode === 'enrichment' ? enrichmentInput : undefined,
      veeQueryConfig,
    });
  }, [node, nlBrief, parsedQuery, taskLabel, mode, enrichmentInput, source, veeRecordSelector, onSave]);

  // ── Live Linear preview query ───────────────────────────────────────────────
  const fetchLinearPreview = useCallback(async (pq: ParsedQuery) => {
    const productId = workspace?.current_product_id;
    if (!productId || !user?.id) {
      setPreviewError('No workspace context available.');
      return;
    }

    setPreviewLoading(true);
    setPreviewError(null);

    try {
      // Set RLS context then resolve Linear integration via RPC
      await setRLSContext(user.id);
      const { data: rpcIntegrations } = await supabase.rpc('get_integrations_for_product' as any, {
        p_user_id: user.id,
        p_product_id: productId,
      });
      const integrations = (rpcIntegrations as any[]) || [];
      const integrationId = integrations.find((i: any) => i.integration_type === 'linear')?.id;
      if (!integrationId) {
        setPreviewError('Linear is not connected. Connect it at Integrations → Linear.');
        setPreviewLoading(false);
        return;
      }

      // Sync fresh data from Linear before querying
      await supabase.functions.invoke('linear-sync', {
        body: { integration_id: integrationId },
      });

      const rpcParams = { p_user_id: user.id, p_integration_id: integrationId };
      const object = pq.object.toLowerCase();
      const limit = Math.min(pq.maxResults ?? 50, 20); // Cap preview at 20 rows

      if (object === 'projects') {
        // Use RPC to bypass RLS (same pooled-connection issue as integrations table)
        let q = (supabase.rpc as any)('get_linear_projects_for_integration', rpcParams).limit(limit);

        for (const cond of (pq.conditions ?? [])) {
          if (cond.field === 'Status') {
            const g = cond.linearStateGroup;
            if (g === 'completed')  q = q.eq('status', 'completed');
            else if (g === 'started')   q = q.eq('status', 'started');
            else if (g === 'unstarted') q = q.in('status', ['planned', 'backlog']);
            else if (g === 'paused')    q = q.eq('status', 'paused');
            else if (g === 'canceled')  q = q.eq('status', 'canceled');
            else if (g !== 'delayed')   q = q.ilike('status', `%${cond.value}%`);
          }
          if (cond.field === 'Team' && cond.value) {
            const { data: teamRow } = await (supabase.rpc as any)('get_linear_teams_for_integration', rpcParams)
              .select('linear_id').ilike('name', `%${cond.value}%`).maybeSingle();
            if (teamRow?.linear_id) q = q.eq('team_id', teamRow.linear_id);
          }
        }

        if (pq.isDelayed) {
          q = q.not('status', 'in', '("completed","canceled")')
               .lt('target_date', new Date().toISOString().slice(0, 10));
        }

        const safeProjectCols: Record<string, string> = {
          completed_at: 'completed_at', target_date: 'target_date',
          created_at: 'created_at', start_date: 'start_date',
        };
        if (pq.temporalBounds && pq.dateField) {
          const col = safeProjectCols[pq.dateField] ?? 'created_at';
          if (pq.temporalBounds.from) q = q.gte(col, pq.temporalBounds.from);
          if (pq.temporalBounds.to)   q = q.lte(col, pq.temporalBounds.to);
        }

        const { data, error } = await q.order('created_at', { ascending: false });
        if (error) throw error;

        const rows = (data ?? []).map((p: any) => ({
          Name: p.name ?? '—',
          Status: p.status ?? '—',
          'Target Date': p.target_date ?? '—',
          'Start Date': p.start_date ?? '—',
        }));
        setPreviewColumns(['Name', 'Status', 'Target Date', 'Start Date']);
        setPreviewRows(rows);

      } else if (object === 'cycles') {
        let q = (supabase.rpc as any)('get_linear_releases_for_integration', rpcParams).limit(limit);

        for (const cond of (pq.conditions ?? [])) {
          if (cond.field === 'Status') {
            const g = cond.linearStateGroup;
            if (g === 'completed') q = q.eq('status', 'completed');
            else if (g === 'started')   q = q.eq('status', 'active');
            else if (g === 'unstarted') q = q.or('status.eq.upcoming,status.eq.planned');
            else q = q.ilike('status', `%${cond.value}%`);
          }
        }

        if (pq.temporalBounds) {
          const col = pq.dateField === 'start_date' ? 'start_date' : 'target_date';
          if (pq.temporalBounds.from) q = q.gte(col, pq.temporalBounds.from);
          if (pq.temporalBounds.to)   q = q.lte(col, pq.temporalBounds.to);
        }

        const { data, error } = await q.order('start_date', { ascending: false, nullsFirst: false });
        if (error) throw error;

        const rows = (data ?? []).map((c: any) => ({
          Name: c.name ?? '—',
          Status: c.status ?? '—',
          'Start Date': c.start_date ?? '—',
          'End Date': c.target_date ?? '—',
          Progress: c.progress != null ? `${Math.round(c.progress * 100)}%` : '—',
        }));
        setPreviewColumns(['Name', 'Status', 'Start Date', 'End Date', 'Progress']);
        setPreviewRows(rows);

      } else if (object === 'initiatives') {
        let q = (supabase.from as any)('linear_initiatives')
          .select('*').eq('integration_id', integrationId).limit(limit);

        for (const cond of (pq.conditions ?? [])) {
          if (cond.field === 'Status') {
            const g = cond.linearStateGroup;
            if (g === 'completed') q = q.or('status.ilike.%complete%,status.ilike.%done%');
            else if (g === 'started')   q = q.or('status.ilike.%progress%,status.ilike.%active%');
            else if (g === 'unstarted') q = q.or('status.ilike.%planned%,status.ilike.%backlog%');
            else q = q.ilike('status', `%${cond.value}%`);
          }
        }

        const { data, error } = await q.order('updated_at', { ascending: false, nullsFirst: false });
        if (error) throw error;

        const rows = (data ?? []).map((i: any) => ({
          Name: i.name ?? '—',
          Status: i.status ?? '—',
          Progress: i.progress != null ? `${Math.round(i.progress * 100)}%` : '—',
          Owner: i.owner_name ?? '—',
        }));
        setPreviewColumns(['Name', 'Status', 'Progress', 'Owner']);
        setPreviewRows(rows);

      } else {
        // Issues (default)
        let q = (supabase.rpc as any)('get_linear_issues_for_integration', rpcParams).limit(limit);

        for (const cond of (pq.conditions ?? [])) {
          if (cond.field === 'Status') {
            const g = cond.linearStateGroup;
            if (g === 'completed') q = q.or('status.ilike.%complete%,status.ilike.%done%,status.ilike.%shipped%,status.ilike.%finished%');
            else if (g === 'started')   q = q.or('status.ilike.%progress%,status.ilike.%active%,status.ilike.%review%,status.ilike.%development%');
            else if (g === 'unstarted') q = q.or('status.ilike.%todo%,status.ilike.%backlog%,status.ilike.%planned%,status.ilike.%open%');
            else if (g === 'canceled')  q = q.ilike('status', '%cancel%');
            else q = q.ilike('status', `%${cond.value}%`);
          }
          if (cond.field === 'Priority' && cond.value) {
            const pMap: Record<string, number> = { urgent: 1, high: 2, medium: 3, low: 4 };
            const p = pMap[cond.value.toLowerCase()];
            if (p !== undefined) q = q.eq('priority', p);
          }
          if (cond.field === 'Team' && cond.value) {
            const { data: teamRow } = await (supabase.rpc as any)('get_linear_teams_for_integration', rpcParams)
              .select('linear_id').ilike('name', `%${cond.value}%`).maybeSingle();
            if (teamRow?.linear_id) q = q.eq('team_id', teamRow.linear_id);
          }
        }

        if (pq.temporalBounds) {
          const col = (pq.dateField === 'linear_created_at') ? 'linear_created_at' : 'created_at';
          if (pq.temporalBounds.from) q = q.gte(col, pq.temporalBounds.from);
          if (pq.temporalBounds.to)   q = q.lte(col, pq.temporalBounds.to);
        }

        const { data, error } = await q.order('linear_created_at', { ascending: false, nullsFirst: false });
        if (error) throw error;

        const priorityLabels: Record<number, string> = { 0: 'None', 1: 'Urgent', 2: 'High', 3: 'Medium', 4: 'Low' };
        const rows = (data ?? []).map((iss: any) => ({
          Title: iss.title ?? '—',
          Status: iss.status ?? '—',
          Priority: priorityLabels[iss.priority] ?? '—',
          Assignee: iss.assignee_name ?? '—',
        }));
        setPreviewColumns(['Title', 'Status', 'Priority', 'Assignee']);
        setPreviewRows(rows);
      }
    } catch (err: any) {
      console.error('Linear preview fetch error:', err);
      setPreviewError(err?.message ?? 'Failed to fetch preview data.');
    } finally {
      setPreviewLoading(false);
    }
  }, [workspace?.current_product_id, user?.id]);

  // ── Live Productboard preview query ─────────────────────────────────────────
  const fetchProductboardPreview = useCallback(async (pq: ParsedQuery) => {
    const productId = workspace?.current_product_id;
    if (!productId || !user?.id) {
      setPreviewError('No workspace context available.');
      return;
    }

    setPreviewLoading(true);
    setPreviewError(null);

    try {
      await setRLSContext(user.id);
      const { data: rpcIntegrations } = await supabase.rpc('get_integrations_for_product' as any, {
        p_user_id: user.id,
        p_product_id: productId,
      });
      const integrations = (rpcIntegrations as any[]) || [];
      const integrationId = integrations.find((i: any) => i.integration_type === 'productboard')?.id;
      if (!integrationId) {
        setPreviewError('Productboard is not connected. Connect it at Integrations → Productboard.');
        setPreviewLoading(false);
        return;
      }

      const rpcParams = { p_user_id: user.id, p_integration_id: integrationId };
      const object = pq.object.toLowerCase();
      const limit = Math.min(pq.maxResults ?? 50, 20);

      // ── Shared helpers ──────────────────────────────────────────────────
      const today = new Date().toISOString().slice(0, 10);

      /** "14 days from today" → ISO date string */
      const computeDateCutoff = (conds: ParsedCondition[]): string | null => {
        for (const c of conds) {
          if ((c.field === 'Release Date' || c.field === 'Timeframe End') && c.value.includes('days from today')) {
            const days = parseInt(c.value);
            if (!isNaN(days)) { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); }
          }
        }
        return null;
      };

      /** "30 days ago" → ISO date string */
      const computeCreatedAfter = (conds: ParsedCondition[], field: string): string | null => {
        for (const c of conds) {
          if (c.field === field && c.value.includes('days ago')) {
            const days = parseInt(c.value);
            if (!isNaN(days)) { const d = new Date(); d.setDate(d.getDate() - days); return d.toISOString(); }
          }
        }
        return null;
      };

      /** Apply Created / Updated temporal filters to a PostgREST query */
      const applyTemporalFilters = (q: any, conds: ParsedCondition[]): any => {
        const createdAfter = computeCreatedAfter(conds, 'Created');
        if (createdAfter) q = q.gte('productboard_created_at', createdAfter);
        const updatedAfter = computeCreatedAfter(conds, 'Updated');
        if (updatedAfter) q = q.gte('productboard_updated_at', updatedAfter);
        return q;
      };

      /** Apply Keyword filter (name + description ilike) to a PostgREST query */
      const applyKeywordFilter = (q: any, conds: ParsedCondition[]): any => {
        for (const c of conds) {
          if (c.field === 'Keyword' && c.value) q = q.or(`name.ilike.%${c.value}%,description.ilike.%${c.value}%`);
        }
        return q;
      };

      /** Client-side keyword filter for title + content (notes) */
      const filterByKeyword = (rows: any[], conds: ParsedCondition[]): any[] => {
        for (const c of conds) {
          if (c.field === 'Keyword' && c.value) {
            const kw = c.value.toLowerCase();
            rows = rows.filter(r => (r.title ?? '').toLowerCase().includes(kw) || (r.content ?? '').toLowerCase().includes(kw));
          }
        }
        return rows;
      };

      // ── FEATURES ──────────────────────────────────────────────────────
      if (object === 'features') {
        // Over-fetch then filter client-side — timeframe_end is often null
        // (Productboard may not have an end date set) so we fall back to timeframe_start
        let q = (supabase.rpc as any)('get_productboard_features_for_integration', rpcParams).limit(limit * 5);

        for (const cond of (pq.conditions ?? [])) {
          if (cond.field === 'Status' && cond.value) q = q.ilike('status', `%${cond.value.replace(/_/g, '%')}%`);
          if (cond.field === 'Priority' && cond.value) {
            const pMap: Record<string, number> = { urgent: 1, high: 2, medium: 3, low: 4 };
            const pInt = pMap[cond.value.toLowerCase()];
            if (pInt !== undefined) q = q.eq('priority', pInt);
          }
          if (cond.field === 'Component' && cond.value) {
            const { data: comp } = await (supabase.rpc as any)('get_productboard_components_for_integration', rpcParams)
              .select('productboard_id').ilike('name', `%${cond.value}%`).maybeSingle();
            if (comp?.productboard_id) q = q.eq('component_id', comp.productboard_id);
          }
          if (cond.field === 'Owner' && cond.value) q = q.ilike('owner_name', `%${cond.value}%`);
          if (cond.field === 'Feature Type' && cond.value) q = q.ilike('feature_type', `%${cond.value}%`);
          if (cond.field === 'Score' && cond.value) {
            const n = parseInt(cond.value);
            if (!isNaN(n)) { if (cond.operator === '>') q = q.gte('score', n); else q = q.lte('score', n); }
          }
          if (cond.field === 'Effort' && cond.value) q = q.ilike('effort', `%${cond.value}%`);
          if (cond.field === 'Tag' && cond.value) q = q.contains('tags', JSON.stringify([cond.value]));
        }

        q = applyKeywordFilter(q, pq.conditions ?? []);
        q = applyTemporalFilters(q, pq.conditions ?? []);

        const { data, error } = await q.order('updated_at', { ascending: false });
        if (error) throw error;

        let filtered = (data ?? []) as any[];

        // Date filter: use timeframe_end if available, fall back to timeframe_start
        const dateCutoff = computeDateCutoff(pq.conditions ?? []);
        if (dateCutoff) {
          filtered = filtered.filter((f: any) => {
            const dateVal = f.timeframe_end ?? f.timeframe_start;
            if (!dateVal) return false;
            return dateVal >= today && dateVal <= dateCutoff;
          });
        }

        const rows = filtered.slice(0, limit).map((f: any) => ({
          Name: f.name ?? '—',
          Status: formatConditionValue(f.status ?? '—'),
          Owner: f.owner_name ?? '—',
          Component: f.component_id ?? '—',
        }));
        setPreviewColumns(['Name', 'Status', 'Owner', 'Component']);
        setPreviewRows(rows);

      // ── RELEASES ──────────────────────────────────────────────────────
      } else if (object === 'releases') {
        // Over-fetch then filter client-side — release_date is often null
        // (Productboard shows "Not assigned" for end date) so we fall back to start_date
        let q = (supabase.rpc as any)('get_productboard_releases_for_integration', rpcParams).limit(limit * 5);

        for (const cond of (pq.conditions ?? [])) {
          if (cond.field === 'Status' && cond.value) q = q.ilike('status', `%${cond.value.replace(/_/g, '%')}%`);
        }

        q = applyKeywordFilter(q, pq.conditions ?? []);
        q = applyTemporalFilters(q, pq.conditions ?? []);

        const { data, error } = await q.order('release_date', { ascending: true, nullsFirst: false });
        if (error) throw error;

        let filtered = (data ?? []) as any[];

        // Date filter: use release_date if available, fall back to start_date
        const dateCutoff = computeDateCutoff(pq.conditions ?? []);
        if (dateCutoff) {
          filtered = filtered.filter((r: any) => {
            const dateVal = r.release_date ?? r.start_date;
            if (!dateVal) return false;
            return dateVal >= today && dateVal <= dateCutoff;
          });
        }

        const rows = filtered.slice(0, limit).map((r: any) => ({
          Name: r.name ?? '—',
          Status: formatConditionValue(r.status ?? '—'),
          'Release Date': r.release_date ?? '—',
          'Start Date': r.start_date ?? '—',
        }));
        setPreviewColumns(['Name', 'Status', 'Release Date', 'Start Date']);
        setPreviewRows(rows);

      // ── NOTES ─────────────────────────────────────────────────────────
      } else if (object === 'notes') {
        let q = (supabase.rpc as any)('get_productboard_notes', rpcParams).limit(limit * 5);

        const createdAfter = computeCreatedAfter(pq.conditions ?? [], 'Created');
        if (createdAfter) q = q.gte('productboard_created_at', createdAfter);
        const updatedAfter = computeCreatedAfter(pq.conditions ?? [], 'Updated');
        if (updatedAfter) q = q.gte('productboard_updated_at', updatedAfter);

        const { data, error } = await q;
        if (error) throw error;

        let filtered = (data ?? []) as any[];
        for (const cond of (pq.conditions ?? [])) {
          if (cond.field === 'Sentiment' && cond.value)
            filtered = filtered.filter((n: any) => (n.sentiment ?? '').toLowerCase() === cond.value.toLowerCase());
          if (cond.field === 'Source' && cond.value)
            filtered = filtered.filter((n: any) => (n.source_origin ?? '').toLowerCase().includes(cond.value.toLowerCase()));
          if (cond.field === 'Tag' && cond.value)
            filtered = filtered.filter((n: any) => {
              const tags = Array.isArray(n.tags) ? n.tags : [];
              return tags.some((t: string) => t.toLowerCase().includes(cond.value.toLowerCase()));
            });
        }
        filtered = filterByKeyword(filtered, pq.conditions ?? []);

        const rows = filtered.slice(0, limit).map((n: any) => ({
          Title: n.title ?? '—',
          Source: formatConditionValue(n.source_origin ?? '—'),
          Sentiment: formatConditionValue(n.sentiment ?? '—'),
          Date: n.productboard_created_at ? new Date(n.productboard_created_at).toISOString().slice(0, 10) : '—',
        }));
        setPreviewColumns(['Title', 'Source', 'Sentiment', 'Date']);
        setPreviewRows(rows);

      // ── COMPONENTS ────────────────────────────────────────────────────
      } else if (object === 'components') {
        let q = (supabase.rpc as any)('get_productboard_components_for_integration', rpcParams).limit(limit);
        q = applyKeywordFilter(q, pq.conditions ?? []);

        const { data, error } = await q;
        if (error) throw error;

        const rows = (data ?? []).map((c: any) => ({
          Name: c.name ?? '—',
          Description: c.description ?? '—',
        }));
        setPreviewColumns(['Name', 'Description']);
        setPreviewRows(rows);

      // ── OBJECTIVES ────────────────────────────────────────────────────
      } else if (object === 'objectives') {
        const { data, error } = await (supabase.rpc as any)('get_productboard_objectives', rpcParams).limit(limit * 5);
        if (error) throw error;

        let filtered = (data ?? []) as any[];
        for (const cond of (pq.conditions ?? [])) {
          if (cond.field === 'Status' && cond.value)
            filtered = filtered.filter((o: any) => (o.status ?? '').toLowerCase().includes(cond.value.replace(/_/g, ' ').toLowerCase()));
          if (cond.field === 'Owner' && cond.value)
            filtered = filtered.filter((o: any) => (o.owner_name ?? '').toLowerCase().includes(cond.value.toLowerCase()));
          if (cond.field === 'Progress' && cond.value) {
            const threshold = parseInt(cond.value) / 100;
            if (!isNaN(threshold)) {
              if (cond.operator === '>') filtered = filtered.filter((o: any) => (o.progress ?? 0) > threshold);
              else filtered = filtered.filter((o: any) => (o.progress ?? 0) < threshold);
            }
          }
          if (cond.field === 'Keyword' && cond.value) {
            const kw = cond.value.toLowerCase();
            filtered = filtered.filter((o: any) => (o.name ?? '').toLowerCase().includes(kw) || (o.description ?? '').toLowerCase().includes(kw));
          }
        }

        const dateCutoff = computeDateCutoff(pq.conditions ?? []);
        if (dateCutoff) {
          filtered = filtered.filter((o: any) => {
            const dateVal = o.timeframe_end ?? o.timeframe_start;
            return dateVal && dateVal <= dateCutoff && dateVal >= today;
          });
        }
        const createdAfter = computeCreatedAfter(pq.conditions ?? [], 'Created');
        if (createdAfter) filtered = filtered.filter((o: any) => (o.productboard_created_at ?? '') >= createdAfter);
        const updatedAfter = computeCreatedAfter(pq.conditions ?? [], 'Updated');
        if (updatedAfter) filtered = filtered.filter((o: any) => (o.productboard_updated_at ?? '') >= updatedAfter);

        const rows = filtered.slice(0, limit).map((o: any) => ({
          Name: o.name ?? '—',
          Status: formatConditionValue(o.status ?? '—'),
          Owner: o.owner_name ?? '—',
          Progress: o.progress != null ? `${Math.round(Number(o.progress) * 100)}%` : '—',
        }));
        setPreviewColumns(['Name', 'Status', 'Owner', 'Progress']);
        setPreviewRows(rows);

      // ── INITIATIVES ───────────────────────────────────────────────────
      } else if (object === 'initiatives') {
        const { data, error } = await (supabase.rpc as any)('get_productboard_initiatives', rpcParams).limit(limit * 5);
        if (error) throw error;

        let filtered = (data ?? []) as any[];
        for (const cond of (pq.conditions ?? [])) {
          if (cond.field === 'Status' && cond.value)
            filtered = filtered.filter((i: any) => (i.status ?? '').toLowerCase().includes(cond.value.replace(/_/g, ' ').toLowerCase()));
          if (cond.field === 'Owner' && cond.value)
            filtered = filtered.filter((i: any) => (i.owner_email ?? '').toLowerCase().includes(cond.value.toLowerCase()));
          if (cond.field === 'Keyword' && cond.value) {
            const kw = cond.value.toLowerCase();
            filtered = filtered.filter((i: any) => (i.name ?? '').toLowerCase().includes(kw) || (i.description ?? '').toLowerCase().includes(kw));
          }
        }

        const dateCutoff = computeDateCutoff(pq.conditions ?? []);
        if (dateCutoff) {
          filtered = filtered.filter((i: any) => {
            const dateVal = i.timeframe_end ?? i.timeframe_start;
            return dateVal && dateVal <= dateCutoff && dateVal >= today;
          });
        }
        const createdAfter = computeCreatedAfter(pq.conditions ?? [], 'Created');
        if (createdAfter) filtered = filtered.filter((i: any) => (i.productboard_created_at ?? '') >= createdAfter);
        const updatedAfter = computeCreatedAfter(pq.conditions ?? [], 'Updated');
        if (updatedAfter) filtered = filtered.filter((i: any) => (i.productboard_updated_at ?? '') >= updatedAfter);

        const rows = filtered.slice(0, limit).map((i: any) => ({
          Name: i.name ?? '—',
          Status: formatConditionValue(i.status ?? '—'),
          'Timeframe Start': i.timeframe_start ?? '—',
          'Timeframe End': i.timeframe_end ?? '—',
        }));
        setPreviewColumns(['Name', 'Status', 'Timeframe Start', 'Timeframe End']);
        setPreviewRows(rows);

      // ── FALLBACK (unknown object → notes) ─────────────────────────────
      } else {
        const { data, error } = await (supabase.rpc as any)('get_productboard_notes', rpcParams).limit(limit);
        if (error) throw error;

        let filtered = filterByKeyword((data ?? []) as any[], pq.conditions ?? []);
        for (const cond of (pq.conditions ?? [])) {
          if (cond.field === 'Sentiment' && cond.value)
            filtered = filtered.filter((n: any) => (n.sentiment ?? '').toLowerCase() === cond.value.toLowerCase());
          if (cond.field === 'Source' && cond.value)
            filtered = filtered.filter((n: any) => (n.source_origin ?? '').toLowerCase().includes(cond.value.toLowerCase()));
        }

        const rows = filtered.slice(0, limit).map((n: any) => ({
          Title: n.title ?? '—',
          Source: formatConditionValue(n.source_origin ?? '—'),
          Sentiment: formatConditionValue(n.sentiment ?? '—'),
          Date: n.productboard_created_at ? new Date(n.productboard_created_at).toISOString().slice(0, 10) : '—',
        }));
        setPreviewColumns(['Title', 'Source', 'Sentiment', 'Date']);
        setPreviewRows(rows);
      }
    } catch (err: any) {
      console.error('Productboard preview fetch error:', err);
      setPreviewError(err?.message ?? 'Failed to fetch preview data.');
    } finally {
      setPreviewLoading(false);
    }
  }, [workspace?.current_product_id, user?.id]);

  // ── Live Lightfield preview ─────────────────────────────────────────────────
  // Queries the already-synced lightfield_* tables directly. The brief is used
  // only to pick the table (handled by parseDataBrief); we don't do server-
  // side NL → SQL translation yet, so the preview shows the 20 most recent
  // rows of the chosen object. That's still a meaningful "live preview"
  // because it surfaces the user's actual workspace data instead of mock rows.
  const fetchLightfieldPreview = useCallback(async (pq: ParsedQuery) => {
    const productId = workspace?.current_product_id;
    if (!productId || !user?.id) {
      setPreviewError('No workspace context available.');
      return;
    }

    setPreviewLoading(true);
    setPreviewError(null);
    setLightfieldAppliedFilters([]);

    try {
      await setRLSContext(user.id);
      const { data: rpcIntegrations } = await (supabase as any).rpc('get_integrations_for_product', {
        p_user_id: user.id,
        p_product_id: productId,
      });
      const integrations = (rpcIntegrations as Array<{ id: string; integration_type: string }>) ?? [];
      const integrationId = integrations.find(i => i.integration_type === 'lightfield')?.id;
      if (!integrationId) {
        setPreviewError('Lightfield is not connected. Connect it at Integrations → Lightfield.');
        setPreviewLoading(false);
        return;
      }

      // ── Defer NL parsing + querying to lightfield-nl-query edge function ──
      // It pre-loads workspace enum values (real opportunity stages etc.),
      // calls the gateway, translates the response to PostgREST filters and
      // returns rows + a human-readable summary of what got filtered.
      const { data: nlData, error: nlError } = await supabase.functions.invoke('lightfield-nl-query', {
        body: {
          integration_id: integrationId,
          object_type:    pq.object.toLowerCase(),
          brief:          nlBrief,
          max_results:    Math.min(pq.maxResults ?? 50, 20),
          lookback:       pq.lookback ?? '30d',
        },
      });
      if (nlError) throw nlError;
      const resp = nlData as {
        success?:       boolean;
        error?:         string;
        columns?:       string[];
        rows?:          Array<Record<string, unknown>>;
        applied_human?: string[];
        warnings?:      string[];
      };
      if (resp?.error) throw new Error(resp.error);

      // Pretty-print the columns the edge function returned (column names
      // are raw DB names — replace _ with spaces, title-case)
      const prettyColumn = (c: string) => c
        .replace(/_/g, ' ')
        .replace(/\b\w/g, ch => ch.toUpperCase())
        .replace(/\bArr\b/, 'ARR');

      const columns = (resp.columns ?? []).map(prettyColumn);

      // Format each row: same key-rewrite as columns, plus light formatters
      // for currency / dates / arrays so the preview matches the polished
      // mock-data look.
      const formatCell = (key: string, value: unknown): string => {
        if (value === null || value === undefined || value === '') return '—';
        if (Array.isArray(value)) return value.length === 0 ? '—' : value.join(', ');
        if (key === 'arr' || key === 'value') {
          return `£${Number(value).toLocaleString()}`;
        }
        if (key === 'sentiment_score' || key === 'win_probability') {
          return Number(value).toFixed(2);
        }
        if (key === 'last_meeting_at' || key === 'start_time' || key === 'timestamp' || key === 'close_date' || key === 'due_date') {
          const s = String(value);
          return s.length >= 10 ? s.slice(0, 10) : s;
        }
        if (key === 'summary' || key === 'body' || key === 'description') {
          const s = String(value);
          return s.length > 80 ? `${s.slice(0, 80)}…` : s;
        }
        return String(value);
      };

      const rows = (resp.rows ?? []).map(r => {
        const out: Record<string, string> = {};
        for (const c of (resp.columns ?? [])) {
          out[prettyColumn(c)] = formatCell(c, r[c]);
        }
        return out;
      });

      setPreviewColumns(columns);
      setPreviewRows(rows);
      setLightfieldAppliedFilters(resp.applied_human ?? []);
    } catch (err: unknown) {
      console.error('Lightfield preview fetch error:', err);
      setPreviewError((err as Error)?.message ?? 'Failed to fetch Lightfield preview.');
    } finally {
      setPreviewLoading(false);
    }
  }, [workspace?.current_product_id, user?.id, nlBrief]);

  // ── Live Apollo preview ─────────────────────────────────────────────────────
  // Discovery → POST apollo-search with the parsed Apollo query.
  // Enrichment → POST apollo-enrichment with the form inputs.
  const fetchApolloPreview = useCallback(async (
    activeMode: 'enrichment' | 'discovery',
    pq: ParsedQuery | null,
  ) => {
    const productId = workspace?.current_product_id;
    if (!productId || !user?.id) {
      setPreviewError('No workspace context available.');
      return;
    }
    setPreviewLoading(true);
    setPreviewError(null);

    try {
      if (activeMode === 'enrichment') {
        if (!enrichmentInput.email && !enrichmentInput.domain && !enrichmentInput.linkedin_url
            && !(enrichmentInput.first_name && enrichmentInput.last_name)) {
          setPreviewError('Provide at least one of: email, domain, LinkedIn URL, or first + last name.');
          setPreviewLoading(false);
          return;
        }
        const res = await apolloEnrichmentMutation.mutateAsync({ product_id: productId, ...enrichmentInput });
        if (!res.data) {
          setPreviewColumns(['Result']);
          setPreviewRows([{ Result: 'No match found in Apollo.' }]);
        } else {
          const p = res.data.person;
          const o = res.data.organization;
          setPreviewColumns(['Name', 'Title', 'Email', 'Company', 'Location']);
          setPreviewRows([{
            Name: (p.name ?? `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim()) || '—',
            Title: p.title ?? '—',
            Email: p.email ?? '—',
            Company: o?.name ?? '—',
            Location: [p.city, p.state, p.country].filter(Boolean).join(', ') || '—',
          }]);
        }
      } else {
        if (!pq?.apolloQuery) {
          setPreviewError('Generate logic from your brief first.');
          setPreviewLoading(false);
          return;
        }
        const perPage = Math.min(pq.maxResults ?? 25, 25);
        const res = await apolloDiscoveryMutation.mutateAsync({
          product_id: productId,
          query: pq.apolloQuery,
          per_page: perPage,
          page: 1,
        });
        setPreviewColumns(['Name', 'Title', 'Company', 'Location']);
        setPreviewRows(res.people.map(p => ({
          Name: (p.name ?? `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim()) || '—',
          Title: p.title ?? '—',
          Company: p.organization?.name ?? '—',
          Location: [p.city, p.state, p.country].filter(Boolean).join(', ') || '—',
        })));
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch Apollo preview.';
      setPreviewError(message);
    } finally {
      setPreviewLoading(false);
    }
  }, [workspace?.current_product_id, user?.id, enrichmentInput, apolloEnrichmentMutation, apolloDiscoveryMutation]);

  // Trigger live preview when switching to the preview tab for Linear/Productboard/Apollo sources
  useEffect(() => {
    if (activeTab !== 'preview') return;
    if (source === 'Apollo') {
      const activeMode = mode ?? 'discovery';
      const fingerprint = activeMode === 'enrichment'
        ? `apollo:enrich:${JSON.stringify(enrichmentInput)}`
        : `apollo:discover:${JSON.stringify(parsedQuery?.apolloQuery ?? null)}:${parsedQuery?.maxResults ?? 25}`;
      if (previewFetchedRef.current === fingerprint) return;
      previewFetchedRef.current = fingerprint;
      fetchApolloPreview(activeMode, parsedQuery);
      return;
    }
    if ((source !== 'Linear' && source !== 'Productboard' && source !== 'Lightfield') || !parsedQuery) return;
    // Lightfield fingerprints on the raw brief too — the LLM produces
    // different filters when the wording changes even if parsedQuery looks
    // identical (the regex parser only sets object + maxResults + lookback).
    const fingerprint = source === 'Lightfield'
      ? JSON.stringify({ pq: parsedQuery, brief: nlBrief })
      : JSON.stringify(parsedQuery);
    if (previewFetchedRef.current === fingerprint) return;
    previewFetchedRef.current = fingerprint;
    if (source === 'Productboard') {
      fetchProductboardPreview(parsedQuery);
    } else if (source === 'Lightfield') {
      fetchLightfieldPreview(parsedQuery);
    } else {
      fetchLinearPreview(parsedQuery);
    }
  }, [activeTab, parsedQuery, source, mode, enrichmentInput, nlBrief, fetchLinearPreview, fetchProductboardPreview, fetchLightfieldPreview, fetchApolloPreview]);

  // Graceful fallback for unknown sources
  if (!config) {
    return (
      <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
        <DialogContent hideCloseButton className="sm:max-w-2xl p-0 gap-0 overflow-hidden rounded-ds-16 border-0 bg-white shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]">
          <div className="px-6 pt-5 pb-4 border-b border-border/30 flex items-center justify-between">
            <div>
              <p className="text-[15px] font-black text-foreground tracking-tight">{source || 'Unknown'} Data Source</p>
              <p className="text-xs text-muted-foreground mt-0.5">Configure data source settings</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-ds-8 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="px-6 py-5">
            <p className="text-sm text-muted-foreground">This data source is not yet configured. Please check your connection settings.</p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent hideCloseButton className="sm:max-w-2xl p-0 gap-0 overflow-hidden rounded-ds-16 border-0 bg-white shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]">

        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-border/30 relative">
          <div className="flex items-center gap-3.5">
            <SourceLogo source={source} color={config.color} />
            <div>
              <p className="text-[15px] font-black text-foreground tracking-tight">{source} Data Source</p>
              <p className="text-xs text-muted-foreground mt-0.5">{config.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 w-7 h-7 rounded-ds-8 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Task Label */}
        <div className="px-6 pt-4">
          <p className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase mb-1.5">Task Label</p>
          <input
            type="text"
            value={taskLabel}
            onChange={e => setTaskLabel(e.target.value)}
            placeholder={`e.g. Fetch ${source} data for analysis…`}
            className="w-full h-9 rounded-ds-12 border border-border/60 bg-white/70 px-3 text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/40 focus:bg-white transition-colors"
          />
        </div>

        {/* Content */}
        <div className="px-6 py-5 max-h-[80vh] overflow-y-auto">

          {/* Mode segmented control — only for sources with multiple modes (e.g. Apollo) */}
          {config.modes && config.modes.length > 1 && mode && (
            <div className="space-y-2 mb-4">
              <MetaLabel>Mode</MetaLabel>
              <Tabs value={mode} onValueChange={v => setMode(v as 'enrichment' | 'discovery')}>
                <TabsList
                  className="p-1 rounded-full bg-[#F5F3FF] grid gap-1 h-auto w-full shadow-[inset_0_2px_4px_0_rgb(0_0_0_/_.05)]"
                  style={{ gridTemplateColumns: `repeat(${config.modes.length}, minmax(0, 1fr))` }}
                >
                  {config.modes.includes('enrichment') && (
                    <TabsTrigger
                      value="enrichment"
                      className="rounded-full text-[13px] font-medium h-8 px-3 text-muted-foreground data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:bg-white data-[state=active]:shadow-[0_1px_2px_rgba(16,20,26,0.08)]"
                    >
                      Enrichment
                    </TabsTrigger>
                  )}
                  {config.modes.includes('discovery') && (
                    <TabsTrigger
                      value="discovery"
                      className="rounded-full text-[13px] font-medium h-8 px-3 text-muted-foreground data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:bg-white data-[state=active]:shadow-[0_1px_2px_rgba(16,20,26,0.08)]"
                    >
                      Discovery
                    </TabsTrigger>
                  )}
                </TabsList>
              </Tabs>
              <p className="text-[10px] text-muted-foreground">
                {mode === 'enrichment'
                  ? 'Resolve a single email or domain into a 360° person + company profile.'
                  : 'Boolean search across Apollo\'s 275M+ verified contacts.'}
              </p>
            </div>
          )}

          {/* Section 1 — Data Request Brief (Discovery / default) OR Enrichment form */}
          {mode === 'enrichment' ? (
            <div className="space-y-2">
              <MetaLabel>Enrichment Input</MetaLabel>
              <div className="rounded-ds-12 border border-border/50 bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04),_0_4px_12px_rgba(0,0,0,0.04)] space-y-2.5">
                <input
                  type="email"
                  value={enrichmentInput.email ?? ''}
                  onChange={e => setEnrichmentInput(s => ({ ...s, email: e.target.value }))}
                  placeholder="Email · jane@acme.com"
                  className="w-full h-9 rounded-ds-10 border border-border/60 bg-white px-3 text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/40"
                />
                <input
                  type="text"
                  value={enrichmentInput.domain ?? ''}
                  onChange={e => setEnrichmentInput(s => ({ ...s, domain: e.target.value }))}
                  placeholder="Company domain · acme.com"
                  className="w-full h-9 rounded-ds-10 border border-border/60 bg-white px-3 text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/40"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={enrichmentInput.first_name ?? ''}
                    onChange={e => setEnrichmentInput(s => ({ ...s, first_name: e.target.value }))}
                    placeholder="First name"
                    className="h-9 rounded-ds-10 border border-border/60 bg-white px-3 text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/40"
                  />
                  <input
                    type="text"
                    value={enrichmentInput.last_name ?? ''}
                    onChange={e => setEnrichmentInput(s => ({ ...s, last_name: e.target.value }))}
                    placeholder="Last name"
                    className="h-9 rounded-ds-10 border border-border/60 bg-white px-3 text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/40"
                  />
                </div>
                <input
                  type="text"
                  value={enrichmentInput.company_name ?? ''}
                  onChange={e => setEnrichmentInput(s => ({ ...s, company_name: e.target.value }))}
                  placeholder="Company name (optional)"
                  className="w-full h-9 rounded-ds-10 border border-border/60 bg-white px-3 text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/40"
                />
              </div>
              <div className="flex items-center justify-between">
                <p className="text-[10px] text-muted-foreground">Provide email, domain, or first + last name (with optional company).</p>
                <Button
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => {
                    previewFetchedRef.current = null;
                    setActiveTab('preview');
                  }}
                  disabled={
                    !enrichmentInput.email && !enrichmentInput.domain && !enrichmentInput.linkedin_url
                    && !(enrichmentInput.first_name && enrichmentInput.last_name)
                  }
                >
                  Look up
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <MetaLabel>Data Request Brief</MetaLabel>
              <div className="rounded-ds-12 border border-border/50 bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04),_0_4px_12px_rgba(0,0,0,0.04)]">
                <textarea
                  ref={textareaRef}
                  value={nlBrief}
                  onChange={e => setNlBrief(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={config.placeholder}
                  rows={3}
                  className="resize-none text-xs bg-transparent outline-none w-full text-foreground placeholder:text-muted-foreground/60 leading-relaxed"
                  autoFocus
                />
              </div>
              <p className="text-[10px] text-muted-foreground">
                Press <kbd className="bg-muted rounded px-1 font-mono text-[9px]">↵</kbd> to generate logic · <kbd className="bg-muted rounded px-1 font-mono text-[9px]">Shift+↵</kbd> for new line
              </p>
            </div>
          )}

          {/* Section 2 — Tabs. Visible after the user has triggered a query
              (Discovery: Enter; Enrichment: Look up button; or has saved
              state from a previous edit). */}
          {(isGenerating || parsedQuery
            || (source === 'Apollo' && mode === 'enrichment' && (
              previewLoading || previewRows.length > 0 || previewError !== null
            ))) && (
            <div className="mt-5">
              <Tabs value={activeTab} onValueChange={v => setActiveTab(v as 'structure' | 'preview')}>
                {/* DS-standard full-pill segmented control — matches the
                    HubSpot data source modal so all data sources share one
                    visual language. */}
                <TabsList
                  className="p-1 rounded-full bg-[#F5F3FF] grid gap-1 h-auto w-full shadow-[inset_0_2px_4px_0_rgb(0_0_0_/_.05)]"
                  style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
                >
                  <TabsTrigger
                    value="structure"
                    className="rounded-full text-[13px] font-medium h-8 px-3 text-muted-foreground data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:bg-white data-[state=active]:shadow-[0_1px_2px_rgba(16,20,26,0.08)]"
                  >
                    Query
                  </TabsTrigger>
                  <TabsTrigger
                    value="preview"
                    className="rounded-full text-[13px] font-medium h-8 px-3 text-muted-foreground data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:bg-white data-[state=active]:shadow-[0_1px_2px_rgba(16,20,26,0.08)]"
                  >
                    Data Preview
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="structure" className="mt-4">
                  {isGenerating ? (
                    <div className="space-y-2">
                      {[...Array(3)].map((_, i) => (
                        <Skeleton key={i} className="h-9 w-full rounded-ds-12" />
                      ))}
                    </div>
                  ) : parsedQuery ? (
                    <div className="space-y-1">
                      {/* Target Object */}
                      <div className="flex items-start gap-3 py-1.5">
                        <span className="text-xs font-bold text-[#918EB1] w-14 shrink-0 pt-1.5 select-none">OBJECT</span>
                        <span
                          className="inline-flex items-center gap-1.5 text-xs font-semibold rounded-ds-12 px-3 py-1.5 border capitalize shadow-sm"
                          style={{
                            color: config.color,
                            borderColor: `${config.color}40`,
                            backgroundColor: `${config.color}10`,
                          }}
                        >
                          {parsedQuery.object}
                        </span>
                      </div>

                      {/* Vee Record Selector — non-singleton objects only */}
                      {source === 'Vee' && (() => {
                        const canonical = canonicalObjectKey(parsedQuery.object);
                        const spec = canonical ? VEE_OBJECTS[canonical] : null;
                        if (!spec || spec.read.cardinality === 'singleton') return null;
                        return (
                          <div className="py-3 border-t border-border/30 mt-2">
                            <RecordSelectorPicker
                              objectKey={parsedQuery.object}
                              value={veeRecordSelector}
                              onChange={setVeeRecordSelector}
                              label="Filter record"
                            />
                          </div>
                        );
                      })()}

                      {/* Conditions */}
                      {parsedQuery.conditions.map((cond, i) => (
                        <div key={i} className="flex items-start gap-3 py-1.5">
                          <span className="text-xs font-bold text-[#918EB1] w-14 shrink-0 pt-1.5 select-none">
                            {i === 0 ? 'WHERE' : 'AND'}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {/* QA round 10 — off-palette #0D4BA8 swapped for
                                DS text ink #46446C on a clean white pill so
                                the treatment matches HubSpotDataSourceModal. */}
                            <span className="inline-flex items-center text-xs font-medium rounded-ds-12 px-3 py-1.5 border text-[#46446C] bg-white border-white/60 shadow-[var(--card-shadow)]">
                              {cond.field}
                            </span>
                            <span className="inline-flex items-center text-xs font-medium rounded-ds-12 px-3 py-1.5 border text-foreground bg-white border-border/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                              {cond.operator}
                            </span>
                            <span className="inline-flex items-center text-xs font-medium rounded-ds-12 px-3 py-1.5 border text-foreground bg-white border-border/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                              {formatConditionValue(cond.value)}
                            </span>
                          </div>
                        </div>
                      ))}

                      {/* LOOKBACK row — Linear only, when temporalBounds is set */}
                      {parsedQuery.temporalBounds && source === 'Linear' && (() => {
                        const df = parsedQuery.dateField ?? 'created_at';
                        const dateFieldLabel: Record<string, string> = {
                          completed_at: 'completed', target_date: 'target date',
                          linear_created_at: 'created', created_at: 'created',
                          updated_at: 'updated', due_date: 'due date', start_date: 'start date',
                        };
                        const statusLabel = dateFieldLabel[df] ?? df.replace(/_/g, ' ');
                        const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
                        const hasFrom = !!parsedQuery.temporalBounds!.from;
                        const hasTo = !!parsedQuery.temporalBounds!.to;
                        return (
                          <div className="flex items-start gap-3 py-1.5">
                            <span className="text-xs font-bold text-[#918EB1] w-14 shrink-0 pt-1.5 select-none">LOOKBACK</span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs text-muted-foreground">
                                {hasFrom && hasTo
                                  ? 'Looking between'
                                  : hasFrom
                                    ? 'Looking back to'
                                    : 'Looking up to'}
                              </span>
                              {hasFrom && (
                                <span className="inline-flex items-center text-xs font-medium rounded-ds-12 px-3 py-1.5 border text-foreground bg-white border-border/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                                  {fmtDate(parsedQuery.temporalBounds!.from!)}
                                </span>
                              )}
                              {hasFrom && hasTo && (
                                <span className="text-xs text-muted-foreground">and</span>
                              )}
                              {hasTo && (
                                <span className="inline-flex items-center text-xs font-medium rounded-ds-12 px-3 py-1.5 border text-foreground bg-white border-border/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                                  {fmtDate(parsedQuery.temporalBounds!.to!)}
                                </span>
                              )}
                              <span className="text-xs text-muted-foreground">
                                for {statusLabel} status
                              </span>
                            </div>
                          </div>
                        );
                      })()}

                      {/* INCLUDES row — Linear only, when relationalDepth > 0 */}
                      {(parsedQuery.relationalDepth ?? 0) > 0 && (
                        <div className="flex items-start gap-3 py-1.5">
                          <span className="text-xs font-bold text-[#918EB1] w-14 shrink-0 pt-1.5 select-none">INCLUDES</span>
                          <span
                            className="inline-flex items-center gap-1.5 text-xs font-semibold rounded-ds-12 px-3 py-1.5 border capitalize shadow-sm"
                            style={{
                              color: config.color,
                              borderColor: `${config.color}40`,
                              backgroundColor: `${config.color}10`,
                            }}
                          >
                            Issues
                          </span>
                        </div>
                      )}

                      {/* Footer row */}
                      <div className="flex items-center justify-between pt-3 mt-2 border-t border-border/30">
                        <div className="flex items-center gap-3">
                          <div>
                            <MetaLabel>Max Results</MetaLabel>
                            <Select
                              value={String(parsedQuery.maxResults)}
                              onValueChange={v => setParsedQuery(q => q ? { ...q, maxResults: parseInt(v) } : q)}
                            >
                              <SelectTrigger className="h-7 text-xs w-20 mt-1">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {[10, 25, 50, 100, 250, 500].map(n => (
                                  <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <MetaLabel>Lookback</MetaLabel>
                            <Select
                              value={parsedQuery.lookback}
                              onValueChange={v => setParsedQuery(q => q ? { ...q, lookback: v } : q)}
                            >
                              <SelectTrigger className="h-7 text-xs w-32 mt-1">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="7d">Last 7 days</SelectItem>
                                <SelectItem value="14d">Last 14 days</SelectItem>
                                <SelectItem value="30d">Last 30 days</SelectItem>
                                <SelectItem value="90d">Last 90 days</SelectItem>
                                <SelectItem value="180d">Last 6 months</SelectItem>
                                <SelectItem value="365d">Last 12 months</SelectItem>
                                <SelectItem value="all">All time</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        {parsedQuery.conditions.length > 0 && (
                          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#594CE8] text-corp-violet-white shadow-sm">
                            <VeeCircleCheck className="h-3.5 w-3.5" />
                            Logic Validated
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}
                </TabsContent>

                <TabsContent value="preview" className="mt-4">
                  {isGenerating ? (
                    <div className="space-y-2">
                      {[...Array(5)].map((_, i) => (
                        <Skeleton key={i} className="h-8 w-full" />
                      ))}
                    </div>
                  ) : !parsedQuery && !(source === 'Apollo' && mode === 'enrichment') ? (
                    <p className="text-xs text-muted-foreground text-center py-8">No results yet. Generate logic first.</p>
                  ) : (source === 'Linear' || source === 'Productboard' || source === 'Apollo' || source === 'Lightfield') ? (
                    /* ── Live data preview (Linear / Productboard / Apollo / Lightfield) ─── */
                    previewLoading ? (
                      <div className="space-y-2">
                        {[...Array(5)].map((_, i) => (
                          <Skeleton key={i} className="h-8 w-full" />
                        ))}
                        <div className="flex justify-center pt-1">
                          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-border/50 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                            {getNodeLogo(source) ? (
                              <img
                                src={getNodeLogo(source) ?? ''}
                                alt={source}
                                className="h-4 w-4 rounded-sm object-contain"
                              />
                            ) : null}
                            <span className="text-xs font-semibold text-foreground">
                              Querying {source}…
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : previewError ? (
                      <div className="flex flex-col items-center gap-2 py-8">
                        <AlertCircle className="h-5 w-5 text-[#594CE8]" />
                        <p className="text-xs text-muted-foreground text-center max-w-xs">{previewError}</p>
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-1 text-xs h-7"
                          onClick={() => {
                            previewFetchedRef.current = null;
                            if (source === 'Apollo') fetchApolloPreview(mode ?? 'discovery', parsedQuery);
                            else if (source === 'Productboard') fetchProductboardPreview(parsedQuery!);
                            else if (source === 'Lightfield') fetchLightfieldPreview(parsedQuery!);
                            else fetchLinearPreview(parsedQuery!);
                          }}
                        >
                          Retry
                        </Button>
                      </div>
                    ) : previewRows.length === 0 ? (
                      <div className="space-y-3 py-4">
                        {/* Surface the applied filters even on empty results
                            so the user can see what the LLM extracted —
                            often the answer to "why empty?" */}
                        {source === 'Lightfield' && lightfieldAppliedFilters.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Filters applied</p>
                            <div className="flex flex-wrap gap-1.5">
                              {lightfieldAppliedFilters.map((f, i) => (
                                <span
                                  key={i}
                                  className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#E1DBFF] text-[#594CE8] border border-[#594CE8]/15"
                                >
                                  {f}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground text-center">
                          No matching records found.
                          {source === 'Lightfield' && lightfieldAppliedFilters.length > 0
                            ? ' Try removing a filter or widening the lookback window.'
                            : ' Try adjusting your query.'}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-[10px] text-muted-foreground mb-2">
                          Live data · {previewRows.length} record{previewRows.length !== 1 ? 's' : ''}
                        </p>
                        {source === 'Lightfield' && lightfieldAppliedFilters.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-2">
                            {lightfieldAppliedFilters.map((f, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#E1DBFF] text-[#594CE8] border border-[#594CE8]/15"
                                title="Filter applied by NL translator"
                              >
                                {f}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="border border-border/50 rounded-ds-12 overflow-x-auto shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-[#F8F8FF]/80 border-b border-border/40">
                                {previewColumns.map(col => (
                                  <TableHead
                                    key={col}
                                    className="text-[10px] font-black tracking-[0.1em] uppercase text-[#918EB1] h-8 px-3 whitespace-nowrap"
                                  >
                                    {col}
                                  </TableHead>
                                ))}
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {previewRows.map((row, i) => (
                                <TableRow key={i} className="hover:bg-[#ECF5FF]/30 transition-colors">
                                  {previewColumns.map(col => (
                                    <TableCell key={col} className="text-xs py-2.5 px-3 max-w-[180px] truncate">
                                      {row[col] ?? '—'}
                                    </TableCell>
                                  ))}
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    )
                  ) : config.objects[parsedQuery.object] ? (
                    /* ── Mock preview for non-Linear sources ─── */
                    <div>
                      <p className="text-[10px] text-muted-foreground mb-2">
                        Showing sample data · {config.objects[parsedQuery.object].mockRows.length} records
                      </p>
                      <div className="border border-border/50 rounded-ds-12 overflow-x-auto shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-[#F8F8FF]/80 border-b border-border/40">
                              {config.objects[parsedQuery.object].mockColumns.map(col => (
                                <TableHead
                                  key={col}
                                  className="text-[10px] font-black tracking-[0.1em] uppercase text-[#918EB1] h-8 px-3 whitespace-nowrap"
                                >
                                  {col}
                                </TableHead>
                              ))}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {config.objects[parsedQuery.object].mockRows.map((row, i) => (
                              <TableRow key={i} className="hover:bg-[#ECF5FF]/30 transition-colors">
                                {config.objects[parsedQuery.object].mockColumns.map(col => (
                                  <TableCell key={col} className="text-xs py-2.5 px-3 max-w-[180px] truncate">
                                    {row[col] ?? '—'}
                                  </TableCell>
                                ))}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground text-center py-8">No results yet. Generate logic first.</p>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          )}

          {/* Section 3 — Output Data */}
          {parsedQuery && !isGenerating && (
            <div className="space-y-2.5 border-t border-border/30 pt-4 mt-4">
              <div className="flex items-center justify-between">
                <MetaLabel>Output Data</MetaLabel>
                <p className="text-[10px] text-muted-foreground">Variables passed to downstream nodes</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span
                  className="px-3 py-1.5 rounded-ds-12 text-xs font-semibold border shadow-sm capitalize"
                  style={{
                    color: config.color,
                    borderColor: `${config.color}40`,
                    backgroundColor: `${config.color}10`,
                  }}
                >
                  {parsedQuery.object}
                </span>
                {parsedQuery.conditions.length > 0 && (
                  <span className="px-3 py-1.5 rounded-ds-12 text-xs font-medium border border-border/60 bg-white text-muted-foreground shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                    {parsedQuery.conditions.length} condition{parsedQuery.conditions.length !== 1 ? 's' : ''}
                  </span>
                )}
                <span className="px-3 py-1.5 rounded-ds-12 text-xs font-medium border border-border/60 bg-white text-muted-foreground shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                  Max. {parsedQuery.maxResults} results
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#52c49d]" />
              <span className="text-[10px] font-black tracking-[0.15em] uppercase text-foreground/70">Connected</span>
            </div>
            <button
              type="button"
              className="w-7 h-7 rounded-ds-8 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" onClick={onClose} className="text-muted-foreground text-xs h-9">
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!parsedQuery}
              className="bg-primary hover:bg-primary/90 text-primary-foreground min-w-[130px] h-9 rounded-[999px] text-xs font-semibold shadow-[0_2px_8px_rgba(89,76,232,0.3)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Save Data Source
            </Button>
          </div>
        </div>

      </DialogContent>
    </Dialog>
  );
}
