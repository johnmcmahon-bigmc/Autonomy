import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export interface EpicTaskStats {
  epicName: string;
  totalTasks: number;
  completedTasks: number;
  progressPercentage: number;
}

export function useEpicTaskStats(epicNames: string[] = []) {
  const [stats, setStats] = useState<EpicTaskStats[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useUser();

  useEffect(() => {
    if (!user || epicNames.length === 0) return;

    const fetchEpicTaskStats = async () => {
      try {
        setIsLoading(true);
        await ensureRLSContext(user.id);

        // Fetch launches that match the epic names
        const { data: launches, error: launchError } = await supabase
          .from('launches')
          .select('id, name')
          .in('name', epicNames);

        if (launchError) throw launchError;

        if (!launches || launches.length === 0) {
          setStats([]);
          return;
        }

        // Fetch task counts for matching launches
        const { data: taskData, error: taskError } = await supabase
          .from('launch_tasks')
          .select('launch_id, status')
          .in('launch_id', launches.map(l => l.id));

        if (taskError) throw taskError;

        // Calculate stats for each epic
        const epicStats = epicNames.map(epicName => {
          const matchingLaunch = launches.find(l => l.name === epicName);
          if (!matchingLaunch) {
            return {
              epicName,
              totalTasks: 0,
              completedTasks: 0,
              progressPercentage: 0,
            };
          }

          const launchTasks = taskData?.filter(task => task.launch_id === matchingLaunch.id) || [];
          const totalTasks = launchTasks.length;
          const completedTasks = launchTasks.filter(task => task.status === 'done').length;
          const progressPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

          return {
            epicName,
            totalTasks,
            completedTasks,
            progressPercentage,
          };
        });

        setStats(epicStats);
      } catch (error) {
        console.error('Error fetching epic task stats:', error);
        setStats([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchEpicTaskStats();
  }, [user, epicNames.join(',')]);

  return { stats, isLoading };
}