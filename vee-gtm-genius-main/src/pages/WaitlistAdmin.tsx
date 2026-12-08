import { useMemo } from 'react';
import SEO from '@/components/SEO';
import { usePageHeader } from '@/components/ui/page-header';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useWaitlistEntries } from '@/hooks/useWaitlistEntries';
import { Users } from "@/components/icons/ds";
import { AreaChart, Area } from 'recharts';
import { startOfDay, subDays } from 'date-fns';

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

// ---------------------------------------------------------------------------
// Sparkline — signups over time (last 30 days, daily buckets)
// ---------------------------------------------------------------------------
function SignupSparkline({ data }: { data: { count: number }[] }) {
  if (!data.length) return null;
  return (
    <AreaChart width={120} height={32} data={data}>
      <defs>
        <linearGradient id="waitlistSparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#594CE8" stopOpacity={0.3} />
          <stop offset="100%" stopColor="#594CE8" stopOpacity={0.05} />
        </linearGradient>
      </defs>
      <Area
        type="monotone"
        dataKey="count"
        stroke="#594CE8"
        strokeWidth={1.5}
        fill="url(#waitlistSparkFill)"
        isAnimationActive={false}
      />
    </AreaChart>
  );
}

// ---------------------------------------------------------------------------
// Metric pill — single stat value + label
// ---------------------------------------------------------------------------
function MetricPill({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="text-center">
      <div className="text-sm font-bold text-foreground">{value}</div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

export default function WaitlistAdmin() {
  usePageHeader('Waitlist', 'People who submitted the pre-launch form.');
  const { data, isLoading, error } = useWaitlistEntries();

  // Compute metrics
  const metrics = useMemo(() => {
    if (!data?.length) return { total: 0, last7d: 0, last24h: 0, companies: 0 };

    const now = new Date();
    const day7ago = subDays(now, 7).getTime();
    const day1ago = subDays(now, 1).getTime();

    let last7d = 0;
    let last24h = 0;
    const companySet = new Set<string>();

    for (const entry of data) {
      const ts = new Date(entry.created_at).getTime();
      if (ts >= day7ago) last7d++;
      if (ts >= day1ago) last24h++;
      if (entry.company) companySet.add(entry.company);
    }

    return { total: data.length, last7d, last24h, companies: companySet.size };
  }, [data]);

  // Sparkline data — 30 daily buckets
  const sparklineData = useMemo(() => {
    if (!data?.length) return [];

    const now = new Date();
    const bucketCount = 30;
    const buckets = Array.from({ length: bucketCount }, (_, i) => ({
      time: startOfDay(subDays(now, bucketCount - 1 - i)).getTime(),
      count: 0,
    }));

    for (const entry of data) {
      const t = startOfDay(new Date(entry.created_at)).getTime();
      const bucket = buckets.find(b => b.time === t);
      if (bucket) bucket.count++;
    }

    return buckets;
  }, [data]);

  return (
    <div className="space-y-6">
      <SEO title="Waitlist" description="Pre-launch waitlist submissions." />

      {/* ── Metrics bar ── */}
      <div
        className="flex items-center gap-3 px-6 py-4 rounded-ds-12"
        style={{
          backdropFilter: 'blur(28px) saturate(180%)',
          WebkitBackdropFilter: 'blur(28px) saturate(180%)',
          background: 'linear-gradient(135deg, hsla(0,0%,100%,.78), hsla(0,0%,100%,.42))',
          boxShadow: '0 24px 48px -20px rgba(0,0,0,.07), 0 8px 18px -12px rgba(0,0,0,.05), inset 1px 1px rgba(255,255,255,.92), inset -1px -1px rgba(255,255,255,.22)',
          overflow: 'hidden',
          border: '1px solid rgba(255,255,255,.6)',
        }}
      >
        <div className="w-8 h-8 rounded-ds-12 bg-[#594CE8]/10 border border-[#594CE8]/20 flex items-center justify-center">
          <Users className="w-4 h-4" color="#594CE8" />
        </div>
        <div>
          <h1 className="text-sm font-bold text-foreground">Waitlist</h1>
          <p className="text-[11px] text-muted-foreground">
            Pre-launch signups · submission history
          </p>
        </div>

        <div className="ml-auto flex items-center gap-6 pr-2">
          <SignupSparkline data={sparklineData} />
          <MetricPill label="Total Signups" value={metrics.total} />
          <MetricPill label="Last 7 Days" value={metrics.last7d} />
          <MetricPill label="Last 24h" value={metrics.last24h} />
          <MetricPill label="Companies" value={metrics.companies} />
        </div>
      </div>

      {/* ── Table ── */}
      <div className="rounded-ds-8 border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Work Email</TableHead>
              <TableHead>Submitted</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground py-10">
                  Loading…
                </TableCell>
              </TableRow>
            )}
            {error && !isLoading && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-destructive py-10">
                  Failed to load waitlist entries.
                </TableCell>
              </TableRow>
            )}
            {!isLoading && !error && (data?.length ?? 0) === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground py-10">
                  No submissions yet.
                </TableCell>
              </TableRow>
            )}
            {data?.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell className="font-medium">{entry.name}</TableCell>
                <TableCell>{entry.company}</TableCell>
                <TableCell>{entry.work_email}</TableCell>
                <TableCell className="text-muted-foreground">
                  {formatDate(entry.created_at)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
