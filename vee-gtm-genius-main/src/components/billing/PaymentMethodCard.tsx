import { CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useBillingActions } from '@/hooks/useBillingActions';
import type { PaymentMethod } from '@/lib/billing/types';

interface PaymentMethodCardProps {
  paymentMethod: PaymentMethod | null;
}

function brandLabel(brand: string): string {
  const lower = brand.toLowerCase();
  if (lower === 'visa') return 'VISA';
  if (lower === 'mastercard' || lower === 'mc') return 'MASTERCARD';
  if (lower === 'amex' || lower === 'american_express') return 'AMEX';
  return brand.toUpperCase();
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function PaymentMethodCard({ paymentMethod }: PaymentMethodCardProps) {
  const { openPortal } = useBillingActions();

  return (
    <Card className="flex h-full flex-col gap-5 p-5">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F3FF] text-[#594CE8]">
          <CreditCard className="h-3.5 w-3.5" />
        </span>
        <h3 className="text-sm font-semibold text-[#10141A]">Payment method</h3>
      </div>

      <div className="flex-1">
        {paymentMethod ? (
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-14 items-center justify-center rounded-md bg-[#1A1F71] text-[10px] font-bold tracking-wide text-white">
              {brandLabel(paymentMethod.brand)}
            </div>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-medium text-[#10141A]">
                {brandLabel(paymentMethod.brand)} •••• {paymentMethod.last4}
              </div>
              <div className="text-xs text-[#676597]">
                Expires {pad2(paymentMethod.expMonth)} / {paymentMethod.expYear}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-sm text-[#676597]">No payment method on file.</div>
        )}
      </div>

      <Button
        variant="outline"
        size="sm"
        className="w-full"
        onClick={() => openPortal('payment_method')}
      >
        {paymentMethod ? 'Update' : 'Add payment method'}
      </Button>
    </Card>
  );
}
