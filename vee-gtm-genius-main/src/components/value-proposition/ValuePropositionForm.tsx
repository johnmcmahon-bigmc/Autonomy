import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { X, Plus, GripVertical, Wand2 } from '@/components/icons/ds';
import { Loader2, Frown, Smile, Package, Shield, TrendingUp } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { ValueProposition } from '@/hooks/useValueProposition';
import { generateFieldSuggestions } from '@/lib/aiAssist';

export type ValuePropositionFormData = {
  name: string;
  tagline: string;
  description: string;
  customer_pains: string[];
  customer_gains: string[];
  product_features: string[];
  pain_relievers: string[];
  gain_creators: string[];
};

interface ValuePropositionFormProps {
  valueProposition?: ValueProposition | null;
  onSave: (data: ValuePropositionFormData) => Promise<void> | void;
  onCancel: () => void;
}

const ARRAY_FIELDS = [
  { key: 'customer_pains',  label: 'Customer Pains',     description: 'What problems or challenges do they face?',     placeholder: 'e.g., Manual data entry',           badgeVariant: 'destructive' as const, icon: Frown,      suggestLabel: 'Suggest pains'     },
  { key: 'customer_gains',  label: 'Customer Gains',     description: 'What outcomes or benefits do they want?',       placeholder: 'e.g., Real-time insights',          badgeVariant: 'secondary' as const,   icon: Smile,      suggestLabel: 'Suggest gains'     },
  { key: 'product_features',label: 'Products & Services',description: 'What do you offer that helps?',                 placeholder: 'e.g., AI lead scoring',             badgeVariant: 'outline' as const,     icon: Package,    suggestLabel: 'Add offerings'     },
  { key: 'pain_relievers',  label: 'Pain Relievers',     description: 'How do you eliminate or reduce their pains?',   placeholder: 'e.g., Eliminates manual entry',     badgeVariant: 'outline' as const,     icon: Shield,     suggestLabel: 'Suggest relievers' },
  { key: 'gain_creators',   label: 'Gain Creators',      description: 'How do you create or amplify their gains?',     placeholder: 'e.g., 35% higher conversion',       badgeVariant: 'secondary' as const,   icon: TrendingUp, suggestLabel: 'Suggest creators'  },
] as const;

const EMPTY_FORM: ValuePropositionFormData = {
  name: '',
  tagline: '',
  description: '',
  customer_pains: [],
  customer_gains: [],
  product_features: [],
  pain_relievers: [],
  gain_creators: [],
};

