/**
 * Free-text → structured MRI Housing query.
 * Deterministic, offline parser: "get all jobs for yesterday", "properties in SW1A 1AA",
 * "open jobs last 7 days for contract ABC".
 */

export type MriQueryEntity = 'jobs' | 'properties';

export interface MriQuery {
  entity: MriQueryEntity;
  from: string | null; // ISO date (yyyy-mm-dd)
  to: string | null;
  postcode: string | null;
  status: string | null;
  priority: string | null;
  contract: string | null;
  limit: number;
}

export const EMPTY_MRI_QUERY: MriQuery = {
  entity: 'jobs',
  from: null,
  to: null,
  postcode: null,
  status: null,
  priority: null,
  contract: null,
  limit: 25,
};

const POSTCODE_RE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s?(\d[A-Z]{2})?\b/i;

function iso(date: Date) {
  return date.toISOString().slice(0, 10);
}

function shift(days: number) {
  const date = new Date();
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

function startOfWeek(offsetWeeks = 0) {
  const date = shift(offsetWeeks * 7);
  const day = (date.getUTCDay() + 6) % 7; // Monday = 0
  date.setUTCDate(date.getUTCDate() - day);
  return date;
}

function parseDateRange(text: string): { from: string | null; to: string | null } {
  const relative = text.match(/\b(?:last|past|previous)\s+(\d{1,3})\s+(day|week|month)s?\b/);
  if (relative) {
    const amount = Number(relative[1]);
    const unit = relative[2];
    const days = unit === 'day' ? amount : unit === 'week' ? amount * 7 : amount * 30;
    return { from: iso(shift(-days)), to: iso(shift(0)) };
  }
  if (/\byesterday\b/.test(text)) {
    const day = iso(shift(-1));
    return { from: day, to: day };
  }
  if (/\btoday\b/.test(text)) {
    const day = iso(shift(0));
    return { from: day, to: day };
  }
  if (/\b(this week|current week)\b/.test(text)) return { from: iso(startOfWeek(0)), to: iso(shift(0)) };
  if (/\blast week\b/.test(text)) {
    const start = startOfWeek(-1);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 6);
    return { from: iso(start), to: iso(end) };
  }
  if (/\b(this month)\b/.test(text)) {
    const now = shift(0);
    return { from: `${iso(now).slice(0, 7)}-01`, to: iso(now) };
  }
  if (/\blast month\b/.test(text)) {
    const now = shift(0);
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1, 12));
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 12));
    return { from: iso(start), to: iso(end) };
  }

  const between = text.match(/\b(\d{4}-\d{2}-\d{2})\s*(?:to|until|-|and)\s*(\d{4}-\d{2}-\d{2})\b/);
  if (between) return { from: between[1], to: between[2] };

  const single = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (single) return { from: single[1], to: single[1] };

  const uk = text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (uk) {
    const day = `${uk[3]}-${uk[2].padStart(2, '0')}-${uk[1].padStart(2, '0')}`;
    return { from: day, to: day };
  }
  return { from: null, to: null };
}

export function parseMriQuery(input: string): MriQuery {
  const text = input.toLowerCase().trim();
  const entity: MriQueryEntity = /\b(propert|address|dwelling|asset)/.test(text) && !/\bjobs?\b/.test(text)
    ? 'properties'
    : 'jobs';

  const { from, to } = parseDateRange(text);

  const postcodeMatch = input.match(/\b(?:postcode|in|at|for)\s+([A-Z]{1,2}\d[A-Z\d]?\s?\d?[A-Z]{0,2})\b/i)
    ?? input.match(POSTCODE_RE);
  let postcode: string | null = null;
  if (postcodeMatch) {
    const candidate = (postcodeMatch[1] ?? postcodeMatch[0]).toUpperCase().trim();
    if (/^[A-Z]{1,2}\d[A-Z\d]?(\s?\d[A-Z]{2})?$/.test(candidate)) postcode = candidate.replace(/\s+/g, ' ');
  }

  const statusMatch = text.match(/\b(open|closed|completed|cancelled|in progress|outstanding|pending)\b/);
  const priorityMatch = text.match(/\b(emergency|urgent|routine|priority\s+\w+)\b/);
  const contractMatch = input.match(/\bcontract\s+([A-Za-z0-9._-]{2,})\b/i);
  const limitMatch = text.match(/\b(?:top|first|limit)\s+(\d{1,3})\b/);

  return {
    entity,
    from,
    to,
    postcode,
    status: statusMatch ? statusMatch[1] : null,
    priority: priorityMatch ? priorityMatch[1] : null,
    contract: contractMatch ? contractMatch[1] : null,
    limit: limitMatch ? Math.min(Number(limitMatch[1]) || 25, 50) : 25,
  };
}

export function describeMriQuery(query: MriQuery): string {
  const parts: string[] = [query.entity === 'jobs' ? 'Repair jobs' : 'Properties'];
  if (query.from && query.to) parts.push(query.from === query.to ? `logged ${query.from}` : `logged ${query.from} → ${query.to}`);
  if (query.postcode) parts.push(`postcode ${query.postcode}`);
  if (query.status) parts.push(`status ${query.status}`);
  if (query.priority) parts.push(`priority ${query.priority}`);
  if (query.contract) parts.push(`contract ${query.contract}`);
  parts.push(`limit ${query.limit}`);
  return parts.join(' · ');
}
