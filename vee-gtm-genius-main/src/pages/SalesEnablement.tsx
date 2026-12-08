import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { BadgeCheck } from "lucide-react";

export default function SalesEnablement() {
  usePageHeader("Sales Enablement", "Empower your sales team with the right tools and content.");

  return (
    <div className="space-y-6">
      <SEO title="Sales Enablement" description="Empower your sales team with the right tools and content." />
      <EmptyState icon={BadgeCheck} title="Sales Enablement Coming Soon" description="This section will deliver enablement packs, STARs, and training for sales."></EmptyState>
    </div>
  )
}
