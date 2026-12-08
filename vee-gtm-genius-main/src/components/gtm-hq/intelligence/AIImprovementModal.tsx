import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Wand2, RefreshCw, Target, Lightbulb, AlertTriangle, MessageSquare, Trophy, Brain } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

export type AIImprovementAction =
  | 'regenerate'
  | 'sharper'
  | 'executive'
  | 'technical'
  | 'concise'
  | 'formal'
  | 'proof'
  | 'urgency'
  | 'displacement'
  | 'channel-variants'
  | 'validate-icp'
  | 'validate-personas';

const ACTIONS: Array<{
  key: AIImprovementAction;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'core' | 'tone' | 'proof' | 'validate';
}> = [
  { key: 'regenerate', label: 'Regenerate from sources', description: 'Pull fresh evidence and rebuild.', icon: RefreshCw, group: 'core' },
  { key: 'sharper', label: 'Make sharper', description: 'Cut filler, tighten claims.', icon: Target, group: 'core' },
  { key: 'concise', label: 'More concise', description: 'Shorter, punchier copy.', icon: Target, group: 'core' },
  { key: 'executive', label: 'More executive', description: 'CRO/CEO-ready framing.', icon: Brain, group: 'tone' },
  { key: 'technical', label: 'More technical', description: 'Architecture-friendly detail.', icon: Wand2, group: 'tone' },
  { key: 'formal', label: 'More formal', description: 'Tone down vernacular.', icon: MessageSquare, group: 'tone' },
  { key: 'proof', label: 'Add proof', description: 'Pull in customer + analyst evidence.', icon: Trophy, group: 'proof' },
  { key: 'urgency', label: 'Add urgency', description: 'Surface why-now triggers.', icon: AlertTriangle, group: 'proof' },
  { key: 'displacement', label: 'Add competitor displacement', description: 'Reframe vs the alternative.', icon: Target, group: 'proof' },
  { key: 'channel-variants', label: 'Generate channel variants', description: 'Email + LinkedIn + deck copies.', icon: MessageSquare, group: 'proof' },
  { key: 'validate-icp', label: 'Validate against ICP', description: 'Score fit to your ICP signals.', icon: Lightbulb, group: 'validate' },
  { key: 'validate-personas', label: 'Validate against personas', description: 'Map to active buyer roles.', icon: Lightbulb, group: 'validate' },
];

const GROUP_TITLES: Record<'core' | 'tone' | 'proof' | 'validate', string> = {
  core: 'Refine',
  tone: 'Tone',
  proof: 'Proof & punch',
  validate: 'Validation',
};

export interface AIImprovementModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  artefactName?: string;
  /** Subset of actions to expose. Defaults to all. */
  allowed?: AIImprovementAction[];
  onRun: (action: AIImprovementAction, prompt: string) => void;
  loading?: boolean;
}

export function AIImprovementModal({
  open,
  onOpenChange,
  title = 'Improve with AI',
  artefactName,
  allowed,
  onRun,
  loading,
}: AIImprovementModalProps) {
  const [selected, setSelected] = useState<AIImprovementAction | null>(null);
  const [prompt, setPrompt] = useState('');

  const filteredActions = allowed ? ACTIONS.filter((a) => allowed.includes(a.key)) : ACTIONS;
  const grouped = filteredActions.reduce<Record<string, typeof ACTIONS>>((acc, a) => {
    if (!acc[a.group]) acc[a.group] = [];
    acc[a.group].push(a);
    return acc;
  }, {});

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {title}
          </DialogTitle>
          <DialogDescription>
            Refine {artefactName ?? 'this artefact'} without rewriting it yourself. Vee re-runs against fresh evidence.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {(['core', 'tone', 'proof', 'validate'] as const).map((group) =>
            grouped[group]?.length ? (
              <section key={group} className="space-y-2">
                <h4 className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">
                  {GROUP_TITLES[group]}
                </h4>
                <div className="grid sm:grid-cols-2 gap-2">
                  {grouped[group].map((action) => {
                    const Icon = action.icon;
                    const active = selected === action.key;
                    return (
                      <button
                        key={action.key}
                        onClick={() => setSelected(action.key)}
                        className={cn(
                          'flex items-start gap-2.5 rounded-ds-12 border p-3 text-left transition-all',
                          active
                            ? 'border-[#594CE8] bg-[#594CE8]/8 ring-1 ring-[#594CE8]'
                            : 'border-border bg-card hover:bg-corp-violet-white2 dark:hover:bg-corp-violet-black',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-7 w-7 shrink-0 items-center justify-center rounded-ds-8',
                            active ? 'bg-[#594CE8] text-[#F8F8FF]' : 'bg-corp-violet-light text-[#594CE8]',
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-[600] text-foreground">{action.label}</p>
                          <p className="text-[11px] text-corp-violet-dark3 mt-0.5">{action.description}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : null,
          )}

          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">
              Optional guidance
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. 'Lead with security to win the CISO conversation' — keeps the regeneration scoped."
              rows={3}
              className="w-full rounded-ds-8 border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancel
            </Button>
            <Button
              onClick={() => selected && onRun(selected, prompt)}
              disabled={!selected || loading}
            >
              {loading ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Running…
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4 mr-2" />
                  Run improvement
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
