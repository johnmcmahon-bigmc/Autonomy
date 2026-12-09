import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { getCachedCompetitors, setCachedCompetitors, isCacheStale } from '@/lib/competitorCache';

export interface CompetitorHub {
  id: string;
  organization_id: string;
  name: string;
  website?: string;
  blurb?: string;
  logo_url?: string;
  tags?: string[];
  category?: string;
  threat_score?: number;
  relevance_rank?: number;
  relevance_rationale?: string;
  quadrant_execution?: number;
  quadrant_vision?: number;
  quadrant_placement?: string;
  swot?: any;
  differentiators?: string[];
  recent_developments?: any;
  pricing?: any;
  functionality_matrix?: any;
  source?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface CompetitorMetrics {
  id: string;
  organization_id: string;
  competitor_id: string;
  date: string;
  market_penetration?: number;
  functional_breadth?: number;
  csat?: number;
  ability_to_execute?: number;
  innovation_pace?: number;
  brand?: number;
  created_at: string;
}

export interface CompetitorChange {
  id: string;
  organization_id: string;
  competitor_id: string;
  detected_at: string;
  source?: string;
  change_type: 'pricing' | 'product' | 'announcement' | 'doc_update' | 'review_trend' | 'other';
  summary?: string;
  diff?: any;
  impacts?: any;
  confidence?: number;
  reviewed_by?: string;
  status: 'pending' | 'reviewed' | 'dismissed';
  created_at: string;
}

export function useCompetitorHub(organizationId?: string) {
  const [competitors, setCompetitors] = useState<CompetitorHub[]>([]);
  const [metrics, setMetrics] = useState<CompetitorMetrics[]>([]);
  const [changes, setChanges] = useState<CompetitorChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [isStale, setIsStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();

  const fetchCompetitors = useCallback(async () => {
    if (!organizationId || !user?.id) {
      setLoading(false);
      return;
    }

    // Load cached data immediately
    const cached = getCachedCompetitors(organizationId);
    if (cached) {
      setCompetitors(cached.competitors);
      setMetrics(cached.metrics);
      setChanges(cached.changes);
      setIsStale(isCacheStale(cached));
      setLoading(false);
    }

    try {
      setLoading(true);
      await ensureRLSContext(user.id);

      const { data: competitorsData, error: competitorsError } = await supabase
        .from('comp_competitors')
        .select('*')
        .eq('organization_id', organizationId)
        .order('relevance_rank', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false });

      if (competitorsError) throw competitorsError;

      const { data: metricsData, error: metricsError } = await supabase
        .from('comp_competitor_metrics')
        .select('*')
        .eq('organization_id', organizationId)
        .order('date', { ascending: false });

      if (metricsError) throw metricsError;

      const { data: changesData, error: changesError } = await supabase
        .from('comp_competitor_changes')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('status', 'pending')
        .order('detected_at', { ascending: false })
        .limit(20);

      if (changesError) throw changesError;

      setCompetitors((competitorsData || []) as CompetitorHub[]);
      setMetrics(metricsData || []);
      setChanges(changesData || []);
      setIsStale(false);
      
      // Update cache with fresh data
      if (competitorsData && metricsData && changesData) {
        setCachedCompetitors(organizationId, competitorsData as CompetitorHub[], metricsData, changesData);
      }
    } catch (error: any) {
      console.error('Error fetching competitor data:', error);
      setError(error.message);
      // Keep cached data on error, don't show toast if we have cached data
      if (!cached) {
        toast({
          title: "Error loading competitors",
          description: error.message,
          variant: "destructive",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [organizationId, user?.id, toast]);

  const addCompetitor = useCallback(async (competitorData: Omit<CompetitorHub, 'id' | 'created_at' | 'updated_at'>) => {
    if (!user?.id) return;

    try {
      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('comp_competitors')
        .insert({
          ...competitorData,
          created_by: user.id,
        })
        .select()
        .single();

      if (error) throw error;

      setCompetitors(prev => [data as CompetitorHub, ...prev]);
      toast({
        title: "Competitor added",
        description: `${data.name} has been added successfully.`,
      });

      return data;
    } catch (error: any) {
      console.error('Error adding competitor:', error);
      toast({
        title: "Error adding competitor",
        description: error.message,
        variant: "destructive",
      });
    }
  }, [user?.id, toast]);

  const updateCompetitor = useCallback(async (id: string, updates: Partial<CompetitorHub>) => {
    if (!user?.id) return;

    try {
      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('comp_competitors')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      setCompetitors(prev => prev.map(comp => comp.id === id ? data as CompetitorHub : comp));
      toast({
        title: "Competitor updated",
        description: `${data.name} has been updated successfully.`,
      });

      return data;
    } catch (error: any) {
      console.error('Error updating competitor:', error);
      toast({
        title: "Error updating competitor",
        description: error.message,
        variant: "destructive",
      });
    }
  }, [user?.id, toast]);

  const deleteCompetitor = useCallback(async (id: string) => {
    if (!user?.id) return;

    try {
      await ensureRLSContext(user.id);

      // Get competitor details before deletion for tracking
      const { data: competitor } = await supabase
        .from('comp_competitors')
        .select('name, organization_id')
        .eq('id', id)
        .single();

      // Create a change log entry for the deletion
      if (competitor) {
        await supabase
          .from('comp_competitor_changes')
          .insert({
            organization_id: competitor.organization_id,
            competitor_id: id,
            change_type: 'other',
            summary: `Competitor "${competitor.name}" was manually deleted`,
            status: 'reviewed',
            reviewed_by: user.id,
            impacts: { action: 'deleted' }
          });
      }

      // Delete the competitor
      const { error } = await supabase
        .from('comp_competitors')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setCompetitors(prev => prev.filter(comp => comp.id !== id));
      toast({
        title: "Competitor deleted",
        description: "Competitor has been deleted successfully.",
      });
    } catch (error: any) {
      console.error('Error deleting competitor:', error);
      toast({
        title: "Error deleting competitor",
        description: error.message,
        variant: "destructive",
      });
    }
  }, [user?.id, toast]);

  useEffect(() => {
    fetchCompetitors();
  }, [fetchCompetitors]);

  const runDiscovery = useCallback(async (productId: string, forceRescan = false) => {
    if (!user?.id || !organizationId) return;
    
    setLoading(true);
    try {
      console.log('Starting orchestrator discovery...', { productId, organizationId, forceRescan });
      
      const { data, error } = await supabase.functions.invoke('competitor-orchestrator', {
        body: { productId, organizationId, forceRescan }
      });

      console.log('Orchestrator response:', { data, error });

      if (error) {
        console.error('Edge function error:', error);
        throw new Error(error.message || 'Edge function error');
      }
      
      if (!data?.success) {
        throw new Error(data?.error || 'Orchestrator failed');
      }

      toast({
        title: "AI Discovery Complete",
        description: `Found ${data.competitors_found} competitors, ${data.competitors_inserted} inserted/updated using ${data.model_used}`,
      });

      await fetchCompetitors();
      return data;
    } catch (error: any) {
      console.error('Error running orchestrator:', error);
      setError(error.message);
      toast({
        title: "Discovery failed",
        description: error.message || "Failed to run competitor discovery. Check console for details.",
        variant: "destructive",
      });
      throw error;
    } finally {
      setLoading(false);
    }
  }, [user?.id, organizationId, fetchCompetitors, toast]);

  const refreshIntel = useCallback(async (organizationId: string, productId: string) => {
    if (!user?.id) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('competitor-monitoring', {
        body: { organizationId, productId }
      });

      if (error) throw error;

      await fetchCompetitors();
      return data;
    } catch (error: any) {
      console.error('Error refreshing competitor intel:', error);
      setError(error.message);
      toast({
        title: "Refresh failed",
        description: error.message,
        variant: "destructive",
      });
      throw error;
    } finally {
      setLoading(false);
    }
  }, [user?.id, fetchCompetitors, toast]);

  return {
    competitors,
    metrics,
    changes,
    loading,
    isStale,
    error,
    addCompetitor,
    updateCompetitor,
    deleteCompetitor,
    runDiscovery,
    refreshIntel,
    refetch: fetchCompetitors,
  };
}
