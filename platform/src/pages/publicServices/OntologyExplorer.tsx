import { useState, useMemo } from 'react';
import { ShieldAlert, Cable, ScrollText } from 'lucide-react';
import { Database, Clock, GitBranch, Check } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  ONTOLOGY_REGISTRY, LAYER_META, SENSITIVITY_META,
  type OntologyObject, type OntologyLayer, type OntologyDomain,
} from '@/data/ontologyRegistry';

const LAYERS: OntologyLayer[] = ['civic_core', 'domain_pack', 'tenant_overlay'];

export function OntologyExplorer({ domain, accent }: { domain: OntologyDomain; accent: string }) {
  // Civic core is always relevant; domain packs + overlays filter to this area.
  const objects = useMemo(
    () => ONTOLOGY_REGISTRY.filter((o) => o.layer === 'civic_core' || o.domain === domain),
    [domain],
  );
  const [selectedId, setSelectedId] = useState<string>(objects[0]?.canonical ?? '');
  const selected = objects.find((o) => o.canonical === selectedId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4">
      {/* List */}
      <div className="space-y-4">
        {LAYERS.map((layer) => {
          const items = objects.filter((o) => o.layer === layer);
          if (items.length === 0) return null;
          const meta = LAYER_META[layer];
          return (
            <div key={layer}>
              <div className="flex items-center gap-2 mb-1.5 px-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.color }} />
                <span className="text-[11px] font-semibold uppercase tracking-wide text-foreground">{meta.label}</span>
                <span className="text-[11px] text-muted-foreground">· {meta.description}</span>
              </div>
              <div className="space-y-0.5">
                {items.map((o) => (
                  <button
                    key={o.canonical}
                    onClick={() => setSelectedId(o.canonical)}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 rounded-ds-8 px-3 py-2 text-left transition-colors',
                      selectedId === o.canonical ? 'bg-white shadow-sm border border-border/60' : 'hover:bg-white/60 border border-transparent',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{o.label}</p>
                      <p className="text-[10px] text-muted-foreground font-mono truncate">{o.canonical}</p>
                    </div>
                    <span
                      className="text-[9px] font-medium rounded px-1.5 py-0.5 shrink-0"
                      style={{ color: SENSITIVITY_META[o.sensitivity].color, backgroundColor: `${SENSITIVITY_META[o.sensitivity].color}14` }}
                    >
                      {SENSITIVITY_META[o.sensitivity].label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Detail */}
      {selected && <ObjectDetail object={selected} accent={accent} />}
    </div>
  );
}

function DetailRow({ icon: Icon, label, children }: { icon: React.ElementType; label: string; children: React.ReactNode }) {
  return (
    <div className="py-3 border-b border-border/40 last:border-0">
      <div className="flex items-center gap-1.5 mb-1.5">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      </div>
      {children}
    </div>
  );
}

function ObjectDetail({ object, accent }: { object: OntologyObject; accent: string }) {
  const sens = SENSITIVITY_META[object.sensitivity];
  return (
    <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4" style={{ color: accent }} />
            <h3 className="text-lg font-semibold text-foreground">{object.label}</h3>
          </div>
          <p className="text-xs font-mono text-muted-foreground mt-0.5">{object.canonical}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Badge variant="outline" style={{ color: LAYER_META[object.layer].color, borderColor: `${LAYER_META[object.layer].color}40` }}>
            {LAYER_META[object.layer].label}
          </Badge>
          {object.auditRequired && (
            <span className="flex items-center gap-1 text-[10px] font-medium text-mt-accent">
              <Check className="h-3 w-3" /> Audit-reconstructable
            </span>
          )}
        </div>
      </div>

      <p className="text-sm text-foreground mt-3">{object.description}</p>

      <div className="mt-3">
        <DetailRow icon={ShieldAlert} label="Sensitivity">
          <span className="text-sm font-medium" style={{ color: sens.color }}>{sens.label}</span>
        </DetailRow>
        <DetailRow icon={Clock} label="Retention">
          <p className="text-sm text-foreground">{object.retention}</p>
        </DetailRow>
        <DetailRow icon={Cable} label="Source mappings">
          {object.sourceMappings.length > 0 ? (
            <div className="space-y-1">
              {object.sourceMappings.map((m) => (
                <div key={`${m.system}-${m.field}`} className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-foreground">{m.system}</span>
                  <span className="text-muted-foreground">→</span>
                  <span className="font-mono text-xs text-muted-foreground">{m.field}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground/70 italic">No system-of-record mapping</p>
          )}
        </DetailRow>
        <DetailRow icon={GitBranch} label="Used by procedures">
          {object.procedureUsage.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {object.procedureUsage.map((p) => (
                <span key={p} className="text-xs rounded-full px-2 py-0.5 bg-muted/60 text-foreground border border-border/60">{p}</span>
              ))}
            </div>
          ) : <p className="text-sm text-muted-foreground/70 italic">Not referenced yet</p>}
        </DetailRow>
        <DetailRow icon={ScrollText} label="Referenced by policies">
          {object.policyUsage.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {object.policyUsage.map((p) => (
                <span key={p} className="text-xs rounded-full px-2 py-0.5 bg-mt-accent/8 text-mt-accent border border-mt-accent/20">{p}</span>
              ))}
            </div>
          ) : <p className="text-sm text-muted-foreground/70 italic">No policy binding</p>}
        </DetailRow>
        {object.tenantOverlays && object.tenantOverlays.length > 0 && (
          <DetailRow icon={ScrollText} label="Tenant overlays">
            <div className="flex flex-wrap gap-1.5">
              {object.tenantOverlays.map((t) => (
                <span key={t} className="text-xs rounded-full px-2 py-0.5 bg-mt-warn/8 text-mt-warn border border-mt-warn/20">{t}</span>
              ))}
            </div>
          </DetailRow>
        )}
      </div>
    </Card>
  );
}
