import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";

export default function TrendingTopics() {
  usePageHeader("Trending Topics", "Stay ahead of market trends and emerging topics.");

  return (
    <div className="space-y-6">
      <SEO title="Trending Topics" description="Stay ahead of market trends and emerging topics." />
      <EmptyState icon={VeeTrendingUp} title="Trending Topics Coming Soon" description="This section will track emerging topics relevant to your ICPs and markets."></EmptyState>
    </div>
  )
}
