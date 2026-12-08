// ─────────────────────────────────────────────────────────────────────
// PowerPoint template detail page.
//
// One template at a time. Three sections:
//
//   1. Overview card  — name, version, profile status, capability summary
//   2. Layout grid    — thumbnail + archetype + confidence per layout
//   3. Layout detail  — opens a side sheet with editable classification +
//                       read-only placeholder constraints + fit scores +
//                       exclude toggle. Saves via the human-override RPC.
//
// The page reads from `usePptxTemplates()` (already cached) so opening it
// from the list view is instant. The profile is fetched separately via
// `usePptxProfile`; if the profile is still pending the page renders a
// gentle "profiling…" state so users aren't blocked.
// ─────────────────────────────────────────────────────────────────────

import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { LiquidGlassCard } from "@/components/ui/liquid-glass-card";
import { SettingsPageHeader } from "@/components/ui/settings-page-header";
import { ArrowLeft } from "@/components/icons/ds";
import { Loader2, Presentation, AlertTriangle, CheckCircle2 } from "lucide-react";

import { LayoutDetailPanel, type LayoutDetailLayout } from "@/components/pptx/LayoutDetailPanel";
import { LayoutThumbnail } from "@/components/pptx/LayoutThumbnail";
import { usePptxTemplates } from "@/hooks/usePptxTemplates";
import { usePptxProfile } from "@/hooks/usePptxProfiles";
import { usePptxLayoutClassifications } from "@/hooks/usePptxLayoutClassifications";

interface ProfileLayout extends LayoutDetailLayout {}

interface DeckTypeGap {
  deck_type: string;
  missing: string[];
  fit_score: number;
}

