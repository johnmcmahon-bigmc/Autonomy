import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

// Helper function to get the best available date from a record
function getRelevantDate(record: any, source: 'linear' | 'productboard' | 'prodpad'): string | undefined {
  switch (source) {
    case 'productboard':
      return record.shipped_at || record.release_date || record.start_date || record.productboard_created_at;
    case 'linear':
      return record.target_date || record.start_date || record.created_at;
    case 'prodpad':
      return record.end_date || record.start_date || record.created_at;
    default:
      return undefined;
  }
}

export interface ImportableEpic {
  id: string;
  name: string;
  description?: string;
  source: 'linear' | 'productboard' | 'prodpad';
  status: string;
  date?: string;
  owner?: {
    id: string;
    name: string;
  };
  sourceData?: any;
}

export function useMissionImport(productId?: string) {
  const { user } = useUser();

  const {
    data: epics = [],
    isLoading,
    refetch,
    isFetching
  } = useQuery({
    queryKey: ['mission-import', productId],
    queryFn: async (): Promise<ImportableEpic[]> => {
      if (!productId || !user?.id) return [];

      await ensureRLSContext(user.id);

      const epics: ImportableEpic[] = [];

      // Get integrations for this product
      const { data: integrations } = await supabase
        .from('integrations')
        .select('id, integration_type')
        .eq('product_id', productId)
        .in('integration_type', ['linear', 'productboard', 'prodpad']);

      if (!integrations || integrations.length === 0) return [];

      // Fetch Linear projects/issues
      const linearIntegration = integrations.find(i => i.integration_type === 'linear');
      if (linearIntegration) {
        const { data: linearProjects } = await supabase
          .from('linear_projects')
          .select('*')
          .eq('integration_id', linearIntegration.id);

        if (linearProjects) {
          epics.push(...linearProjects.map((project: any) => ({
            id: `linear-${project.linear_id || project.id}`,
            name: project.name || 'Unnamed Project',
            description: project.description,
            source: 'linear' as const,
            status: project.status || 'active',
            date: getRelevantDate(project, 'linear'),
            sourceData: { ...project, linear_id: project.linear_id }
          })));
        }
      }

      // Fetch Productboard features/releases
      const productboardIntegration = integrations.find(i => i.integration_type === 'productboard');
      if (productboardIntegration) {
        const { data: productboardReleases } = await supabase
          .from('productboard_releases')
          .select('*')
          .eq('integration_id', productboardIntegration.id);

        if (productboardReleases) {
          epics.push(...productboardReleases.map((release: any) => ({
            id: `productboard-${release.productboard_id || release.id}`,
            name: release.name || 'Unnamed Release',
            description: release.description,
            source: 'productboard' as const,
            status: release.status || 'planning',
            date: getRelevantDate(release, 'productboard'),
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
          .eq('integration_id', prodpadIntegration.id);

        if (prodpadInitiatives) {
          epics.push(...prodpadInitiatives.map((initiative: any) => ({
            id: `prodpad-${initiative.prodpad_id || initiative.id}`,
            name: initiative.name || 'Unnamed Initiative',
            description: initiative.description,
            source: 'prodpad' as const,
            status: initiative.status || 'planning',
            date: getRelevantDate(initiative, 'prodpad'),
            sourceData: { ...initiative, prodpad_id: initiative.prodpad_id }
          })));
        }
      }

      // Sort by date (newest first)
      return epics.sort((a, b) => {
        const dateA = a.date ? new Date(a.date) : new Date(0);
        const dateB = b.date ? new Date(b.date) : new Date(0);
        return dateB.getTime() - dateA.getTime();
      });
    },
    enabled: !!(productId && user?.id),
    staleTime: 30000,
  });

  return {
    epics,
    isLoading,
    isScanning: isLoading || isFetching,
    refetch
  };
}