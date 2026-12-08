import { useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Search, X, Sparkles, Cable, ShieldCheck } from 'lucide-react';
import { PUBLIC_SECTOR_SKILLS } from '@/data/publicSectorSkills';
import { PUBLIC_SECTOR_CONNECTORS } from '@/data/publicSectorConnectors';
import { SEED_POLICIES } from '@/data/publicSectorPolicies';

type Tab = 'skills' | 'connectors' | 'policies';

interface Props {
  open: boolean;
  onClose: () => void;
  initialTab?: Tab;
}

/**
 * Public Sector Directory — a single dialog surface that lists Skills,
 * Connectors and Policies side-by-side. Rendered like a lightweight app
 * directory (left nav + search + card grid) so demo audiences can see the
 * full building-block library at a glance without needing to hop between
 * three separate screens.
 */
export function PublicSectorDirectory({ open, onClose, initialTab = 'skills' }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [q, setQ] = useState('');
  const lower = q.trim().toLowerCase();

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent hideCloseButton className="max-w-5xl p-0 gap-0 overflow-hidden rounded-2xl border-0 bg-white">
        <DialogTitle className="sr-only">Public Sector Directory</DialogTitle>
        <DialogDescription className="sr-only">Skills, Connectors and Policies available in Public Sector demo mode.</DialogDescription>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-xl font-semibold">Directory</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex" style={{ height: '70vh' }}>
          {/* Left nav */}
          <div className="w-52 shrink-0 border-r bg-[hsl(var(--secondary))]/40 p-3 flex flex-col gap-1">
            <NavItem active={tab === 'skills'} onClick={() => setTab('skills')} icon={<Sparkles className="h-4 w-4" />} label="Skills" count={PUBLIC_SECTOR_SKILLS.length} />
            <NavItem active={tab === 'connectors'} onClick={() => setTab('connectors')} icon={<Cable className="h-4 w-4" />} label="Connectors" count={PUBLIC_SECTOR_CONNECTORS.length} />
            <NavItem active={tab === 'policies'} onClick={() => setTab('policies')} icon={<ShieldCheck className="h-4 w-4" />} label="Policies" count={SEED_POLICIES.length} />
          </div>

          {/* Right pane */}
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="px-6 pt-4 pb-3 border-b">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  autoFocus
                  placeholder={`Search ${tab}…`}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {tab === 'skills' && (
                <div className="grid md:grid-cols-2 gap-3">
                  {PUBLIC_SECTOR_SKILLS
                    .filter((s) => !lower || s.name.toLowerCase().includes(lower) || s.summary.toLowerCase().includes(lower) || s.domain.toLowerCase().includes(lower))
                    .map((s) => (
                      <Card key={s.id} tag={s.domain} title={s.name} body={s.summary}>
                        <MiniList label="Inputs" items={s.inputs} />
                        <MiniList label="Outputs" items={s.outputs} />
                      </Card>
                    ))}
                </div>
              )}

              {tab === 'connectors' && (
                <div className="grid md:grid-cols-2 gap-3">
                  {PUBLIC_SECTOR_CONNECTORS
                    .filter((c) => !lower || c.name.toLowerCase().includes(lower) || c.vendor.toLowerCase().includes(lower) || c.description.toLowerCase().includes(lower) || c.domain.toLowerCase().includes(lower))
                    .map((c) => (
                      <Card key={c.id} tag={c.domain} title={c.name} body={c.description}>
                        <p className="text-[11px] text-muted-foreground">Vendor · {c.vendor}</p>
                      </Card>
                    ))}
                </div>
              )}

              {tab === 'policies' && (
                <div className="grid md:grid-cols-2 gap-3">
                  {SEED_POLICIES
                    .filter((p) => !lower || p.name.toLowerCase().includes(lower) || p.source.toLowerCase().includes(lower) || p.category.toLowerCase().includes(lower))
                    .map((p) => (
                      <Card key={p.id} tag={p.category.replace('_', ' ')} title={p.name} body={p.source}>
                        <ul className="text-[11px] text-muted-foreground list-disc pl-4 space-y-0.5">
                          {p.rules.slice(0, 3).map((r, i) => <li key={i}>{r}</li>)}
                        </ul>
                        <p className="text-[10px] mt-2 uppercase tracking-wider text-[#065F46] font-semibold">
                          {p.severity} · on violation: {p.onViolation.replace('_', ' ')}
                        </p>
                      </Card>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NavItem({ active, onClick, icon, label, count }: { active: boolean; onClick: () => void; icon: ReactNode; label: string; count: number }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-sm font-medium transition-colors',
        active ? 'bg-white shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-white/60',
      )}
    >
      <span className={active ? 'text-[#065F46]' : ''}>{icon}</span>
      <span className="flex-1 text-left">{label}</span>
      <span className="text-[11px] text-muted-foreground">{count}</span>
    </button>
  );
}

function Card({ tag, title, body, children }: { tag: string; title: string; body: string; children?: ReactNode }) {
  return (
    <div className="border rounded-xl p-4 bg-white hover:border-[#065F46]/40 hover:shadow-sm transition-all">
      <span className="inline-block text-[10px] uppercase tracking-wider font-semibold text-[#065F46] bg-[#065F46]/10 border border-[#065F46]/20 rounded-full px-2 py-0.5 capitalize">
        {tag}
      </span>
      <h3 className="text-sm font-semibold mt-2 text-foreground">{title}</h3>
      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{body}</p>
      {children && <div className="mt-3 space-y-2">{children}</div>}
    </div>
  );
}

function MiniList({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</p>
      <p className="text-[11px] text-foreground/80 mt-0.5">{items.join(' · ')}</p>
    </div>
  );
}
