import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';


// Helper function to get the best available date from a record
function getRelevantDate(record: any, source: 'linear' | 'productboard' | 'prodpad'): string {
  switch (source) {
    case 'productboard':
      return record.shipped_at || record.release_date || record.start_date || record.productboard_created_at || new Date().toISOString();
    case 'linear':
      return record.target_date || record.start_date || record.created_at || new Date().toISOString();
    case 'prodpad':
      return record.end_date || record.start_date || record.created_at || new Date().toISOString();
    default:
      return new Date().toISOString();
  }
}

export interface LaunchCandidate {
  id: string;
  name: string;
  source: 'linear' | 'productboard' | 'prodpad';
  date: string;
  status: string;
  completionPercent?: number;
  tags?: string[];
  owner?: {
    id: string;
    name: string;
  };
  sourceData?: any;
}

export function useLaunchCandidates(productId?: string) {
  const { user } = useUser();

  const {
    data: candidates = [],
    isLoading,
    refetch,
    isFetching
  } = useQuery({
    queryKey: ['launch-candidates', productId],
    queryFn: async (): Promise<LaunchCandidate[]> => {
      if (!productId || !user?.id) return [];

      await ensureRLSContext(user.id);

      // Use RPC to avoid RLS connection-pooling bug
      const { data: integrationsData, error: intError } = await supabase.rpc('get_product_integrations' as any, {
        p_user_id: user.id,
        p_product_id: productId,
        p_types: ['linear', 'productboard', 'prodpad']
      });

      if (intError) throw intError;
      const integrations = (integrationsData as any[]) || [];

      if (integrations.length === 0) return [];

      const candidates: LaunchCandidate[] = [];

      // Fetch Linear projects
      const linearIntegration = integrations.find(i => i.integration_type === 'linear');
      if (linearIntegration) {
        const { data: linearProjects } = await supabase
          .from('linear_projects')
          .select('*')
          .eq('integration_id', linearIntegration.id);

        if (linearProjects) {
          candidates.push(...linearProjects.map((project: any) => ({
            id: `linear-${project.id}`,
            name: project.name || 'Unnamed Project',
            source: 'linear' as const,
            date: getRelevantDate(project, 'linear'),
            status: project.status || 'active',
            completionPercent: project.progress,
            tags: project.tags || [],
            sourceData: { ...project, linear_id: project.linear_id }
          })));
        }
      }

      // Fetch Productboard releases
      const productboardIntegration = integrations.find(i => i.integration_type === 'productboard');
      if (productboardIntegration) {
        const { data: productboardReleases } = await supabase
          .from('productboard_releases')
          .select('*')
          .eq('integration_id', productboardIntegration.id);

        if (productboardReleases) {
          candidates.push(...productboardReleases.map((release: any) => ({
            id: `productboard-${release.id}`,
            name: release.name || 'Unnamed Release',
            source: 'productboard' as const,
            date: getRelevantDate(release, 'productboard'),
            status: release.status || 'planning',
            tags: release.tags || [],
            sourceData: { ...release, productboard_id: release.productboard_id }
          })));
        }
      }

      // Fetch ProdPad initiatives
      const prodpadIntegration = integrations.find(i => i.integration_type === 'prodpad');
      if (prodpadIntegration) {
        const { data: prodpadInitiatives } = await supabase
          .from('prodpad_initiatives')
          .select('*')
          .eq('integration_id', prodpadIntegration.id)
          .not('status', 'eq', 'completed');

        if (prodpadInitiatives) {
          candidates.push(...prodpadInitiatives.map((initiative: any) => ({
            id: `prodpad-${initiative.prodpad_id || initiative.id}`,
            name: initiative.name || 'Unnamed Initiative',
            source: 'prodpad' as const,
            date: getRelevantDate(initiative, 'prodpad'),
            status: initiative.status || 'planning',
            sourceData: { ...initiative, prodpad_id: initiative.prodpad_id }
          })));
        }
      }

      // Sort by date (closest first)
      return candidates.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    },
    enabled: !!(productId && user?.id),
    staleTime: 30000,
  });

  return {
    candidates,
    isLoading,
    isScanning: isLoading || isFetching,
    refetch
  };
}