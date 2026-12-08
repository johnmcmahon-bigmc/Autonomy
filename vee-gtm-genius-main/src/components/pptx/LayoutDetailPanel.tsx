import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Loader2 } from "lucide-react";
import { CustomSparklesIcon } from "@/components/stars/canvas/icons/FlowIcons";

import { LayoutThumbnail } from "@/components/pptx/LayoutThumbnail";
import {
  type PptxLayoutClassification,
  useUpsertPptxLayoutClassification,
} from "@/hooks/usePptxLayoutClassifications";

const ARCHETYPES = [
  "cover",
  "section_divider",
  "stat_callout",
  "pull_quote",
  "title_with_bullets",
  "side_image_with_text",
  "two_column_compare",
  "three_column_compare",
  "three_image_grid",
  "full_bleed_image",
  "agenda",
  "chart_placeholder",
  "table_placeholder",
  "blank_canvas",
  "closing",
  "unknown",
] as const;

const DECK_TYPES = [
  "competitive_intelligence",
  "board_update",
  "weekly_operating_review",
  "customer_qbr",
  "product_launch",
  "sales_enablement",
] as const;

export interface LayoutDetailLayout {
  layout_id: string;
  source_file?: string;
  original_name?: string;
  archetype?: string;
  archetype_confidence?: number;
  friendly_label?: string;
  use_when?: string[];
  avoid_when?: string[];
  fit_for_archetypes?: Record<string, number>;
  thumbnail_storage_path?: string | null;
  has_image_placeholder?: boolean;
  placeholders?: Array<{
    idx: string;
    type?: string | null;
    name?: string | null;
    max_chars_one_line?: number | null;
    max_chars_two_lines?: number | null;
    wrap_risk?: string;
    font_size_pt?: number | null;
  }>;
}

