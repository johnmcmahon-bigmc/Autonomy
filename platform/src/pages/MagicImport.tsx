import SEO from "@/components/SEO";
import EmptyState from "@/components/ui/empty-state";
import { SettingsPageHeader } from "@/components/ui/settings-page-header";
import { Wand2 } from "@/components/icons/ds";

export default function MagicImport() {
  return (
    <div className="space-y-6">
      <SEO title="Magic Import" description="Import data from various sources with AI assistance." />
      <SettingsPageHeader
        title="Magic Import"
        subtitle="Bulk-import existing strategy docs, playbooks, and tool configs so Vee can pick up the threads without manual re-entry."
      />
      <EmptyState
        icon={Wand2}
        title="Magic Import Coming Soon"
        description="This section will ingest data from docs and tools, mapping into Vee automatically."
      />
    </div>
  );
}
