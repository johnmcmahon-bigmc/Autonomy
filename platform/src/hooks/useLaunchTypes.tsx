import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useToast } from '@/hooks/use-toast';

interface LaunchType {
  id: string;
  name: string;
  description: string;
  category: string;
  created_at: string;
  updated_at: string;
}

export function useLaunchTypes() {
  const [launchTypes, setLaunchTypes] = useState<LaunchType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useUser();
  const { toast } = useToast();

  const fetchLaunchTypes = async () => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    try {
      await ensureRLSContext(user.id);
      
      const { data, error: fetchError } = await supabase
        .from('launch_types')
        .select('*')
        .order('name');

      if (fetchError) throw fetchError;

      setLaunchTypes(data || []);
      setError(null);
    } catch (err) {
      console.error('Error fetching launch types:', err);
      setError((err as Error).message);
      toast({
        title: "Error loading launch types",
        description: "Failed to load launch types. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLaunchTypes();
  }, [user]);

  const refetch = () => {
    setIsLoading(true);
    fetchLaunchTypes();
  };

  return {
    launchTypes,
    isLoading,
    error,
    refetch
  };
}