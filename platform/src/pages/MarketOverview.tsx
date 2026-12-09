import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { Globe2 } from "lucide-react";

export default function MarketOverview() {
  usePageHeader("Market Overview", "Comprehensive analysis of your target market landscape.");

  return (
    <div className="space-y-6">
      <SEO title="Market Overview" description="Comprehensive analysis of your target market landscape." />
      <EmptyState icon={Globe2} title="Market Overview Coming Soon" description="This section will surface market maps, trends, and segment dynamics."></EmptyState>
    </div>
  )
}
