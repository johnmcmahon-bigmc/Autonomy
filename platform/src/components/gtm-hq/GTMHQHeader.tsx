import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { GTMHQProductSwitcher } from './GTMHQProductSwitcher';

export function GTMHQHeader() {
  useCurrentProduct();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[40px] font-extrabold leading-tight tracking-tight text-foreground">GTM HQ</h1>
        <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
          Manage strategy, messaging, and launch readiness per product and service.
        </p>
      </div>

      <GTMHQProductSwitcher />
    </div>
  );
}
