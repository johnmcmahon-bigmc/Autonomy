import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export interface LaunchTaskStats {
  launchId: string;
  totalTasks: number;
  completedTasks: number;
  progressPercentage: number;
}

export function useLaunchTaskStats(launchIds: string[] = []) {
  const [stats, setStats] = useState<LaunchTaskStats[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useUser();

  useEffect(() => {
    if (!user || launchIds.length === 0) return;

    const fetchTaskStats = async () => {
      try {
        setIsLoading(true);
        await ensureRLSContext(user.id);

        // Fetch task counts for all launches
        const { data, error } = await supabase
          .from('launch_tasks')
          .select('launch_id, status')
          .in('launch_id', launchIds);

        if (error) throw error;

        // Calculate stats for each launch
        const launchStats = launchIds.map(launchId => {
          const launchTasks = data?.filter(task => task.launch_id === launchId) || [];
          const totalTasks = launchTasks.length;
          const completedTasks = launchTasks.filter(task => task.status === 'done').length;
          const progressPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

          return {
            launchId,
            totalTasks,
            completedTasks,
            progressPercentage,
          };
        });

        setStats(launchStats);
      } catch (error) {
        console.error('Error fetching launch task stats:', error);
        setStats([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTaskStats();
  }, [user, launchIds.join(',')]);

  return { stats, isLoading };
}