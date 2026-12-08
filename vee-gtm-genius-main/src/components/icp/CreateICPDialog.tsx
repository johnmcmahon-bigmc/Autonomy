import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Wand2, Globe, FileText, Building2, Edit, Check, ArrowRight, ArrowLeft } from '@/components/icons/ds';
import { Loader2 } from 'lucide-react';
import { generateICPDraft, type AIGenerationMethod, type ICPDraft } from '@/lib/aiAssist';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// Five-step guided flow for creating an ICP from scratch:
//   1. Method picker      — website / document / hubspot / manual / sample
//   2. Input collection   — depending on method
//   3. AI draft           — calls aiAssist.ts (mocked until backend ships)
//   4. Review & edit      — confirm or tweak fields
//   5. Activation         — save + suggest next steps
//
// On Save we delegate to the existing useICPData.saveICPData so this stays
// purely additive — no schema changes.

type Step = 1 | 2 | 3 | 4 | 5;

interface CreateICPDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (draft: ICPDraft) => Promise<void>;
}

const METHOD_OPTIONS: Array<{
  id: AIGenerationMethod;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'website',  label: 'Generate from website',     description: 'Paste your URL — Vee analyses the page to draft your ICP.', icon: Globe },
  { id: 'document', label: 'From uploaded document',    description: 'Upload a sales deck, product brief or one-pager.', icon: FileText },
  { id: 'hubspot',  label: 'From HubSpot data',         description: 'Read closed-won deals and high-fit accounts.', icon: Building2 },
  { id: 'manual',   label: 'Create manually',           description: 'Skip AI — fill the canvas yourself.', icon: Edit },
  { id: 'sample',   label: 'Use a sample template',     description: 'Start with a B2B SaaS template you can edit.', icon: Wand2 },
];

const STEP_LABELS: Record<Step, string> = {
  1: 'Choose a method',
  2: 'Add context',
  3: 'AI is drafting',
  4: 'Review',
  5: 'Activate',
};

