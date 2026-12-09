import { useMemo, useRef, useState } from 'react';
import { ClipboardType, Loader2, Sparkles } from 'lucide-react';
import { Upload, Check, FileText, Globe, RefreshCw, X } from '@/components/icons/ds';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  useCreateKnowledgeSource, useClassifyKnowledgeSource, extractDocumentText, fetchWebpageSource,
  type DocumentType, type BindingStatus, type CitationBehaviour, type SourceMethod,
  type Confidence, type ClassificationSuggestions,
} from '@/hooks/useKnowledgeSources';

// ── Taxonomy ────────────────────────────────────────────────────────────────
// Plain-language content types map to the 9 machine-readable document_type
// values the knowledge_documents CHECK allows; the finer-grained PRD category
// is kept in metadata.source_category. Each type suggests a default binding.
type BindingKey =
  | 'legally_binding' | 'statutorily_required' | 'org_mandatory' | 'contractual'
  | 'approved_guidance' | 'recommended' | 'informative' | 'unverified';

const BINDING_OPTIONS: { value: BindingKey; label: string; binding: BindingStatus; authority: number; basis: string }[] = [
  { value: 'legally_binding',      label: 'Legally binding',        binding: 'binding',     authority: 100, basis: 'legislation' },
  { value: 'statutorily_required', label: 'Statutorily required',   binding: 'binding',     authority: 90,  basis: 'statutory_guidance' },
  { value: 'org_mandatory',        label: 'Organisationally mandatory', binding: 'binding', authority: 70,  basis: 'organisational_policy' },
  { value: 'contractual',          label: 'Contractually binding',  binding: 'binding',     authority: 75,  basis: 'contract' },
  { value: 'approved_guidance',    label: 'Approved guidance',      binding: 'advisory',    authority: 65,  basis: 'approved_guidance' },
  { value: 'recommended',          label: 'Recommended practice',   binding: 'advisory',    authority: 45,  basis: 'recommended' },
  { value: 'informative',          label: 'Informative or contextual', binding: 'informative', authority: 25, basis: 'informative' },
  { value: 'unverified',           label: 'Unverified draft',       binding: 'informative', authority: 10,  basis: 'unverified' },
];

const CONTENT_TYPES: { value: string; label: string; dbType: DocumentType; defaultBinding: BindingKey }[] = [
  { value: 'primary_legislation',   label: 'Primary legislation',                 dbType: 'primary_legislation',   defaultBinding: 'legally_binding' },
  { value: 'secondary_legislation', label: 'Secondary legislation / regulations', dbType: 'secondary_legislation', defaultBinding: 'legally_binding' },
  { value: 'statutory_guidance',    label: 'Statutory guidance',                  dbType: 'statutory_guidance',    defaultBinding: 'statutorily_required' },
  { value: 'regulator_standard',    label: 'Regulator requirement or standard',   dbType: 'statutory_guidance',    defaultBinding: 'statutorily_required' },
  { value: 'ombudsman_decision',    label: 'Ombudsman / tribunal decision',       dbType: 'statutory_guidance',    defaultBinding: 'statutorily_required' },
  { value: 'central_gov_policy',    label: 'Central government policy or guidance', dbType: 'statutory_guidance',   defaultBinding: 'approved_guidance' },
  { value: 'local_policy',          label: 'Local authority policy',              dbType: 'local_policy',          defaultBinding: 'org_mandatory' },
  { value: 'org_policy',            label: 'Organisational policy',               dbType: 'local_policy',          defaultBinding: 'org_mandatory' },
  { value: 'procedure',             label: 'Procedure / SOP',                     dbType: 'procedure',             defaultBinding: 'approved_guidance' },
  { value: 'operational_guidance',  label: 'Operational guidance',                dbType: 'operational_guidance',  defaultBinding: 'approved_guidance' },
  { value: 'service_standard',      label: 'Service standard or SLA',             dbType: 'service_standard',      defaultBinding: 'org_mandatory' },
  { value: 'eligibility_criteria',  label: 'Decision framework / eligibility criteria', dbType: 'operational_guidance', defaultBinding: 'approved_guidance' },
  { value: 'resident_guidance',     label: 'Resident guidance',                   dbType: 'operational_guidance',  defaultBinding: 'informative' },
  { value: 'faq',                   label: 'FAQ',                                 dbType: 'faq',                   defaultBinding: 'informative' },
  { value: 'contact_centre_script', label: 'Contact-centre script / template',    dbType: 'operational_guidance',  defaultBinding: 'informative' },
  { value: 'research',              label: 'Research or evaluation',              dbType: 'research',              defaultBinding: 'informative' },
  { value: 'reference_data',        label: 'Reference / statistical data',        dbType: 'research',              defaultBinding: 'informative' },
  { value: 'working_note',          label: 'Informal working note',               dbType: 'research',              defaultBinding: 'unverified' },
];

