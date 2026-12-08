import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { Route } from "lucide-react";

export default function RoutesToMarket() {
  usePageHeader("Routes to Market", "Define your go-to-market channels and distribution strategies.");

  return (
    <div className="space-y-6">
      <SEO title="Routes to Market" description="Define your go-to-market channels and distribution strategies." />
      <EmptyState icon={Route} title="Routes to Market Coming Soon" description="This section will map and optimize your routes to market across channels."></EmptyState>
    </div>
  )
}
