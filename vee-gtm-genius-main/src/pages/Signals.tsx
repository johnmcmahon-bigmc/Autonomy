import { VeeActivity } from '@/components/icons/VeeIcons';
import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";

export default function Signals() {
  usePageHeader("Signals", "Monitor key signals from Sales, CS, PMM, and Strategy teams.");

  return (
    <div className="space-y-6">
      <SEO title="Signals" description="Monitor key signals from Sales, CS, PMM, and Strategy teams." />
      <EmptyState icon={VeeActivity} title="Signals Coming Soon" description="This section will aggregate GTM signals to inform strategy and execution."></EmptyState>
    </div>
  )
}
