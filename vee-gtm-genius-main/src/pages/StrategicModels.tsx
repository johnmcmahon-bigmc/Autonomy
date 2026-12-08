import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { Building } from "@/components/icons/ds";

export default function StrategicModels() {
  usePageHeader("Strategic Models", "Strategic frameworks and business models to guide your GTM strategy.");

  return (
    <div className="space-y-6">
      <SEO title="Strategic Models" description="Strategic frameworks and business models to guide your GTM strategy." />
      <EmptyState icon={Building} title="Strategic Models Coming Soon" description="This section will contain strategic frameworks and business models to guide your go-to-market strategy." />
    </div>
  )
}
