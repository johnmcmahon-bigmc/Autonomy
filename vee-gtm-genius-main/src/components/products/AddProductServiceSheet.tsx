import { useEffect, useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useProductMutations } from '@/hooks/useProductMutations';
import type { ProductItemType, ProductSummary } from '@/hooks/useProducts';
import { AddItemStepIndicator } from './AddItemStepIndicator';
import { ProductTypeRadioCards } from './ProductTypeRadioCards';
import { ProductDetailsForm, type ProductDetailsValue, PRODUCT_DETAILS_LIMIT } from './ProductDetailsForm';
import { Loader2 } from 'lucide-react';

const STEPS = [{ label: 'What are you adding?' }, { label: 'Item details' }];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided, sheet opens in edit mode and skips step 1. */
  editing?: ProductSummary | null;
  /** Team the new product/service should be created in. */
  defaultTeamId: string | null;
  onSuccess?: (productId: string) => void;
}

const emptyDetails: ProductDetailsValue = {
  name: '',
  category: null,
  description: '',
  owner_id: null,
  gtm_hq_enabled: true,
};

export function AddProductServiceSheet({
  open,
  onOpenChange,
  editing,
  defaultTeamId,
  onSuccess,
}: Props) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { create, update } = useProductMutations();
  const isEdit = !!editing;

  const [type, setType] = useState<ProductItemType>(editing?.type ?? 'product');
  const [step, setStep] = useState<1 | 2>(isEdit ? 2 : 1);
  const [details, setDetails] = useState<ProductDetailsValue>(emptyDetails);
  const [submitting, setSubmitting] = useState(false);

  // Reset state whenever the sheet opens.
  useEffect(() => {
    if (!open) return;
    if (editing) {
      setType(editing.type);
      setStep(2);
      setDetails({
        name: editing.name,
        category: editing.category,
        description: editing.description ?? '',
        owner_id: editing.owner_id ?? null,
        gtm_hq_enabled: editing.gtm_hq_enabled,
      });
    } else {
      setType('product');
      setStep(1);
      setDetails({ ...emptyDetails, owner_id: user?.id ?? null });
    }
  }, [open, editing, user?.id]);

  const canSubmit =
    details.name.trim().length > 0 && details.description.length <= PRODUCT_DETAILS_LIMIT;

  async function handleSubmit() {
    if (!canSubmit) return;
    if (!isEdit && !defaultTeamId) {
      toast({
        title: 'No team available',
        description: 'You need to belong to a team before adding items.',
        variant: 'destructive',
      });
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: details.name.trim(),
        description: details.description.trim() || null,
        type,
        category: details.category,
        owner_id: details.owner_id,
        gtm_hq_enabled: details.gtm_hq_enabled,
      };
      let saved;
      if (isEdit && editing) {
        saved = await update(editing.id, payload);
      } else {
        saved = await create({
          ...payload,
          team_id: defaultTeamId!,
          status: 'active',
        });
      }
      toast({
        title: isEdit ? 'Updated' : `${type === 'service' ? 'Service' : 'Product'} created`,
        description: payload.name,
      });
      onOpenChange(false);
      onSuccess?.(saved.id);
    } catch (err) {
      console.error(err);
      toast({
        title: 'Error',
        description: `Failed to ${isEdit ? 'update' : 'create'} ${type}`,
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const title = isEdit
    ? `Edit ${editing?.type === 'service' ? 'service' : 'product'}`
    : 'Add Product or Service';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[480px] flex flex-col gap-6 overflow-y-auto"
      >
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {!isEdit && (
            <SheetDescription>
              Create a new product or service to scope its GTM strategy.
            </SheetDescription>
          )}
        </SheetHeader>

        {!isEdit && <AddItemStepIndicator steps={STEPS} current={step} />}

        <div className="flex-1 min-h-0">
          {step === 1 && !isEdit ? (
            <div className="space-y-3">
              <div>
                <h3 className="text-[15px] font-semibold text-foreground">What are you adding?</h3>
                <p className="text-[12px] text-muted-foreground mt-1">
                  Choose the type of item you want to create.
                </p>
              </div>
              <ProductTypeRadioCards value={type} onChange={setType} />
            </div>
          ) : (
            <ProductDetailsForm
              type={type}
              value={details}
              onChange={setDetails}
            />
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border pt-4 mt-auto">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          {step === 1 && !isEdit ? (
            <Button onClick={() => setStep(2)}>Continue</Button>
          ) : (
            <div className="flex items-center gap-2">
              {!isEdit && (
                <Button variant="outline" onClick={() => setStep(1)} disabled={submitting}>
                  Back
                </Button>
              )}
              <Button onClick={handleSubmit} disabled={!canSubmit || submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                {isEdit ? 'Save changes' : `Create ${type}`}
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
