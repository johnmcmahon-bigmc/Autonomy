import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Layers } from 'lucide-react';
import { Plus, Trash2, Edit } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter,
} from '@/components/ui/sheet';
import { useToast } from '@/hooks/use-toast';
import { SettingsPageHeader } from '@/components/ui/settings-page-header';
import { cn } from '@/lib/utils';
import {
  useServiceAreas, useCreateServiceArea, useUpdateServiceArea, useDeleteServiceArea, useServiceAreaProcedureCounts,
  type ServiceAreaRow,
} from '@/hooks/useServiceAreas';
import { DOMAIN_META, type OntologyDomain } from '@/data/ontologyRegistry';

const CHANNEL_OPTIONS = ['Web chat', 'WhatsApp', 'SMS', 'Voice / IVR', 'Staff console'];

function emptyDraft() {
  return {
    name: '',
    domain: 'housing' as OntologyDomain,
    description: '',
    organisationLabel: '',
    channels: [] as string[],
  };
}

export default function ServicesSettings() {
  const { data: areas, isLoading } = useServiceAreas();
  const { data: counts } = useServiceAreaProcedureCounts();
  const createServiceArea = useCreateServiceArea();
  const updateServiceArea = useUpdateServiceArea();
  const deleteServiceArea = useDeleteServiceArea();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState(emptyDraft());

  const toggleChannel = (c: string) =>
    setDraft((p) => ({
      ...p,
      channels: p.channels.includes(c) ? p.channels.filter((x) => x !== c) : [...p.channels, c],
    }));

  async function handleSave() {
    if (!draft.name.trim()) return;
    try {
      if (editingId) {
        await updateServiceArea.mutateAsync({
          id: editingId,
          patch: {
            name: draft.name.trim(),
            domain: draft.domain,
            description: draft.description.trim(),
            organisationLabel: draft.organisationLabel.trim(),
            channels: draft.channels,
          },
        });
        toast({ title: 'Service area updated', description: draft.name });
      } else {
        await createServiceArea.mutateAsync({
          name: draft.name.trim(),
          domain: draft.domain,
          description: draft.description.trim(),
          organisationLabel: draft.organisationLabel.trim(),
          channels: draft.channels,
        });
        toast({ title: 'Service area created', description: `${draft.name} is ready to configure.` });
      }
      setOpen(false);
      setEditingId(null);
      setDraft(emptyDraft());
    } catch (err) {
      toast({
        title: editingId ? 'Could not update service area' : 'Could not create service area',
        description: err instanceof Error ? err.message : 'Something went wrong.',
        variant: 'destructive',
      });
    }
  }

  function openEdit(area: ServiceAreaRow) {
    setEditingId(area.id);
    setDraft({
      name: area.name,
      domain: area.domain as OntologyDomain,
      description: area.description ?? '',
      organisationLabel: area.organisation_label ?? '',
      channels: area.channels ?? [],
    });
    setOpen(true);
  }

  function openCreate() {
    setEditingId(null);
    setDraft(emptyDraft());
    setOpen(true);
  }

  async function handleDelete(area: ServiceAreaRow) {
    if (!window.confirm(`Delete "${area.name}"? This removes every procedure registered under it.`)) return;
    try {
      await deleteServiceArea.mutateAsync(area.id);
      toast({ title: 'Deleted', description: area.name });
    } catch (err) {
      toast({
        title: 'Could not delete service area',
        description: err instanceof Error ? err.message : 'Something went wrong.',
        variant: 'destructive',
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <SettingsPageHeader
          title="Services"
          subtitle="Set up a Service Area so it appears across Public Services to be configured — procedures, connectors, policies and more all hang off it."
        />
        <Button onClick={openCreate} size="sm" className="gap-1.5 shrink-0">
          <Plus className="h-4 w-4" /> Add service
        </Button>
      </div>

      {isLoading || areas === undefined ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading service areas…
        </div>
      ) : areas.length === 0 ? (
        <Card className="p-8 text-center bg-white/70 backdrop-blur-sm border-border/60">
          <Layers className="h-8 w-8 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium text-foreground">No service areas yet</p>
          <p className="text-xs text-muted-foreground mt-1">Add one to start configuring procedures, policies and connectors.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {areas.map((area) => {
            const count = counts?.[area.id];
            return (
              <Card key={area.id} className="p-4 bg-white/70 backdrop-blur-sm border-border/60">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/public-services/${area.slug}`} className="text-sm font-semibold text-foreground hover:text-mt-accent truncate block">
                      {area.name}
                    </Link>
                    <p className="text-xs text-muted-foreground truncate">{area.organisation_label ?? 'Your organisation'}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-mt-accent"
                      onClick={() => openEdit(area)}
                      title="Edit"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-mt-critical"
                      onClick={() => handleDelete(area)}
                      disabled={deleteServiceArea.isPending}
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                {area.description && (
                  <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{area.description}</p>
                )}
                <div className="flex items-center gap-2 mt-3">
                  <Badge variant="outline" className="text-[10px] border-mt-accent/30 text-mt-accent">
                    {DOMAIN_META[area.domain as OntologyDomain] ?? area.domain}
                  </Badge>
                  {count && (
                    <span className="text-[11px] text-muted-foreground">{count.live}/{count.total} procedures live</span>
                  )}
                  {!area.ready && <Badge variant="outline" className="text-[10px] text-muted-foreground">Draft</Badge>}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Sheet open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setEditingId(null); setDraft(emptyDraft()); } }}>
        <SheetContent className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingId ? 'Edit service area' : 'Add a service area'}</SheetTitle>
          </SheetHeader>

          <div className="space-y-4 mt-5">
            <div>
              <Label htmlFor="svc-name">Name</Label>
              <Input
                id="svc-name"
                value={draft.name}
                onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Adult Social Care"
                className="mt-1.5"
              />
            </div>

            <div>
              <Label htmlFor="svc-domain">Domain</Label>
              <select
                id="svc-domain"
                value={draft.domain}
                onChange={(e) => setDraft((p) => ({ ...p, domain: e.target.value as OntologyDomain }))}
                className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {(Object.keys(DOMAIN_META) as OntologyDomain[]).map((d) => (
                  <option key={d} value={d}>{DOMAIN_META[d]}</option>
                ))}
              </select>
            </div>

            <div>
              <Label htmlFor="svc-org-label">Owning organisation (optional)</Label>
              <Input
                id="svc-org-label"
                value={draft.organisationLabel}
                onChange={(e) => setDraft((p) => ({ ...p, organisationLabel: e.target.value }))}
                placeholder="e.g. Ministry of Justice"
                className="mt-1.5"
              />
            </div>

            <div>
              <Label htmlFor="svc-description">Description (optional)</Label>
              <Textarea
                id="svc-description"
                value={draft.description}
                onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                rows={3}
                className="mt-1.5"
              />
            </div>

            <div>
              <Label>Channels</Label>
              <div className="flex flex-wrap gap-2 mt-1.5">
                {CHANNEL_OPTIONS.map((c) => {
                  const on = draft.channels.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleChannel(c)}
                      className={cn(
                        'text-xs font-medium rounded-full px-3 py-1 border transition-colors',
                        on ? 'bg-mt-accent text-[#F8F8FF] border-mt-accent' : 'text-mt-accent bg-mt-accent/10 border-mt-accent/30',
                      )}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <SheetFooter className="mt-6">
            <Button variant="outline" onClick={() => { setOpen(false); setEditingId(null); setDraft(emptyDraft()); }}>Cancel</Button>
            <Button onClick={handleSave} disabled={!draft.name.trim() || createServiceArea.isPending || updateServiceArea.isPending}>
              {(createServiceArea.isPending || updateServiceArea.isPending) && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
              {editingId ? 'Save changes' : 'Create service area'}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
