import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { MessageSquare } from "@/components/icons/ds";

export default function FeedbackIdeas() {
  usePageHeader("Feedback & Ideas", "Collect and analyze customer feedback and feature ideas.");

  return (
    <div className="space-y-6">
      <SEO title="Feedback & Ideas" description="Collect and analyze customer feedback and feature ideas." />
      <EmptyState icon={MessageSquare} title="Feedback & Ideas Coming Soon" description="This section will gather feedback, organize ideas, and surface themes."></EmptyState>
    </div>
  )
}
