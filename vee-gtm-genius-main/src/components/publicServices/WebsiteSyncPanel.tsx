import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Globe, RefreshCw, Plus, Trash2, Check, ChevronDown } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter,
} from '@/components/ui/sheet';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { MT } from '@/lib/mtColors';
import {
  useWebsiteSources, useWebsiteSourcePages, useCreateWebsiteSource, useSyncWebsiteSource, useDeleteWebsiteSource,
  type WebsiteSourceRow, type ScopeType, type Schedule, type SyncStatus,
} from '@/hooks/useWebsiteSources';

const SCOPE_LABEL: Record<ScopeType, string> = {
  single_page: 'This page only',
  section: 'This section (path and below)',
  domain: 'Whole domain',
  sitemap: 'Sitemap URLs',
};
const STATUS_META: Record<SyncStatus, { label: string; color: string }> = {
  idle: { label: 'Not yet synced', color: MT.inkMuted },
  syncing: { label: 'Syncing…', color: MT.info },
  ok: { label: 'Synced', color: MT.accent },
  failed: { label: 'Failed', color: MT.critical },
};
const GOV_TYPES = [
  { value: 'statutory_guidance', label: 'Statutory guidance', authority: 90, binding: 'binding' },
  { value: 'local_policy', label: 'Local authority policy', authority: 65, binding: 'advisory' },
  { value: 'operational_guidance', label: 'Operational guidance', authority: 50, binding: 'advisory' },
  { value: 'service_standard', label: 'Service standard', authority: 55, binding: 'advisory' },
  { value: 'faq', label: 'Resident guidance / FAQ', authority: 35, binding: 'informative' },
];

