import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { CustomSparklesIcon } from '@/components/stars/canvas/icons/FlowIcons';

export default function MagicMakers() {
  usePageHeader("Magic Makers", "Connect with our community of GTM experts and thought leaders.");

  return (
    <div className="space-y-6">
      <SEO title="Magic Makers" description="Connect with our community of GTM experts and thought leaders." />
      <EmptyState icon={CustomSparklesIcon} title="Magic Makers Coming Soon" description="This section will showcase experts, sessions, and community contributions."></EmptyState>
    </div>
  )
}
