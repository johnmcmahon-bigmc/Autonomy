import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface HubSpotSearchResult {
  id: string;
  name: string;
  type: 'deal' | 'list' | 'company';
  amount?: number;
  stage?: string;
  size?: number;
  domain?: string;
  industry?: string;
  employees?: number;
  closeDate?: string;
}

export const useHubSpotSearch = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<HubSpotSearchResult[]>([]);

  const searchHubSpot = async (query: string, type: 'deals' | 'lists' | 'companies') => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('hubspot-search', {
        body: { query: query.trim(), type }
      });

      if (error) {
        console.error('HubSpot search error:', error);
        setResults([]);
        return;
      }

      setResults(data?.results || []);
    } catch (error) {
      console.error('Search failed:', error);
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  const getListContacts = async (listId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('hubspot-list-contacts', {
        body: { listId }
      });

      if (error) {
        console.error('List contacts error:', error);
        return [];
      }

      return data?.contacts || [];
    } catch (error) {
      console.error('Failed to get list contacts:', error);
      return [];
    }
  };

  return {
    isLoading,
    results,
    searchHubSpot,
    getListContacts,
    clearResults: () => setResults([])
  };
};