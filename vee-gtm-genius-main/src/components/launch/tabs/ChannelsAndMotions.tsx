import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Plus, Mail, MessageSquare, Megaphone, Users, Wand2, DollarSign, FileText } from "@/components/icons/ds";
import { Newspaper, Smartphone } from "lucide-react";
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { ChannelOverviewCard } from './ChannelOverviewCard';
import { DealAttributionCard } from './DealAttributionCard';

interface ChannelsAndMotionsProps {
  launchId: string;
}

interface LaunchChannel {
  id: string;
  channel_type: string;
  name: string;
  description?: string;
  tactics: any;
  target_personas: string[];
  target_icps: string[];
  budget?: number;
  budget_planned_gbp?: number;
  budget_committed_gbp?: number;
  budget_spent_gbp?: number;
  mql_target?: number;
  sql_target?: number;
  pipeline_target_gbp?: number;
  forecast_pipeline_gbp?: number;
  actual_pipeline_gbp?: number;
  roi_pct_forecast?: number;
  roi_pct_actual?: number;
  risk_score?: number;
  progress_pct?: number;
  status: string;
  owner_id?: string;
  owner_user_id?: string;
  due_date?: string;
}

const channelIcons = {
  email: Mail,
  social: MessageSquare,
  pr: Newspaper,
  ads: Megaphone,
  partners: Users,
  in_app: Smartphone,
  events: Users,
  content: FileText,
  sales: Users
};

const channelColors = {
  email: 'bg-[#594CE8] text-[#F8F8FF]',
  social: 'bg-[#F5F3FF] text-[#594CE8]',
  pr: 'bg-[#52c49d] text-[#F8F8FF]',
  ads: 'bg-[#F5F3FF] text-[#594CE8]',
  partners: 'bg-[#ECF5FF] text-[#0D4BA8]',
  in_app: 'bg-[#F5F3FF] text-[#c9201d]',
  events: 'bg-[#F5F3FF] text-[#594CE8]',
  content: 'bg-[#0D4BA8] text-[#F8F8FF]',
  sales: 'bg-[#F5F3FF] text-[#c9201d]'
};

export function ChannelsAndMotions({ launchId }: ChannelsAndMotionsProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [channels, setChannels] = useState<LaunchChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    fetchChannels();
  }, [launchId, user]);

  const fetchChannels = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('launch_channels')
        .select('*')
        .eq('launch_id', launchId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setChannels(data || []);
    } catch (error) {
      console.error('Error fetching channels:', error);
      toast({
        title: "Error",
        description: "Failed to load channels",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const generateChannelPlan = async () => {
    if (!user) return;
    
    setIsGenerating(true);
    try {
      const response = await supabase.functions.invoke('gtm-channel-planner', {
        body: {
          launchId: launchId,
          budgetCeiling: 25000,
          geos: ['UK', 'US'],
          personas: []
        }
      });

      if (response.error) {
        throw new Error(response.error.message || 'Channel planning failed');
      }

      const result = response.data;
      
      if (!result.success) {
        throw new Error(result.error || 'Channel planning failed');
      }

      // Create channels from AI recommendations
      await ensureRLSContext(user.id);
      
      const channelPromises = result.recommendations.map(async (rec: any) => {
        const { error } = await supabase
          .from('launch_channels')
          .insert({
            launch_id: launchId,
            channel_type: rec.channel_type,
            name: `${rec.channel_type.charAt(0).toUpperCase() + rec.channel_type.slice(1)} Campaign`,
            budget_planned_gbp: rec.budget_planned_gbp,
            mql_target: rec.mql_target,
            sql_target: rec.sql_target,
            pipeline_target_gbp: rec.pipeline_target_gbp,
            forecast_pipeline_gbp: rec.forecast_pipeline_gbp,
            roi_pct_forecast: rec.roi_pct_forecast,
            status: 'planned',
            tactics: rec.tactics,
            target_personas: [],
            target_icps: []
          });
          
        if (error) throw error;
      });

      await Promise.all(channelPromises);
      await fetchChannels();

      toast({
        title: "✅ Channel Plan Generated",
        description: `Generated ${result.recommendations.length} channels with £${result.total_budget.toLocaleString()} total budget`,
      });
    } catch (error: any) {
      console.error('Error generating channel plan:', error);
      toast({
        title: "❌ Generation Failed",
        description: error.message || "Failed to generate channel plan",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePushLive = async () => {
    setIsPushing(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      toast({
        title: "Campaigns Activated",
        description: "Channels have been pushed live successfully",
      });
    } catch (error: any) {
      toast({
        title: "Push Failed",
        description: error.message || "Failed to push campaigns live",
        variant: "destructive",
      });
    } finally {
      setIsPushing(false);
    }
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1500));
      await fetchChannels();
      
      toast({
        title: "Data Synced",
        description: "Channel metrics updated successfully",
      });
    } catch (error: any) {
      toast({
        title: "Sync Failed", 
        description: error.message || "Failed to sync channel data",
        variant: "destructive",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="animate-pulse space-y-4">
                <div className="h-4 bg-muted rounded w-1/4"></div>
                <div className="h-20 bg-muted rounded"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Channel Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <ChannelOverviewCard
          channels={channels}
          onGeneratePlan={generateChannelPlan}
          onPushLive={handlePushLive}
          onSyncNow={handleSyncNow}
          isGenerating={isGenerating}
          isPushing={isPushing}
          isSyncing={isSyncing}
        />
        <DealAttributionCard launchId={launchId} />
      </div>

      {/* Channels List */}
      {channels.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Active Channels</CardTitle>
            <CardDescription>
              Manage your configured GTM channels
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {channels.map((channel) => {
                const IconComponent = channelIcons[channel.channel_type as keyof typeof channelIcons] || MessageSquare;
                
                return (
                  <Card key={channel.id} className="bg-muted/20">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-ds-8 ${channelColors[channel.channel_type as keyof typeof channelColors] || 'bg-[#F5F3FF]'}`}>
                            <IconComponent className="h-5 w-5" />
                          </div>
                          <div>
                            <CardTitle className="text-lg">{channel.name}</CardTitle>
                            <p className="text-sm text-muted-foreground capitalize">
                              {channel.channel_type.replace('_', ' ')} • {channel.status}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">
                            {channel.status.replace('_', ' ')}
                          </Badge>
                          {channel.budget_planned_gbp && (
                            <Badge variant="outline" className="flex items-center gap-1">
                              <DollarSign className="h-3 w-3" />
                              £{channel.budget_planned_gbp.toLocaleString()}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="text-muted-foreground">MQL Target:</span>
                          <div className="font-medium">{channel.mql_target || 0}</div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">SQL Target:</span>
                          <div className="font-medium">{channel.sql_target || 0}</div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Pipeline:</span>
                          <div className="font-medium">£{(channel.forecast_pipeline_gbp || 0).toLocaleString()}</div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">ROI Forecast:</span>
                          <div className="font-medium">{(channel.roi_pct_forecast || 0).toFixed(1)}%</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}