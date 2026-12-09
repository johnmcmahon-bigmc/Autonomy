import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { Map } from "lucide-react";

export default function RoadmapRecommendations() {
  usePageHeader("Roadmap Recommendations", "AI-powered insights for your product roadmap.");

  return (
    <div className="space-y-6">
      <SEO title="Roadmap Recommendations" description="AI-powered insights for your product roadmap." />
      <EmptyState icon={Map} title="Roadmap Recommendations Coming Soon" description="This section will recommend roadmap priorities based on signals and outcomes."></EmptyState>
    </div>
  )
}
