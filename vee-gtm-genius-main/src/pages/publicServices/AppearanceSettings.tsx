import { useMemo, useRef, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { SettingsPageHeader } from '@/components/ui/settings-page-header';
import { RotateCcw, Upload, X } from '@/components/icons/ds';
import { cn } from '@/lib/utils';
import {
  useResidentAppearance, RESIDENT_CSS_REFERENCE, themeToCssVars, civicTheme,
  CAMDEN_PRESET, type AppearanceConfig,
} from '@/components/resident';

/** Build the isolated live-preview document from the full appearance config. */
function previewDoc(cfg: AppearanceConfig): string {
  const vars = Object.entries(themeToCssVars(civicTheme)).map(([k, v]) => `${k}:${v}`).join(';');
  const logo = cfg.headerLogoUrl
    ? `<span class="logo"><img src="${cfg.headerLogoUrl}" alt=""/></span>` : '';
  const org = cfg.organisationName ? `<b>${cfg.organisationName}</b><span class="sep"></span>` : '';
  const avatar = cfg.messageIconUrl
    ? `<span class="avatar"><img src="${cfg.messageIconUrl}" alt=""/></span>` : '';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
    body{${vars};background:radial-gradient(circle at 50% -10%,rgba(214,244,225,.72),transparent 34%),var(--r-surface);padding:14px}
    .resident-root{${vars}}
    .head{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid var(--r-line);border-radius:16px;padding:10px 14px;margin-bottom:12px}
    .head b{font-size:15px;color:var(--r-on)} .sep{width:1px;height:22px;background:#e2e8f0}
    .head .name{font-size:15px;font-weight:700;color:var(--r-on)}
    .tick{width:20px;height:20px;border-radius:50%;background:var(--r-success);display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:12px}
    .logo,.avatar{display:inline-flex;align-items:center;justify-content:center;background:#fff;border-radius:50%;box-shadow:0 1px 3px rgba(0,0,0,.12);overflow:hidden}
    .logo{width:36px;height:36px}.logo img{width:74%;height:74%;object-fit:contain}
    .avatar{width:30px;height:30px}.avatar img{width:72%;height:72%;object-fit:contain}
    .row{display:flex;gap:9px;align-items:flex-end;margin-bottom:10px}.row.me{justify-content:flex-end}
    .resident-bubble{max-width:80%;padding:11px 14px;font-size:14.5px;line-height:1.45;border-radius:var(--r-bubble-radius)}
    .resident-bubble--user{background:var(--r-user);color:var(--r-user-ink);border-bottom-right-radius:6px}
    .resident-bubble--agent{background:var(--r-agent);color:var(--r-ink);border:1px solid var(--r-line);border-bottom-left-radius:6px}
    .resident-composer{display:flex;gap:8px;align-items:center;margin-top:6px}
    .cbox{flex:1;background:#fff;border:1px solid var(--r-line);border-radius:999px;padding:10px 15px;font-size:13px;color:var(--r-ink-subtle)}
    .resident-send{width:40px;height:40px;border-radius:50%;background:var(--r-accent);display:flex;align-items:center;justify-content:center;color:#fff}
  </style></head><body>
    <div class="resident-root">
      <div class="head">${logo}${org}<span class="name">Housing</span><span class="tick">✓</span></div>
      <div class="row">${avatar}<div class="resident-bubble resident-bubble--agent">Hello — I'm the Housing assistant. Tell me what you need.</div></div>
      <div class="row me"><div class="resident-bubble resident-bubble--user">There's damp in my bathroom and my son has asthma.</div></div>
      <div class="row">${avatar}<div class="resident-bubble resident-bubble--agent">Because you've told me that, this is treated under Awaab's Law. I'll open a case now.</div></div>
      <div class="resident-composer"><div class="cbox">Ask Housing…</div><div class="resident-send">↑</div></div>
    </div>
    <style>${cfg.css}</style>
  </body></html>`;
}

async function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function ImageField({ label, hint, value, onChange, round = true }: {
  label: string; hint: string; value: string; onChange: (v: string) => void; round?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      <Label>{label}</Label>
      <p className="text-[11px] text-muted-foreground mb-1.5">{hint}</p>
      <div className="flex items-center gap-2">
        <span className={cn('inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-border bg-white', round ? 'rounded-full' : 'rounded-ds-8')}>
          {value ? <img src={value} alt="" className="h-[74%] w-[74%] object-contain" /> : <Upload className="h-4 w-4 text-muted-foreground/50" />}
        </span>
        <div className="flex-1 min-w-0">
          <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Paste an image URL, or upload →" className="h-9" />
        </div>
        <input ref={inputRef} type="file" accept="image/*" className="hidden"
          onChange={async (e) => { const f = e.target.files?.[0]; if (f) onChange(await readAsDataUrl(f)); e.currentTarget.value = ''; }} />
        <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()}>Upload</Button>
        {value && (
          <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground" onClick={() => onChange('')} aria-label="Clear">
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

export default function AppearanceSettings() {
  const { config, save, reset } = useResidentAppearance();
  const [draft, setDraft] = useState<AppearanceConfig>(config);
  const { toast } = useToast();

  const doc = useMemo(() => previewDoc(draft), [draft]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(config);
  const set = (patch: Partial<AppearanceConfig>) => setDraft((p) => ({ ...p, ...patch }));

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <SettingsPageHeader
          title="Appearance"
          subtitle="Brand the resident experience — the logo, the icon beside each message, the home-screen icon and custom CSS. These apply to every resident surface, live and preview alike."
        />
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setDraft(CAMDEN_PRESET)} className="text-xs">
            Apply Camden preset
          </Button>
          <Button variant="ghost" size="sm" onClick={() => { reset(); setDraft(CAMDEN_PRESET); toast({ title: 'Appearance reset to default' }); }} className="gap-1.5 text-xs text-muted-foreground">
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Editor */}
        <div className="space-y-4">
          <Card className="p-4 bg-white/70 backdrop-blur-sm border-border/60 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-muted">Branding</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ap-org">Organisation name</Label>
                <Input id="ap-org" value={draft.organisationName} onChange={(e) => set({ organisationName: e.target.value })} placeholder="Camden" className="mt-1.5 h-9" />
              </div>
              <div>
                <Label htmlFor="ap-ver">Verified label</Label>
                <Input id="ap-ver" value={draft.verifiedLabel} onChange={(e) => set({ verifiedLabel: e.target.value })} placeholder="Verified Camden Council service" className="mt-1.5 h-9" />
              </div>
            </div>
            <ImageField label="Header logo" hint="Shown at the top-left of the resident header." value={draft.headerLogoUrl} onChange={(v) => set({ headerLogoUrl: v })} />
            <ImageField label="Message icon" hint="Shown to the left of every assistant message." value={draft.messageIconUrl} onChange={(v) => set({ messageIconUrl: v })} />
            <ImageField label="Home-screen icon" hint="Used for the favicon and when a resident saves the page to their home screen." value={draft.homeIconUrl} onChange={(v) => set({ homeIconUrl: v })} round={false} />
          </Card>

          <Card className="p-4 bg-white/70 backdrop-blur-sm border-border/60">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-muted">Custom CSS</p>
              {!draft.css && (
                <button type="button" onClick={() => set({ css: CAMDEN_PRESET.css })} className="text-xs text-mt-accent hover:underline">Insert Camden starter</button>
              )}
            </div>
            <Textarea
              value={draft.css}
              onChange={(e) => set({ css: e.target.value })}
              spellCheck={false}
              placeholder=".resident-root { --r-accent: #0F7B3E; }"
              className="font-mono text-[12.5px] leading-relaxed min-h-[220px] resize-y"
            />
          </Card>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              disabled={!dirty}
              onClick={() => { save(draft); toast({ title: 'Appearance saved', description: 'Applied to the resident experience.' }); }}
            >
              Save changes
            </Button>
            {dirty && <span className="text-[11px] text-muted-foreground">Unsaved changes</span>}
          </div>
        </div>

        {/* Live preview */}
        <div className="space-y-4">
          <Card className="p-4 bg-white/70 backdrop-blur-sm border-border/60">
            <p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-muted mb-2">Live preview</p>
            <div className="rounded-ds-12 overflow-hidden border border-border/60">
              <iframe title="Resident preview" srcDoc={doc} className="w-full h-[440px] bg-white" sandbox="" />
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
              The same branding applies to the live service surface (<code>/public-services/&lt;service&gt;/resident</code>) and the showcase.
            </p>
          </Card>

          <Card className="p-4 bg-white/70 backdrop-blur-sm border-border/60">
            <p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-muted mb-3">What custom CSS can target</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              <div>
                <p className="text-[11px] font-bold text-mt-ink-muted mb-2">Variables (on <code className="font-mono">.resident-root</code>)</p>
                <table className="w-full text-[12.5px]"><tbody>
                  {RESIDENT_CSS_REFERENCE.variables.map(([name, desc]) => (
                    <tr key={name} className="align-top"><td className="py-1 pr-3 font-mono text-mt-accent whitespace-nowrap">{name}</td><td className="py-1 text-muted-foreground">{desc}</td></tr>
                  ))}
                </tbody></table>
              </div>
              <div>
                <p className="text-[11px] font-bold text-mt-ink-muted mb-2">Class hooks</p>
                <table className="w-full text-[12.5px]"><tbody>
                  {RESIDENT_CSS_REFERENCE.classes.map(([name, desc]) => (
                    <tr key={name} className="align-top"><td className="py-1 pr-3 font-mono text-mt-accent whitespace-nowrap">{name}</td><td className="py-1 text-muted-foreground">{desc}</td></tr>
                  ))}
                </tbody></table>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <p className="text-[11px] text-muted-foreground">
        Note: appearance is currently saved to this browser. To brand the surface for residents on their own devices,
        this can be promoted to an organisation-level setting once the appearance table is wired — the config shape and
        injection point stay the same.
      </p>
    </div>
  );
}
