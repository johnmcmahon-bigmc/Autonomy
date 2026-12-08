import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useOnboarding } from '@/hooks/useOnboarding';
import { ComingSoonTag } from '@/components/ui/coming-soon-tag';
import { Check, Info, ExternalLink } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { getIntegrationIconProps } from '@/lib/integrationIcons';

interface Integration {
  id: string;
  name: string;
  description: string;
  icon: string;
  connected: boolean;
  category: string;
  comingSoon?: boolean;
}

export function IntegrationSetup() {
  const [loading, setLoading] = useState(false);
  const [productId, setProductId] = useState<string | null>(null);
  const [hubspotConnecting, setHubspotConnecting] = useState(false);
  const [linearConnecting, setLinearConnecting] = useState(false);
  const [notionConnecting, setNotionConnecting] = useState(false);
  const [slackConnecting, setSlackConnecting] = useState(false);
  const [teamsConnecting, setTeamsConnecting] = useState(false);
  const { toast } = useToast();
  const { updateProgress, refreshProgress, goToStep } = useOnboarding();
  const { user } = useAuth();

  const [integrations, setIntegrations] = useState<Integration[]>([
    {
      id: 'hubspot',
      name: 'HubSpot',
      description: 'AI-driven pre-call coaching, competitor insights, meeting recaps, and intelligent deal recommendations.',
      icon: 'https://cdn.simpleicons.org/hubspot',
      connected: false,
      category: 'CRM/Deals'
    },
    {
      id: 'linear',
      name: 'Linear',
      description: 'Automatically update product marketing, messaging, and battlecards as features ship and gaps close.',
      icon: 'https://cdn.simpleicons.org/linear',
      connected: false,
      category: 'Product'
    },
    {
      id: 'notion',
      name: 'Notion',
      description: 'Provide instant sales and product insights from documentation to support live conversations.',
      icon: 'https://cdn.simpleicons.org/notion',
      connected: false,
      category: 'Docs'
    },
    {
      id: 'slack',
      name: 'Slack',
      description: 'Send AI-generated insights and updates directly to team channels for instant collaboration.',
      icon: 'https://cdn.simpleicons.org/slack',
      connected: false,
      category: 'Communication'
    },
    {
      id: 'teams',
      name: 'Microsoft Teams',
      description: 'Send AI-generated insights and updates directly to your Teams channels for instant collaboration.',
      icon: 'https://cdn.simpleicons.org/microsoft',
      connected: false,
      category: 'Communication'
    },
    {
      id: 'productboard',
      name: 'Productboard',
      description: 'Automate product-to-market alignment, ensuring battlecards and messaging evolve with product updates.',
      icon: 'productboard-icon.svg',
      connected: false,
      category: 'Product',
      comingSoon: true
    },
    {
      id: 'jira',
      name: 'Jira',
      description: 'Sync development progress with sales enablement, messaging, and competitor intelligence in real time.',
      icon: 'https://cdn.simpleicons.org/jira',
      connected: false,
      category: 'Dev Ops',
      comingSoon: true
    }
  ]);

  const categories = ['All integrations', 'Communication', 'CRM/Deals', 'Design', 'Dev Ops', 'Docs', 'Ideation', 'Product'];
  const [selectedCategory, setSelectedCategory] = useState('All integrations');

  // Load product ID for integrations
  useEffect(() => {
    const loadProductId = async () => {
      if (!user) return;

      try {
        // Get the user's first product or create a default one for onboarding
        const { data: products, error } = await supabase
          .from('products')
          .select('id')
          .limit(1);

        if (error) {
          console.error('Error loading products:', error);
          return;
        }

        if (products && products.length > 0) {
          setProductId(products[0].id);
        } else {
          toast({
            title: "Select a product",
            description: "Please create a product first in Setup, then return to connect integrations.",
          });
          return;
        }
      } catch (error) {
        console.error('Error loading product ID:', error);
      }
    };

    loadProductId();
  }, [user, toast]);

  const filteredIntegrations = selectedCategory === 'All integrations' 
    ? integrations 
    : integrations.filter(integration => integration.category === selectedCategory);

  const handleConnectHubSpot = async () => {
    if (!productId) return;
    
    setHubspotConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke('hubspot-oauth', {
        body: { product_id: productId }
      });

      if (error) throw error;

      // Redirect to HubSpot OAuth
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Error connecting to HubSpot:', error);
      toast({
        title: "Connection Failed",
        description: "Failed to connect to HubSpot. Please try again.",
        variant: "destructive",
      });
      setHubspotConnecting(false);
    }
  };

  const handleConnectLinear = async () => {
    if (!productId) return;
    
    setLinearConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke('linear-oauth', {
        body: { 
          product_id: productId,
          redirect_to: window.location.href
        }
      });

      if (error) throw error;

      console.log('Linear OAuth response:', data);

      // Redirect to Linear OAuth - check both possible property names
      const authUrl = data?.auth_url || data?.authUrl;
      if (authUrl) {
        window.location.href = authUrl;
      } else {
        throw new Error('No authorization URL received from Linear OAuth');
      }
    } catch (error) {
      console.error('Error connecting to Linear:', error);
      toast({
        title: "Connection Failed",
        description: "Failed to connect to Linear. Please try again.",
        variant: "destructive",
      });
      setLinearConnecting(false);
    }
  };

  const handleConnectNotion = async () => {
    if (!productId) return;
    
    setNotionConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke('notion-oauth', {
        body: { product_id: productId }
      });

      if (error) throw error;

      // Redirect to Notion OAuth
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Error connecting to Notion:', error);
      toast({
        title: "Connection Failed",
        description: "Failed to connect to Notion. Please try again.",
        variant: "destructive",
      });
      setNotionConnecting(false);
    }
  };

  const handleConnectSlack = async () => {
    if (!productId) return;
    
    setSlackConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke('slack-oauth', {
        body: { 
          product_id: productId,
          redirect_to: "https://preview--vee-gtm-genius.lovable.app/"
        }
      });

      if (error) throw error;

      // Redirect to Slack OAuth
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Error connecting to Slack:', error);
      toast({
        title: "Connection Failed",
        description: "Failed to connect to Slack. Please try again.",
        variant: "destructive",
      });
      setSlackConnecting(false);
    }
  };

  const handleConnectTeams = async () => {
    if (!productId) return;
    
    setTeamsConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke('teams-oauth', {
        body: { product_id: productId }
      });

      if (error) throw error;

      // Redirect to Teams OAuth
      if (data?.authorization_url) {
        window.location.href = data.authorization_url;
      }
    } catch (error) {
      console.error('Error connecting to Teams:', error);
      toast({
        title: "Connection Failed",
        description: "Failed to connect to Microsoft Teams. Please try again.",
        variant: "destructive",
      });
      setTeamsConnecting(false);
    }
  };

  const toggleConnection = (id: string) => {
    if (id === 'hubspot') {
      handleConnectHubSpot();
    } else if (id === 'linear') {
      handleConnectLinear();
    } else if (id === 'notion') {
      handleConnectNotion();
    } else if (id === 'slack') {
      handleConnectSlack();
    } else if (id === 'teams') {
      handleConnectTeams();
    } else {
      // For other integrations, just update the state
      setIntegrations(prev => 
        prev.map(integration => 
          integration.id === id 
            ? { ...integration, connected: !integration.connected }
            : integration
        )
      );
    }
  };

  const handleGoBack = () => {
    // Navigate back to previous step using onboarding hook
    goToStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Simulate integration setup
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Update onboarding progress
      await updateProgress({ integration_setup: true });
      await refreshProgress();

      // Navigate to next step
      goToStep(4);

      toast({
        title: "Integrations configured!",
        description: "Your selected integrations have been set up successfully.",
      });

    } catch (error: any) {
      console.error('Error setting up integrations:', error);
      toast({
        title: "Setup failed",
        description: "Failed to configure integrations. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8F8FF] to-[#F5F3FF] flex">
      {/* Left side with illustration */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#F5F3FF] to-[#E1DBFF] items-center justify-center p-12">
        <div className="max-w-md">
          <div className="mb-8">
            {/* Integration icons grid */}
            <div className="grid grid-cols-4 gap-4 mb-8">
              {['🟠', '📊', '🔷', '🎯', '🟠', '📊', '🔷', '🎯', 
                '⚫', '🔷', '📊', '🎯', '🟠', '🔷', '⚫', '📊',
                '🎯', '🔷', '⚫', '🟠'].map((icon, i) => (
                <div key={i} className="w-12 h-12 bg-white rounded-ds-8 shadow-sm flex items-center justify-center text-lg">
                  {icon}
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <div className="flex items-center space-x-2 text-sm text-[#676597]">
              <span className="text-[#0D4BA8] font-semibold">MAGIC FLOW - STEP 3</span>
            </div>
            <h2 className="text-3xl font-bold text-[#0c0c1d]">Magic Connect</h2>
            <p className="text-[#676597]">Supercharge cross team alignment by setting up integrations with super simple connections to the apps you use every day.</p>
            <div className="flex space-x-2 mt-6">
              <div className="w-4 h-2 bg-[#0D4BA8] rounded-full"></div>
              <div className="w-4 h-2 bg-[#0D4BA8] rounded-full"></div>
              <div className="w-16 h-2 bg-[#0D4BA8] rounded-full"></div>
              <div className="w-4 h-2 bg-[#C7C7DF] rounded-full"></div>
            </div>
          </div>
        </div>
      </div>

      {/* Right side with integrations */}
      <div className="flex-1 flex items-start justify-center p-8 overflow-y-auto">
        <div className="w-full max-w-3xl">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-[#0c0c1d] mb-4">Magic Connect</h1>
            <p className="text-[#676597] mb-6">Let's get you hooked up. Which apps do you use?</p>
            
            {/* Category filters */}
            <div className="flex flex-wrap gap-2 mb-6">
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-4 py-2 rounded-full text-sm transition-colors ${
                    selectedCategory === category
                      ? 'bg-[#0D4BA8] text-corp-violet-white'
                      : 'bg-white text-[#676597] hover:bg-[#F5F3FF]'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Integrations list */}
            <div className="space-y-3">
              {filteredIntegrations.map((integration) => (
                <div key={integration.id} className="flex items-center justify-between p-4 bg-white rounded-ds-8 border hover:border-[#C7C7DF] transition-colors">
                  <div className="flex items-center space-x-4">
                    <div className="w-10 h-10 rounded-ds-8 flex items-center justify-center">
                      <img 
                        src={integration.icon} 
                        alt={integration.name} 
                        className="h-8 w-8 object-contain"
                      />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-[#0c0c1d]">{integration.name}</h3>
                      <p className="text-sm text-[#676597]">{integration.description}</p>
                    </div>
                    <Info className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex items-center space-x-3">
                    {integration.comingSoon ? (
                      <ComingSoonTag />
                    ) : integration.connected ? (
                      <Button
                        type="button"
                        className="bg-[#594CE8] hover:bg-[#594CE8] text-corp-violet-white px-4 py-2 rounded flex items-center space-x-2"
                        onClick={() => toggleConnection(integration.id)}
                      >
                        <Check className="h-4 w-4" />
                        <span>Connected</span>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => toggleConnection(integration.id)}
                        className="px-4"
                        disabled={
                          (integration.id === 'hubspot' && hubspotConnecting) ||
                          (integration.id === 'linear' && linearConnecting) ||
                          (integration.id === 'notion' && notionConnecting) ||
                          (integration.id === 'slack' && slackConnecting) ||
                          (integration.id === 'teams' && teamsConnecting) ||
                          !productId
                        }
                      >
                        {(integration.id === 'hubspot' && hubspotConnecting) ||
                         (integration.id === 'linear' && linearConnecting) ||
                         (integration.id === 'notion' && notionConnecting) ||
                         (integration.id === 'slack' && slackConnecting) ||
                         (integration.id === 'teams' && teamsConnecting) ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            Connecting...
                          </>
                        ) : (
                          <>
                            <ExternalLink className="h-4 w-4 mr-2" />
                            Connect
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-between pt-8">
              <Button type="button" variant="outline" className="px-8" onClick={handleGoBack}>
                ← Previous Step
              </Button>
              <Button 
                type="submit" 
                disabled={loading}
                className="bg-[#0D4BA8] hover:bg-[#0D4BA8] px-8"
              >
                {loading ? "Configuring..." : "Let's Do This! →"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
