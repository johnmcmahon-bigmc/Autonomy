
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export interface LaunchTask {
  id: string;
  launch_id: string;
  stage: 'pre_launch' | 'launch' | 'post_launch';
  sub_stage: 'planning' | 'content_assets' | 'channels_motions' | 'enablement' | 'monitoring' | 'retro' | null;
  title: string;
  description: string | null;
  status: 'todo' | 'in_progress' | 'done';
  due_date: string | null;
  owner_id: string | null;
  task_owner_id: string | null;
  notify: boolean;
  notify_channel_id: string | null;
  ai_suggested: boolean;
  sort_order: number | null;
  created_at: string;
  updated_at: string;
}

export function useLaunchTasks(launchId?: string) {
  const [tasks, setTasks] = useState<LaunchTask[]>([]);
  const [isLoading, setIsLoading] = useState(true); // Start as loading
  const [error, setError] = useState<string | null>(null);
  const { user } = useUser();

  useEffect(() => {
    // Keep loading true until both launchId and user are available
    if (!launchId || !user) {
      console.log('useLaunchTasks: waiting for launchId/user', { launchId: !!launchId, user: !!user });
      setIsLoading(true);
      return;
    }

    const fetchTasks = async () => {
      try {
        setIsLoading(true);
        await ensureRLSContext(user.id);

        const { data, error } = await supabase
          .from('launch_tasks')
          .select('*')
          .eq('launch_id', launchId)
          .order('sort_order');

        if (error) throw error;

        // Type assertion to ensure proper typing
        const typedTasks = (data || []).map(task => ({
          ...task,
          stage: task.stage as 'pre_launch' | 'launch' | 'post_launch',
          sub_stage: task.sub_stage as 'planning' | 'content_assets' | 'channels_motions' | 'enablement' | 'monitoring' | 'retro' | null,
          status: task.status as 'todo' | 'in_progress' | 'done'
        }));

        setTasks(typedTasks);
      } catch (err) {
        console.error('Error fetching launch tasks:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch tasks');
        setTasks([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTasks();
  }, [launchId, user]);

  const updateTaskOwner = async (taskId: string, ownerId: string | null) => {
    if (!user) return;

    try {
      await ensureRLSContext(user.id);
      
      const { error } = await supabase
        .from('launch_tasks')
        .update({ task_owner_id: ownerId })
        .eq('id', taskId);

      if (error) throw error;

      setTasks(prev => prev.map(task => 
        task.id === taskId ? { ...task, task_owner_id: ownerId } : task
      ));
    } catch (err) {
      console.error('Error updating task owner:', err);
      throw err;
    }
  };

  const updateTaskStatus = async (taskId: string, completed: boolean) => {
    if (!user) return;

    try {
      await ensureRLSContext(user.id);
      
      const { error } = await supabase
        .from('launch_tasks')
        .update({ status: completed ? 'done' : 'todo' })
        .eq('id', taskId);

      if (error) throw error;

      setTasks(prev => prev.map(task => 
        task.id === taskId 
          ? { ...task, status: completed ? 'done' : 'todo' }
          : task
      ));
    } catch (err) {
      console.error('Error updating task status:', err);
      throw err;
    }
  };

  const bulkUpdateTaskOwners = async (taskIds: string[], ownerId: string | null) => {
    if (!user) return;

    try {
      await ensureRLSContext(user.id);
      
      const { error } = await supabase
        .from('launch_tasks')
        .update({ task_owner_id: ownerId })
        .in('id', taskIds);

      if (error) throw error;

      setTasks(prev => prev.map(task => 
        taskIds.includes(task.id) ? { ...task, task_owner_id: ownerId } : task
      ));
    } catch (err) {
      console.error('Error bulk updating task owners:', err);
      throw err;
    }
  };

  const bulkUpdateTaskDueDates = async (taskIds: string[], dueDate: string | null) => {
    if (!user) return;

    try {
      await ensureRLSContext(user.id);
      
      const { error } = await supabase
        .from('launch_tasks')
        .update({ due_date: dueDate })
        .in('id', taskIds);

      if (error) throw error;

      setTasks(prev => prev.map(task => 
        taskIds.includes(task.id) ? { ...task, due_date: dueDate } : task
      ));
    } catch (err) {
      console.error('Error bulk updating task due dates:', err);
      throw err;
    }
  };

  return {
    tasks,
    isLoading,
    error,
    updateTaskOwner,
    updateTaskStatus,
    bulkUpdateTaskOwners,
    bulkUpdateTaskDueDates,
  };
}
