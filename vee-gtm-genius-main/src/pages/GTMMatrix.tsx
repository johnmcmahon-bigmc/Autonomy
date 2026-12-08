import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { Grid3X3 } from "lucide-react";

export default function GTMMatrix() {
  usePageHeader("GTM Matrix®", "Strategic framework for your go-to-market execution.");

  return (
    <div className="space-y-6">
      <SEO title="GTM Matrix®" description="Strategic framework for your go-to-market execution." />
      <EmptyState icon={Grid3X3} title="GTM Matrix® Coming Soon" description="This section will guide your GTM structure across products, segments, and motions."></EmptyState>
    </div>
  )
}