const PURPOSES: { value: string; label: string }[] = [
  { value: 'answer', label: 'Answer resident questions' },
  { value: 'eligibility', label: 'Determine eligibility or scope' },
  { value: 'priority', label: 'Determine priority or urgency' },
  { value: 'deadlines', label: 'Determine statutory deadlines' },
  { value: 'evidence', label: 'Specify evidence requirements' },
  { value: 'questions', label: 'Specify questions to ask' },
  { value: 'procedure', label: 'Define operational procedure' },
  { value: 'communication', label: 'Define communication wording' },
  { value: 'standards', label: 'Define service standards' },
  { value: 'background', label: 'Background / supporting evidence' },
  { value: 'staff_only', label: 'Train staff-facing assistance only' },
  { value: 'citations_only', label: 'Citations only — not for decisions' },
];

const SENSITIVITIES: { value: string; label: string }[] = [
  { value: 'public', label: 'Public' },
  { value: 'internal', label: 'Internal' },
  { value: 'restricted', label: 'Restricted' },
  { value: 'confidential', label: 'Confidential' },
  { value: 'personal_data', label: 'Personal data' },
  { value: 'special_category', label: 'Special-category data' },
  { value: 'privileged', label: 'Legally privileged' },
  { value: 'commercial', label: 'Commercially sensitive' },
];

const CITATIONS: { value: CitationBehaviour; label: string; hint: string }[] = [
  { value: 'always', label: 'Always cite', hint: 'Legislation, regulatory requirements, formal guidance' },
  { value: 'when_relevant', label: 'Cite when useful', hint: 'Procedures, explanatory guidance, research' },
  { value: 'never', label: 'Do not cite externally', hint: 'Use internally; never shown to residents' },
];

// Text-family formats are read in the browser; PDF/DOCX go through the
// extract-document-text edge function. Webpage/website sync land in Phase 2/3.
const TEXT_EXTS = ['.txt', '.text', '.md', '.markdown', '.csv', '.html', '.htm'];
const BINARY_EXTS = ['.pdf', '.docx'];
const ALL_EXTS = [...TEXT_EXTS, ...BINARY_EXTS];

const isTextFile = (name: string) => TEXT_EXTS.some((e) => name.toLowerCase().endsWith(e));
const isBinaryFile = (name: string) => BINARY_EXTS.some((e) => name.toLowerCase().endsWith(e));

/** Read a text-family file to plain text (HTML is stripped to its text content). */
async function readTextFile(file: File): Promise<string> {
  const raw = await file.text();
  if (/\.html?$/i.test(file.name)) {
    try {
      const doc = new DOMParser().parseFromString(raw, 'text/html');
      return (doc.body?.textContent ?? raw).replace(/\n{3,}/g, '\n\n').trim();
    } catch {
      return raw;
    }
  }
  return raw;
}

const CONF_META: Record<Confidence, { label: string; className: string }> = {
  high: { label: 'High confidence', className: 'text-mt-accent border-mt-accent/30 bg-mt-accent/5' },
  review: { label: 'Review recommended', className: 'text-mt-warn border-mt-warn/30 bg-mt-warn/5' },
  low: { label: 'Could not determine', className: 'text-muted-foreground border-border' },
};