function fmt(iso: string | null): string {
  if (!iso) return '—';
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function WebsiteSyncPanel({ serviceAreaId, serviceAreaName, accent }: {
  serviceAreaId: string | null; serviceAreaName: string; accent: string;
}) {
  const { toast } = useToast();
  const { data: sources } = useWebsiteSources(serviceAreaId ?? undefined);
  const sync = useSyncWebsiteSource();
  const del = useDeleteWebsiteSource();
  const [addOpen, setAddOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  async function handleSync(id: string) {
    setSyncingId(id);
    try {
      const res = await sync.mutateAsync(id);
      if (res.error) toast({ title: 'Sync problem', description: res.error, variant: 'destructive' });
      else toast({ title: 'Sync complete', description: `${res.pages ?? 0} pages · ${res.created ?? 0} new · ${res.changed ?? 0} changed` });
    } catch (err) {
      toast({ title: 'Sync failed', description: err instanceof Error ? err.message : 'Unknown error', variant: 'destructive' });
    } finally {
      setSyncingId(null);
    }
  }

  async function handleDelete(s: WebsiteSourceRow) {
    if (!window.confirm(`Remove the sync "${s.name}"? Indexed pages stay; only the recurring sync is removed.`)) return;
    try { await del.mutateAsync(s.id); toast({ title: 'Sync removed' }); }
    catch (err) { toast({ title: 'Could not remove', description: err instanceof Error ? err.message : 'Error', variant: 'destructive' }); }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">Website syncs</h3>
          <span className="text-[11px] text-muted-foreground">Keep a page or section current</span>
        </div>
        <Button size="sm" variant="outline" disabled={!serviceAreaId} onClick={() => setAddOpen(true)} className="gap-1.5">
          <Plus className="h-3.5 w-3.5" /> Add sync
        </Button>
      </div>

      {!sources || sources.length === 0 ? (
        <Card className="p-6 bg-white/60 border-dashed border-border/70 text-center">
          <p className="text-xs text-muted-foreground">No website syncs yet. Add one to keep published guidance in step with its source.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {sources.map((s) => {
            const status = STATUS_META[s.sync_status];
            const busy = syncingId === s.id || s.sync_status === 'syncing';
            return (
              <Card key={s.id} className="p-3.5 bg-white/70 border-border/60">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{s.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{s.start_url}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <Badge variant="outline" className="text-[10px] border-border">{SCOPE_LABEL[s.scope_type]}</Badge>
                      <Badge variant="outline" className="text-[10px] border-border capitalize">{s.schedule}</Badge>
                      <span className="flex items-center gap-1 text-[11px]" style={{ color: status.color }}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: status.color }} />{status.label}
                      </span>
                      {s.page_count > 0 && <span className="text-[11px] text-muted-foreground">{s.page_count} pages · {fmt(s.last_sync_at)}</span>}
                    </div>
                    {s.last_error && <p className="text-[11px] text-mt-critical mt-1">{s.last_error}</p>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button size="sm" variant="outline" className="h-8 gap-1.5" disabled={busy} onClick={() => handleSync(s.id)}>
                      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                      Sync now
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-mt-critical" onClick={() => handleDelete(s)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <button
                  className="mt-2 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                  onClick={() => setExpanded(expanded === s.id ? null : s.id)}
                >
                  <ChevronDown className={cn('h-3 w-3 transition-transform', expanded === s.id && 'rotate-180')} /> Page inventory
                </button>
                {expanded === s.id && <PageInventory websiteSourceId={s.id} accent={accent} />}
              </Card>
            );
          })}
        </div>
      )}

      {serviceAreaId && (
        <AddSyncSheet
          open={addOpen} onOpenChange={setAddOpen}
          serviceAreaId={serviceAreaId} serviceAreaName={serviceAreaName} accent={accent}
        />
      )}
    </div>
  );
}

function PageInventory({ websiteSourceId, accent }: { websiteSourceId: string; accent: string }) {
  const { data: pages, isLoading } = useWebsiteSourcePages(websiteSourceId);
  if (isLoading) return <p className="text-[11px] text-muted-foreground mt-2 flex items-center gap-1.5"><Loader2 className="h-3 w-3 animate-spin" /> Loading pages…</p>;
  if (!pages || pages.length === 0) return <p className="text-[11px] text-muted-foreground mt-2">No pages inventoried yet — run a sync.</p>;
  const dot: Record<string, string> = { active: MT.accent, changed: MT.warn, removed: MT.inkMuted, error: MT.critical };
  return (
    <div className="mt-2 space-y-1 border-t border-border/40 pt-2">
      {pages.map((p) => (
        <div key={p.id} className="flex items-center gap-2 text-[11px]">
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: dot[p.status] ?? accent }} />
          <span className="text-foreground truncate flex-1">{p.title || p.url}</span>
          <span className="text-muted-foreground capitalize shrink-0">{p.status}</span>
        </div>
      ))}
    </div>
  );
}

