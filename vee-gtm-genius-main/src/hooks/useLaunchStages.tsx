
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export interface LaunchStage {
  id: string;
  launch_id: string;
  stage_key: 'pre_launch' | 'launch' | 'post_launch';
  name: string;
  stage_owner_id: string | null;
  sort_order: number | null;
  created_at: string;
  updated_at: string;
}

export function useLaunchStages(launchId?: string) {
  const [stages, setStages] = useState<LaunchStage[]>([]);
  const [isLoading, setIsLoading] = useState(true); // Start as loading
  const [error, setError] = useState<string | null>(null);
  const { user } = useUser();

  useEffect(() => {
    // Keep loading true until both launchId and user are available
    if (!launchId || !user) {
      console.log('useLaunchStages: waiting for launchId/user', { launchId: !!launchId, user: !!user });
      setIsLoading(true);
      return;
    }

    const fetchStages = async () => {
      try {
        setIsLoading(true);
        await ensureRLSContext(user.id);

        const { data, error } = await supabase
          .from('launch_stages')
          .select('*')
          .eq('launch_id', launchId)
          .order('sort_order');

        if (error) throw error;

        // Type assertion to ensure proper typing
        const typedStages = (data || []).map(stage => ({
          ...stage,
          stage_key: stage.stage_key as 'pre_launch' | 'launch' | 'post_launch'
        }));

        setStages(typedStages);
      } catch (err) {
        console.error('Error fetching launch stages:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch stages');
        setStages([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStages();
  }, [launchId, user]);

  const updateStageOwner = async (stageId: string, ownerId: string | null) => {
    if (!user) return;

    try {
      await ensureRLSContext(user.id);
      
      const { error } = await supabase
        .from('launch_stages')
        .update({ stage_owner_id: ownerId })
        .eq('id', stageId);

      if (error) throw error;

      setStages(prev => prev.map(stage => 
        stage.id === stageId ? { ...stage, stage_owner_id: ownerId } : stage
      ));
    } catch (err) {
      console.error('Error updating stage owner:', err);
      throw err;
    }
  };

  return {
    stages,
    isLoading,
    error,
    updateStageOwner,
  };
}
