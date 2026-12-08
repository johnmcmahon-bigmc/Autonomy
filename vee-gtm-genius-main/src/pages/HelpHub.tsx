import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { LifeBuoy } from "lucide-react";

export default function HelpHub() {
  usePageHeader("Help Hub", "Find help, documentation, and support resources.");

  return (
    <div className="space-y-6">
      <SEO title="Help Hub" description="Find help, documentation, and support resources." />
      <EmptyState icon={LifeBuoy} title="Help Hub Coming Soon" description="This section will centralize documentation, FAQs, and support resources."></EmptyState>
    </div>
  )
}
