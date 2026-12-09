import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { Library } from "lucide-react";

export default function OurHub() {
  usePageHeader("Our Hub", "Discover resources, updates, and community content.");

  return (
    <div className="space-y-6">
      <SEO title="Our Hub" description="Discover resources, updates, and community content." />
      <EmptyState icon={Library} title="Our Hub Coming Soon" description="This section will curate resources, updates, and community highlights for your team."></EmptyState>
    </div>
  )
}
