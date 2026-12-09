import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useOnboarding } from '@/hooks/useOnboarding';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Briefcase, Megaphone } from "@/components/icons/ds";
import { LogOut, Boxes, Handshake } from "lucide-react";
import { sanitizeText, validateOrganizationData, rateLimit } from '@/lib/security';

export function OrganizationSetup() {
  const [companyName, setCompanyName] = useState('');
  const [selectedTeam, setSelectedTeam] = useState('Product');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { updateProgress, refreshProgress, goToStep } = useOnboarding();
  const { user, signOut } = useAuth();

  const teams = ['Executives', 'Product', 'GTM', 'Sales'];

  const [logoError, setLogoError] = useState(false);
  const email = (user as any)?.primaryEmailAddress?.emailAddress || (user as any)?.emailAddresses?.[0]?.emailAddress;
  const domain = email?.includes('@') ? email.split('@')[1] : '';
  const logoUrl = domain ? `https://logo.clearbit.com/${domain}` : '';

  const teamIcons: Record<string, any> = {
    Executives: Briefcase,
    Product: Boxes,
    GTM: Megaphone,
    Sales: Handshake,
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      console.error('No user found');
      return;
    }

    // Rate limiting
    if (!rateLimit.isAllowed('org-setup', 3, 60000)) {
      toast({
        title: "Too many attempts",
        description: "Please wait a moment before trying again.",
        variant: "destructive"
      });
      return;
    }

    // Sanitize and validate data
    const sanitizedData = {
      companyName: sanitizeText(companyName),
      selectedTeam: selectedTeam
    };

    const { valid, errors } = validateOrganizationData(sanitizedData);
    if (!valid) {
      toast({
        title: "Validation Error",
        description: errors.join(', '),
        variant: "destructive"
      });
      return;
    }

    setLoading(true);

    try {
      // Create organization safely using RPC
      const { data: orgData, error: orgError } = await supabase
        .rpc('create_organization_safe', { org_name: sanitizedData.companyName });

      if (orgError) {
        console.error('Error creating organization:', orgError);
        toast({
          title: "Failed to create organization",
          description: orgError.message,
          variant: "destructive"
        });
        return;
      }

      // Create team safely using RPC
      const { data: teamData, error: teamError } = await supabase
        .rpc('create_team_safe', { 
          team_name: sanitizedData.selectedTeam, 
          org_id: orgData[0].id 
        });

      if (teamError) {
        console.error('Error creating team:', teamError);
        toast({
          title: "Failed to create team",
          description: teamError.message,
          variant: "destructive"
        });
        return;
      }

      // Add user as team member safely using RPC
      const { error: memberError } = await supabase
        .rpc('create_team_member_safe', { 
          team_id_param: teamData[0].id, 
          user_id_param: user.id, 
          role_param: 'Owner' 
        });

      if (memberError) {
        console.error('Error adding team member:', memberError);
        toast({
          title: "Failed to add team member",
          description: memberError.message,
          variant: "destructive"
        });
        return;
      }

      // Update onboarding progress
      await updateProgress({ organization_setup: true });
      await refreshProgress();

      toast({
        title: "Organization setup complete!",
        description: "Moving to the next step...",
      });

      // Navigate to next step
      goToStep(2);

    } catch (error: any) {
      console.error('Unexpected error:', error);
      toast({
        title: "Unexpected error",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };


  const handleSignOut = async () => {
    try {
      console.log('Attempting to sign out...');
      await signOut();
      console.log('Sign out successful');
    } catch (error: any) {
      console.error('Sign out failed:', error);
      toast({
        title: "Sign out failed",
        description: error.message || "Failed to sign out. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen glassmorphic-panel flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-6xl mx-auto flex flex-col lg:flex-row">
        {/* Left side with illustration */}
        <div className="hidden lg:flex lg:w-1/2 glassmorphic-card items-center justify-center p-8 lg:p-12 m-2 lg:m-4 rounded-ds-16">
        <div className="max-w-md">
          <div className="mb-8">
            <div className="w-48 h-48 mx-auto mb-8 relative">
              {/* Welcome illustration */}
              <div className="absolute inset-0 bg-gradient-to-br from-[#E1DBFF] via-[#E1DBFF] to-[#594CE8] rounded-ds-24 transform rotate-3"></div>
              <div className="absolute inset-4 bg-white rounded-ds-16 flex items-center justify-center">
                <span className="text-6xl font-bold text-[#676597]">WELCOME</span>
              </div>
              {/* Decorative elements */}
              <div className="absolute -top-4 -left-4 w-8 h-8 bg-[#594CE8] rounded-full"></div>
              <div className="absolute -top-4 -right-4 w-8 h-8 bg-[#594CE8] rounded-full"></div>
            </div>
          </div>
          <div className="space-y-4">
            <div className="flex items-center space-x-2 text-sm text-[#676597]">
              <span className="text-[#0D4BA8] font-semibold">MAGIC FLOW - STEP 1</span>
            </div>
            <h2 className="text-3xl font-bold text-[#0c0c1d]">Your company and team</h2>
            <p className="text-[#676597]">Tell us about your company and the team you're in.</p>
            <div className="flex space-x-2 mt-6">
              <div className="w-16 h-2 bg-[#0D4BA8] rounded-full"></div>
              <div className="w-4 h-2 bg-[#C7C7DF] rounded-full"></div>
              <div className="w-4 h-2 bg-[#C7C7DF] rounded-full"></div>
              <div className="w-4 h-2 bg-[#C7C7DF] rounded-full"></div>
            </div>
          </div>
        </div>
      </div>

        {/* Right side with form */}
        <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-4xl font-bold text-[#0c0c1d]">Hey John, Welcome.</h1>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                className="flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </Button>
            </div>
            <p className="text-[#676597] mb-8">To get started tell us the name of your team / company</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value.substring(0, 100))}
                  className="text-lg h-12 border-[#C7C7DF] focus:border-[#0D4BA8]"
                  required
                  maxLength={100}
                  placeholder="Enter your company name"
                />
                <div className="ml-4 flex items-center">
                  {domain && !logoError ? (
                    <img
                      src={logoUrl}
                      alt={`${companyName || 'Company'} logo`}
                      className="h-8 w-8 rounded bg-white"
                      onError={() => setLogoError(true)}
                    />
                  ) : (
                    <div className="px-3 py-2 bg-[#0D4BA8] text-corp-violet-white text-sm rounded">{domain || '—'}</div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <p className="text-[#46446C] font-medium">Which team are you in?</p>
              <div className="grid grid-cols-2 gap-3">
                {teams.map((team) => {
                  const IconComp = (teamIcons as any)[team] || Briefcase;
                  return (
                    <button
                      key={team}
                      type="button"
                      onClick={() => setSelectedTeam(team)}
                      className={`p-3 text-center rounded-ds-8 border-2 transition-colors ${
                        selectedTeam === team
                          ? 'bg-[#0D4BA8] text-corp-violet-white border-[#0D4BA8]'
                          : 'bg-white text-[#46446C] border-[#C7C7DF] hover:border-[#0D4BA8]'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-2">
                        <IconComp className="w-4 h-4" />
                        <span>{team}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between pt-8">
              <div>
                {/* No previous step for first step */}
              </div>
              <Button 
                type="submit" 
                disabled={loading || !companyName.trim()}
                className="bg-[#0D4BA8] hover:bg-[#0D4BA8] px-8"
              >
                {loading ? "Setting up..." : "Next Step →"}
              </Button>
            </div>
          </form>
          </div>
        </div>
      </div>
    </div>
  );
}
