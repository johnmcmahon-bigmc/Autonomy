import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { generateFieldSuggestions, type FieldAssistRequest } from '@/lib/aiAssist';
import { toast } from 'sonner';

// Compact sparkle button rendered next to an array-field label. Calls the
// feature-flagged aiAssist layer and appends suggestions to the field via the
// onApply callback. Loading state shows inline; errors surface as a toast.

interface FieldAssistButtonProps {
  request: FieldAssistRequest;
  onApply: (suggestions: string[]) => void;
  className?: string;
  /** Show as a primary "Generate from ICP" / "Use AI" CTA instead of compact icon. */
  variant?: 'compact' | 'primary';
  /** Override the default label text — only meaningful when variant='primary'. */
  label?: string;
}

export function FieldAssistButton({
  request,
  onApply,
  className,
  variant = 'compact',
  label,
}: FieldAssistButtonProps) {
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    setBusy(true);
    try {
      const suggestions = await generateFieldSuggestions(request);
      onApply(suggestions);
    } catch (err) {
      console.error('Field assist failed', err);
      toast.error('AI assist is unavailable — try again shortly.');
    } finally {
      setBusy(false);
    }
  };

  if (variant === 'primary') {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleClick}
        disabled={busy}
        className={cn('gap-2', className)}
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        {label ?? 'Use AI'}
      </Button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      aria-label={`AI suggest ${request.field}`}
      className={cn(
        'inline-flex h-6 w-6 items-center justify-center rounded-full text-corp-accent hover:bg-corp-violet-light disabled:opacity-50 transition-colors',
        className,
      )}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
    </button>
  );
}
