import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { PieChart } from "lucide-react";

export default function Segments() {
  usePageHeader("Segments", "Define and manage your customer segments.");

  return (
    <div className="space-y-6">
      <SEO title="Segments" description="Define and manage your customer segments." />
      <EmptyState icon={PieChart} title="Segments Coming Soon" description="This section will help you define ICPs, audiences, and segment rules for targeting."></EmptyState>
    </div>
  )
}