export function LayoutDetailPanel({
  open,
  onOpenChange,
  templateVersionId,
  layout,
  classification,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templateVersionId: string;
  layout: LayoutDetailLayout | null;
  classification: PptxLayoutClassification | null;
}) {
  // Effective values: human override wins, AI classification fills the gaps.
  const effective = useMemo(() => {
    if (!layout) return null;
    return {
      archetype: classification?.archetype ?? layout.archetype ?? "unknown",
      friendly_label: classification?.friendly_label ?? layout.friendly_label ?? "",
      use_when: classification?.use_when ?? layout.use_when ?? [],
      avoid_when: classification?.avoid_when ?? layout.avoid_when ?? [],
      fit_scores:
        (classification?.fit_scores as Record<string, number> | null) ??
        (layout.fit_for_archetypes ?? {}),
      excluded: classification?.excluded ?? false,
      exclude_reason: classification?.exclude_reason ?? "",
    };
  }, [layout, classification]);

  const [archetype, setArchetype] = useState<string>(effective?.archetype ?? "unknown");
  const [friendlyLabel, setFriendlyLabel] = useState<string>(effective?.friendly_label ?? "");
  const [useWhenText, setUseWhenText] = useState<string>((effective?.use_when ?? []).join("\n"));
  const [avoidWhenText, setAvoidWhenText] = useState<string>((effective?.avoid_when ?? []).join("\n"));
  const [fitScores, setFitScores] = useState<Record<string, number>>(effective?.fit_scores ?? {});
  const [excluded, setExcluded] = useState<boolean>(effective?.excluded ?? false);
  const [excludeReason, setExcludeReason] = useState<string>(effective?.exclude_reason ?? "");

  // Resync local state whenever a different layout / classification is passed in.
  useEffect(() => {
    if (!effective) return;
    setArchetype(effective.archetype);
    setFriendlyLabel(effective.friendly_label);
    setUseWhenText((effective.use_when ?? []).join("\n"));
    setAvoidWhenText((effective.avoid_when ?? []).join("\n"));
    setFitScores(effective.fit_scores ?? {});
    setExcluded(effective.excluded);
    setExcludeReason(effective.exclude_reason ?? "");
  }, [effective]);

  const upsert = useUpsertPptxLayoutClassification();

  const isOverridden =
    classification != null &&
    (classification.archetype != null ||
      classification.friendly_label != null ||
      (classification.use_when ?? []).length > 0 ||
      (classification.avoid_when ?? []).length > 0 ||
      classification.fit_scores != null ||
      classification.excluded);

  const save = async () => {
    if (!layout) return;
    const useWhen = useWhenText.split("\n").map((s) => s.trim()).filter(Boolean);
    const avoidWhen = avoidWhenText.split("\n").map((s) => s.trim()).filter(Boolean);
    if (excluded && !excludeReason.trim()) {
      // Exclude requires a reason — surface inline.
      alert("Please provide a reason for excluding this layout.");
      return;
    }
    await upsert.mutateAsync({
      template_version_id: templateVersionId,
      layout_id: layout.layout_id,
      archetype: archetype || null,
      friendly_label: friendlyLabel || null,
      use_when: useWhen.length ? useWhen : null,
      avoid_when: avoidWhen.length ? avoidWhen : null,
      fit_scores: Object.keys(fitScores).length ? fitScores : null,
      excluded,
      exclude_reason: excluded ? excludeReason : null,
    });
  };

  const resetToAI = async () => {
    if (!layout) return;
    if (!confirm("Discard the human override for this layout? AI classification will be used.")) return;
    await upsert.mutateAsync({
      template_version_id: templateVersionId,
      layout_id: layout.layout_id,
      archetype: null,
      friendly_label: null,
      use_when: null,
      avoid_when: null,
      fit_scores: null,
      excluded: false,
      exclude_reason: null,
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        {layout && (
          <>
            <SheetHeader>
              <SheetTitle>{friendlyLabel || layout.original_name || layout.layout_id}</SheetTitle>
              <SheetDescription>
                {layout.layout_id} ·{" "}
                {Math.round((layout.archetype_confidence ?? 0) * 100)}% AI confidence
                {isOverridden && " · contains human override"}
              </SheetDescription>
            </SheetHeader>

            <div className="mt-5 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-center">
                <LayoutThumbnail
                  storagePath={layout.thumbnail_storage_path ?? null}
                  alt={layout.original_name ?? layout.layout_id}
                />
                <ConfidenceDonut
                  confidence={Math.round((layout.archetype_confidence ?? 0) * 100)}
                />
              </div>

              <AiRecommendationCard
                archetype={effective?.archetype ?? layout.archetype ?? "unknown"}
                friendlyLabel={friendlyLabel || layout.original_name || ""}
                useWhen={effective?.use_when ?? []}
              />

              {/* Read-only constraints */}
              <section>
                <h4 className="text-xs font-bold tracking-[0.1em] uppercase text-[#594CE8] mb-2">
                  Placeholders ({(layout.placeholders ?? []).length})
                </h4>
                <div className="rounded-ds-8 border border-border/40 overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F3F0FF] text-left text-[#594CE8] font-semibold uppercase tracking-[0.05em]">
                      <tr>
                        <th className="px-3 py-1.5">Idx</th>
                        <th className="px-3 py-1.5">Type</th>
                        <th className="px-3 py-1.5">Max chars</th>
                        <th className="px-3 py-1.5">Wrap risk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/30">
                      {(layout.placeholders ?? []).map((p) => (
                        <tr key={p.idx} className="text-corp-violet-black">
                          <td className="px-3 py-1.5 font-mono">{p.idx}</td>
                          <td className="px-3 py-1.5">{p.type ?? "—"}</td>
                          <td className="px-3 py-1.5">
                            {p.max_chars_one_line ?? "—"}
                            {p.max_chars_two_lines ? ` / ${p.max_chars_two_lines}` : ""}
                          </td>
                          <td className="px-3 py-1.5">
                            <WrapRiskBadge risk={p.wrap_risk ?? "unknown"} />
                          </td>
                        </tr>
                      ))}
                      {(layout.placeholders ?? []).length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-3 py-2 text-center text-muted-foreground">
                            No placeholders detected.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">
                  Constraints come from the profiler's dynamic probing. Read-only.
                </p>
              </section>

              {/* Editable classification */}
              <section className="space-y-3">
                <h4 className="text-xs font-bold tracking-[0.1em] uppercase text-[#594CE8]">
                  Classification
                </h4>

                <div>
                  <label className="text-[11px] font-semibold text-[#676597]">Archetype</label>
                  <select
                    value={archetype}
                    onChange={(e) => setArchetype(e.target.value)}
                    className="mt-1 w-full h-9 rounded-ds-8 border border-border/60 bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#594CE8]/30 focus:border-[#594CE8]/50"
                  >
                    {ARCHETYPES.map((a) => (
                      <option key={a} value={a}>{a.replace(/_/g, " ")}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[#676597]">Friendly label</label>
                  <Input
                    className="mt-1 h-9 text-sm"
                    value={friendlyLabel}
                    onChange={(e) => setFriendlyLabel(e.target.value)}
                    placeholder="e.g. Big number highlight"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-[#676597]">Use when</label>
                    <Textarea
                      className="mt-1 text-sm"
                      rows={3}
                      value={useWhenText}
                      onChange={(e) => setUseWhenText(e.target.value)}
                      placeholder="One reason per line"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#676597]">Avoid when</label>
                    <Textarea
                      className="mt-1 text-sm"
                      rows={3}
                      value={avoidWhenText}
                      onChange={(e) => setAvoidWhenText(e.target.value)}
                      placeholder="One reason per line"
                    />
                  </div>
                </div>
              </section>

              {/* Fit scores */}
              <section>
                <h4 className="text-xs font-bold tracking-[0.1em] uppercase text-[#594CE8] mb-2">
                  Fit by deck type
                </h4>
                <div className="space-y-1.5">
                  {DECK_TYPES.map((dt) => {
                    const score = fitScores[dt] ?? 0;
                    return (
                      <div key={dt} className="flex items-center gap-3">
                        <div className="text-xs text-corp-violet-black flex-1 truncate">
                          {dt.replace(/_/g, " ")}
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.1}
                          value={score}
                          onChange={(e) =>
                            setFitScores((prev) => ({
                              ...prev,
                              [dt]: Number(e.target.value),
                            }))
                          }
                          className="w-32 accent-[#594CE8]"
                        />
                        <div className="text-xs font-mono text-[#676597] w-10 text-right">
                          {Math.round(score * 100)}%
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Exclude */}
              <section className="rounded-ds-8 border border-border/40 bg-[#FFFBEB]/40 p-3 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={excluded}
                    onChange={(e) => setExcluded(e.target.checked)}
                    className="h-4 w-4 rounded border-border/60 accent-[#594CE8]"
                  />
                  <span className="text-sm font-semibold text-corp-violet-black">
                    Don't use this layout in generated decks
                  </span>
                </label>
                {excluded && (
                  <div>
                    <label className="text-[11px] font-semibold text-[#676597]">Reason</label>
                    <Input
                      className="mt-1 h-9 text-sm"
                      value={excludeReason}
                      onChange={(e) => setExcludeReason(e.target.value)}
                      placeholder="e.g. Not on-brand for client decks"
                    />
                  </div>
                )}
              </section>

              {/* Actions */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/30">
                {isOverridden ? (
                  <Button variant="ghost" size="sm" onClick={resetToAI} disabled={upsert.isPending}>
                    Reset to AI
                  </Button>
                ) : <span />}
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                    Close
                  </Button>
                  <Button size="sm" onClick={save} disabled={upsert.isPending}>
                    {upsert.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save override
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** 80×80 SVG donut — animates the stroke from 0 → confidence% on mount.
 *  Brand violet → indigo gradient via inline linearGradient defs. */
function ConfidenceDonut({ confidence }: { confidence: number }) {
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, confidence)) / 100) * circumference;
  return (
    <div className="relative w-20 h-20 shrink-0">
      <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
        <defs>
          <linearGradient id="confidence-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#594CE8" />
            <stop offset="100%" stopColor="#9D8DFF" />
          </linearGradient>
        </defs>
        <circle cx="40" cy="40" r={radius} stroke="#E1DBFF" strokeWidth="6" fill="none" />
        <motion.circle
          cx="40"
          cy="40"
          r={radius}
          stroke="url(#confidence-grad)"
          strokeWidth="6"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.0, ease: [0.2, 0, 0, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-base font-bold text-[#594CE8] tabular-nums leading-none">{confidence}%</span>
        <span className="text-[8px] uppercase tracking-widest text-[#918EB1] mt-0.5">conf.</span>
      </div>
    </div>
  );
}

/** Glass card with a sparkle icon + 1–2 line AI-style recommendation derived
 *  from the layout's classification metadata. Falls back to a sensible
 *  "high-confidence" message when no specific use-cases are defined. */
function AiRecommendationCard({
  archetype,
  friendlyLabel,
  useWhen,
}: {
  archetype: string;
  friendlyLabel: string;
  useWhen: string[];
}) {
  const subjectLabel = friendlyLabel || archetype.replace(/_/g, " ");
  const recommendation = useWhen.length > 0
    ? `Use this layout when ${useWhen[0].toLowerCase()}.`
    : `Strong fit for ${subjectLabel}. Vee will reach for it when generating decks where this archetype is needed.`;
  return (
    <div className="ds-liquid-glass rounded-ds-12 p-4 flex gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-ds-8 bg-gradient-to-br from-[#594CE8] to-[#9D8DFF]">
        <CustomSparklesIcon className="h-4 w-4" color="white" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-widest text-[#594CE8] font-bold">AI Recommendation</p>
        <p className="text-xs text-corp-violet-black mt-1 leading-relaxed">{recommendation}</p>
      </div>
    </div>
  );
}

function WrapRiskBadge({ risk }: { risk: string }) {
  const map: Record<string, { bg: string; text: string }> = {
    high:    { bg: "bg-[#FEF2F2]", text: "text-[#991B1B]" },
    medium:  { bg: "bg-[#FFFBEB]", text: "text-[#92400E]" },
    low:     { bg: "bg-[#ECFDF5]", text: "text-[#065F46]" },
    unknown: { bg: "bg-[#F3F0FF]", text: "text-[#676597]" },
  };
  const c = map[risk] ?? map.unknown;
  return (
    <span className={`inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] ${c.bg} ${c.text}`}>
      {risk}
    </span>
  );
}