export default function PptxTemplateDetail() {
  const { templateId } = useParams<{ templateId: string }>();
  const { data: templates, isLoading } = usePptxTemplates();
  const template = useMemo(
    () => templates?.find((t) => t.id === templateId) ?? null,
    [templates, templateId],
  );
  const latestVersion = template?.versions[0];
  const { data: profile } = usePptxProfile(latestVersion?.id);
  const { data: classifications } = usePptxLayoutClassifications(latestVersion?.id);

  const [openLayoutId, setOpenLayoutId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "needs_review" | "excluded">("all");

  const layouts: ProfileLayout[] = useMemo(() => {
    const fromProfile = (profile?.profile_json?.layouts as ProfileLayout[]) ?? [];
    if (fromProfile.length > 0) return fromProfile;
    // Fallback: derive a thin layout list from parsed_metadata so the
    // page is still useful while the profile is pending.
    const parsed = (latestVersion?.parsed_metadata?.layouts ?? []) as Array<{
      id: string;
      name: string;
      placeholders: Array<{ idx: string; type: string | null; name: string | null }>;
      has_image_placeholder: boolean;
      thumbnail_storage_path: string | null;
    }>;
    return parsed.map((l) => ({
      layout_id: l.id,
      original_name: l.name,
      placeholders: l.placeholders,
      has_image_placeholder: l.has_image_placeholder,
      thumbnail_storage_path: l.thumbnail_storage_path,
      archetype: "unknown",
      archetype_confidence: 0,
    }));
  }, [profile, latestVersion]);

  const classificationByLayoutId = useMemo(() => {
    const map = new Map<string, (typeof classifications)[number]>();
    for (const c of classifications ?? []) map.set(c.layout_id, c);
    return map;
  }, [classifications]);

  const visibleLayouts = useMemo(() => {
    if (filter === "all") return layouts;
    if (filter === "excluded") {
      return layouts.filter(
        (l) => classificationByLayoutId.get(l.layout_id)?.excluded === true,
      );
    }
    if (filter === "needs_review") {
      return layouts.filter(
        (l) =>
          (l.archetype_confidence ?? 0) < 0.7
          && !classificationByLayoutId.get(l.layout_id)?.archetype,
      );
    }
    return layouts;
  }, [layouts, classificationByLayoutId, filter]);

  const openedLayout = useMemo(
    () => layouts.find((l) => l.layout_id === openLayoutId) ?? null,
    [layouts, openLayoutId],
  );
  const openedClassification = openLayoutId ? classificationByLayoutId.get(openLayoutId) ?? null : null;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading template…
      </div>
    );
  }

  if (!template || !latestVersion) {
    return (
      <div className="space-y-4">
        <Link to="/settings/templates/powerpoint" className="text-xs text-[#594CE8] inline-flex items-center gap-1 hover:underline">
          <ArrowLeft className="h-3 w-3" />
          Back to templates
        </Link>
        <LiquidGlassCard>
          <div className="py-12 px-5 text-center text-muted-foreground">
            Template not found.
          </div>
        </LiquidGlassCard>
      </div>
    );
  }

  const themeFonts = `${latestVersion.parsed_metadata.theme.major_font ?? "—"} / ${latestVersion.parsed_metadata.theme.minor_font ?? "—"}`;
  const archetypeCount = new Set(
    layouts.map((l) => l.archetype).filter((a) => a && a !== "unknown"),
  ).size;
  const profileStatus = profile?.status ?? "pending";

  return (
    <div className="space-y-6">
      <Link
        to="/settings/templates/powerpoint"
        className="text-xs text-[#594CE8] inline-flex items-center gap-1 hover:underline"
      >
        <ArrowLeft className="h-3 w-3" />
        Back to templates
      </Link>

      <SettingsPageHeader
        title={template.name}
        subtitle={template.description ?? `v${latestVersion.version_number} · ${layouts.length} layout${layouts.length === 1 ? "" : "s"} · theme: ${themeFonts}`}
      />

      {/* Overview / status card */}
      <OverviewCard
        profileStatus={profileStatus}
        archetypeCount={archetypeCount}
        layoutCount={layouts.length}
        gaps={(profile?.profile_json?.deck_type_gaps as DeckTypeGap[]) ?? []}
      />

      {/* Filter bar */}
      <div className="flex items-center gap-0 rounded-full border border-border/40 p-1 bg-[#EEF0FF]/60 w-fit">
        {(["all", "needs_review", "excluded"] as const).map((f) => {
          const active = filter === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-6 py-2 rounded-full text-sm font-medium transition-all ${
                active
                  ? "bg-white text-[#323052] shadow-sm"
                  : "text-[#676597] hover:text-[#323052]"
              }`}
              aria-pressed={active}
            >
              {f === "all" ? "All" : f === "needs_review" ? "Needs review" : "Excluded"}
            </button>
          );
        })}
      </div>

      {/* Layout grid */}
      {visibleLayouts.length === 0 ? (
        <LiquidGlassCard>
          <div className="py-12 px-5 text-center text-muted-foreground text-sm">
            No layouts match this filter.
          </div>
        </LiquidGlassCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleLayouts.map((layout) => (
            <LayoutCard
              key={layout.layout_id}
              layout={layout}
              classification={classificationByLayoutId.get(layout.layout_id) ?? null}
              onOpen={() => setOpenLayoutId(layout.layout_id)}
            />
          ))}
        </div>
      )}

      <LayoutDetailPanel
        open={!!openLayoutId}
        onOpenChange={(open) => !open && setOpenLayoutId(null)}
        templateVersionId={latestVersion.id}
        layout={openedLayout}
        classification={openedClassification}
      />
    </div>
  );
}

// ── Overview card ────────────────────────────────────────────────────

function OverviewCard({
  profileStatus,
  archetypeCount,
  layoutCount,
  gaps,
}: {
  profileStatus: string;
  archetypeCount: number;
  layoutCount: number;
  gaps: DeckTypeGap[];
}) {
  const isReady = profileStatus === "ready" || profileStatus === "needs_review";

  return (
    <LiquidGlassCard>
      <div className="px-5 py-4 space-y-3">
        <div className="flex items-center gap-2">
          {isReady ? (
            <CheckCircle2 className="h-4 w-4 text-[#065F46]" />
          ) : profileStatus === "failed" ? (
            <AlertTriangle className="h-4 w-4 text-[#991B1B]" />
          ) : (
            <Loader2 className="h-4 w-4 animate-spin text-[#594CE8]" />
          )}
          <h3 className="text-sm font-semibold text-corp-violet-black">
            {profileStatus === "ready" && "Profile ready"}
            {profileStatus === "needs_review" && "Profile ready — some classifications need review"}
            {profileStatus === "profiling" && "Profiling…"}
            {profileStatus === "pending" && "Profile queued"}
            {profileStatus === "failed" && "Profiling failed"}
          </h3>
        </div>

        {isReady && (
          <p className="text-xs text-[#676597]">
            {archetypeCount} archetype{archetypeCount === 1 ? "" : "s"} detected across {layoutCount} layout{layoutCount === 1 ? "" : "s"}.
          </p>
        )}

        {gaps.length > 0 && (
          <div>
            <h4 className="text-[11px] font-bold tracking-[0.1em] uppercase text-[#594CE8] mb-1.5">
              Coverage by deck type
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {gaps.map((gap) => (
                <div key={gap.deck_type} className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-corp-violet-black truncate">
                    {gap.deck_type.replace(/_/g, " ")}
                  </span>
                  <FitBadge fit={gap.fit_score} missingCount={gap.missing.length} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </LiquidGlassCard>
  );
}

function FitBadge({ fit, missingCount }: { fit: number; missingCount: number }) {
  const pct = Math.round(fit * 100);
  const color = pct >= 80 ? "#065F46" : pct >= 50 ? "#92400E" : "#991B1B";
  const bg = pct >= 80 ? "#ECFDF5" : pct >= 50 ? "#FFFBEB" : "#FEF2F2";
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ color, backgroundColor: bg }}
    >
      {pct}%
      {missingCount > 0 && (
        <span className="font-normal opacity-70">— {missingCount} gap{missingCount === 1 ? "" : "s"}</span>
      )}
    </span>
  );
}

// ── Layout card ──────────────────────────────────────────────────────

function LayoutCard({
  layout,
  classification,
  onOpen,
}: {
  layout: ProfileLayout;
  classification: ReturnType<typeof usePptxLayoutClassifications>["data"] extends Array<infer T> | undefined ? T | null : never;
  onOpen: () => void;
}) {
  const archetype = classification?.archetype ?? layout.archetype ?? "unknown";
  const friendlyLabel = classification?.friendly_label ?? layout.friendly_label ?? layout.original_name ?? layout.layout_id;
  const confidencePct = Math.round((layout.archetype_confidence ?? 0) * 100);
  const isOverridden = !!classification?.archetype || !!classification?.friendly_label || !!classification?.fit_scores;
  const isExcluded = !!classification?.excluded;
  const needsReview = (layout.archetype_confidence ?? 0) < 0.7 && !classification?.archetype;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="text-left rounded-ds-12 border border-border/40 bg-white/40 hover:bg-white/55 transition-colors overflow-hidden focus:outline-none focus:ring-2 focus:ring-[#594CE8]/30"
    >
      <LayoutThumbnail
        storagePath={layout.thumbnail_storage_path ?? null}
        alt={friendlyLabel ?? layout.layout_id}
        aspect="aspect-[16/9]"
        className="rounded-none border-0"
      />

      <div className="p-3 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-semibold text-corp-violet-black truncate">
              {friendlyLabel}
            </h4>
            <p className="text-[10px] text-muted-foreground truncate">
              {layout.layout_id}
              {layout.has_image_placeholder ? " · image-capable" : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-1.5">
          <ArchetypeBadge archetype={archetype} />
          {isExcluded ? (
            <span className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] bg-[#FEF2F2] text-[#991B1B]">
              Excluded
            </span>
          ) : isOverridden ? (
            <span className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] bg-[#F3F0FF] text-[#594CE8]">
              Override
            </span>
          ) : needsReview ? (
            <span className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] bg-[#FFFBEB] text-[#92400E]">
              Needs review
            </span>
          ) : (
            <span className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] bg-[#ECFDF5] text-[#065F46]">
              {confidencePct}% confidence
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

function ArchetypeBadge({ archetype }: { archetype: string }) {
  return (
    <span className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] bg-[#F3F0FF] text-[#594CE8]">
      {archetype.replace(/_/g, " ")}
    </span>
  );
}
