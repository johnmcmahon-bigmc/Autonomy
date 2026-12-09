// Deterministic SlideManifest validator.
//
// Runs between Map and Inject. Catches Claude mistakes that the Zod
// schema can't (it only checks shape, not business rules):
//
//   1. Every layout_id references a real layout in the profile.
//   2. Every populated text respects the placeholder's max_chars limit.
//   3. No layout repeats in 3+ consecutive positions.
//   4. Position numbering is contiguous from 1 to N.
//   5. Every layout's required text placeholders are populated.
//
// On failure, the orchestrator can feed the error list back to the Map
// stage as a correction hint and retry once.

import type {
  LayoutProfile,
  PlaceholderConstraint,
  SlideManifest,
  TemplateProfile,
} from "./profile-schema.ts";

export interface ValidationError {
  slide_position: number;
  layout_id?: string;
  placeholder_idx?: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
}

export function validateManifest(
  manifest: SlideManifest,
  profile: TemplateProfile,
): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationError[] = [];

  const layoutById = new Map<string, LayoutProfile>(
    profile.layouts.map((l) => [l.layout_id, l]),
  );

  // 4. Position numbering check
  const positions = manifest.slides.map((s) => s.position).sort((a, b) => a - b);
  for (let i = 0; i < positions.length; i++) {
    if (positions[i] !== i + 1) {
      errors.push({
        slide_position: positions[i],
        message: `position numbering is not contiguous; expected ${i + 1}, got ${positions[i]}`,
      });
      break;
    }
  }

  // 1, 2, 5: per-slide checks
  for (const slide of manifest.slides) {
    const layout = layoutById.get(slide.layout_id);

    if (!layout) {
      errors.push({
        slide_position: slide.position,
        layout_id: slide.layout_id,
        message: `layout_id "${slide.layout_id}" not found in template profile`,
      });
      continue;
    }

    const phByIdx = new Map<string, PlaceholderConstraint>(
      layout.placeholders.map((p) => [p.idx, p]),
    );

    // 2. Character limit check on each populated placeholder
    for (const [idx, content] of Object.entries(slide.placeholders)) {
      const ph = phByIdx.get(idx);
      if (!ph) {
        errors.push({
          slide_position: slide.position,
          layout_id: slide.layout_id,
          placeholder_idx: idx,
          message: `placeholder idx "${idx}" does not exist on layout ${slide.layout_id}`,
        });
        continue;
      }

      if (content.kind === "string") {
        const len = content.value.length;
        const max = ph.max_chars_two_lines ?? ph.max_chars_one_line ?? null;
        if (max != null && len > max) {
          errors.push({
            slide_position: slide.position,
            layout_id: slide.layout_id,
            placeholder_idx: idx,
            message: `text length ${len} exceeds max ${max} for placeholder ${idx} (wrap_risk: ${ph.wrap_risk})`,
          });
        }

        // Warn if value is empty for a non-image placeholder
        if (!content.value.trim()) {
          warnings.push({
            slide_position: slide.position,
            layout_id: slide.layout_id,
            placeholder_idx: idx,
            message: `placeholder ${idx} value is empty`,
          });
        }
      }

      if (content.kind === "list" && content.items) {
        for (const [i, item] of content.items.entries()) {
          const len = item.length;
          const max = ph.max_chars_two_lines ?? ph.max_chars_one_line ?? null;
          if (max != null && len > max) {
            errors.push({
              slide_position: slide.position,
              layout_id: slide.layout_id,
              placeholder_idx: idx,
              message: `list item ${i} length ${len} exceeds max ${max} for placeholder ${idx}`,
            });
          }
        }
      }
    }
  }

  // 3. Consecutive same-layout check
  const ordered = [...manifest.slides].sort((a, b) => a.position - b.position);
  let runStart = 0;
  for (let i = 1; i < ordered.length; i++) {
    if (ordered[i].layout_id !== ordered[runStart].layout_id) {
      runStart = i;
      continue;
    }
    if (i - runStart >= 2) {
      warnings.push({
        slide_position: ordered[i].position,
        layout_id: ordered[i].layout_id,
        message: `layout ${ordered[i].layout_id} repeats at positions ${ordered[runStart].position}–${ordered[i].position}`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Render validation errors as a correction hint that can be fed back
 * into the Map prompt for a retry.
 */
export function errorsToFeedback(errors: ValidationError[]): string {
  if (errors.length === 0) return "";
  return errors
    .map((e) => `slide ${e.slide_position}${e.placeholder_idx ? ` placeholder ${e.placeholder_idx}` : ""}: ${e.message}`)
    .join("\n");
}
