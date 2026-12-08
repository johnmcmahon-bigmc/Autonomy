import { useQuery } from '@tanstack/react-query';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';

// Single source of truth for the Launch hero score, KPI tiles, phase
// timeline, and Mission Control health signals. Pulls counts from the live
// Supabase tables that already power the GTM sub-tabs so the score reflects
// real work, not metadata.

export type LaunchPhaseKey = 'planning' | 'gtm_setup' | 'execution' | 'launch';
export type PhaseStatus = 'complete' | 'current' | 'upcoming';

export interface LaunchPhase {
  key: LaunchPhaseKey;
  label: string;
  status: PhaseStatus;
  date?: string | null;
}

export interface WorkstreamHealth {
  key: 'strategy' | 'gtm_setup' | 'content' | 'enablement' | 'launch_readiness';
  label: string;
  description: string;
  completion: number; // 0..100
}

export interface LaunchReadiness {
  /** 0..100 launch readiness score */
  score: number;
  /** "On track for launch" / "At risk" / "Blocked" */
  scoreLabel: string;
  scoreTone: 'healthy' | 'at_risk' | 'blocked';
  /** Overall task completion across all stages */
  completionPct: number;
  /** Days remaining to launch_date, null when no date set */
  daysToLaunch: number | null;
  /** ISO launch date when set */
  launchDate: string | null;
  /** Hero KPI tiles */
  kpis: {
    personas: number;
    messages: number;
    channels: number;
    assets: number;
    assetsApproved: number;
  };
  /** Open / overdue counts surfaced in Next Actions + Blockers */
  openTasks: number;
  overdueTasks: number;
  highRisks: number;
  totalRisks: number;
  /** 4 launch phases for the hero timeline */
  phases: LaunchPhase[];
  /** 5 workstream rings for the Mission Control checklist row */
  workstreams: WorkstreamHealth[];
}

const EMPTY: LaunchReadiness = {
  score: 0,
  scoreLabel: 'Not started',
  scoreTone: 'at_risk',
  completionPct: 0,
  daysToLaunch: null,
  launchDate: null,
  kpis: { personas: 0, messages: 0, channels: 0, assets: 0, assetsApproved: 0 },
  openTasks: 0,
  overdueTasks: 0,
  highRisks: 0,
  totalRisks: 0,
  phases: [
    { key: 'planning', label: 'Planning', status: 'upcoming' },
    { key: 'gtm_setup', label: 'GTM Setup', status: 'upcoming' },
    { key: 'execution', label: 'Execution', status: 'upcoming' },
    { key: 'launch', label: 'Launch', status: 'upcoming' },
  ],
  workstreams: [],
};

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

function pct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return clamp(Math.round((numerator / denominator) * 100));
}

function daysBetween(target: string | null): number | null {
  if (!target) return null;
  const t = new Date(target).getTime();
  if (Number.isNaN(t)) return null;
  return Math.ceil((t - Date.now()) / (1000 * 60 * 60 * 24));
}

