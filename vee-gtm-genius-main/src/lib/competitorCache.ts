import { CompetitorHub, CompetitorMetrics, CompetitorChange } from '@/hooks/useCompetitorHub';

interface CachedCompetitorData {
  competitors: CompetitorHub[];
  metrics: CompetitorMetrics[];
  changes: CompetitorChange[];
  timestamp: number;
  version: string;
  organizationId: string;
}

const CACHE_VERSION = '1.0';
const CACHE_TTL_HOURS = 24;
const CACHE_KEY_PREFIX = 'vee_competitors_';

export function getCacheKey(organizationId: string): string {
  return `${CACHE_KEY_PREFIX}${organizationId}`;
}

export function getCachedCompetitors(organizationId: string): CachedCompetitorData | null {
  try {
    const key = getCacheKey(organizationId);
    const cached = localStorage.getItem(key);
    
    if (!cached) return null;
    
    const data: CachedCompetitorData = JSON.parse(cached);
    
    // Version check
    if (data.version !== CACHE_VERSION) {
      localStorage.removeItem(key);
      return null;
    }
    
    return data;
  } catch (error) {
    console.error('Error reading competitor cache:', error);
    return null;
  }
}

export function setCachedCompetitors(
  organizationId: string,
  competitors: CompetitorHub[],
  metrics: CompetitorMetrics[],
  changes: CompetitorChange[]
): void {
  try {
    const key = getCacheKey(organizationId);
    const data: CachedCompetitorData = {
      competitors,
      metrics,
      changes,
      timestamp: Date.now(),
      version: CACHE_VERSION,
      organizationId,
    };
    
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error('Error writing competitor cache:', error);
  }
}

export function isCacheValid(cached: CachedCompetitorData | null): boolean {
  if (!cached) return false;
  
  const ageInHours = (Date.now() - cached.timestamp) / (1000 * 60 * 60);
  return ageInHours < CACHE_TTL_HOURS;
}

export function isCacheStale(cached: CachedCompetitorData | null): boolean {
  if (!cached) return false;
  
  const ageInHours = (Date.now() - cached.timestamp) / (1000 * 60 * 60);
  return ageInHours >= CACHE_TTL_HOURS;
}

export function clearCompetitorCache(organizationId: string): void {
  try {
    const key = getCacheKey(organizationId);
    localStorage.removeItem(key);
  } catch (error) {
    console.error('Error clearing competitor cache:', error);
  }
}
