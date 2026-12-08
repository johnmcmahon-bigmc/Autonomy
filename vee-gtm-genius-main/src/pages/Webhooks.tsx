import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { Webhook } from "lucide-react";

export default function Webhooks() {
  usePageHeader("Webhooks", "Configure webhooks for real-time data synchronization.");

  return (
    <div className="space-y-6">
      <SEO title="Webhooks" description="Configure webhooks for real-time data synchronization." />
      <EmptyState icon={Webhook} title="Webhooks Coming Soon" description="This section will let you create, test, and monitor outbound webhook events."></EmptyState>
    </div>
  )
}
