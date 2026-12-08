import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { Smile } from "lucide-react";

export default function SentimentAnalysis() {
  usePageHeader("Sentiment Analysis", "Analyze customer sentiment across all touchpoints.");

  return (
    <div className="space-y-6">
      <SEO title="Sentiment Analysis" description="Analyze customer sentiment across all touchpoints." />
      <EmptyState icon={Smile} title="Sentiment Analysis Coming Soon" description="This section will analyze sentiment signals across conversations and content."></EmptyState>
    </div>
  )
}
