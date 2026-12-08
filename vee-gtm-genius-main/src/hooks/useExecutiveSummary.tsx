import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { extractEdgeFunctionError } from '@/lib/edgeFunctionError';

export interface ExecutiveSummaryData {
  releaseOverview: {
    oneSentence: string;
    themes: string[];
    valueNarrative: string;
  };
  personasAndJTBD: Array<{
    persona: string;
    primaryJobsToBeDone: string[];
    painsRelieved: string[];
    proofPointsWeShouldShow: string[];
  }>;
  idealCustomerProfile: {
    industry: string;
    size: string;
    region: string;
    maturity: string;
    positioning: string;
  };
  goToMarketAngles: {
    priorityMotions: string[];
    launchHooks: string[];
    channelsToPrioritise: string[];
    suggestedAssets: string[];
  };
  launchEvents: Array<{
    eventName: string;
    eventPurpose: string;
    audience: string;
  }>;
  risksAssumptionsDependencies: {
    risks: string[];
    assumptions: string[];
    dependencies: string[];
  };
  editorHtml?: string;
}

export interface ExecutiveSummary {
  id: string;
  launch_id: string;
  productboard_release_id: string | null;
  features_hash: string;
  data: ExecutiveSummaryData;
  generated_at: string;
  created_at: string;
  updated_at: string;
}

export function useExecutiveSummary(launchId?: string) {
  const [summary, setSummary] = useState<ExecutiveSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useUser();

  useEffect(() => {
    if (!launchId || !user) {
      setIsLoading(false);
      return;
    }

    const fetchSummary = async () => {
      try {
        setIsLoading(true);
        await ensureRLSContext(user.id);

        const { data, error } = await supabase
          .from('executive_summaries')
          .select('*')
          .eq('launch_id', launchId)
          .order('generated_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error && error.code !== 'PGRST116') {
          throw error;
        }

        setSummary(data as unknown as ExecutiveSummary | null);
      } catch (err: any) {
        console.error('Error fetching executive summary:', err);
        setError(err.message || 'Failed to fetch executive summary');
      } finally {
        setIsLoading(false);
      }
    };

    fetchSummary();
  }, [launchId, user]);

  const generateSummary = async (productboardReleaseId?: string, dryRun = false, prodpadInitiativeId?: string) => {
    if (!launchId || !user) return null;

    try {
      await ensureRLSContext(user.id);

      // If we have a ProdPad initiative ID, add it to the launch metadata
      if (prodpadInitiativeId) {
        await supabase
          .from('launches')
          .update({ 
            metadata: { 
              prodpad_initiative_id: prodpadInitiativeId,
              initiativeId: prodpadInitiativeId
            }
          })
          .eq('id', launchId);
      }

      const { data, error } = await supabase.functions.invoke('launch-executive-summary', {
        body: {
          launch_id: launchId,
          productboard_release_id: productboardReleaseId,
          dry_run: dryRun
        }
      });

      if (error) {
        console.error('Supabase function invoke error:', error);
        throw await extractEdgeFunctionError(error, data);
      }

      if (data?.error) {
        const errorMessage = getErrorMessage(data.errorCode, data.error);
        throw new Error(errorMessage);
      }

      // Handle dry run response
      if (dryRun) {
        return {
          features: data.features,
          featureCount: data.featureCount,
          debugId: data.debugId
        };
      }

      const newSummary = {
        id: 'temp-id',
        launch_id: launchId,
        productboard_release_id: productboardReleaseId || null,
        features_hash: 'temp-hash',
        data: data.data,
        generated_at: data.generated_at || new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      } as ExecutiveSummary;

      setSummary(newSummary);
      
      // If not a dry run, re-fetch the latest summary to ensure we have the correct ID
      if (!dryRun && launchId) {
        try {
          const { data: latestSummary, error: fetchError } = await supabase
            .from('executive_summaries')
            .select('*')
            .eq('launch_id', launchId)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();
            
          if (fetchError) {
            console.error('Error fetching latest summary:', fetchError);
          } else if (latestSummary) {
            setSummary(latestSummary as unknown as ExecutiveSummary);
          }
        } catch (refetchErr) {
          console.error('Error refetching summary:', refetchErr);
        }
      }
      
      return newSummary;
    } catch (err: any) {
      console.error('Error generating executive summary:', err);
      const errorMessage = err.message || 'Failed to generate executive summary';
      setError(errorMessage);
      throw err;
    }
  };

  const getErrorMessage = (errorCode?: string, fallbackMessage?: string): string => {
    switch (errorCode) {
      case 'MISSING_LAUNCH_ID':
        return 'Launch ID is missing. Please try refreshing the page.';
      case 'LAUNCH_NOT_FOUND':
        return 'Launch not found. Please ensure the launch exists and try again.';
      case 'PRODUCT_NOT_FOUND':
        return 'Product context missing. Please ensure the launch is properly linked to a product.';
      case 'PORTFOLIO_NOT_FOUND':
        return 'Portfolio context missing. Please ensure the product is properly configured.';
      case 'TEAM_NOT_FOUND':
        return 'Team context missing. Please check your team setup.';
      case 'ORGANIZATION_NOT_FOUND':
        return 'Organization context missing. Please check your organization setup.';
      case 'GENERATION_FAILED':
        return 'AI generation failed. Please try again in a few moments.';
      case 'PB_API_ERROR':
        return 'Failed to fetch features from Productboard. Please check the release ID and integration.';
      case 'PB_ASSIGNMENTS_NON_2XX':
        return 'Unable to access Productboard feature assignments. Please check your integration setup.';
      case 'PB_FEATURES_NON_2XX':
        return 'Unable to fetch feature details from Productboard. Please try again.';
      default:
        return fallbackMessage || 'An unexpected error occurred. Please try again.';
    }
  };

  const saveEditorContent = async (html: string) => {
    if (!summary || !user) return;

    try {
      await ensureRLSContext(user.id);

      // Parse HTML back to structured data for card view
      const { parseHtmlToJson } = await import('@/lib/summaryDoc');
      const parsedData = parseHtmlToJson(html);

      // Deep merge to preserve existing data and prevent loss
      const updatedData = {
        releaseOverview: {
          ...summary.data.releaseOverview,
          ...parsedData.releaseOverview
        },
        personasAndJTBD: parsedData.personasAndJTBD?.length 
          ? parsedData.personasAndJTBD 
          : summary.data.personasAndJTBD,
        idealCustomerProfile: {
          ...summary.data.idealCustomerProfile,
          ...parsedData.idealCustomerProfile
        },
        goToMarketAngles: {
          ...summary.data.goToMarketAngles,
          ...parsedData.goToMarketAngles
        },
        launchEvents: parsedData.launchEvents?.length 
          ? parsedData.launchEvents 
          : summary.data.launchEvents || [],
        risksAssumptionsDependencies: {
          ...summary.data.risksAssumptionsDependencies,
          ...parsedData.risksAssumptionsDependencies
        },
        editorHtml: html
      };

      const { error } = await supabase
        .from('executive_summaries')
        .update({ data: updatedData })
        .eq('id', summary.id);

      if (error) throw error;

      setSummary(prev => prev ? {
        ...prev,
        data: updatedData
      } : null);
    } catch (err: any) {
      console.error('Error saving editor content:', err);
      throw new Error('Failed to save changes');
    }
  };

  return {
    summary,
    isLoading,
    error,
    generateSummary,
    saveEditorContent,
    setSummary
  };
}