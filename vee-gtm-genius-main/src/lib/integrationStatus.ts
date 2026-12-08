// Derives a user-facing status for an integration row.
//
// The five canonical states match the GTM HQ PRD §6.2 source-card model.
// Today we can only resolve three from data we actually fetch:
//   - connected       — row exists, token (if any) hasn't expired, last sync is recent
//   - not_connected   — no row for that integration_type
//   - needs_attention — row exists but `token_expires_at` / `expires_at` is past
//   - stale           — row exists, `last_synced_at` is older than STALE_DAYS
// `syncing` is reserved in the type for when the backend exposes an in-flight
// sync flag; today no such field is wired so we never return it.

export type IntegrationStatus =
  | 'connected'
  | 'not_connected'
  | 'needs_attention'
  | 'syncing'
  | 'stale';

export interface IntegrationStatusInfo {
  status: IntegrationStatus;
  lastSyncAt: string | null;
}

const STALE_DAYS = 14;

interface IntegrationRow {
  integration_type: string;
  last_synced_at?: string | null;
  token_expires_at?: string | null;
  expires_at?: string | null;
  updated_at?: string | null;
}

function isExpired(iso: string | null | undefined): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() < Date.now();
}

function ageDays(iso: string | null | undefined): number {
  if (!iso) return Number.POSITIVE_INFINITY;
  return (Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24);
}

export function deriveIntegrationStatus(
  row: IntegrationRow | null | undefined,
): IntegrationStatusInfo {
  if (!row) return { status: 'not_connected', lastSyncAt: null };

  if (isExpired(row.token_expires_at) || isExpired(row.expires_at)) {
    return { status: 'needs_attention', lastSyncAt: row.last_synced_at ?? null };
  }

  const lastSync = row.last_synced_at ?? row.updated_at ?? null;
  if (lastSync && ageDays(lastSync) > STALE_DAYS) {
    return { status: 'stale', lastSyncAt: lastSync };
  }

  return { status: 'connected', lastSyncAt: lastSync };
}

export function formatLastSync(iso: string | null): string {
  if (!iso) return 'Never synced';
  const minutes = (Date.now() - new Date(iso).getTime()) / (1000 * 60);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${Math.floor(minutes)}m ago`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.floor(hours)}h ago`;
  const days = hours / 24;
  if (days < 30) return `${Math.floor(days)}d ago`;
  const months = days / 30;
  return `${Math.floor(months)}mo ago`;
}
