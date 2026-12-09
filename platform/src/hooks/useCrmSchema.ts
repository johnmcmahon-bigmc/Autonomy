import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

// ─── Types ───────────────────────────────────────────────────────────────────

export type CrmPropertyType =
  | 'string'
  | 'number'
  | 'enumeration'
  | 'date'
  | 'datetime'
  | 'bool'
  | 'phone_number'
  | string;

export interface CrmPropertyOption {
  label: string;
  value: string;
}

export interface CrmProperty {
  name: string;                  // internal API field name (e.g. "annual_revenue")
  label: string;                 // human-readable (e.g. "Annual Revenue")
  type: CrmPropertyType;
  fieldType: string;             // "text" | "number" | "select" | "date" | "checkbox" | etc.
  options?: CrmPropertyOption[]; // populated for enumeration fields
}

export interface UseCrmSchemaResult {
  properties: CrmProperty[];
  isLoading: boolean;
  refresh: () => void;
}

// ─── Browser-level cache ─────────────────────────────────────────────────────

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

interface CacheEntry {
  data: CrmProperty[];
  timestamp: number;
}

const schemaCache = new Map<string, CacheEntry>();

function cacheKey(productId: string, objectType: string) {
  return `${productId}::${objectType.toLowerCase()}`;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Fetches CRM properties for a given product + object type.
 * Results are cached in memory for 15 minutes (browser-side).
 * Call `refresh()` to force a hard bypass of the cache.
 *
 * Pass `null` for `productId` to skip fetching (e.g. when no integration connected).
 */
export function useCrmSchema(
  productId: string | null | undefined,
  objectType: string,
): UseCrmSchemaResult {
  const [properties, setProperties] = useState<CrmProperty[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const fetchProps = useCallback(async (force = false) => {
    if (!productId || !objectType) {
      setProperties([]);
      return;
    }

    const key = cacheKey(productId, objectType);
    const cached = schemaCache.get(key);

    if (!force && cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      setProperties(cached.data);
      return;
    }

    abortRef.current?.abort();
    abortRef.current = new AbortController();

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('crm-properties', {
        body: { product_id: productId, object_type: objectType },
      });

      if (error) throw error;

      const props: CrmProperty[] = data?.properties ?? [];
      schemaCache.set(key, { data: props, timestamp: Date.now() });
      setProperties(props);
    } catch (err) {
      console.warn('[useCrmSchema] fetch failed:', err);
      // Keep existing data intact on failure — don't wipe out a previously good cache
    } finally {
      setIsLoading(false);
    }
  }, [productId, objectType]);

  useEffect(() => {
    fetchProps(false);
    return () => { abortRef.current?.abort(); };
  }, [fetchProps]);

  const refresh = useCallback(() => fetchProps(true), [fetchProps]);

  return { properties, isLoading, refresh };
}
