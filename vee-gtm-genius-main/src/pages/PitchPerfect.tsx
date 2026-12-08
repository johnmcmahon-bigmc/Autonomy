import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import { Megaphone } from "@/components/icons/ds";

export default function PitchPerfect() {
  usePageHeader("Pitch Perfect", "Craft compelling pitches and presentations.");

  return (
    <div className="space-y-6">
      <SEO title="Pitch Perfect" description="Craft compelling pitches and presentations." />
      <EmptyState icon={Megaphone} title="Pitch Perfect Coming Soon" description="This section will help you craft on-brand, persona-aware pitches and decks."></EmptyState>
    </div>
  )
}
