import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useBillingActions } from '@/hooks/useBillingActions';

interface CancelPlanAreaProps {
  periodEndIso: string | null;
}

function formatPeriodEnd(iso: string | null): string {
  if (!iso) return 'the end of your current billing period';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function CancelPlanArea({ periodEndIso }: CancelPlanAreaProps) {
  const [open, setOpen] = useState(false);
  const { cancel } = useBillingActions();

  async function handleConfirm() {
    await cancel();
    setOpen(false);
  }

  return (
    <div className="flex items-start justify-between gap-4 rounded-[14px] border border-[#FBE4E2] bg-white/70 p-4">
      <div className="flex gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FBE4E2] text-[#A11E1E]">
          <ShieldAlert className="h-4 w-4" />
        </span>
        <div>
          <div className="text-sm font-semibold text-[#10141A]">Cancel plan</div>
          <div className="mt-0.5 text-xs leading-relaxed text-[#676597]">
            You'll keep full access until the end of your current billing period on{' '}
            <span className="font-medium text-[#10141A]">{formatPeriodEnd(periodEndIso)}</span>.
          </div>
        </div>
      </div>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <Button
          variant="outline"
          size="sm"
          className="border-[#A11E1E] text-[#A11E1E] hover:bg-[#FBE4E2] hover:text-[#A11E1E]"
          onClick={() => setOpen(true)}
        >
          Cancel plan
        </Button>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel your plan?</AlertDialogTitle>
            <AlertDialogDescription>
              We'll take you to the Stripe billing portal to confirm. You'll keep full access
              until {formatPeriodEnd(periodEndIso)}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep plan</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm}>Continue to Stripe</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