export function ValuePropositionForm({ valueProposition, onSave, onCancel }: ValuePropositionFormProps) {
  const { toast } = useToast();
  const [formData, setFormData] = useState<ValuePropositionFormData>(EMPTY_FORM);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (valueProposition) {
      setFormData({
        name: valueProposition.name ?? '',
        tagline: valueProposition.tagline ?? '',
        description: valueProposition.description ?? '',
        customer_pains: valueProposition.customer_pains ?? [],
        customer_gains: valueProposition.customer_gains ?? [],
        product_features: valueProposition.product_features ?? [],
        pain_relievers: valueProposition.pain_relievers ?? [],
        gain_creators: valueProposition.gain_creators ?? [],
      });
    } else {
      setFormData(EMPTY_FORM);
    }
    setDrafts({});
  }, [valueProposition]);

  const updateField = <K extends keyof ValuePropositionFormData>(field: K, value: ValuePropositionFormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const addArrayItem = (field: keyof ValuePropositionFormData) => {
    const draft = (drafts[field] ?? '').trim();
    if (!draft) return;
    const current = formData[field] as string[];
    if (current.length >= 20) {
      toast({
        title: 'Limit reached',
        description: 'You can only add up to 20 items per category.',
        variant: 'destructive',
      });
      return;
    }
    if (draft.length > 200) {
      toast({
        title: 'Item too long',
        description: 'Each item must be less than 200 characters.',
        variant: 'destructive',
      });
      return;
    }
    updateField(field, [...current, draft] as ValuePropositionFormData[typeof field]);
    setDrafts((prev) => ({ ...prev, [field]: '' }));
  };

  const removeArrayItem = (field: keyof ValuePropositionFormData, index: number) => {
    const current = formData[field] as string[];
    updateField(field, current.filter((_, i) => i !== index) as ValuePropositionFormData[typeof field]);
  };

  const appendArrayItems = (field: keyof ValuePropositionFormData, items: string[]) => {
    const current = (formData[field] as string[]) ?? [];
    const merged = [...current];
    for (const raw of items) {
      const trimmed = raw.trim().slice(0, 200);
      if (trimmed && !merged.includes(trimmed) && merged.length < 20) {
        merged.push(trimmed);
      }
    }
    updateField(field, merged as ValuePropositionFormData[typeof field]);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formData.name.trim()) {
      toast({
        title: 'Name is required',
        description: 'Please give this value proposition a name.',
        variant: 'destructive',
      });
      return;
    }
    setSubmitting(true);
    try {
      await onSave(formData);
    } finally {
      setSubmitting(false);
    }
  };

  const generateFromICP = async () => {
    const fields = ['customer_pains', 'customer_gains', 'pain_relievers', 'gain_creators', 'product_features'] as const;
    const results = await Promise.all(
      fields.map((f) =>
        generateFieldSuggestions({ artefact: 'value_proposition', field: f }),
      ),
    );
    fields.forEach((f, i) => appendArrayItems(f, results[i]));
  };

  const rewriteStatement = async (style: 'concise' | 'punchy' | 'formal') => {
    const [next] = await generateFieldSuggestions({
      artefact: 'value_proposition',
      field: 'value_proposition_statement',
      style,
    });
    if (next) updateField('description', next);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PrimaryCTA onGenerate={generateFromICP} />
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="vp-name">Name *</Label>
          <Input
            id="vp-name"
            value={formData.name}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder="e.g., Enterprise AI GTM"
            required
          />
        </div>
        <div>
          <Label htmlFor="vp-tagline">Tagline</Label>
          <Input
            id="vp-tagline"
            value={formData.tagline}
            onChange={(e) => updateField('tagline', e.target.value)}
            placeholder="e.g., The AI-powered GTM platform"
          />
        </div>
      </div>

      {/* Value Proposition Statement — large highlighted textarea */}
      <div className="rounded-ds-12 border-2 border-corp-accent/40 bg-corp-violet-light/30 p-3 relative">
        <Label htmlFor="vp-description" className="text-sm font-semibold flex items-center gap-1">
          Value Proposition Statement
          <span aria-hidden="true" className="text-muted-foreground/60 text-xs">ⓘ</span>
        </Label>
        <Textarea
          id="vp-description"
          value={formData.description}
          onChange={(e) => updateField('description', e.target.value.slice(0, 500))}
          placeholder="For [target customer] who [problem], our [product] provides [benefit] that delivers [outcome]."
          rows={3}
          className="bg-transparent border-0 focus-visible:ring-0 px-0 resize-none mt-1"
        />
        <button
          type="button"
          aria-label="AI craft statement"
          onClick={() => rewriteStatement('concise')}
          className="absolute right-3 top-12 inline-flex h-9 w-9 items-center justify-center rounded-ds-8 bg-corp-accent text-[#F8F8FF] shadow-card hover:bg-corp-accent/90"
        >
          <Wand2 className="h-4 w-4" />
        </button>
        <div className="flex items-center justify-between mt-2">
          <button
            type="button"
            onClick={() => rewriteStatement('concise')}
            className="inline-flex items-center gap-1 text-xs text-corp-accent hover:underline"
          >
            Use AI to craft a compelling statement
          </button>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {formData.description.length}/500
          </span>
        </div>
        <RewriteMenu onRewrite={rewriteStatement} />
      </div>

      {ARRAY_FIELDS.map((field) => (
        <ArrayFieldRow
          key={field.key}
          field={field}
          items={formData[field.key] as string[]}
          draft={drafts[field.key] ?? ''}
          onChangeDraft={(v) => setDrafts((prev) => ({ ...prev, [field.key]: v }))}
          onAdd={() => addArrayItem(field.key)}
          onRemove={(index) => removeArrayItem(field.key, index)}
          onSuggest={async () => {
            const items = await generateFieldSuggestions({ artefact: 'value_proposition', field: field.key });
            appendArrayItems(field.key, items);
          }}
        />
      ))}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4">
        <div className="flex items-center gap-3">
          <Button type="button" variant="ghost" size="sm" className="gap-1 text-xs">
            <Package className="h-3 w-3" />
            View templates
          </Button>
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-[#53C59D]" />
            All changes saved
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting} className="gap-2">
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {submitting ? 'Saving…' : valueProposition ? 'Update Value Proposition' : 'Create Value Proposition'}
          </Button>
        </div>
      </div>
    </form>
  );
}

