
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { withRLSContext } from '@/lib/supabaseRLS';

interface OnboardingProgress {
  id: string;
  user_id: string;
  organization_setup: boolean;
  document_upload: boolean;
  integration_setup: boolean;
  prompt_execution: boolean;
  completed: boolean;
}

export function useOnboarding() {
  const { user } = useAuth();
  const [progress, setProgress] = useState<OnboardingProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (user) {
      fetchOnboardingProgress();
    }
  }, [user]);

  const fetchOnboardingProgress = async () => {
    if (!user) return;

    try {
      setError(null);

      await withRLSContext(user.id, async () => {
        const { data, error } = await supabase
          .from('onboarding_progress')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        if (error) {
          console.error('Error fetching onboarding progress:', error);
          setError(error.message);
          return;
        }

        if (data) {
          setProgress(data);
        } else {
          const { data: newProgress, error: createError } = await supabase
            .from('onboarding_progress')
            .insert({ user_id: user.id })
            .select()
            .single();

          if (createError) {
            console.error('Error creating onboarding progress:', createError);
            setError(createError.message);
            return;
          }

          setProgress(newProgress);
        }
      });
    } catch (error: any) {
      console.error('Error fetching onboarding progress:', error);
      setError(error.message || 'Failed to fetch onboarding progress');
      toast({
        title: "Error loading onboarding progress",
        description: error.message || "Failed to fetch onboarding progress. Please refresh the page.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const updateProgress = async (updates: Partial<OnboardingProgress>) => {
    if (!user || !progress) return;

    try {
      await withRLSContext(user.id, async () => {
        const { data, error } = await supabase
          .from('onboarding_progress')
          .update(updates)
          .eq('user_id', user.id)
          .select()
          .single();

        if (error) {
          console.error('Error updating onboarding progress:', error);
          toast({
            title: "Error updating progress",
            description: "Failed to save your progress. Please try again.",
            variant: "destructive",
          });
          return;
        }

        setProgress(data);
      });
    } catch (error: any) {
      console.error('Error updating onboarding progress:', error);
      toast({
        title: "Error updating progress",
        description: error.message || "Failed to save your progress. Please try again.",
        variant: "destructive",
      });
    }
  };

  const [currentStep, setCurrentStep] = useState<number>(1);

  const getDefaultStep = () => {
    if (!progress) return 1;

    if (!progress.organization_setup) return 1;
    if (!progress.document_upload) return 2;
    if (!progress.integration_setup) return 3;
    if (!progress.prompt_execution) return 4;
    return 5; // Completed
  };

  const getCurrentStep = () => currentStep;

  const goToStep = (step: number) => {
    setCurrentStep(step);
  };

  const goToNextStep = () => {
    console.log('goToNextStep called, current step:', currentStep);
    const nextStep = Math.min(currentStep + 1, 4);
    console.log('setting next step to:', nextStep);
    setCurrentStep(nextStep);

    // Also update progress to trigger auto-advancement
    if (progress) {
      const defaultStep = getDefaultStep();
      if (defaultStep <= nextStep) {
        // We're caught up, so this manual advancement is fine
        return;
      }
    }
  };

  const goToPreviousStep = () => {
    console.log('goToPreviousStep called, current step:', currentStep);
    const prevStep = Math.max(currentStep - 1, 1);
    console.log('setting prev step to:', prevStep);
    setCurrentStep(prevStep);
  };

  // Auto-advance to next step when progress changes
  useEffect(() => {
    if (progress) {
      const defaultStep = getDefaultStep();
      // Auto-advance to the next incomplete step
      if (defaultStep > currentStep) {
        console.log(`Auto-advancing from step ${currentStep} to step ${defaultStep}`);
        setCurrentStep(defaultStep);
      }
    }
  }, [progress, currentStep]);

  const isCompleted = () => {
    const dbCompleted = progress?.completed || false;
    const localCompleted = localStorage.getItem('vee-onboarding-completed') === 'true';
    const completed = dbCompleted || localCompleted;
    
    if (completed && !dbCompleted) {
      console.log('Onboarding completed via localStorage flag');
    }
    
    return completed;
  };

  return {
    progress,
    loading,
    error,
    updateProgress,
    getCurrentStep,
    goToStep,
    goToNextStep,
    goToPreviousStep,
    isCompleted,
    refreshProgress: fetchOnboardingProgress,
  };
}
