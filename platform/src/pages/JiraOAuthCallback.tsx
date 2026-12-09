import React, { useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export const JiraOAuthCallback: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const handleCallback = async () => {
      console.log('=== JIRA OAUTH CALLBACK START ===')
      console.log('Current URL:', window.location.href)
      
      const code = searchParams.get('code');
      const state = searchParams.get('state');
      const error = searchParams.get('error');
      const errorDescription = searchParams.get('error_description');

      console.log('OAuth callback parameters:', {
        code: code ? 'PRESENT' : 'MISSING',
        state: state ? 'PRESENT' : 'MISSING',
        error: error || 'NONE',
        errorDescription: errorDescription || 'NONE'
      });

      if (error) {
        console.error('OAuth error received:', { error, errorDescription });
        toast({
          title: "Authentication Failed",
          description: error === 'access_denied' ? 'User cancelled the authorization' : `Authentication error: ${error}`,
          variant: "destructive"
        });
        navigate('/integrations');
        return;
      }

      if (!code || !state) {
        console.error('OAuth validation failed - missing code or state');
        toast({
          title: "Authentication Failed",
          description: "Invalid authentication response - please try again",
          variant: "destructive"
        });
        navigate('/integrations');
        return;
      }

      try {
        console.log('Processing OAuth callback via edge function...');
        
        // The edge function handles the complete OAuth callback (GET request)
        // by redirecting the user to this callback URL, but the actual token exchange
        // happens in the edge function's GET handler, not here.
        
        // Check if we got the success parameter from the edge function redirect
        const jiraConnected = searchParams.get('jira_connected');
        
        if (jiraConnected === 'true') {
          console.log('Jira connection successful, redirecting to integrations');
          toast({
            title: "Connected to Jira",
            description: "Your Jira integration has been set up successfully!",
          });
          navigate('/integrations');
        } else {
          // This callback was triggered by the OAuth redirect, but the edge function
          // should have already processed it. If we're here, something went wrong.
          console.error('OAuth callback reached React component without success indicator');
          toast({
            title: "Authentication Failed",
            description: "Failed to complete Jira authentication - please try again",
            variant: "destructive"
          });
          navigate('/integrations');
        }

      } catch (error) {
        console.error('OAuth callback error:', error);
        toast({
          title: "Authentication Failed",
          description: error instanceof Error ? error.message : "Failed to complete Jira authentication",
          variant: "destructive"
        });
        navigate('/integrations');
      }
    };

    handleCallback();
  }, [searchParams, navigate, toast]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h2 className="text-xl font-semibold mb-2">Completing Jira Authentication...</h2>
        <p className="text-muted-foreground">Please wait while we set up your connection.</p>
      </div>
    </div>
  );
};