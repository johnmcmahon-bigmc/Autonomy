// ─────────────────────────────────────────────────────────────────────
// Download filename construction for generated decks.
//
// Storage paths use UUIDs for uniqueness. The user-facing filename is
// delivered via the `download` option on `createSignedUrl`, which sets
// Content-Disposition: attachment; filename="…". Both v1 and v2 share
// the same pattern grammar so swapping pipelines doesn't change file
// naming behaviour.
//
// Supported variables in pattern strings:
//   {{star.name}} | {{starName}}  — agent name (falls back to "Deck")
//   {{week}}                       — ISO 8601 week, "W18"
//   {{date}}                       — DDMMYYYY, "04052026"
//   {{iso_date}}                   — YYYY-MM-DD, "2026-05-04"
// ─────────────────────────────────────────────────────────────────────

export const DEFAULT_FILENAME_PATTERN =
  '{{star.name}} - W{{week}} - {{date}}';

function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

export function buildDownloadFilename(
  pattern: string | undefined,
  starName: string | undefined,
  now: Date = new Date(),
): string {
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = String(now.getUTCFullYear());
  const week = `W${String(isoWeek(now)).padStart(2, '0')}`;

  const vars: Record<string, string> = {
    'star.name': starName || 'Deck',
    starName: starName || 'Deck',
    week,
    date: `${dd}${mm}${yyyy}`,
    iso_date: `${yyyy}-${mm}-${dd}`,
  };

  const tpl = (pattern && pattern.trim()) || DEFAULT_FILENAME_PATTERN;
  const filled = tpl.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key: string) =>
    vars[key] ?? '');
  const safe = sanitizeFilename(filled) || 'Deck';
  return safe.toLowerCase().endsWith('.pptx') ? safe : `${safe}.pptx`;
}
