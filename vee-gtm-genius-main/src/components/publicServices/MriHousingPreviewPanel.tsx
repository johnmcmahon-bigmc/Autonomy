import { useState } from 'react';
import { CalendarDays, Loader2, PlayCircle, Radar, Sparkles, Table2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  useMriHousingPreview,
  type MriAppointmentSearchResult,
  type MriDiscoveryResult,
  type MriPreviewResult,
  type MriQueryRunResult,
} from '@/hooks/useMriHousingPreview';
import { EMPTY_MRI_QUERY, describeMriQuery, parseMriQuery, type MriQuery } from '@/lib/mriQueryParser';

const APPOINTMENT_STATE_LABELS: Record<string, string> = {
  attended: 'Attended',
  open_scheduled: 'Open, scheduled',
  open_unallocated: 'Open, unallocated',
  unknown: 'Unknown',
};

const APPOINTMENT_COLUMNS: Array<{ key: string; label: string }> = [
  { key: 'job_number', label: 'Job' },
  { key: 'event_no', label: 'Event' },
  { key: 'appointment_at', label: 'Appointment' },
  { key: 'slot', label: 'Slot' },
  { key: 'status', label: 'Status' },
  { key: 'availability_state', label: 'Availability' },
  { key: 'is_future', label: 'Future' },
  { key: 'trade', label: 'Trade' },
  { key: 'operative', label: 'Operative' },
  { key: 'action', label: 'Action' },
];


const EXAMPLE_QUERIES = [
  'Get all jobs for yesterday',
  'All jobs last 7 days',
  'All properties for postcode SW1A 1AA',
  'Open emergency jobs this week',
];


const COLUMNS: Array<{ key: keyof MriPreviewResult['rows'][number]; label: string }> = [
  { key: 'job_number', label: 'Job' },
  { key: 'status', label: 'Status' },
  { key: 'priority', label: 'Priority' },
  { key: 'contract', label: 'Contract' },
  { key: 'asset_id', label: 'Property' },
  { key: 'logged_at', label: 'Recorded' },
  { key: 'target_at', label: 'Target' },
  { key: 'completed_at', label: 'Completed' },
  { key: 'appointments', label: 'Appts' },
];


const OUTCOME_STYLES: Record<string, string> = {
  reachable: 'bg-emerald-100 text-emerald-800',
  unauthorised: 'bg-amber-100 text-amber-900',
  not_in_package: 'bg-muted text-muted-foreground',
  method_not_allowed: 'bg-muted text-muted-foreground',
  error: 'bg-red-100 text-red-800',
};

const OUTCOME_LABELS: Record<string, string> = {
  reachable: 'Reachable',
  unauthorised: 'Unauthorised',
  not_in_package: 'Not in package',
  method_not_allowed: 'Wrong method',
  error: 'Error',
};