export function useLaunchReadiness(
  launchId?: string,
  launchDate?: string | null,
) {
  const { user } = useUser();

  return useQuery<LaunchReadiness>({
    queryKey: ['launch-readiness', launchId, launchDate ?? null, user?.id ?? null],
    enabled: !!launchId && !!user?.id,
    staleTime: 60_000,
    placeholderData: EMPTY,
    queryFn: async (): Promise<LaunchReadiness> => {
      if (!launchId || !user?.id) return EMPTY;
      await ensureRLSContext(user.id);

      // Parallel reads — every table is filterable by launch_id with RLS in place.
      const [tasksRes, stagesRes, personasRes, messagingRes, channelsRes, assetsRes, risksRes, eventsRes] =
        await Promise.all([
          supabase
            .from('launch_tasks')
            .select('id, status, due_date, stage')
            .eq('launch_id', launchId),
          supabase.from('launch_stages').select('id, name, stage_key, sort_order').eq('launch_id', launchId),
          supabase.from('launch_personas').select('id').eq('launch_id', launchId),
          supabase.from('launch_messaging').select('id').eq('launch_id', launchId),
          supabase.from('launch_channels').select('id').eq('launch_id', launchId),
          supabase.from('launch_assets').select('id, approval_status').eq('launch_id', launchId),
          supabase.from('launch_risks').select('id, risk_score, status').eq('launch_id', launchId),
          supabase.from('launch_events').select('id').eq('launch_id', launchId),
        ]);

      const tasks = tasksRes.data ?? [];
      const stages = stagesRes.data ?? [];
      const personas = personasRes.data ?? [];
      const messaging = messagingRes.data ?? [];
      const channels = channelsRes.data ?? [];
      const assets = assetsRes.data ?? [];
      const risks = risksRes.data ?? [];
      const events = eventsRes.data ?? [];

      const totalTasks = tasks.length;
      const doneTasks = tasks.filter((t) => t.status === 'done').length;
      const completionPct = pct(doneTasks, totalTasks);

      const now = Date.now();
      const overdueTasks = tasks.filter(
        (t) => t.status !== 'done' && t.due_date && new Date(t.due_date).getTime() < now,
      ).length;
      const openTasks = totalTasks - doneTasks;

      const highRisks = risks.filter(
        (r) => (r.risk_score ?? 0) >= 6 && r.status !== 'mitigated' && r.status !== 'resolved',
      ).length;
      const totalRisks = risks.length;

      const assetsApproved = assets.filter((a) => a.approval_status === 'approved').length;

      // KPI tiles for the hero strip
      const kpis = {
        personas: personas.length,
        messages: messaging.length,
        channels: channels.length,
        assets: assets.length,
        assetsApproved,
      };

      // GTM completeness: % of the four core GTM artefacts that have at least one entry
      const gtmArtefacts = [personas.length, messaging.length, channels.length, assets.length];
      const gtmCovered = gtmArtefacts.filter((n) => n > 0).length;
      const gtmCompleteness = pct(gtmCovered, gtmArtefacts.length);

      // Risk health: 100 minus a soft penalty for high-severity risks
      const riskPenalty = clamp(highRisks * 15, 0, 60);
      const riskHealth = 100 - riskPenalty;

      // Overdue health: penalises a high overdue/open ratio
      const overdueRatio = openTasks > 0 ? overdueTasks / openTasks : 0;
      const overdueHealth = clamp(Math.round(100 - overdueRatio * 100));

      // Approval health: % of assets approved (when assets exist)
      const approvalHealth = assets.length > 0 ? pct(assetsApproved, assets.length) : 75;

      // Composite score per PRD §1.5: milestones 40, GTM 20, overdue 20, risk 10, approvals 10
      const score = clamp(
        Math.round(
          completionPct * 0.4 +
            gtmCompleteness * 0.2 +
            overdueHealth * 0.2 +
            riskHealth * 0.1 +
            approvalHealth * 0.1,
        ),
      );

      const scoreTone: LaunchReadiness['scoreTone'] = highRisks >= 3
        ? 'blocked'
        : score >= 75
          ? 'healthy'
          : 'at_risk';
      const scoreLabel = scoreTone === 'healthy'
        ? 'On track for launch'
        : scoreTone === 'blocked'
          ? 'Blocked — review risks'
          : 'At risk — needs attention';

      // Phase timeline — derive a phase index from completion + days remaining.
      // 0..30% → planning, 30..60% → gtm_setup, 60..95% → execution, 95+ → launch
      let activeIdx = 0;
      if (completionPct >= 95) activeIdx = 3;
      else if (completionPct >= 60) activeIdx = 2;
      else if (completionPct >= 30) activeIdx = 1;
      const phaseLabels: { key: LaunchPhaseKey; label: string }[] = [
        { key: 'planning', label: 'Planning' },
        { key: 'gtm_setup', label: 'GTM Setup' },
        { key: 'execution', label: 'Execution' },
        { key: 'launch', label: 'Launch' },
      ];
      const phases: LaunchPhase[] = phaseLabels.map((p, i) => ({
        ...p,
        status: i < activeIdx ? 'complete' : i === activeIdx ? 'current' : 'upcoming',
      }));
      // Anchor the launch phase date to the actual launch_date when set.
      if (launchDate) phases[3].date = launchDate;

      // Workstream rings — five buckets aligned to the PRD checklist row.
      // Each one expresses a single concrete percentage so the Mission
      // Control row tells the user where attention is needed.
      const stageKeyCompletion = (key: string) => {
        const stage = stages.find((s) => s.stage_key === key);
        if (!stage) return 0;
        const stageTasks = tasks.filter((t) => t.stage === key);
        const stageDone = stageTasks.filter((t) => t.status === 'done').length;
        return pct(stageDone, stageTasks.length);
      };

      const workstreams: WorkstreamHealth[] = [
        {
          key: 'strategy',
          label: 'Strategy & Plan',
          description: 'Define pillars, audience & objectives',
          completion: stageKeyCompletion('pre_launch') || pct(personas.length > 0 ? 1 : 0, 1),
        },
        {
          key: 'gtm_setup',
          label: 'GTM Setup',
          description: 'Messaging, channels & personas',
          completion: gtmCompleteness,
        },
        {
          key: 'content',
          label: 'Content & Assets',
          description: 'Create, review & approve assets',
          completion: assets.length > 0 ? approvalHealth : 0,
        },
        {
          key: 'enablement',
          label: 'Enablement',
          description: 'Sales, CS & partner enablement',
          completion: events.length > 0 ? clamp(50 + events.length * 10) : 0,
        },
        {
          key: 'launch_readiness',
          label: 'Launch Readiness',
          description: 'QA, approvals & stakeholder sign-off',
          completion: stageKeyCompletion('launch') || Math.round(completionPct * 0.6),
        },
      ];

      return {
        score,
        scoreLabel,
        scoreTone,
        completionPct,
        daysToLaunch: daysBetween(launchDate ?? null),
        launchDate: launchDate ?? null,
        kpis,
        openTasks,
        overdueTasks,
        highRisks,
        totalRisks,
        phases,
        workstreams,
      };
    },
  });
}