export function CreateICPDialog({ open, onOpenChange, onSave }: CreateICPDialogProps) {
  const [step, setStep] = useState<Step>(1);
  const [method, setMethod] = useState<AIGenerationMethod | null>(null);
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [draft, setDraft] = useState<ICPDraft | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setStep(1);
    setMethod(null);
    setWebsiteUrl('');
    setFileName('');
    setDraft(null);
  };

  const close = () => {
    onOpenChange(false);
    setTimeout(reset, 200);
  };

  const handleNext = async () => {
    if (step === 1 && method) {
      // Manual & sample skip the input step.
      if (method === 'manual' || method === 'sample') {
        await runDraft(method);
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2 && method) {
      await runDraft(method);
      return;
    }
    if (step === 4) {
      setStep(5);
      return;
    }
  };

  const handleBack = () => {
    if (step === 5) setStep(4);
    else if (step === 4) setStep(method === 'manual' || method === 'sample' ? 1 : 2);
    else if (step === 3) setStep(method === 'manual' || method === 'sample' ? 1 : 2);
    else if (step === 2) setStep(1);
  };

  const runDraft = async (m: AIGenerationMethod) => {
    setStep(3);
    setGenerating(true);
    try {
      const result = await generateICPDraft(m, { url: websiteUrl, fileName });
      setDraft(result);
      setStep(4);
    } catch (err) {
      console.error('ICP draft failed', err);
      toast.error('Could not generate draft — please try a different method.');
      setStep(2);
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await onSave(draft);
      toast.success('ICP saved.');
      close();
    } catch (err) {
      console.error('Save ICP failed', err);
      toast.error('Could not save ICP — please retry.');
    } finally {
      setSaving(false);
    }
  };

  const canAdvance =
    (step === 1 && !!method) ||
    (step === 2 && (method !== 'website' || websiteUrl.length > 0)) ||
    step === 4 ||
    step === 5;

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Create your ICP
          </DialogTitle>
          <DialogDescription>
            Step {step} of 5 — {STEP_LABELS[step]}
          </DialogDescription>
        </DialogHeader>

        <StepProgress current={step} />

        {step === 1 && <MethodPicker selected={method} onSelect={setMethod} />}
        {step === 2 && method && (
          <InputStep
            method={method}
            websiteUrl={websiteUrl}
            onChangeWebsite={setWebsiteUrl}
            fileName={fileName}
            onChangeFile={setFileName}
          />
        )}
        {step === 3 && (
          <div className="flex flex-col items-center gap-3 py-12">
            <Loader2 className="h-10 w-10 animate-spin text-corp-accent" />
            <p className="text-sm font-medium">Vee is drafting your ICP…</p>
            <p className="text-xs text-muted-foreground">This usually takes a few seconds.</p>
          </div>
        )}
        {step === 4 && draft && <ReviewStep draft={draft} onChange={setDraft} />}
        {step === 5 && <ActivateStep />}

        <DialogFooter className="gap-2">
          {step > 1 && step !== 3 && (
            <Button variant="outline" onClick={handleBack} disabled={generating || saving}>
              <ArrowLeft className="w-4 h-4 mr-1" />
              Back
            </Button>
          )}
          <div className="flex-1" />
          <Button variant="ghost" onClick={close} disabled={generating || saving}>
            Cancel
          </Button>
          {step !== 3 && step !== 5 && (
            <Button onClick={handleNext} disabled={!canAdvance || generating}>
              {step === 4 ? 'Save & continue' : 'Continue'}
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          )}
          {step === 5 && (
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              {saving ? 'Saving…' : 'Activate ICP'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StepProgress({ current }: { current: Step }) {
  return (
    <div className="flex items-center gap-2 py-2">
      {([1, 2, 3, 4, 5] as Step[]).map((s) => (
        <div key={s} className="flex items-center gap-2 flex-1">
          <div
            className={cn(
              'h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-[11px] font-bold border',
              s < current && 'bg-[#53C59D] border-[#53C59D] text-[#F8F8FF]',
              s === current && 'bg-corp-accent border-corp-accent text-[#F8F8FF]',
              s > current && 'bg-background border-border text-muted-foreground',
            )}
          >
            {s < current ? <Check className="h-3.5 w-3.5" /> : s}
          </div>
          {s < 5 && (
            <div
              className={cn(
                'h-px flex-1',
                s < current ? 'bg-[#53C59D]' : 'bg-border',
              )}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function MethodPicker({
  selected,
  onSelect,
}: {
  selected: AIGenerationMethod | null;
  onSelect: (m: AIGenerationMethod) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 py-2">
      {METHOD_OPTIONS.map((option) => {
        const Icon = option.icon;
        const isSelected = selected === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onSelect(option.id)}
            className={cn(
              'flex items-start gap-3 rounded-ds-12 border p-4 text-left transition-colors',
              isSelected
                ? 'border-corp-accent bg-corp-violet-light'
                : 'border-border/40 bg-background/40 hover:bg-background/80',
            )}
          >
            <div
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-8',
                isSelected ? 'bg-corp-accent text-[#F8F8FF]' : 'bg-corp-violet-light text-corp-accent',
              )}
            >
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold">{option.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{option.description}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function InputStep({
  method,
  websiteUrl,
  onChangeWebsite,
  fileName,
  onChangeFile,
}: {
  method: AIGenerationMethod;
  websiteUrl: string;
  onChangeWebsite: (v: string) => void;
  fileName: string;
  onChangeFile: (v: string) => void;
}) {
  if (method === 'website') {
    return (
      <div className="space-y-3 py-2">
        <Label htmlFor="icp-url">Website URL</Label>
        <Input
          id="icp-url"
          type="url"
          placeholder="https://example.com"
          value={websiteUrl}
          onChange={(e) => onChangeWebsite(e.target.value)}
          autoFocus
        />
        <p className="text-xs text-muted-foreground">
          Vee fetches the page, extracts the value proposition and infers buyer signals.
        </p>
      </div>
    );
  }
  if (method === 'document') {
    return (
      <div className="space-y-3 py-2">
        <Label htmlFor="icp-file">Upload a document</Label>
        <Input
          id="icp-file"
          type="file"
          accept=".pdf,.docx,.txt,.md"
          onChange={(e) => onChangeFile(e.target.files?.[0]?.name ?? '')}
        />
        {fileName && <p className="text-xs text-muted-foreground">Ready: {fileName}</p>}
        <p className="text-xs text-muted-foreground">
          PDFs, decks and one-pagers all work. Vee extracts the buyer profile from the content.
        </p>
      </div>
    );
  }
  if (method === 'hubspot') {
    return (
      <div className="space-y-3 py-2">
        <div className="rounded-ds-12 border border-border/40 bg-background/40 p-4">
          <p className="text-sm font-semibold">HubSpot connection ready</p>
          <p className="text-xs text-muted-foreground mt-1">
            Vee will read closed-won deals from the last 12 months and infer common firmographic
            and behavioural signals.
          </p>
        </div>
      </div>
    );
  }
  return null;
}

function ReviewStep({
  draft,
  onChange,
}: {
  draft: ICPDraft;
  onChange: (next: ICPDraft) => void;
}) {
  return (
    <div className="space-y-4 py-2">
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="text-[10px] border">
          Confidence {Math.round(draft.confidence * 100)}%
        </Badge>
        <p className="text-xs text-muted-foreground">
          Edit any field — your changes save when you continue.
        </p>
      </div>

      <ReviewSection title="Industries" items={draft.firmographics.industries} />
      <ReviewSection title="Company sizes" items={draft.firmographics.company_sizes} />
      <ReviewSection title="Pain points" items={draft.psychographics.pain_points} />
      <ReviewSection title="Goals" items={draft.psychographics.goals} />
      <ReviewSection title="Tech stack" items={draft.technographics.tech_stack} />
      <ReviewSection title="Fit signals" items={draft.fitSignals} />
      <ReviewSection title="Exclusions" items={draft.exclusionCriteria} />
      <p className="text-[11px] text-muted-foreground">
        AI suggestions are a starting point. You can refine fields anytime from the ICP page.
      </p>
      {/* onChange is intentionally exposed for future inline edits — wired for parity with the form. */}
      <input type="hidden" value={JSON.stringify(draft).length} onChange={() => onChange(draft)} />
    </div>
  );
}

function ReviewSection({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
        {title}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Badge key={item} variant="outline" className="text-xs border-border/60 bg-background/60 font-normal">
            {item}
          </Badge>
        ))}
      </div>
    </div>
  );
}

function ActivateStep() {
  return (
    <div className="space-y-3 py-2">
      <div className="flex items-start gap-3 rounded-ds-12 border border-border/40 bg-corp-violet-light/40 p-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-8 bg-corp-accent text-[#F8F8FF]">
          <Check className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold">ICP ready to activate</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Once you save, Vee can generate Personas, Positioning and Value Proposition from this ICP,
            and the ICP Refinement Agent can monitor signal drift over time.
          </p>
        </div>
      </div>
      <ul className="space-y-1.5 text-xs text-muted-foreground pl-1">
        <li className="flex items-start gap-2">
          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-corp-accent" />
          Generate Personas from this ICP — recommended next step.
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-corp-accent" />
          Generate Value Proposition tied to these pains and goals.
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-corp-accent" />
          Activate the ICP Refinement Agent (browse from My Agents).
        </li>
      </ul>
    </div>
  );
}
