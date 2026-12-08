import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Upload, Search, Download } from '@/components/icons/ds';
import SEO from '@/components/SEO';
import { FitEngineShell } from '@/components/icp-fit-engine/FitEngineShell';
import { MetricTile } from '@/components/icp-fit-engine/MetricTile';
import { useICPFitEngine } from '@/hooks/useICPFitEngine';
import type { AccountFitBand, MatchedAccount } from '@/types/icpFitEngine';
import { cn } from '@/lib/utils';

const FIT_BAND_TONE: Record<AccountFitBand, string> = {
  excellent: 'bg-emerald-500 text-[#F8F8FF]',
  strong: 'bg-corp-accent text-[#F8F8FF]',
  medium: 'bg-amber-500 text-[#F8F8FF]',
  weak: 'bg-rose-500 text-[#F8F8FF]',
};

const STATUS_TONE: Record<MatchedAccount['status'], string> = {
  ready: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  needs_data: 'bg-amber-100 text-amber-700 border-amber-200',
  in_progress: 'bg-sky-100 text-sky-700 border-sky-200',
  pushed: 'bg-corp-violet-light/40 text-corp-accent border-corp-violet-light',
};

const PRIORITY_TONE: Record<MatchedAccount['priority'], string> = {
  high: 'text-rose-600 font-bold',
  medium: 'text-amber-600 font-bold',
  low: 'text-corp-violet-dark3 font-semibold',
};

export default function ICPFitEngineAccounts() {
  const { engine: icp } = useICPFitEngine();
  const accounts = icp.matchedAccounts;
  const avgScore = Math.round(
    accounts.reduce((sum, a) => sum + a.fitScore, 0) / Math.max(1, accounts.length),
  );
  const highFit = accounts.filter((a) => a.fitScore >= 80).length;

  return (
    <>
      <SEO title="Matched Accounts" description="Accounts that best match your ICP." />
      <FitEngineShell
        title="Matched Accounts"
        description="Accounts that best match your ICP Vee."
        actions={
          <>
            <Button variant="outline">
              <Search className="h-3.5 w-3.5 mr-1.5" />
              Find lookalikes
            </Button>
            <Button variant="outline">
              <Download className="h-3.5 w-3.5 mr-1.5" />
              Export
            </Button>
            <Button>
              <Upload className="h-3.5 w-3.5 mr-1.5" />
              Push to HubSpot
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <MetricTile label="Total matched" value="24.6K" caption="Across CRM" />
          <MetricTile label="Avg fit score" value={String(avgScore)} caption="of 100" />
          <MetricTile
            label="High-fit"
            value={String(highFit)}
            caption="80+ score"
          />
          <MetricTile label="New this week" value="312" caption="+18%" />
          <MetricTile label="ICP coverage" value="74%" caption="of CRM scored" />
          <MetricTile label="Last updated" value="2m" caption="ago" />
        </div>

        <Card className="bg-card/60 backdrop-blur-sm border-border/50">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 border-b border-border/40">
                    <th className="px-4 py-3">Account</th>
                    <th className="px-3 py-3">Segment</th>
                    <th className="px-3 py-3">Employee range</th>
                    <th className="px-3 py-3">Fit score</th>
                    <th className="px-3 py-3">Top matching signals</th>
                    <th className="px-3 py-3">Recommended agent</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3">Priority</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {accounts.map((a) => (
                    <tr key={a.id} className="hover:bg-corp-violet-white2/40 transition-colors">
                      <td className="px-4 py-3 font-bold text-foreground">{a.name}</td>
                      <td className="px-3 py-3 text-corp-violet-dark3">{a.segment}</td>
                      <td className="px-3 py-3 tabular-nums">{a.employeeRange}</td>
                      <td className="px-3 py-3">
                        <span
                          className={cn(
                            'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold tabular-nums uppercase tracking-widest',
                            FIT_BAND_TONE[a.fitBand],
                          )}
                        >
                          {a.fitScore}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1 max-w-[280px]">
                          {a.topSignals.map((s) => (
                            <Badge
                              key={s}
                              variant="outline"
                              className="text-[10px] font-normal border-border/60 bg-background/60"
                            >
                              {s}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-corp-accent font-semibold">
                        {a.recommendedAgent}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={cn(
                            'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest border',
                            STATUS_TONE[a.status],
                          )}
                        >
                          {a.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className={cn('px-4 py-3 uppercase tracking-widest text-[10px]', PRIORITY_TONE[a.priority])}>
                        {a.priority}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between p-3 border-t border-border/40">
              <Button variant="outline" size="sm">
                View full list
              </Button>
              <div className="flex items-center gap-2 text-xs text-corp-violet-dark3">
                <span>Showing {accounts.length} of {Math.round(icp.addressableAccounts / 100) * 100}+</span>
                <span>·</span>
                <Button variant="outline" size="sm">
                  View scoring methodology
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </FitEngineShell>
    </>
  );
}
