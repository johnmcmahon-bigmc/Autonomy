import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { GraduationCap } from "lucide-react";

export default function Masterclasses() {
  usePageHeader("Masterclasses", "Learn from expert-led masterclasses and training content.");

  return (
    <div className="space-y-6">
      <SEO title="Masterclasses" description="Learn from expert-led masterclasses and training content." />
      <EmptyState icon={GraduationCap} title="Masterclasses Coming Soon" description="This section will provide expert-led content and hands-on training modules."></EmptyState>
    </div>
  )
}
