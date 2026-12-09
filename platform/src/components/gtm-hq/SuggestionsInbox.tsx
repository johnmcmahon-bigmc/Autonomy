// ─────────────────────────────────────────────────────────────────────────────
// SuggestionsInbox — list of pending agent suggestions for a GTM HQ artefact.
//
// Renders rows from vee_suggestions with accept/dismiss actions. For
// positioning + messaging, the native suggestion tables are surfaced by
// their existing inbox UIs; this component covers everything else.
// ─────────────────────────────────────────────────────────────────────────────
import { Check, X, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useVeeSuggestions, useResolveVeeSuggestion } from '@/hooks/useVeeSuggestions';
import { VEE_OBJECTS, type VeeObjectKey } from '@/lib/veeObjects';
import { cn } from '@/lib/utils';

interface SuggestionsInboxProps {
  objectKey: VeeObjectKey;
  className?: string;
}

function previewValue(v: unknown): string {
  if (v == null) return '∅';
  if (typeof v === 'string') return v.length > 120 ? v.slice(0, 117) + '…' : v;
  try {
    const s = JSON.stringify(v);
    return s.length > 120 ? s.slice(0, 117) + '…' : s;
  } catch {
    return String(v);
  }
}

export function SuggestionsInbox({ objectKey, className }: SuggestionsInboxProps) {
  const spec = VEE_OBJECTS[objectKey];
  const { data: suggestions, isLoading } = useVeeSuggestions(objectKey);
  const resolve = useResolveVeeSuggestion();
  const pending = (suggestions ?? []).filter((s) => s.status === 'pending');

  if (isLoading) {
    return (
      <div className={cn('rounded-ds-16 border border-[#E6E5F3] bg-white p-6', className)}>
        <Loader2 className="w-4 h-4 animate-spin text-[#594CE8]" />
      </div>
    );
  }

  if (pending.length === 0) {
    return (
      <div className={cn('rounded-ds-16 border border-[#E6E5F3] bg-white p-6 text-center', className)}>
        <Sparkles className="w-5 h-5 text-[#C9C7E1] mx-auto mb-2" />
        <p className="text-sm text-[#918EB1]">
          No pending agent suggestions for this {spec.label}.
        </p>
        <p className="text-xs text-[#918EB1] mt-1">
          Hook an agent flow up to start filing suggestions automatically.
        </p>
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      <header className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-[#46446C]">
          Agent suggestions
        </h3>
        <span className="text-[11px] font-bold text-[#594CE8] bg-[#F5F3FF] rounded-full px-2 py-0.5">
          {pending.length} pending
        </span>
      </header>
      <ul className="space-y-2">
        {pending.map((s) => (
          <li
            key={s.id}
            className="rounded-ds-12 border border-[#E6E5F3] bg-white p-4 space-y-2"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-wider text-[#918EB1] font-bold">
                  {s.target_path ?? '(record-level patch)'}
                </p>
                <p className="text-sm text-[#46446C] mt-1 break-words">
                  <span className="text-[#918EB1] line-through mr-2">{previewValue(s.current_value)}</span>
                  <span className="font-medium">{previewValue(s.proposed_value)}</span>
                </p>
                {s.rationale && (
                  <p className="text-[12px] text-[#676597] mt-1.5 italic">{s.rationale}</p>
                )}
                <div className="flex items-center gap-2 text-[11px] text-[#918EB1] mt-2">
                  <span>{new Date(s.created_at).toLocaleString()}</span>
                  <span>·</span>
                  <span>{s.created_by}</span>
                  {typeof s.confidence === 'number' && (
                    <>
                      <span>·</span>
                      <span>{Math.round(s.confidence * 100)}% confident</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-1.5 shrink-0">
                <Button
                  size="sm"
                  className="h-7 bg-[#594CE8] hover:bg-[#4639C5] text-white px-2"
                  onClick={() => resolve.mutate({ id: s.id, status: 'accepted' })}
                  disabled={resolve.isPending}
                >
                  <Check className="w-3 h-3 mr-1" /> Accept
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 border-[#E6E5F3] text-[#676597] px-2"
                  onClick={() => resolve.mutate({ id: s.id, status: 'rejected' })}
                  disabled={resolve.isPending}
                >
                  <X className="w-3 h-3 mr-1" /> Dismiss
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
