import type { AnalyseDemoData, RoleLens } from './types';

// ── Selector options ───────────────────────────────────────────────────────────

export const ROLE_LENS_OPTIONS: { value: RoleLens; label: string }[] = [
  { value: 'ceo-coo', label: 'CEO / COO Lens' },
  { value: 'vp-sales', label: 'VP Sales Lens' },
  { value: 'cs-director', label: 'CS Director Lens' },
  { value: 'product-marketing', label: 'Product Marketing Lens' },
];

export interface DateRangePreset {
  value: string;
  label: string;
  days: number;
}

export const DATE_RANGE_PRESETS: DateRangePreset[] = [
  { value: '7d', label: 'Last 7 Days', days: 7 },
  { value: '30d', label: 'Last 30 Days', days: 30 },
  { value: '90d', label: 'Last 90 Days', days: 90 },
  { value: '12m', label: 'Last 12 Months', days: 365 },
];

// ── Demo data matching BRD screenshots ─────────────────────────────────────────

const PILLAR_COLORS = {
  revenue: '#594CE8',
  cost: '#9D8DFF',
  risk: '#0D4BA8',
  productivity: '#52c49d',
  experience: '#F4A8C4',
} as const;

export const ANALYSE_DEMO: AnalyseDemoData = {
  executiveSummary: {
    paragraphs: [
      'In the last 90 days, your active agent fleet generated £312k in Gross Value across 14,208 automated tasks. This represents a Net Agentic ROI of 17.1x against platform compute costs.',
      'Operational Shift: The highest contributing capability was Protect & Retain. Agents successfully intercepted 14 severe churn risks before human escalation was required, effectively securing £1.2M in ARR. Cross-functional alignment tasks are showing anomalous latency, suggesting human counterparts are bottlenecking the review of agent-drafted PRDs.',
      'Strategic Posture: While defensive operations are performing optimally, GTM motions are under-leveraged. Telemetry indicates your outbound sales velocity is capping prematurely due to manual lead research delays.',
    ],
  },

  executiveSummaryHighlights: [
    {
      id: 'h-operational',
      title: 'Operational Shift:',
      body: 'Protect & Retain led impact, intercepting 14 severe churn risks and securing **£1.2M in ARR.**',
    },
    {
      id: 'h-cross-fn',
      title: 'Cross-functional alignment',
      body: 'tasks detected anomalous latency in 5 workflows, bottlenecking agent-reported PRDs.',
    },
    {
      id: 'h-strategic',
      title: 'Strategic Posture:',
      body: 'Defensive ops are optimised; outbound velocity is capped by manual lead research delays.',
    },
  ],

  executivePulse: [
    {
      id: 'pulse-roi',
      label: 'Agentic ROI',
      value: '17.1x',
      delta: '↑ 2.4x vs 30d',
      deltaTone: 'positive',
    },
    {
      id: 'pulse-gross',
      label: 'Gross Value Generated',
      value: '£312K',
      delta: '↑ 12.4%',
      deltaTone: 'positive',
    },
    {
      id: 'pulse-tasks',
      label: 'Tasks Automated',
      value: '14,208',
      delta: '↑ 18.7%',
      deltaTone: 'positive',
    },
    {
      id: 'pulse-churn',
      label: 'Churn Risk Intercepted',
      value: '14',
      delta: '↑ 75%',
      deltaTone: 'positive',
    },
    {
      id: 'pulse-arr',
      label: 'ARR Protected / Created',
      value: '£1.2M',
      delta: '↑ 9.3%',
      deltaTone: 'positive',
    },
  ],

  momentum: {
    points: [42, 48, 51, 56, 60, 64, 68, 72, 78, 84, 88, 92],
    label: 'Strong',
  },

  roiGauge: {
    value: '17.1x',
    label: 'Net Agentic ROI',
    trend: '↑ 2.4x vs 30d',
    arcPct: 0.78,
  },

  keyActions: [
    {
      id: 'ka-1',
      agentName: 'Pipeline Reviver',
      description: 'Revived £140k of stalled pipeline by detecting engagement intent on pricing page.',
      relativeTime: '2 hours ago',
      status: 'success',
    },
    {
      id: 'ka-2',
      agentName: 'Revenue Sentinel',
      description: "Intercepted severe churn risk for 'TechCorp'. Stripe payment failure + 3 open P1 tickets detected.",
      relativeTime: '4 hours ago',
      status: 'warning',
    },
    {
      id: 'ka-3',
      agentName: 'ICP Refinement Analyst',
      description: 'Updated ICP scoring model with 12 new firmographic signals from closed-won analysis.',
      relativeTime: '6 hours ago',
      status: 'success',
    },
    {
      id: 'ka-4',
      agentName: 'Board Readiness Agent',
      description: 'Synthesised Q1 board deck with financial, product, and CS data. Ready for review.',
      relativeTime: '8 hours ago',
      status: 'success',
    },
    {
      id: 'ka-5',
      agentName: 'Meeting Prep Briefer',
      description: 'Generated 23 pre-meeting briefings for scheduled AE calls this week.',
      relativeTime: '1 day ago',
      status: 'info',
    },
  ],

  causalInsights: [
    {
      id: 'ci-1',
      observationCategory: 'Cross-Silo Friction',
      observationText: 'Accounts with >2 unresolved Zendesk tickets are showing a 40% drop in HubSpot email open rates.',
      prescribedCategory: 'Protect Brand Equity',
      prescribedTitle: 'Automate Outbound Suppression',
      prescribedDescription: "Deploy the 'Alignment Agent' to automatically pause sales outreach sequences for accounts with active P1 support tickets until resolved.",
      observationChart: {
        kind: 'bar',
        data: [62, 58, 55, 48, 42, 40, 38],
        valueLabel: '-40%',
        valueTone: 'negative',
      },
    },
    {
      id: 'ci-2',
      observationCategory: 'Pipeline Velocity Drop',
      observationText: 'Deals in "Discovery" stage are taking 2.3x longer than benchmark to progress. AE calendar utilisation at 89%.',
      prescribedCategory: 'Accelerate Pipeline',
      prescribedTitle: 'Deploy Meeting Prep Automation',
      prescribedDescription: 'Route stalled discovery deals through the Pipeline Reviver agent to generate personalised re-engagement sequences.',
      observationChart: {
        kind: 'line',
        data: [12, 13, 14, 16, 18, 21, 23],
        valueLabel: '2.3x',
        valueTone: 'negative',
      },
    },
  ],

  kpis: [
    {
      id: 'kpi-total-value',
      label: 'Total Value Generated',
      value: '£2.31M',
      trend: '↑ 18% vs prior 7 days',
      trendDirection: 'up',
      sparklineData: [1.42, 1.55, 1.68, 1.78, 1.88, 1.96, 2.05, 2.14, 2.22, 2.31],
      status: { label: 'Strong', tone: 'strong' },
      target: 'Above target by £410K',
      subtitle: 'Target £1.90M',
    },
    {
      id: 'kpi-roi',
      label: 'Agentic ROI',
      value: '3.6x',
      trend: '↑ 22% vs prior 7 days',
      trendDirection: 'up',
      sparklineData: [2.4, 2.6, 2.8, 3.0, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6],
      status: { label: 'Excellent', tone: 'excellent' },
      target: 'Top quartile vs benchmark',
      subtitle: 'Target 3.0x',
    },
    {
      id: 'kpi-hours',
      label: 'Hours Returned',
      value: '1,247h',
      trend: '↑ 16% vs prior 7 days',
      trendDirection: 'up',
      sparklineData: [820, 880, 940, 990, 1050, 1110, 1160, 1200, 1230, 1247],
      status: { label: 'Strong', tone: 'strong' },
      target: 'Value of £187K',
      subtitle: 'Target 1,000h',
    },
  ],

  valueComposition: {
    total: '£2.31M',
    delta: '↑ 18% vs prior 7 days',
    topDriver: 'Revenue Acceleration',
    slices: [
      { name: 'Revenue Acceleration', value: 1020, color: PILLAR_COLORS.revenue, percentage: '44%' },
      { name: 'Cost Efficiency', value: 587, color: PILLAR_COLORS.cost, percentage: '25%' },
      { name: 'Risk & Compliance', value: 312, color: PILLAR_COLORS.risk, percentage: '14%' },
      { name: 'Employee Productivity', value: 234, color: PILLAR_COLORS.productivity, percentage: '10%' },
      { name: 'Customer Experience', value: 155, color: PILLAR_COLORS.experience, percentage: '7%' },
    ],
  },

  strategicPillars: [
    {
      id: 'pillar-revenue-acceleration',
      iconKey: 'trending-up',
      name: 'Revenue Acceleration',
      subtitle: 'Drive growth and expand margin',
      valueGenerated: '£1.02M',
      tasksHandled: '4,200',
      topAgent: 'Pipeline Reviver',
      sparklineData: [620, 685, 730, 785, 840, 895, 940, 985, 1020],
      trend: '+22%',
      trendDirection: 'up',
      accentColor: PILLAR_COLORS.revenue,
    },
    {
      id: 'pillar-cost-efficiency',
      iconKey: 'dollar',
      name: 'Cost Efficiency',
      subtitle: 'Reduce costs and improve efficiency',
      valueGenerated: '£587K',
      tasksHandled: '6,100',
      topAgent: 'Board Readiness Agent',
      sparklineData: [380, 420, 455, 480, 510, 535, 555, 575, 587],
      trend: '+15%',
      trendDirection: 'up',
      accentColor: PILLAR_COLORS.cost,
    },
    {
      id: 'pillar-risk-compliance',
      iconKey: 'shield',
      name: 'Risk & Compliance',
      subtitle: 'Minimize risk and ensure compliance',
      valueGenerated: '£312K',
      tasksHandled: '2,800',
      topAgent: 'Revenue Sentinel',
      sparklineData: [220, 240, 258, 272, 285, 295, 302, 308, 312],
      trend: '+8%',
      trendDirection: 'up',
      accentColor: PILLAR_COLORS.risk,
    },
    {
      id: 'pillar-employee-productivity',
      iconKey: 'users',
      name: 'Employee Productivity',
      subtitle: 'Empower teams and save time',
      valueGenerated: '£234K',
      tasksHandled: '3,400',
      topAgent: 'Meeting Prep Briefer',
      sparklineData: [148, 165, 178, 192, 205, 215, 222, 228, 234],
      trend: '+12%',
      trendDirection: 'up',
      accentColor: PILLAR_COLORS.productivity,
    },
    {
      id: 'pillar-customer-experience',
      iconKey: 'sparkles',
      name: 'Customer Experience',
      subtitle: 'Delight customers and build loyalty',
      valueGenerated: '£155K',
      tasksHandled: '1,108',
      topAgent: 'ICP Refinement Analyst',
      sparklineData: [98, 108, 118, 128, 136, 142, 148, 152, 155],
      trend: '+18%',
      trendDirection: 'up',
      accentColor: PILLAR_COLORS.experience,
    },
  ],

  valueAudit: {
    totalAttributed: '£2.31M',
    breakdowns: [
      {
        label: 'Revenue Retained/Won',
        value: '£1.46M',
        rawValue: 1460,
        maxValue: 2310,
        color: '#52c49d',
      },
      {
        label: 'Time/Wage Equivalency Saved',
        value: '£850k',
        rawValue: 850,
        maxValue: 2310,
        color: '#0D4BA8',
        subtitle: 'Calculated at blended £25/hr rate',
      },
    ],
  },

  pillarBreakdowns: {
    'pillar-revenue-acceleration': {
      pillarName: 'Revenue Acceleration',
      sectionTitle: 'Pipeline Influenced / Created',
      deals: [
        { id: 'd-1', companyName: 'NovaTech Solutions', agentName: 'Pipeline Reviver', amount: '£340,000', status: 'REVIVED' },
        { id: 'd-2', companyName: 'Meridian Health', agentName: 'ICP Refinement Analyst', amount: '£210,000', status: 'WON' },
        { id: 'd-3', companyName: 'Atlas Engineering', agentName: 'Pipeline Reviver', amount: '£145,000', status: 'REVIVED' },
      ],
    },
    'pillar-cost-efficiency': {
      pillarName: 'Cost Efficiency',
      sectionTitle: 'Efficiency Gains',
      deals: [
        { id: 'd-4', companyName: 'Board Deck Automation', agentName: 'Board Readiness Agent', amount: '£128,000', status: 'SAVED' },
        { id: 'd-5', companyName: 'Compliance Pipeline', agentName: 'Board Readiness Agent', amount: '£94,000', status: 'SAVED' },
      ],
    },
    'pillar-risk-compliance': {
      pillarName: 'Risk & Compliance',
      sectionTitle: 'Intercepted Deals / Signals',
      deals: [
        { id: 'd-6', companyName: 'TechCorp Inc.', agentName: 'Revenue Sentinel', amount: '£120,000', status: 'SAVED' },
        { id: 'd-7', companyName: 'Acme Logistics', agentName: 'Revenue Sentinel', amount: '£85,000', status: 'SAVED' },
      ],
    },
    'pillar-employee-productivity': {
      pillarName: 'Employee Productivity',
      sectionTitle: 'Time Saved',
      deals: [
        { id: 'd-8', companyName: 'Meeting Prep Pipeline', agentName: 'Meeting Prep Briefer', amount: '£124,000', status: 'SAVED' },
        { id: 'd-9', companyName: 'Internal Reporting', agentName: 'Board Readiness Agent', amount: '£62,000', status: 'SAVED' },
      ],
    },
    'pillar-customer-experience': {
      pillarName: 'Customer Experience',
      sectionTitle: 'Experience Improvements',
      deals: [
        { id: 'd-10', companyName: 'CSAT Uplift Programme', agentName: 'ICP Refinement Analyst', amount: '£85,000', status: 'WON' },
        { id: 'd-11', companyName: 'Win/Loss Analysis Q1', agentName: 'Win/Loss Pattern Analyzer', amount: '£42,000', status: 'WON' },
      ],
    },
  },
};
