import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Clock, Filter, Plus, UserRoundCheck } from 'lucide-react';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { StatusBadge, type StatusTone } from '@/components/autonomy/StatusBadge';
import { CreateCaseSheet } from '@/components/autonomy/cases/CreateCaseSheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAutoSeedServiceAreas } from '@/hooks/useServiceAreas';
import { openCaseTasks, useServiceCases, type ServiceCaseRow } from '@/hooks/useServiceCases';

const STATUS_TONES: Record<string, StatusTone> = {
  new: 'info',
  in_progress: 'warning',
  awaiting_resident: 'warning',
  waiting: 'warning',
  closed: 'success',
  completed: 'success',
  cancelled: 'neutral',
};

type ViewKey = 'all' | 'needs_review' | 'overdue' | 'unassigned';

const VIEWS: Array<[ViewKey, string]> = [
  ['all', 'All'],
  ['needs_review', 'Needs review'],
  ['overdue', 'Review overdue'],
  ['unassigned', 'Unassigned'],
];

function isViewKey(value: string | null): value is ViewKey {
  return VIEWS.some(([key]) => key === value);
}

export default function CasesList() {
  const { areaId } = useParams<{ areaId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: areas } = useAutoSeedServiceAreas();
  const area = areas?.find((candidate) => candidate.slug === areaId);
  const { data: cases = [], isLoading, error } = useServiceCases(area?.id);
  const [createOpen, setCreateOpen] = useState(false);
  const [groupBy, setGroupBy] = useState<'none' | 'status' | 'case_type'>('none');
  const view = isViewKey(searchParams.get('view')) ? searchParams.get('view') as ViewKey : 'all';
  const search = searchParams.get('q') ?? '';

  function setFilter(next: { view?: ViewKey; search?: string }) {
    const params = new URLSearchParams(searchParams);
    if (next.view) {
      if (next.view === 'all') params.delete('view');
      else params.set('view', next.view);
    }
    if (next.search !== undefined) {
      const value = next.search.trimStart();
      if (value) params.set('q', value);
      else params.delete('q');
    }
    setSearchParams(params, { replace: true });
  }

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return cases.filter((caseRow) => {
      const tasks = openCaseTasks(caseRow);
      const now = Date.now();
      if (view === 'needs_review' && tasks.length === 0) return false;
      if (view === 'overdue' && !tasks.some((task) => task.due_at && Date.parse(task.due_at) < now)) return false;
      if (view === 'unassigned' && !tasks.some((task) => !task.assigned_user_id && !task.assigned_team_id)) return false;
      if (!query) return true;
      return [caseRow.reference, caseRow.title, caseRow.summary, caseRow.status_key, caseRow.case_types?.name]
        .some((value) => String(value ?? '').toLowerCase().includes(query));
    });
  }, [cases, search, view]);

  const groups = useMemo(() => {
    if (groupBy === 'none') return [{ key: 'all', label: '', rows: filtered }];
    const buckets = new Map<string, ServiceCaseRow[]>();
    for (const caseRow of filtered) {
      const label = groupBy === 'status'
        ? caseRow.status_key.replace(/_/g, ' ')
        : caseRow.case_types?.name ?? 'Uncategorised';
      const bucket = buckets.get(label) ?? [];
      bucket.push(caseRow);
      buckets.set(label, bucket);
    }
    return [...buckets.entries()]
      .sort((left, right) => left[0].localeCompare(right[0]))
      .map(([label, rows]) => ({ key: label, label, rows }));
  }, [filtered, groupBy]);


  if (!area) return null;
  const base = `/public-services/${area.slug}`;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${area.name} · Cases`}
        description="Durable service records requiring attention, including human-review tasks raised by Gatekeeper nodes."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
              <Link to={`${base}/settings?tab=case-types`}>Configure case types</Link>
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> New case
            </Button>
          </div>
        }
      />

      <CreateCaseSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        serviceAreaId={area.id}
        onCreated={(caseId) => navigate(`${base}/cases/${caseId}`)}
      />


      <div className="sticky top-16 z-20 -mx-1 space-y-3 rounded-ds-12 border border-mt-border bg-white/95 p-3 shadow-sm backdrop-blur-xl md:top-[7.5rem] md:mx-0 lg:top-0 lg:static lg:bg-mt-surface lg:shadow-none">
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mt-ink-muted" />
          <Input
            value={search}
            onChange={(event) => setFilter({ search: event.target.value })}
            placeholder="Search reference, title, summary or case type"
            className="h-11 pl-9"
          />
        </div>
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <div className="flex min-w-max gap-2">
            {VIEWS.map(([key, label]) => (
              <Button
                key={key}
                size="sm"
                variant={view === key ? 'default' : 'outline'}
                className="shrink-0"
                onClick={() => setFilter({ view: key })}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-mt-ink-muted">
          <span>{filtered.length} {filtered.length === 1 ? 'case' : 'cases'}</span>
          <label className="flex items-center gap-2">
            <span>Group by</span>
            <select
              value={groupBy}
              onChange={(event) => setGroupBy(event.target.value as 'none' | 'status' | 'case_type')}
              className="h-9 rounded-md border border-mt-border bg-white px-2 text-xs text-mt-ink"
            >
              <option value="none">Nothing</option>
              <option value="status">Status</option>
              <option value="case_type">Case type</option>
            </select>
          </label>
          <Link to={`${base}/settings?tab=case-types`} className="font-medium text-mt-accent-strong sm:hidden">
            Configure case types
          </Link>
        </div>
      </div>

      <section className="overflow-hidden rounded-ds-12 border border-mt-border bg-mt-surface">
        {isLoading ? (
          <p className="px-4 py-10 text-center text-sm text-mt-ink-muted">Loading cases…</p>
        ) : error ? (
          <p className="px-4 py-10 text-center text-sm text-mt-critical">Cases could not be loaded.</p>
        ) : filtered.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-mt-ink-muted">No cases match this view.</p>
        ) : (
          groups.map((group) => (
            <div key={group.key}>
              {group.label && (
                <div className="flex items-center justify-between border-b border-mt-border bg-mt-surface-sunken px-4 py-2 text-xs font-semibold uppercase tracking-wide text-mt-ink-muted">
                  <span className="capitalize">{group.label}</span>
                  <span>{group.rows.length}</span>
                </div>
              )}
              <ul className="divide-y divide-mt-border">
                {group.rows.map((caseRow) => <CaseRow key={caseRow.id} caseRow={caseRow} to={`${base}/cases/${caseRow.id}`} />)}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

function CaseRow({ caseRow, to }: { caseRow: ServiceCaseRow; to: string }) {
  const tasks = openCaseTasks(caseRow);
  const nextTask = [...tasks].sort((left, right) => Date.parse(left.due_at ?? '9999-12-31') - Date.parse(right.due_at ?? '9999-12-31'))[0];
  const overdue = Boolean(nextTask?.due_at && Date.parse(nextTask.due_at) < Date.now());
  const statusLabel = caseRow.status_key.replaceAll('_', ' ');

  return (
    <li>
      <Link to={to} className="flex items-start gap-3 px-3 py-4 transition-colors hover:bg-mt-surface-sunken sm:px-4">
        <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tasks.length ? 'bg-mt-warn/10 text-mt-warn' : 'bg-mt-surface-sunken text-mt-ink-muted'}`}>
          {tasks.length ? <UserRoundCheck className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <span className="font-mono text-[11px] text-mt-ink-subtle">{caseRow.reference}</span>
            <StatusBadge tone={STATUS_TONES[caseRow.status_key] ?? 'neutral'}>{statusLabel}</StatusBadge>
            {tasks.length > 0 && (
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${overdue ? 'border-mt-critical/30 bg-mt-critical/10 text-mt-critical' : 'border-mt-warn/30 bg-mt-warn/10 text-mt-warn'}`}>
                <AlertTriangle className="h-3 w-3" /> {overdue ? 'Review overdue' : 'Review required'}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm font-semibold leading-5 text-mt-ink">{caseRow.title || caseRow.case_types?.name || 'Untitled case'}</p>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-mt-ink-muted">{caseRow.summary || 'No summary recorded.'}</p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-mt-ink-subtle">
            <span>{caseRow.case_types?.name ?? 'Case'}</span>
            <span className="capitalize">{caseRow.priority_key} priority</span>
            <span>Updated {new Date(caseRow.updated_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
            {nextTask?.due_at && <span className={overdue ? 'font-medium text-mt-critical' : ''}>Next review {new Date(nextTask.due_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>}
          </div>
        </div>
        <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-mt-ink-subtle" />
      </Link>
    </li>
  );
}