interface ArrayFieldRowProps {
  field: typeof ARRAY_FIELDS[number];
  items: string[];
  draft: string;
  onChangeDraft: (v: string) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
  onSuggest: () => Promise<void>;
}

function ArrayFieldRow({ field, items, draft, onChangeDraft, onAdd, onRemove, onSuggest }: ArrayFieldRowProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const Icon = field.icon;

  const handleSuggest = async () => {
    setBusy(true);
    try {
      await onSuggest();
      setOpen(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-ds-12 border border-border/40 bg-background/40">
      <div className="flex items-center gap-3 p-3">
        <GripVertical className="h-4 w-4 text-muted-foreground/40 shrink-0" />
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-8 bg-corp-violet-light">
          <Icon className="h-4 w-4 text-corp-accent" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold">{field.label}</p>
          <p className="text-xs text-muted-foreground truncate">{field.description}</p>
        </div>
        <Badge variant="outline" className="text-[10px] border-border/60 bg-background/60 font-normal shrink-0">
          {items.length} item{items.length === 1 ? '' : 's'}
        </Badge>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSuggest}
          disabled={busy}
          className="gap-1 shrink-0 border-corp-accent/30 text-corp-accent hover:bg-corp-violet-light"
        >
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
          {field.suggestLabel}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => setOpen((o) => !o)}
          className="h-8 w-8 shrink-0"
          aria-label={`Add ${field.label}`}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {open && (
        <div className="border-t border-border/40 p-3 space-y-2">
          <div className="flex gap-2">
            <Input
              value={draft}
              onChange={(e) => onChangeDraft(e.target.value)}
              placeholder={field.placeholder}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onAdd();
                }
              }}
              autoFocus
            />
            <Button type="button" variant="outline" size="sm" onClick={onAdd}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          {items.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {items.map((item, index) => (
                <Badge key={`${field.key}-${index}`} variant={field.badgeVariant} className="flex items-center gap-1">
                  {item}
                  <X className="h-3 w-3 cursor-pointer" onClick={() => onRemove(index)} />
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PrimaryCTA({ onGenerate }: { onGenerate: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const click = async () => {
    setBusy(true);
    try {
      await onGenerate();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center justify-between gap-3 rounded-ds-12 border border-border/40 bg-corp-violet-light/40 p-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold">Generate from ICP</p>
        <p className="text-[11px] text-muted-foreground">
          Vee fills pains, gains, relievers, gain creators and features from your ICP.
        </p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={click} disabled={busy} className="gap-2 shrink-0">
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : null}
        Generate from ICP
      </Button>
    </div>
  );
}

function RewriteMenu({ onRewrite }: { onRewrite: (style: 'concise' | 'punchy' | 'formal') => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const trigger = async (style: 'concise' | 'punchy' | 'formal') => {
    setBusy(true);
    try {
      await onRewrite(style);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-1">
      {(['concise', 'punchy', 'formal'] as const).map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => trigger(s)}
          disabled={busy}
          className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-corp-accent hover:bg-corp-violet-light disabled:opacity-50"
        >
          {busy ? '…' : s}
        </button>
      ))}
    </div>
  );
}