export function MriHousingPreviewPanel() {
  const preview = useMriHousingPreview();
  const [day, setDay] = useState(new Date().toISOString().slice(0, 10));
  const [jobNumber, setJobNumber] = useState('');
  const [result, setResult] = useState<MriPreviewResult | null>(null);
  const [discovery, setDiscovery] = useState<MriDiscoveryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showRaw, setShowRaw] = useState(false);
  const [prompt, setPrompt] = useState('Get all jobs for yesterday');
  const [query, setQuery] = useState<MriQuery>(() => parseMriQuery('Get all jobs for yesterday'));
  const [queryResult, setQueryResult] = useState<MriQueryRunResult | null>(null);
  const [appointments, setAppointments] = useState<MriAppointmentSearchResult | null>(null);

  async function runAppointments() {
    setError(null);
    try {
      const data = await preview.mutateAsync({ operation: 'appointments.search', inputs: { limit: 50 } });
      setAppointments(data as MriAppointmentSearchResult);
      setResult(null);
      setDiscovery(null);
      setQueryResult(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'MRI Housing appointment search failed.');
      setAppointments(null);
    }
  }



  function patch(update: Partial<MriQuery>) {
    setQuery((current) => ({ ...current, ...update }));
  }

  function applyPrompt(text: string) {
    setPrompt(text);
    setQuery({ ...EMPTY_MRI_QUERY, ...parseMriQuery(text) });
  }

  async function runQuery() {
    setError(null);
    try {
      const data = await preview.mutateAsync({ operation: 'query.run', inputs: { query } });
      setQueryResult(data as MriQueryRunResult);
      setResult(null);
      setDiscovery(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'MRI Housing query failed.');
      setQueryResult(null);
    }
  }

  async function run(operation: 'jobs.list' | 'jobs.by_day' | 'repairs.get_job' | 'discovery.probe', inputs?: Record<string, unknown>) {
    setError(null);
    try {
      const data = await preview.mutateAsync({ operation, inputs });
      if (operation === 'discovery.probe') {
        setDiscovery(data as MriDiscoveryResult);
      } else {
        setResult(data as MriPreviewResult);
        setDiscovery(null);
      }
      setQueryResult(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'MRI Housing preview failed.');
      if (operation === 'discovery.probe') setDiscovery(null); else setResult(null);
    }
  }


  return (
    <Card className="border-border/60 bg-white/80 p-4 sm:p-5">
      <div className="mb-4 flex items-center gap-2">
        <Table2 className="h-4 w-4 text-mt-accent" />
        <h2 className="text-sm font-semibold text-foreground">Preview live data</h2>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        Read-only calls against the connected AccuServ API so you can confirm real data is flowing. Nothing is written back to MRI.
      </p>

      <div className="mt-4 rounded-ds-12 border border-border/60 bg-muted/30 p-3 sm:p-4">
        <div className="mb-2 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-mt-accent" />
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground">Query builder</h3>
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <Input
            value={prompt}
            onChange={(event) => applyPrompt(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter' && !preview.isPending) void runQuery(); }}
            placeholder="e.g. Get all properties for postcode SW1A 1AA"
          />
          <Button onClick={() => void runQuery()} disabled={preview.isPending} className="gap-2">
            {preview.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}
            Run query
          </Button>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {EXAMPLE_QUERIES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => applyPrompt(example)}
              className="rounded-full border border-border/60 bg-white/80 px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              {example}
            </button>
          ))}
        </div>

        <p className="mt-3 text-[11px] text-muted-foreground">
          Interpreted as <span className="font-medium text-foreground">{describeMriQuery(query)}</span>
        </p>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="mri-q-entity">Entity</Label>
            <select
              id="mri-q-entity"
              value={query.entity}
              onChange={(event) => patch({ entity: event.target.value as MriQuery['entity'] })}
              className="mt-1.5 h-10 w-full rounded-ds-12 border border-input bg-background px-3 text-sm"
            >
              <option value="jobs">Repair jobs</option>
              <option value="properties">Properties</option>
            </select>
          </div>
          <div>
            <Label htmlFor="mri-q-from">From</Label>
            <Input id="mri-q-from" type="date" value={query.from ?? ''} onChange={(event) => patch({ from: event.target.value || null })} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="mri-q-to">To</Label>
            <Input id="mri-q-to" type="date" value={query.to ?? ''} onChange={(event) => patch({ to: event.target.value || null })} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="mri-q-postcode">Postcode</Label>
            <Input id="mri-q-postcode" value={query.postcode ?? ''} onChange={(event) => patch({ postcode: event.target.value.toUpperCase() || null })} placeholder="SW1A 1AA" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="mri-q-status">Status</Label>
            <Input id="mri-q-status" value={query.status ?? ''} onChange={(event) => patch({ status: event.target.value || null })} placeholder="open" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="mri-q-limit">Limit</Label>
            <Input id="mri-q-limit" type="number" min={1} max={50} value={query.limit} onChange={(event) => patch({ limit: Math.min(Number(event.target.value) || 25, 50) })} className="mt-1.5" />
          </div>
        </div>
      </div>

      {queryResult && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary" className="font-mono text-[11px]">{queryResult.endpoint}</Badge>
            <span>HTTP {queryResult.http_status}</span>
            <span>{queryResult.duration_ms} ms</span>
            <span>{queryResult.returned} of {queryResult.matched} matching ({queryResult.total} returned by MRI)</span>
            <span>{queryResult.server_side_filtered ? 'Filtered by MRI' : 'Filtered locally — MRI did not apply all filters'}</span>
          </div>
          {queryResult.rows.length === 0 ? (
            <div className="rounded-ds-12 border border-border/60 bg-muted/40 p-4 text-xs text-muted-foreground">
              MRI responded successfully but nothing matched this query. Widen the dates or clear a filter.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-ds-12 border border-border/60">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>{queryResult.columns.map((column) => <th key={column} className="px-3 py-2 font-semibold capitalize">{column.replace(/_/g, ' ')}</th>)}</tr>
                </thead>
                <tbody>
                  {queryResult.rows.map((row, index) => (
                    <tr
                      key={index}
                      onClick={() => { if (queryResult.entity === 'jobs' && row.job_number) void run('repairs.get_job', { 'repair.job_number': String(row.job_number) }); }}
                      className={cn(
                        'border-t border-border/50',
                        index % 2 ? 'bg-white' : 'bg-white/60',
                        queryResult.entity === 'jobs' && row.job_number ? 'cursor-pointer hover:bg-muted/50' : '',
                      )}
                    >
                      {queryResult.columns.map((column) => (
                        <td key={column} className="px-3 py-2 text-foreground">{row[column] == null || row[column] === '' ? '—' : String(row[column])}</td>
                      ))}
                    </tr>
                  ))}

                </tbody>
              </table>
            </div>
          )}
          {queryResult.sample_raw && (
            <div>
              <Button variant="ghost" size="sm" onClick={() => setShowRaw((value) => !value)}>{showRaw ? 'Hide raw response' : 'Show raw response'}</Button>
              {showRaw && (
                <pre className="mt-2 max-h-64 overflow-auto rounded-ds-12 bg-muted/60 p-3 text-[11px] leading-4 text-foreground">
                  {JSON.stringify(queryResult.sample_raw, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <Label htmlFor="mri-preview-day">Jobs logged on</Label>
          <Input id="mri-preview-day" type="date" value={day} onChange={(event) => setDay(event.target.value)} className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="mri-preview-job">Or a specific job number</Label>
          <Input id="mri-preview-job" value={jobNumber} onChange={(event) => setJobNumber(event.target.value)} placeholder="e.g. 1234567" className="mt-1.5 font-mono text-xs" />
        </div>
        <Button
          onClick={() => (jobNumber.trim() ? run('repairs.get_job', { 'repair.job_number': jobNumber.trim() }) : run('jobs.by_day', { day }))}
          disabled={preview.isPending}
          className="gap-2"
        >
          {preview.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}
          Fetch
        </Button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => run('jobs.list', { limit: 25 })} disabled={preview.isPending}>
          Fetch sample jobs
        </Button>
        <Button variant="outline" size="sm" onClick={() => void runAppointments()} disabled={preview.isPending} className="gap-2">
          <CalendarDays className="h-4 w-4" />
          Search appointment slots
        </Button>
        <Button variant="outline" size="sm" onClick={() => run('discovery.probe', { day })} disabled={preview.isPending} className="gap-2">
          <Radar className="h-4 w-4" />
          Discover available endpoints
        </Button>
      </div>

      {appointments && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary" className="font-mono text-[11px]">{appointments.endpoint}</Badge>
            <span>HTTP {appointments.http_status}</span>
            <span>{appointments.duration_ms} ms</span>
            <span>{appointments.returned} of {appointments.total} appointment(s)</span>
            {Object.entries(appointments.counts).map(([state, count]) => (
              <Badge key={state} variant="outline" className="text-[11px]">{APPOINTMENT_STATE_LABELS[state] ?? state}: {String(count)}</Badge>
            ))}
          </div>

          {appointments.no_future_appointments && (
            <div className="rounded-ds-12 border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
              This MRI tenant contains no future-dated appointments{appointments.latest_appointment_at ? ` — the latest is ${appointments.latest_appointment_at}` : ''}.
              MRI also does not expose an availability or diary endpoint on this API package, so bookable slots cannot be retrieved until
              the appointment resource is enabled on the tenant. Historic appointment records below are real data.
            </div>
          )}

          {appointments.rows.length > 0 && (
            <div className="overflow-x-auto rounded-ds-12 border border-border/60">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    {APPOINTMENT_COLUMNS.map((column) => <th key={column.key} className="px-3 py-2 font-semibold">{column.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {appointments.rows.map((row, index) => (
                    <tr key={index} className={cn('border-t border-border/50', index % 2 ? 'bg-white' : 'bg-white/60')}>
                      {APPOINTMENT_COLUMNS.map((column) => (
                        <td key={column.key} className="px-3 py-2 text-foreground">
                          {row[column.key] == null || row[column.key] === '' ? '—' : String(row[column.key])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}


      {error && (
        <div className="mt-4 rounded-ds-12 border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-800">{error}</div>
      )}

      {result && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary" className="font-mono text-[11px]">{result.endpoint}</Badge>
            <span>HTTP {result.http_status}</span>
            <span>{result.duration_ms} ms</span>
            <span>{result.returned} of {result.total} rows{result.truncated ? ' (truncated)' : ''}</span>
            {result.operation === 'jobs.by_day' && (
              <span>{result.server_side_date_filter ? 'Filtered by MRI' : 'Filtered locally — MRI did not apply the date filter'}</span>
            )}
            {typeof result.appointment_count === 'number' && <span>{result.appointment_count} appointment(s)</span>}
          </div>

          {result.rows.length === 0 ? (
            <div className="rounded-ds-12 border border-border/60 bg-muted/40 p-4 text-xs text-muted-foreground">
              MRI responded successfully but returned no rows for this request. Try a wider date or a known job number.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-ds-12 border border-border/60">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>{COLUMNS.map((column) => <th key={String(column.key)} className="px-3 py-2 font-semibold">{column.label}</th>)}</tr>
                </thead>
                <tbody>
                  {result.rows.map((row, index) => (
                    <tr
                      key={index}
                      onClick={() => { if (result.operation !== 'repairs.get_job' && row.job_number) void run('repairs.get_job', { 'repair.job_number': String(row.job_number) }); }}
                      className={cn(
                        'border-t border-border/50',
                        index % 2 ? 'bg-white' : 'bg-white/60',
                        result.operation !== 'repairs.get_job' && row.job_number ? 'cursor-pointer hover:bg-muted/50' : '',
                      )}
                    >
                      {COLUMNS.map((column) => (
                        <td key={String(column.key)} className="px-3 py-2 text-foreground">{row[column.key] == null || row[column.key] === '' ? '—' : String(row[column.key])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result.operation === 'repairs.get_job' && (
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-ds-12 border border-border/60 bg-muted/20 p-3">
                <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Appointments</h4>
                {result.appointments?.length ? (
                  <ul className="space-y-2 text-xs text-foreground">
                    {result.appointments.map((appointment, index) => (
                      <li key={index} className="rounded-ds-12 bg-white/70 p-2">
                        <div className="font-medium">{appointment.trade ?? 'Appointment'} · {appointment.status ?? 'Unknown status'}</div>
                        <div className="text-muted-foreground">
                          {[appointment.operative, appointment.appointment_at, appointment.slot].filter(Boolean).join(' · ') || '—'}
                        </div>
                        {appointment.action ? <div className="mt-1 text-muted-foreground">{String(appointment.action)}</div> : null}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-xs text-muted-foreground">No appointments recorded for this job.</p>}
              </div>

              <div className="rounded-ds-12 border border-border/60 bg-muted/20 p-3">
                <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Property</h4>
                {result.property ? (
                  <dl className="space-y-1 text-xs text-foreground">
                    <div><dt className="inline text-muted-foreground">Reference: </dt><dd className="inline">{result.property.property_ref ?? '—'}</dd></div>
                    <div><dt className="inline text-muted-foreground">Address: </dt><dd className="inline">{result.property.address ?? '—'}</dd></div>
                    <div><dt className="inline text-muted-foreground">Postcode: </dt><dd className="inline">{result.property.postcode ?? '—'}</dd></div>
                    <div><dt className="inline text-muted-foreground">Type: </dt><dd className="inline">{result.property.property_type ?? '—'}</dd></div>
                    <div><dt className="inline text-muted-foreground">Tenant: </dt><dd className="inline">{result.property.tenant ?? '—'}</dd></div>
                    <div><dt className="inline text-muted-foreground">Contact: </dt><dd className="inline">{result.property.tenant_contact || '—'}</dd></div>
                  </dl>
                ) : <p className="text-xs text-muted-foreground">MRI did not return a property record for this job's asset.</p>}
              </div>

              <div className="rounded-ds-12 border border-border/60 bg-muted/20 p-3">
                <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Notes</h4>
                {result.notes?.length ? (
                  <ul className="space-y-1 text-xs text-foreground">
                    {result.notes.map((note, index) => <li key={index}>{String((note as { Note?: string; Text?: string }).Note ?? (note as { Text?: string }).Text ?? JSON.stringify(note))}</li>)}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No job notes on this tenant{typeof result.notes_status === 'number' ? ` (HTTP ${result.notes_status})` : ''}. Narrative detail sits in the appointments above.
                  </p>
                )}
              </div>

              <div className="rounded-ds-12 border border-border/60 bg-muted/20 p-3">
                <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Cost items</h4>
                {result.items?.length ? (
                  <ul className="space-y-1 text-xs text-foreground">
                    {result.items.map((item, index) => (
                      <li key={index} className="flex justify-between gap-3">
                        <span>{String((item as { description?: string }).description ?? (item as { code?: string }).code ?? 'Item')}</span>
                        <span className="text-muted-foreground">{String((item as { total?: unknown }).total ?? (item as { value?: unknown }).value ?? '')}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-xs text-muted-foreground">No costed items returned.</p>}
              </div>
            </div>
          )}


          {result.sample_raw && (
            <div>
              <Button variant="ghost" size="sm" onClick={() => setShowRaw((value) => !value)}>{showRaw ? 'Hide raw response' : 'Show raw response'}</Button>
              {showRaw && (
                <pre className="mt-2 max-h-64 overflow-auto rounded-ds-12 bg-muted/60 p-3 text-[11px] leading-4 text-foreground">
                  {JSON.stringify(result.sample_raw, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      {discovery && (
        <div className="mt-4 space-y-2">
          <p className="text-xs text-muted-foreground">
            What <span className="font-semibold text-foreground">{discovery.connection.name}</span> exposes on {discovery.connection.base_url}
          </p>
          <div className="overflow-x-auto rounded-ds-12 border border-border/60">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr><th className="px-3 py-2 font-semibold">Endpoint</th><th className="px-3 py-2 font-semibold">Outcome</th><th className="px-3 py-2 font-semibold">HTTP</th><th className="px-3 py-2 font-semibold">Rows</th><th className="px-3 py-2 font-semibold">Fields seen</th></tr>
              </thead>
              <tbody>
                {discovery.probes.map((probe) => (
                  <tr key={probe.path} className="border-t border-border/50">
                    <td className="px-3 py-2 font-mono text-[11px] text-foreground">{probe.path}</td>
                    <td className="px-3 py-2"><span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', OUTCOME_STYLES[probe.outcome] ?? OUTCOME_STYLES.error)}>{OUTCOME_LABELS[probe.outcome] ?? probe.outcome}</span></td>
                    <td className="px-3 py-2 text-muted-foreground">{probe.http_status ?? '—'}</td>
                    <td className="px-3 py-2 text-muted-foreground">{probe.row_count ?? '—'}</td>
                    <td className="px-3 py-2 text-muted-foreground">{probe.sample_keys?.length ? probe.sample_keys.join(', ') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  );
}