function AddSyncSheet({ open, onOpenChange, serviceAreaId, serviceAreaName, accent }: {
  open: boolean; onOpenChange: (o: boolean) => void; serviceAreaId: string; serviceAreaName: string; accent: string;
}) {
  const { toast } = useToast();
  const create = useCreateWebsiteSource();
  const [name, setName] = useState('');
  const [startUrl, setStartUrl] = useState('');
  const [scopeType, setScopeType] = useState<ScopeType>('section');
  const [schedule, setSchedule] = useState<Schedule>('weekly');
  const [include, setInclude] = useState('');
  const [exclude, setExclude] = useState('');
  const [crawlDepth, setCrawlDepth] = useState(1);
  const [maxPages, setMaxPages] = useState(25);
  const [govType, setGovType] = useState(GOV_TYPES[0].value);
  const [publisher, setPublisher] = useState('');

  function reset() {
    setName(''); setStartUrl(''); setScopeType('section'); setSchedule('weekly');
    setInclude(''); setExclude(''); setCrawlDepth(1); setMaxPages(25); setGovType(GOV_TYPES[0].value); setPublisher('');
  }
  function close(next: boolean) { onOpenChange(next); if (!next) setTimeout(reset, 200); }

  async function submit() {
    if (!name.trim() || !/^https?:\/\//i.test(startUrl.trim())) {
      toast({ title: 'Name and a full URL are required', variant: 'destructive' });
      return;
    }
    const gov = GOV_TYPES.find((g) => g.value === govType)!;
    try {
      await create.mutateAsync({
        serviceAreaId,
        name: name.trim(),
        startUrl: startUrl.trim(),
        scopeType,
        includePatterns: include.split(',').map((s) => s.trim()).filter(Boolean),
        excludePatterns: exclude.split(',').map((s) => s.trim()).filter(Boolean),
        crawlDepth,
        maxPages,
        schedule,
        defaultGovernance: {
          document_type: gov.value, authority_level: gov.authority, binding_status: gov.binding,
          citation_behaviour: 'when_relevant', source_publisher: publisher.trim() || undefined,
        },
      });
      toast({ title: 'Website sync added', description: 'Run "Sync now" to crawl and index it.' });
      close(false);
    } catch (err) {
      toast({ title: 'Could not add sync', description: err instanceof Error ? err.message : 'Error', variant: 'destructive' });
    }
  }

  const sel = 'w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

  return (
    <Sheet open={open} onOpenChange={close}>
      <SheetContent className="sm:max-w-md w-full overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Add a website sync</SheetTitle>
          <p className="text-xs text-muted-foreground">{serviceAreaName}</p>
        </SheetHeader>
        <div className="space-y-4 mt-5">
          <div>
            <Label htmlFor="ws-name">Name</Label>
            <Input id="ws-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. GOV.UK Awaab's Law guidance" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="ws-url">Start URL</Label>
            <Input id="ws-url" value={startUrl} onChange={(e) => setStartUrl(e.target.value)} placeholder="https://www.gov.uk/guidance/…" className="mt-1.5" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Scope</Label>
              <select value={scopeType} onChange={(e) => setScopeType(e.target.value as ScopeType)} className={cn(sel, 'mt-1.5')}>
                {(Object.keys(SCOPE_LABEL) as ScopeType[]).map((k) => <option key={k} value={k}>{SCOPE_LABEL[k]}</option>)}
              </select>
            </div>
            <div>
              <Label>Schedule</Label>
              <select value={schedule} onChange={(e) => setSchedule(e.target.value as Schedule)} className={cn(sel, 'mt-1.5')}>
                {(['manual', 'daily', 'weekly', 'monthly'] as Schedule[]).map((k) => <option key={k} value={k} className="capitalize">{k}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="ws-depth">Crawl depth</Label>
              <Input id="ws-depth" type="number" min={0} max={4} value={crawlDepth} onChange={(e) => setCrawlDepth(Number(e.target.value))} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="ws-max">Max pages</Label>
              <Input id="ws-max" type="number" min={1} max={200} value={maxPages} onChange={(e) => setMaxPages(Number(e.target.value))} className="mt-1.5" />
            </div>
          </div>
          <div>
            <Label htmlFor="ws-inc">Include patterns (optional, comma-separated)</Label>
            <Input id="ws-inc" value={include} onChange={(e) => setInclude(e.target.value)} placeholder="*/guidance/*, */publications/*" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="ws-exc">Exclude patterns (optional)</Label>
            <Input id="ws-exc" value={exclude} onChange={(e) => setExclude(e.target.value)} placeholder="*/news/*, */press-releases/*" className="mt-1.5" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Classify pages as</Label>
              <select value={govType} onChange={(e) => setGovType(e.target.value)} className={cn(sel, 'mt-1.5')}>
                {GOV_TYPES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="ws-pub">Publisher</Label>
              <Input id="ws-pub" value={publisher} onChange={(e) => setPublisher(e.target.value)} placeholder="e.g. GOV.UK" className="mt-1.5" />
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground flex items-start gap-1.5">
            <Check className="h-3.5 w-3.5 shrink-0 mt-px" style={{ color: accent }} />
            A change never alters live decision logic on its own — it creates a new source version to review.
          </p>
        </div>
        <SheetFooter className="mt-6 flex-row gap-2 sm:justify-between">
          <Button variant="ghost" onClick={() => close(false)}>Cancel</Button>
          <Button onClick={submit} disabled={create.isPending} style={{ backgroundColor: accent }}>
            {create.isPending ? <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> Adding…</> : 'Add sync'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
