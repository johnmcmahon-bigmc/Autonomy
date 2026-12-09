import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { FileText } from "@/components/icons/ds";

export default function BusinessCases() {
  usePageHeader("Business Cases", "Build compelling business cases for your strategic initiatives.");

  return (
    <div className="space-y-6">
      <SEO title="Business Cases" description="Build compelling business cases for your strategic initiatives." />
      <EmptyState icon={FileText} title="Business Cases Coming Soon" description="This section will help you build compelling business cases for your strategic initiatives." />
    </div>
  )
}
