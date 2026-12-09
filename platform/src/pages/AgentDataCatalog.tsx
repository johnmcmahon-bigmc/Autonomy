// ─────────────────────────────────────────────────────────────────────────────
// AgentDataCatalog — global discoverability page that enumerates every Vee
// object an agent flow can read or write, plus the typed tokens each
// emits and the flows currently referencing them.
// ─────────────────────────────────────────────────────────────────────────────
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Search, ExternalLink, Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { VEE_OBJECTS, VEE_OBJECT_KEYS, type VeeObjectKey } from '@/lib/veeObjects';
import { UsedByAgentsPanel } from '@/components/gtm-hq/UsedByAgentsPanel';
import { cn } from '@/lib/utils';

function CopyableToken({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
      className="inline-flex items-center gap-1 rounded bg-[#F4F3FB] hover:bg-[#E6E5F3] px-1.5 py-0.5 text-[11px] font-mono text-[#46446C] transition-colors"
    >
      {text}
      {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-[#918EB1]" />}
    </button>
  );
}

export default function AgentDataCatalog() {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<VeeObjectKey>('icp');

  const filteredKeys = VEE_OBJECT_KEYS.filter((k) => {
    if (!search) return true;
    const spec = VEE_OBJECTS[k];
    const blob = `${spec.label} ${spec.description} ${spec.tokens.map((t) => `${t.label} ${t.path}`).join(' ')}`.toLowerCase();
    return blob.includes(search.toLowerCase());
  });

  const spec = VEE_OBJECTS[selected];

  return (
    <main className="p-6 max-w-[1280px] mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#46446C]">Agent Data Catalog</h1>
        <p className="text-sm text-[#676597] mt-1 max-w-2xl">
          Every GTM HQ artefact your agent flows can read from or write to.
          Copy a token below and paste it into a Think node or System Update brief.
        </p>
      </header>

      {/* Search bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#918EB1] absolute left-3 top-1/2 -translate-y-1/2" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search objects or fields…"
          className="pl-9 h-10 border-[#E6E5F3]"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_280px] gap-6">
        {/* Left nav */}
        <nav className="space-y-1">
          {filteredKeys.map((k) => {
            const s = VEE_OBJECTS[k];
            return (
              <button
                key={k}
                type="button"
                onClick={() => setSelected(k)}
                className={cn(
                  'w-full text-left rounded-ds-12 px-3 py-2.5 transition-colors',
                  selected === k
                    ? 'bg-[#F5F3FF] border border-[#594CE8]/30'
                    : 'hover:bg-[#F8F8FF]',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={cn('text-sm font-semibold', selected === k ? 'text-[#594CE8]' : 'text-[#46446C]')}>
                    {s.label}
                  </span>
                  <Badge variant="outline" className="text-[10px] border-[#E6E5F3] text-[#918EB1]">
                    {s.write.shape === 'read_only' ? 'read-only' : `${s.write.supportedModes.length} mode${s.write.supportedModes.length === 1 ? '' : 's'}`}
                  </Badge>
                </div>
                <p className="text-[11px] text-[#918EB1] mt-1 line-clamp-2">{s.description}</p>
              </button>
            );
          })}
          {filteredKeys.length === 0 && (
            <p className="text-sm text-[#918EB1] px-3 py-2">No matches.</p>
          )}
        </nav>

        {/* Main panel */}
        <section className="space-y-4">
          <div className="rounded-ds-16 border border-[#E6E5F3] bg-white p-5">
            <div className="flex items-start justify-between mb-3 gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#46446C]">{spec.label}</h2>
                <p className="text-sm text-[#676597] mt-1">{spec.description}</p>
              </div>
              <Link
                to={spec.href}
                className="inline-flex items-center gap-1 text-sm text-[#594CE8] hover:underline"
              >
                Open <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            <Tabs defaultValue="tokens" className="mt-4">
              <TabsList className="bg-[#F5F3FF] border border-[#E6E5F3]">
                <TabsTrigger value="tokens">Tokens ({spec.tokens.length})</TabsTrigger>
                <TabsTrigger value="read">Read</TabsTrigger>
                <TabsTrigger value="write" disabled={spec.write.shape === 'read_only'}>Write</TabsTrigger>
              </TabsList>

              {/* Tokens */}
              <TabsContent value="tokens" className="mt-3 space-y-2">
                <p className="text-[12px] text-[#676597]">
                  Replace <span className="font-mono">&lt;node&gt;</span> with the id of your Vee Data Source node on the canvas.
                </p>
                <div className="border border-[#E6E5F3] rounded-ds-12 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8F8FF]">
                      <tr>
                        <th className="text-left text-[11px] uppercase tracking-wider text-[#918EB1] font-bold px-3 py-2">Token</th>
                        <th className="text-left text-[11px] uppercase tracking-wider text-[#918EB1] font-bold px-3 py-2">Label</th>
                        <th className="text-left text-[11px] uppercase tracking-wider text-[#918EB1] font-bold px-3 py-2">Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {spec.tokens.map((t) => (
                        <tr key={t.path} className="border-t border-[#E6E5F3]">
                          <td className="px-3 py-2"><CopyableToken text={`{{datasource.<node>.${t.path}}}`} /></td>
                          <td className="px-3 py-2 text-[#46446C]">{t.label}</td>
                          <td className="px-3 py-2 text-[#676597]"><Badge variant="outline" className="text-[10px]">{t.schemaType}</Badge></td>
                        </tr>
                      ))}
                      <tr className="border-t border-[#E6E5F3]">
                        <td className="px-3 py-2"><CopyableToken text={`{{datasource.<node>.output}}`} /></td>
                        <td className="px-3 py-2 text-[#46446C]">Raw output (JSON)</td>
                        <td className="px-3 py-2 text-[#676597]"><Badge variant="outline" className="text-[10px]">text</Badge></td>
                      </tr>
                      <tr className="border-t border-[#E6E5F3]">
                        <td className="px-3 py-2"><CopyableToken text={`{{datasource.<node>.count}}`} /></td>
                        <td className="px-3 py-2 text-[#46446C]">Record count</td>
                        <td className="px-3 py-2 text-[#676597]"><Badge variant="outline" className="text-[10px]">number</Badge></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </TabsContent>

              {/* Read */}
              <TabsContent value="read" className="mt-3 space-y-3">
                <p className="text-[12px] text-[#676597]">
                  Backing table <span className="font-mono">{spec.read.table}</span>{' '}
                  ({spec.read.cardinality}){spec.read.activeFilter ? `, filtered by ${Object.entries(spec.read.activeFilter).map(([k, v]) => `${k}=${String(v)}`).join(', ')}` : ''}.
                </p>
                {spec.read.filterableFields.length > 0 && (
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#918EB1] font-bold mb-1">
                      Filterable fields
                    </p>
                    <ul className="space-y-1">
                      {spec.read.filterableFields.map((f) => (
                        <li key={f.field} className="text-[13px] text-[#46446C]">
                          <span className="font-mono">{f.field}</span> <span className="text-[#918EB1]">— {f.label}{f.examples ? ` (e.g. ${f.examples.join(', ')})` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {spec.read.childTables && spec.read.childTables.length > 0 && (
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#918EB1] font-bold mb-1">
                      Child tables (auto-hydrated)
                    </p>
                    <ul className="space-y-1">
                      {spec.read.childTables.map((c) => (
                        <li key={c.table} className="text-[13px] text-[#46446C]">
                          <span className="font-mono">{c.alias}</span>{' '}
                          <span className="text-[#918EB1]">→ {c.table} ({c.cardinality})</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </TabsContent>

              {/* Write */}
              <TabsContent value="write" className="mt-3 space-y-3">
                <p className="text-[12px] text-[#676597]">
                  Supported modes:{' '}
                  {spec.write.supportedModes.map((m) => (
                    <Badge key={m} variant="outline" className="text-[10px] mr-1">
                      {m}
                    </Badge>
                  ))}
                  {' '}· Default: <span className="font-mono">{spec.write.defaultMode}</span>
                </p>
                {spec.write.writableFields.length > 0 && (
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#918EB1] font-bold mb-1">
                      Writable field paths
                    </p>
                    <ul className="grid grid-cols-2 gap-1">
                      {spec.write.writableFields.map((f) => (
                        <li key={f} className="text-[12px] text-[#46446C] font-mono">{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </section>

        {/* Right rail */}
        {spec.write.shape !== 'read_only' ? (
          <UsedByAgentsPanel objectKey={selected} />
        ) : (
          <aside className="rounded-ds-16 border border-[#E6E5F3] bg-white p-4 text-sm text-[#918EB1]">
            Read-only — no agent writes possible.
          </aside>
        )}
      </div>
    </main>
  );
}