function ConfidenceBadge({ level }: { level?: Confidence }) {
  if (!level) return null;
  const m = CONF_META[level];
  return <span className={cn('text-[9px] font-medium rounded-full px-1.5 py-0.5 border', m.className)}>{m.label}</span>;
}

type Method = 'upload' | 'paste' | 'webpage';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serviceAreaId: string | null;
  serviceAreaName: string;
  serviceAreaDomain?: string;
  accent: string;
}

export function AddSourceModal({ open, onOpenChange, serviceAreaId, serviceAreaName, serviceAreaDomain, accent }: Props) {
  const { toast } = useToast();
  const create = useCreateKnowledgeSource();
  const classify = useClassifyKnowledgeSource();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [method, setMethod] = useState<Method>('upload');
  const [content, setContent] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [webUrl, setWebUrl] = useState('');
  const [webMeta, setWebMeta] = useState<Record<string, unknown> | null>(null);

  // AI classification (Phase 1b)
  const [analysed, setAnalysed] = useState(false);
  const [confidence, setConfidence] = useState<Record<string, Confidence>>({});
  const [analysis, setAnalysis] = useState<ClassificationSuggestions | null>(null);

  // Governance
  const [title, setTitle] = useState('');
  const [contentType, setContentType] = useState(CONTENT_TYPES[2].value); // Statutory guidance
  const [binding, setBinding] = useState<BindingKey>(CONTENT_TYPES[2].defaultBinding);
  const [publisher, setPublisher] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [jurisdiction, setJurisdiction] = useState('England');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [effectiveTo, setEffectiveTo] = useState('');
  const [reviewCycle, setReviewCycle] = useState('Annual');
  const [versionLabel, setVersionLabel] = useState('');
  const [citation, setCitation] = useState<CitationBehaviour>('when_relevant');
  const [sensitivity, setSensitivity] = useState('internal');
  const [purposes, setPurposes] = useState<string[]>(['answer']);
  const [ontologyTags, setOntologyTags] = useState('');

  function reset() {
    setStep(1); setMethod('upload'); setContent(''); setFileName(null); setFileError(null); setReading(false);
    setWebUrl(''); setWebMeta(null);
    setAnalysed(false); setConfidence({}); setAnalysis(null);
    setTitle(''); setContentType(CONTENT_TYPES[2].value); setBinding(CONTENT_TYPES[2].defaultBinding);
    setPublisher(''); setSourceUrl(''); setJurisdiction('England'); setEffectiveFrom(''); setEffectiveTo('');
    setReviewCycle('Annual'); setVersionLabel(''); setCitation('when_relevant'); setSensitivity('internal'); setPurposes(['answer']); setOntologyTags('');
  }

  function close(next: boolean) {
    onOpenChange(next);
    if (!next) setTimeout(reset, 200);
  }

  async function onPickFile(file: File | undefined) {
    if (!file) return;
    setFileError(null);
    if (!isTextFile(file.name) && !isBinaryFile(file.name)) {
      setFileError(`${file.name.split('.').pop()?.toUpperCase()} isn't supported. Upload a PDF, Word (.docx), .txt, .md, .html or .csv file, or paste the text.`);
      return;
    }
    setReading(true);
    try {
      const text = isBinaryFile(file.name) ? await extractDocumentText(file) : await readTextFile(file);
      if (!text.trim()) {
        setFileError('That file has no extractable text. A scanned PDF needs OCR — upload a text-accessible version.');
        return;
      }
      setContent(text);
      setFileName(file.name);
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ''));
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Could not read that file.');
    } finally {
      setReading(false);
    }
  }

  async function fetchPage() {
    const url = webUrl.trim();
    if (!/^https?:\/\//i.test(url)) { setFileError('Enter a full http(s):// URL.'); return; }
    setFileError(null);
    setReading(true);
    try {
      const page = await fetchWebpageSource(url);
      setContent(page.text);
      setFileName(page.title);
      if (!title.trim()) setTitle(page.title);
      if (!publisher.trim() && page.publisher) setPublisher(page.publisher);
      setSourceUrl(page.canonical_url || url);
      if (page.published_date) setEffectiveFrom(page.published_date);
      setWebMeta({ canonical_url: page.canonical_url, etag: page.etag, last_modified: page.last_modified, fetched_at: new Date().toISOString() });
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Could not fetch that page.');
    } finally {
      setReading(false);
    }
  }

  // Apply AI suggestions to any field the user hasn't already set. Every value
  // stays editable — this only pre-fills (PRD Step 3 / FR4/FR5).
  function applySuggestions(s: ClassificationSuggestions) {
    setAnalysis(s);
    if (s.title && !title.trim()) setTitle(s.title);
    if (s.document_type) {
      const match = CONTENT_TYPES.find((t) => t.dbType === s.document_type);
      if (match) { setContentType(match.value); setBinding(match.defaultBinding); }
    }
    if (s.binding_key && BINDING_OPTIONS.some((b) => b.value === s.binding_key)) setBinding(s.binding_key as BindingKey);
    if (s.publisher && !publisher.trim()) setPublisher(s.publisher);
    if (s.jurisdiction) setJurisdiction(s.jurisdiction);
    if (s.effective_from) setEffectiveFrom(s.effective_from);
    if (s.effective_to) setEffectiveTo(s.effective_to);
    if (s.version_label) setVersionLabel(s.version_label);
  }

  async function runAnalysis() {
    if (!content.trim()) return;
    const res = await classify.mutateAsync({
      title: title || undefined,
      filename: fileName || undefined,
      content,
      serviceAreas: serviceAreaId ? [{ id: serviceAreaId, name: serviceAreaName, domain: serviceAreaDomain }] : [],
    });
    setAnalysed(true);
    if (res.available) {
      setConfidence(res.confidence ?? {});
      applySuggestions(res.suggestions ?? {});
    }
  }

  async function goToGovernance() {
    setStep(2);
    if (!analysed && !classify.isPending) runAnalysis();
  }

  const selectedType = useMemo(() => CONTENT_TYPES.find((t) => t.value === contentType)!, [contentType]);
  const selectedBinding = useMemo(() => BINDING_OPTIONS.find((b) => b.value === binding)!, [binding]);

  function onChangeContentType(value: string) {
    setContentType(value);
    const t = CONTENT_TYPES.find((x) => x.value === value);
    if (t) setBinding(t.defaultBinding);
  }

  const togglePurpose = (v: string) =>
    setPurposes((p) => (p.includes(v) ? p.filter((x) => x !== v) : [...p, v]));

  const canProceed = content.trim().length > 0;
  const canSubmit = canProceed && title.trim().length > 0 && !create.isPending;

  async function handleSubmit() {
    if (!canSubmit) return;
    const tags = ontologyTags.split(',').map((s) => s.trim()).filter(Boolean);
    const sourceMethod: SourceMethod = method === 'paste' ? 'pasted_text' : method === 'webpage' ? 'webpage' : 'upload';
    try {
      await create.mutateAsync({
        serviceAreaId,
        title: title.trim(),
        documentType: selectedType.dbType,
        authorityLevel: selectedBinding.authority,
        bindingStatus: selectedBinding.binding,
        jurisdiction: jurisdiction.trim() || undefined,
        sourceUrl: sourceUrl.trim() || undefined,
        sourcePublisher: publisher.trim() || undefined,
        effectiveFrom: effectiveFrom || undefined,
        effectiveTo: effectiveTo || undefined,
        versionLabel: versionLabel.trim() || undefined,
        reviewCycle: reviewCycle.trim() || undefined,
        citationBehaviour: citation,
        ontologyMappings: tags,
        sourceMethod,
        metadata: {
          source_category: selectedType.value,
          binding_key: selectedBinding.value,
          binding_basis: selectedBinding.basis,
          information_classification: sensitivity,
          purposes,
          decision_use_allowed: purposes.some((p) => ['eligibility', 'priority', 'deadlines', 'procedure'].includes(p)),
          answer_use_allowed: purposes.includes('answer'),
          external_visibility: citation !== 'never' && sensitivity === 'public',
          // Retain the AI analysis for the source detail / impact views later.
          ai_analysis: analysis ?? undefined,
          ai_confidence: Object.keys(confidence).length ? confidence : undefined,
          webpage: webMeta ?? undefined,
        },
        content: content.trim(),
      });
      toast({ title: 'Source added', description: `Indexing “${title.trim()}” — status updates automatically.` });
      close(false);
    } catch (err) {
      toast({
        title: 'Could not add source',
        description: err instanceof Error ? err.message : 'Something went wrong.',
        variant: 'destructive',
      });
    }
  }

  return (
    <Sheet open={open} onOpenChange={close}>
      <SheetContent className="sm:max-w-lg w-full overflow-y-auto flex flex-col">
        <SheetHeader>
          <SheetTitle>Add a knowledge source</SheetTitle>
          <p className="text-xs text-muted-foreground">
            {serviceAreaName} · {step === 1 ? 'Step 1 — Source' : 'Step 2 — Govern & index'}
          </p>
        </SheetHeader>

        {step === 1 ? (
          <div className="space-y-5 mt-5 flex-1">
            {/* Method cards */}
            <div className="grid grid-cols-2 gap-2.5">
              <MethodCard icon={<Upload className="h-4 w-4" />} label="Upload document" hint="PDF · Word · .txt · .md · .html · .csv" active={method === 'upload'} onClick={() => setMethod('upload')} accent={accent} />
              <MethodCard icon={<ClipboardType className="h-4 w-4" />} label="Paste text" hint="Notes, scripts, interim policy" active={method === 'paste'} onClick={() => setMethod('paste')} accent={accent} />
              <MethodCard icon={<Globe className="h-4 w-4" />} label="Add webpage" hint="Import a single URL" active={method === 'webpage'} onClick={() => setMethod('webpage')} accent={accent} />
              <MethodCard icon={<RefreshCw className="h-4 w-4" />} label="Synchronise website" hint="Coming soon" disabled accent={accent} />
            </div>

            {method === 'upload' ? (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ALL_EXTS.join(',')}
                  className="hidden"
                  onChange={(e) => onPickFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={reading}
                  className="w-full rounded-ds-12 border border-dashed border-border/70 bg-white/60 hover:bg-white transition-colors py-8 flex flex-col items-center gap-2 text-center disabled:opacity-60"
                >
                  {reading ? (
                    <>
                      <Loader2 className="h-6 w-6 animate-spin" style={{ color: accent }} />
                      <span className="text-sm font-medium text-foreground">Extracting text…</span>
                    </>
                  ) : fileName ? (
                    <>
                      <FileText className="h-6 w-6" style={{ color: accent }} />
                      <span className="text-sm font-medium text-foreground">{fileName}</span>
                      <span className="text-[11px] text-muted-foreground">{content.length.toLocaleString()} characters extracted · click to replace</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-6 w-6 text-muted-foreground/60" />
                      <span className="text-sm font-medium text-foreground">Choose a file</span>
                      <span className="text-[11px] text-muted-foreground">PDF · Word · .txt · .md · .html · .csv</span>
                    </>
                  )}
                </button>
                {fileError && <p className="text-[11px] text-mt-critical mt-2">{fileError}</p>}
              </div>
            ) : method === 'webpage' ? (
              <div>
                <Label htmlFor="src-web">Page URL</Label>
                <div className="flex gap-2 mt-1.5">
                  <Input
                    id="src-web"
                    value={webUrl}
                    onChange={(e) => setWebUrl(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); fetchPage(); } }}
                    placeholder="https://www.gov.uk/guidance/…"
                  />
                  <Button type="button" variant="outline" onClick={fetchPage} disabled={reading || !webUrl.trim()}>
                    {reading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Fetch'}
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">Imports the readable text of a single authoritative page. For a whole section, website sync is coming next.</p>
                {content && (
                  <div className="mt-3 rounded-ds-8 border border-border/60 bg-white/60 p-3">
                    <p className="text-xs font-medium text-foreground truncate">{fileName}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{content.length.toLocaleString()} characters extracted</p>
                    <p className="text-[11px] text-muted-foreground mt-1.5 line-clamp-3">{content.slice(0, 240)}…</p>
                  </div>
                )}
                {fileError && <p className="text-[11px] text-mt-critical mt-2">{fileError}</p>}
              </div>
            ) : (
              <div>
                <Label htmlFor="src-paste">Source text</Label>
                <Textarea
                  id="src-paste"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Paste the policy note, script or guidance…"
                  className="mt-1.5 min-h-[220px] font-mono text-[12.5px] leading-relaxed"
                />
                <p className="text-[11px] text-muted-foreground mt-1">{content.length.toLocaleString()} characters</p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4 mt-5 flex-1">
            {/* AI analysis (Phase 1b). Suggestions pre-fill; every field stays editable. */}
            {(classify.isPending || analysed) && (
              <div className="rounded-ds-12 border border-mt-accent/25 bg-mt-accent/[0.04] p-3">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" style={{ color: accent }} />
                  <span className="text-xs font-semibold text-foreground">
                    {classify.isPending ? 'Analysing this source…' : analysis ? 'We analysed this source — review the details' : 'Automatic analysis unavailable'}
                  </span>
                  {classify.isPending && <Loader2 className="h-3 w-3 animate-spin ml-auto" style={{ color: accent }} />}
                </div>
                {!classify.isPending && analysis?.reason && (
                  <p className="text-[11px] text-muted-foreground mt-1.5">{analysis.reason}</p>
                )}
                {!classify.isPending && analysis?.key_obligations && analysis.key_obligations.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {analysis.key_obligations.slice(0, 4).map((o, i) => (
                      <li key={i} className="text-[11px] text-foreground flex gap-1.5"><span style={{ color: accent }}>•</span>{o}</li>
                    ))}
                  </ul>
                )}
                {!classify.isPending && !analysis && (
                  <p className="text-[11px] text-muted-foreground mt-1">Fill in the governance details below yourself.</p>
                )}
              </div>
            )}

            <div>
              <Label htmlFor="src-title">Title</Label>
              <Input id="src-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Awaab's Law statutory guidance" className="mt-1.5" />
            </div>

            <div className="grid grid-cols-1 gap-4">
              <Field label="Content type" badge={<ConfidenceBadge level={confidence.document_type} />}>
                <NativeSelect value={contentType} onChange={onChangeContentType}>
                  {CONTENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </NativeSelect>
              </Field>
              <Field label="How authoritative / binding" badge={<ConfidenceBadge level={confidence.binding_key} />}>
                <NativeSelect value={binding} onChange={(v) => setBinding(v as BindingKey)}>
                  {BINDING_OPTIONS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
                </NativeSelect>
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="src-pub" className="flex items-center gap-1.5">Publisher <ConfidenceBadge level={confidence.publisher} /></Label>
                <Input id="src-pub" value={publisher} onChange={(e) => setPublisher(e.target.value)} placeholder="e.g. MHCLG" className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="src-jur">Jurisdiction</Label>
                <Input id="src-jur" value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} placeholder="England" className="mt-1.5" />
              </div>
            </div>

            <div>
              <Label htmlFor="src-url">Source URL (optional)</Label>
              <Input id="src-url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…" className="mt-1.5" />
            </div>

            <div>
              <Label>What may Autonomy use this for?</Label>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {PURPOSES.map((p) => {
                  const on = purposes.includes(p.value);
                  return (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => togglePurpose(p.value)}
                      className={cn('text-[11px] font-medium rounded-full px-2.5 py-1 border transition-colors', on ? 'text-[#F8F8FF]' : 'text-muted-foreground border-border hover:bg-black/[0.03]')}
                      style={on ? { backgroundColor: accent, borderColor: accent } : undefined}
                    >
                      {on && <Check className="h-3 w-3 inline mr-1 -mt-px" />}{p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Sensitivity">
                <NativeSelect value={sensitivity} onChange={setSensitivity}>
                  {SENSITIVITIES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Review cycle">
                <Input value={reviewCycle} onChange={(e) => setReviewCycle(e.target.value)} placeholder="Annual" />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="src-from" className="flex items-center gap-1.5">Effective from <ConfidenceBadge level={confidence.effective_from} /></Label>
                <Input id="src-from" type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="src-to">Effective until</Label>
                <Input id="src-to" type="date" value={effectiveTo} onChange={(e) => setEffectiveTo(e.target.value)} className="mt-1.5" />
              </div>
            </div>

            <div>
              <Label htmlFor="src-ver">Version label (optional)</Label>
              <Input id="src-ver" value={versionLabel} onChange={(e) => setVersionLabel(e.target.value)} placeholder="e.g. 2023 edition" className="mt-1.5" />
            </div>

            <div>
              <Label>Citation behaviour</Label>
              <div className="space-y-1.5 mt-2">
                {CITATIONS.map((c) => {
                  const on = citation === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setCitation(c.value)}
                      className={cn('w-full text-left rounded-ds-8 border px-3 py-2 transition-colors', on ? 'bg-mt-accent/5' : 'border-border hover:bg-black/[0.02]')}
                      style={on ? { borderColor: accent } : undefined}
                    >
                      <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
                        {on && <Check className="h-3.5 w-3.5" style={{ color: accent }} />}{c.label}
                      </span>
                      <span className="text-[11px] text-muted-foreground block mt-0.5">{c.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label htmlFor="src-ont">Ontology tags (optional, comma-separated)</Label>
              <Input id="src-ont" value={ontologyTags} onChange={(e) => setOntologyTags(e.target.value)} placeholder="HazardCase, Property, Tenancy" className="mt-1.5" />
            </div>
          </div>
        )}

        <SheetFooter className="mt-6 flex-row gap-2 sm:justify-between">
          {step === 1 ? (
            <>
              <Button variant="ghost" onClick={() => close(false)}>Cancel</Button>
              <Button onClick={goToGovernance} disabled={!canProceed || reading} style={{ backgroundColor: accent }}>
                Next
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setStep(1)}>
                <X className="h-4 w-4 mr-1" /> Back
              </Button>
              <Button onClick={handleSubmit} disabled={!canSubmit} style={{ backgroundColor: accent }}>
                {create.isPending ? <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> Adding…</> : 'Add & index'}
              </Button>
            </>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

// ── Small presentational helpers ──────────────────────────────────────────────
function MethodCard({ icon, label, hint, active, disabled, onClick, accent }: {
  icon: React.ReactNode; label: string; hint: string; active?: boolean; disabled?: boolean; onClick?: () => void; accent: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'rounded-ds-12 border p-3 text-left transition-colors',
        disabled ? 'opacity-50 cursor-not-allowed border-border' : active ? 'bg-mt-accent/5' : 'border-border hover:bg-black/[0.02]',
      )}
      style={active && !disabled ? { borderColor: accent } : undefined}
    >
      <span className="flex items-center gap-2" style={{ color: active && !disabled ? accent : undefined }}>
        {icon}
        <span className="text-xs font-semibold text-foreground">{label}</span>
      </span>
      <span className="text-[11px] text-muted-foreground block mt-1">{hint}</span>
    </button>
  );
}

function Field({ label, badge, children }: { label: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <Label className="flex items-center gap-1.5">{label} {badge}</Label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function NativeSelect({ value, onChange, children }: { value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {children}
    </select>
  );
}
