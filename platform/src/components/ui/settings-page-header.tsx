/**
 * Standard page header used across every Settings page.
 *
 * Per the Settings UI Standardisation PRD §1, every page in the Settings
 * navigation group must lead with a unified `<h1>` + single-line subtitle
 * matching the Products & Services reference style. Pages were drifting
 * apart — some used `usePageHeader` (which renders into Dashboard chrome,
 * not visible at the settings page-content level), some rendered an
 * inline header with varying font weights and gaps. This component is
 * the single source of truth.
 *
 * Subtitle is REQUIRED at the page level (per PRD §1) — the burden falls
 * on it to do the heavy lifting since the PRD also drops H2 section
 * subtitles. If a page genuinely has no descriptive copy, pass an empty
 * string but consider whether the page actually needs a more meaningful
 * pitch first.
 */
interface Props {
  title: string;
  subtitle: string;
}

export function SettingsPageHeader({ title, subtitle }: Props) {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">
        {title}
      </h1>
      <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
        {subtitle}
      </p>
    </div>
  );
}
