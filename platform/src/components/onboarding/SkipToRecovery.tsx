import { Button } from "@/components/ui/button";
import { AlertTriangle, ArrowRight } from "@/components/icons/ds";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

export function SkipToRecovery() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const handleSkipToDashboard = async () => {
    if (!user) return;
    
    setLoading(true);
    try {
      // Set RLS context
      await supabase.rpc('set_clerk_user_context' as any, { p_user_id: user.id });
      
      // Check if user has any team membership
      const { data: teamMembers } = await supabase
        .from('team_members')
        .select('team_id')
        .eq('user_id', user.id);

      if (teamMembers && teamMembers.length > 0) {
        // User has organization setup, mark onboarding as complete
        await supabase
          .from('onboarding_progress')
          .update({ 
            completed: true,
            organization_setup: true,
            updated_at: new Date().toISOString()
          })
          .eq('user_id', user.id);

        toast({
          title: "Redirecting to Dashboard",
          description: "Your existing setup was found. Taking you to the dashboard.",
        });

        navigate('/star-registry');
      } else {
        toast({
          title: "Setup Required",
          description: "Please complete the organization setup first.",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Error checking user setup:', error);
      toast({
        title: "Error",
        description: "Failed to check your setup. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRestartOnboarding = () => {
    // Clear any stuck state and restart
    navigate('/onboarding', { replace: true });
    window.location.reload();
  };

  return (
    <div className="fixed bottom-4 right-4 bg-background border rounded-ds-8 p-4 shadow-card max-w-sm">
      <div className="flex items-start space-x-3">
        <AlertTriangle className="w-5 h-5 text-[#594CE8] mt-0.5" />
        <div className="flex-1">
          <h3 className="font-semibold text-sm mb-1">Stuck in Setup?</h3>
          <p className="text-xs text-muted-foreground mb-3">
            Having trouble with onboarding? These options can help.
          </p>
          <div className="space-y-2">
            <Button 
              onClick={handleSkipToDashboard}
              size="sm" 
              variant="outline"
              className="w-full text-xs"
              disabled={loading}
            >
              {loading ? "Checking..." : "Skip to Dashboard"}
              <ArrowRight className="w-3 h-3 ml-1" />
            </Button>
            <Button 
              onClick={handleRestartOnboarding}
              size="sm" 
              variant="ghost"
              className="w-full text-xs"
            >
              Restart Setup
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}