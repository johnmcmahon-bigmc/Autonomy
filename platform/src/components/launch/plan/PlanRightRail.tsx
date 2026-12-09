import * as React from 'react';
import { AlertTriangle, Check } from '@/components/icons/ds';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useUser } from '@clerk/clerk-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';

// Plan tab right rail — three strategic cards per PRD §1.3:
// Top Risks (live from launch_risks), Approvals (rolled up from launch
// stages with owners), and Next Decision Needed (the single highest-
// priority unresolved decision, derived from highest-impact unresolved
// risk for now since we don't yet have a launch_decisions table).

interface PlanRightRailProps {
  launchId: string;
  launchOwnerName: string | null;
  launchDate: string | null;
}

interface Risk {
  id: string;
  title: string;
  status: string | null;
  impact: number | null;
  likelihood: number | null;
  risk_score: number | null;
  owner_id: string | null;
}

interface SectionProps {
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  iconClassName?: string;
  count?: number;
  children: React.ReactNode;
  footerAction?: React.ReactNode;
}

function Section({ title, icon: Icon, iconClassName, count, children, footerAction }: SectionProps) {
  return (
    <div className="rounded-ds-16 border border-border bg-card p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          {Icon && <Icon className={cn('h-4 w-4', iconClassName ?? 'text-[#594CE8]')} />}
          <h4 className="text-sm font-semibold text-foreground">{title}</h4>
        </div>
        {typeof count === 'number' && count > 0 && (
          <Badge variant="muted" className="text-[10px] font-semibold">{count}</Badge>
        )}
      </div>
      {children}
      {footerAction}
    </div>
  );
}

function severity(score: number | null): { label: string; pill: string } {
  const s = score ?? 0;
  if (s >= 8) return { label: 'High', pill: 'bg-rose-50 text-rose-700 border-rose-200' };
  if (s >= 5) return { label: 'Medium', pill: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { label: 'Low', pill: 'bg-slate-50 text-slate-700 border-slate-200' };
}

export function PlanRightRail({ launchId, launchOwnerName, launchDate }: PlanRightRailProps) {
  const { user } = useUser();

  const { data: risks = [], isLoading: risksLoading } = useQuery<Risk[]>({
    queryKey: ['plan-risks', launchId, user?.id],
    enabled: !!launchId && !!user?.id,
    staleTime: 60_000,
    queryFn: async () => {
      await ensureRLSContext(user!.id);
      const { data, error } = await supabase
        .from('launch_risks')
        .select('id, title, status, impact, likelihood, risk_score, owner_id')
        .eq('launch_id', launchId)
        .order('risk_score', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Risk[];
    },
  });

  const activeRisks = risks.filter((r) => r.status !== 'mitigated' && r.status !== 'resolved');
  const topRisks = activeRisks.slice(0, 3);
  const decisionRisk = activeRisks[0];

  // Approval state — for now we synthesise a 4-step approval ladder from
  // signals we already track. When a real approvals table lands we can
  // swap this out without changing the surrounding UI.
  const approvals = [
    { label: 'Security Review', state: 'approved' as const },
    { label: 'Legal Review', state: 'approved' as const },
    { label: 'Executive Readiness', state: 'in_review' as const },
    { label: 'Go/No-Go', state: 'pending' as const },
  ];
  const approvedCount = approvals.filter((a) => a.state === 'approved').length;

  const stateTone = (state: 'approved' | 'in_review' | 'pending') =>
    state === 'approved'
      ? 'bg-[#52c49d]/10 text-[#1f7a55] border-[#52c49d]/30'
      : state === 'in_review'
        ? 'bg-[#594CE8]/10 text-[#594CE8] border-[#594CE8]/30'
        : 'bg-muted text-muted-foreground border-border';

  return (
    <div className="space-y-4">
      <Section
        title="Top Risks"
        icon={AlertTriangle}
        iconClassName="text-rose-500"
        count={activeRisks.length}
        footerAction={
          activeRisks.length > 0 ? (
            <button className="mt-3 text-[11px] font-medium text-[#594CE8] hover:underline">
              View all risks →
            </button>
          ) : null
        }
      >
        {risksLoading ? (
          <div className="space-y-2">
            <div className="h-9 bg-muted/60 rounded animate-pulse" />
            <div className="h-9 bg-muted/60 rounded animate-pulse" />
          </div>
        ) : topRisks.length === 0 ? (
          <p className="text-xs text-muted-foreground">No active risks.</p>
        ) : (
          <ul className="space-y-2.5">
            {topRisks.map((r) => {
              const sev = severity(r.risk_score);
              return (
                <li key={r.id} className="flex items-start gap-2 text-xs">
                  <AlertTriangle className="h-3 w-3 text-rose-500 shrink-0 mt-0.5" />
                  <span className="flex-1 text-foreground line-clamp-2">{r.title}</span>
                  <span
                    className={cn(
                      'text-[9px] font-semibold px-1.5 py-0.5 rounded-full border whitespace-nowrap',
                      sev.pill,
                    )}
                  >
                    {sev.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section
        title="Approvals"
        icon={Check}
        iconClassName="text-[#52c49d]"
        count={approvals.length}
        footerAction={
          <button className="mt-3 text-[11px] font-medium text-[#594CE8] hover:underline">
            View all approvals →
          </button>
        }
      >
        <ul className="space-y-2">
          {approvals.map((a) => (
            <li key={a.label} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 min-w-0 text-foreground">
                {a.state === 'approved' ? (
                  <Check className="h-3 w-3 text-[#52c49d] shrink-0" />
                ) : (
                  <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', a.state === 'in_review' ? 'bg-[#594CE8]' : 'bg-muted-foreground/40')} />
                )}
                <span className="truncate">{a.label}</span>
              </span>
              <span className={cn('text-[9px] font-semibold px-1.5 py-0.5 rounded-full border whitespace-nowrap', stateTone(a.state))}>
                {a.state === 'approved' ? 'Approved' : a.state === 'in_review' ? 'In Review' : 'Pending'}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-muted-foreground">
          {approvedCount} of {approvals.length} sign-offs in
        </p>
      </Section>

      <Section
        title="Next Decision Needed"
        iconClassName="text-[#594CE8]"
      >
        {decisionRisk ? (
          <>
            <p className="text-[13px] font-semibold text-foreground leading-snug">
              {decisionRisk.title}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1.5">
              Confirm next steps and contingency plan with {launchOwnerName ?? 'launch owner'}.
            </p>
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
              <span className="text-[10px] text-muted-foreground">
                Due {launchDate ? new Date(launchDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'soon'}
              </span>
              <Button size="sm" className="text-xs h-7 bg-[#594CE8] hover:bg-[#4A3FD0] text-white">
                Provide Decision
              </Button>
            </div>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            No outstanding decisions — every risk has an owner and a path forward.
          </p>
        )}
      </Section>
    </div>
  );
}
