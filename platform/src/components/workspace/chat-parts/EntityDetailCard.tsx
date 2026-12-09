import { ExternalLink } from "@/components/icons/ds";
import { getIntegrationIcon } from '@/lib/integrationIcons';

export type EntitySystem = 'linear' | 'hubspot' | 'productboard' | 'jira' | 'canny';

// Field-priority maps per system. We pick up to 4 "headline" fields to show
// prominently, then the rest go into a small "More" grid. Columns not found
// in the row are silently skipped.
const SYSTEM_LAYOUTS: Record<
  EntitySystem,
  {
    label: string;
    accent: string;
    identifierKey?: string;
    titleKey?: string;
    summaryKey?: string;
    statusKey?: string;
    priorityKey?: string;
    assigneeKey?: string;
    urlKey?: string;
    skipKeys: string[];
  }
> = {
  linear: {
    label: 'Linear',
    accent: '#594CE8',
    identifierKey: 'identifier',
    titleKey: 'title',
    statusKey: 'state_name',
    priorityKey: 'priority_label',
    assigneeKey: 'assignee_name',
    urlKey: 'url',
    skipKeys: ['id'],
  },
  hubspot: {
    label: 'HubSpot',
    accent: '#594CE8',
    identifierKey: 'deal_name',
    titleKey: 'company_name',
    statusKey: 'deal_stage_label',
    priorityKey: 'amount',
    assigneeKey: 'owner_name',
    urlKey: 'url',
    skipKeys: ['id'],
  },
  productboard: {
    label: 'Productboard',
    accent: '#594CE8',
    identifierKey: 'name',
    titleKey: 'description',
    statusKey: 'status',
    priorityKey: 'effort',
    urlKey: 'url',
    skipKeys: ['id'],
  },
  jira: {
    label: 'Jira',
    accent: '#0D4BA8',
    identifierKey: 'jira_story_key',
    titleKey: 'summary',
    statusKey: 'status',
    priorityKey: 'priority',
    skipKeys: ['id', 'integration_id'],
  },
  canny: {
    label: 'Canny',
    accent: '#594CE8',
    identifierKey: 'canny_id',
    titleKey: 'title',
    statusKey: 'status',
    priorityKey: 'score',
    urlKey: 'url',
    skipKeys: ['id', 'integration_id'],
  },
};

function prettyKey(k: string): string {
  return k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function renderValue(v: unknown): string {
  if (v == null) return '—';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

interface Props {
  system: EntitySystem;
  row: Record<string, unknown>;
}

/** Rich single-row detail card used when query_systems returned exactly one
 *  record. Matches the layout pattern in the Gumloop-style screenshots:
 *  system logo tile on the left, identifier + title at top, status /
 *  priority / assignee row, and a "Summary" block below. */
export function EntityDetailCard({ system, row }: Props) {
  const layout = SYSTEM_LAYOUTS[system];
  const logo = getIntegrationIcon(layout.label);

  const identifier = layout.identifierKey ? (row[layout.identifierKey] as unknown) : undefined;
  const title = layout.titleKey ? (row[layout.titleKey] as unknown) : undefined;
  const status = layout.statusKey ? (row[layout.statusKey] as unknown) : undefined;
  const priority = layout.priorityKey ? (row[layout.priorityKey] as unknown) : undefined;
  const assignee = layout.assigneeKey ? (row[layout.assigneeKey] as unknown) : undefined;
  const url = layout.urlKey ? (row[layout.urlKey] as unknown as string | undefined) : undefined;

  // Remaining fields → "More" grid
  const primarySet = new Set(
    [
      layout.identifierKey,
      layout.titleKey,
      layout.statusKey,
      layout.priorityKey,
      layout.assigneeKey,
      layout.urlKey,
      ...layout.skipKeys,
    ].filter(Boolean) as string[],
  );
  const extraEntries = Object.entries(row).filter(([k]) => !primarySet.has(k));

  return (
    <div className="my-2 rounded-ds-12 border border-border/60 bg-white/70 overflow-hidden">
      <div className="flex items-start gap-3 p-4">
        <div
          className="w-10 h-10 rounded-ds-8 bg-muted/40 flex items-center justify-center shrink-0"
          style={{ border: `1px solid ${layout.accent}22` }}
        >
          <img src={logo} alt={layout.label} className="h-5 w-5 object-contain" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {identifier != null && (
              <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                {renderValue(identifier)}
              </p>
            )}
            {url && (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          {title != null && (
            <p className="text-sm font-semibold text-foreground mt-0.5">{renderValue(title)}</p>
          )}
          <div className="flex items-center gap-2 flex-wrap mt-1.5 text-[11px]">
            {status != null && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium"
                style={{ backgroundColor: `${layout.accent}14`, color: layout.accent }}
              >
                {renderValue(status)}
              </span>
            )}
            {priority != null && (
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                {prettyKey(layout.priorityKey ?? '')}: <span className="text-foreground font-medium">{renderValue(priority)}</span>
              </span>
            )}
            {assignee != null && (
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                {renderValue(assignee)}
              </span>
            )}
          </div>
        </div>
      </div>

      {extraEntries.length > 0 && (
        <div className="border-t border-border/50 px-4 py-3 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-[11px]">
          {extraEntries.slice(0, 10).map(([k, v]) => (
            <div key={k} className="contents">
              <span className="text-muted-foreground whitespace-nowrap">{prettyKey(k)}</span>
              <span className="text-foreground truncate">{renderValue(v)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Infer which system a query row belongs to by shape. Loose — only used as
 *  a fallback when the caller doesn't pass the system explicitly. */
export function inferEntitySystem(row: Record<string, unknown>): EntitySystem | null {
  if ('identifier' in row && 'state_name' in row) return 'linear';
  if ('deal_name' in row || 'deal_stage_label' in row) return 'hubspot';
  if ('feature_id' in row || ('name' in row && 'effort' in row)) return 'productboard';
  if ('jira_story_key' in row || 'jira_story_id' in row) return 'jira';
  if ('canny_id' in row && 'score' in row) return 'canny';
  return null;
}
