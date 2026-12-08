import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { ensureRLSContext } from '@/lib/supabaseRLS';

// Unified cross-artefact change feed.
//
// Aggregates from the two history tables that exist today:
//   - positioning_canvas_history  → individual field-level changes
//   - messaging_house_versions    → version snapshots used as a proxy
//
// Other artefacts (ICP, Personas, VP, Battlecards, Launches) don't yet have
// audit tables. The consuming UI should render a canonical empty state for
// those rather than fabricating audit entries — see PRD §18.

export type StrategicChangeArtefact = 'positioning' | 'messaging';

export interface StrategicChange {
  id: string;
  artefact: StrategicChangeArtefact;
  summary: string;
  fieldPath: string | null;
  actorType: 'agent' | 'user' | 'system';
  actorLabel: string;
  timestamp: string;
}

export function useStrategicChanges(productId: string | null, limit = 20) {
  const { user } = useAuth();
  const [changes, setChanges] = useState<StrategicChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    if (!productId || !user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const ok = await ensureRLSContext(user.id);
      if (!ok) throw new Error('Failed to establish database connection');

      // Both queries are tolerant of missing relations — when the table
      // hasn't been migrated yet (e.g. messaging_house_versions in fresh
      // environments) we treat it as an empty source instead of throwing.
      const [historyRes, messagingRes] = await Promise.all([
        supabase
          .from('positioning_canvas_history')
          .select('id, action, field_path, created_at, user_id, version')
          .eq('product_id', productId)
          .order('created_at', { ascending: false })
          .limit(limit),
        supabase
          .from('messaging_house_versions' as never)
          .select('id, version, status, updated_at, updated_by' as never)
          .eq('product_id' as never, productId)
          .order('updated_at' as never, { ascending: false })
          .limit(limit),
      ]);

      const isMissingRelation = (err: { code?: string; message?: string } | null | undefined): boolean => {
        if (!err) return false;
        return err.code === '42P01' || (err.message ?? '').includes('does not exist');
      };

      const positioningRows = isMissingRelation(historyRes.error) ? [] : (historyRes.data ?? []);
      const messagingRows = isMissingRelation(messagingRes.error) ? [] : (messagingRes.data ?? []);
      // Surface non-missing-relation errors so the caller can react.
      if (historyRes.error && !isMissingRelation(historyRes.error)) throw historyRes.error;
      if (messagingRes.error && !isMissingRelation(messagingRes.error)) throw messagingRes.error;

      const positioning: StrategicChange[] = ((positioningRows) as Array<{
        id: string;
        action: string;
        field_path: string | null;
        created_at: string;
        user_id: string | null;
        version: number | null;
      }>).map((row) => ({
        id: `pos-${row.id}`,
        artefact: 'positioning',
        summary: humaniseAction(row.action, row.field_path, row.version),
        fieldPath: row.field_path,
        actorType: row.user_id ? 'user' : 'agent',
        actorLabel: row.user_id ? 'User' : 'Positioning Agent',
        timestamp: row.created_at,
      }));

      const messaging: StrategicChange[] = (((messagingRows) as unknown) as Array<{
        id: string;
        version: number;
        status: string;
        updated_at: string;
        updated_by: string | null;
      }>).map((row) => ({
        id: `msg-${row.id}`,
        artefact: 'messaging',
        summary: `Messaging house v${row.version} ${row.status}`,
        fieldPath: null,
        actorType: row.updated_by ? 'user' : 'system',
        actorLabel: row.updated_by ? 'User' : 'System',
        timestamp: row.updated_at,
      }));

      const merged = [...positioning, ...messaging]
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, limit);

      setChanges(merged);
    } catch (err: unknown) {
      console.error('Strategic changes fetch failed', err);
      setError(err instanceof Error ? err.message : 'Failed to load changes');
    } finally {
      setLoading(false);
    }
  }, [productId, user?.id, limit]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { changes, loading, error, refetch };
}

function humaniseAction(action: string, fieldPath: string | null, version: number | null): string {
  const fieldLabel = fieldPath
    ? fieldPath
        .split('.')
        .map((p) => p.replace(/_/g, ' '))
        .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
        .join(' → ')
    : null;
  const versionSuffix = version != null ? ` (v${version})` : '';
  switch (action) {
    case 'create':
    case 'created':
      return `Created${fieldLabel ? ` ${fieldLabel}` : ' positioning canvas'}${versionSuffix}`;
    case 'update':
    case 'updated':
      return `Updated${fieldLabel ? ` ${fieldLabel}` : ' positioning canvas'}${versionSuffix}`;
    case 'apply_suggestion':
    case 'applied_suggestion':
      return `Applied AI suggestion${fieldLabel ? ` to ${fieldLabel}` : ''}${versionSuffix}`;
    case 'dismiss_suggestion':
      return `Dismissed AI suggestion${fieldLabel ? ` for ${fieldLabel}` : ''}`;
    default:
      return `${action}${fieldLabel ? ` · ${fieldLabel}` : ''}${versionSuffix}`;
  }
}
