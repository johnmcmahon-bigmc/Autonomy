import { useState } from 'react';
import { ChevronRight } from 'lucide-react';

import { PremiumIconTile } from '@/components/autonomy/ui/PremiumServiceComponents';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { AccessIcon } from '@/components/publicServices/ServiceActionIcons';
import { ServiceDesignReview } from '@/components/publicServices/ServiceDesignSections';
import type { AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import { MOBILE_SHEET_CLASSES } from '@/lib/serviceSetupLanguage';
import { cn } from '@/lib/utils';

interface Props {
  service: AutonomyServiceRow;
}

/**
 * Shortcut into the same access and experience review that Guided Setup owns.
 * Guided Setup remains the complete place to review service configuration;
 * this is a convenience entry point, not a parallel flow or data model.
 */
export function ServiceAccessAndInteractionsAction({ service }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
        <PremiumIconTile icon={<AccessIcon />} />
        <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">Who can use it</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent data-service-surface="builder" side="right" className={cn('w-full p-0 sm:max-w-[900px]', MOBILE_SHEET_CLASSES.shell)}>
          <SheetHeader className={cn('border-b border-mt-border bg-white px-5 py-5 text-left sm:px-7', MOBILE_SHEET_CLASSES.header)}>
            <p className="text-xs font-semibold uppercase tracking-wide text-mt-accent">{service.name}</p>
            <SheetTitle className="mt-1 text-2xl">Access and experience</SheetTitle>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-mt-ink-muted">
              Decide who can use this service, what they can see and do, when someone must be verified and which controls the experience should use.
            </p>
          </SheetHeader>

          <div className={cn('p-4 sm:p-7', MOBILE_SHEET_CLASSES.content)}>
            <ServiceDesignReview service={service} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
