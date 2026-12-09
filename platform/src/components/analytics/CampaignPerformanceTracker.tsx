import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { BarChart3, TrendingDown, Target, DollarSign, Users, Mail, RefreshCw } from "@/components/icons/ds";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';

interface CampaignPerformanceTrackerProps {
  productId: string;
}

interface CampaignMetrics {
  launchId: string;
  launchName: string;
  totalChannels: number;
  activeChannels: number;
  totalBudgetPlanned: number;
  totalBudgetSpent: number;
  mqlTarget: number;
  mqlActual: number;
  sqlTarget: number;
  sqlActual: number;
  pipelineTarget: number;
  pipelineActual: number;
  roiTarget: number;
  roiActual: number;
  channels: {
    channelType: string;
    name: string;
    budgetPlanned: number;
    budgetSpent: number;
    status: string;
    mqlTarget: number;
    mqlActual: number;
    roiForecast: number;
    roiActual: number;
  }[];
}

export function CampaignPerformanceTracker({ productId }: CampaignPerformanceTrackerProps) {
  const { user } = useUser();

  const { data: campaigns, isLoading, refetch } = useQuery({
    queryKey: ['campaign-performance', productId],
    queryFn: async (): Promise<CampaignMetrics[]> => {
      if (!user?.id) return [];
      
      await ensureRLSContext(user.id);
      
      // Get launches for this product
      const { data: launches, error: launchError } = await supabase
        .from('launches')
        .select(`
          id,
          name,
          launch_channels (
            id,
            channel_type,
            name,
            status,
            budget_planned_gbp,
            budget_spent_gbp,
            mql_target,
            sql_target,
            forecast_pipeline_gbp,
            actual_pipeline_gbp,
            roi_pct_forecast,
            roi_pct_actual
          )
        `)
        .eq('product_id', productId);

      if (launchError) throw launchError;

      // Transform data into campaign metrics
      return (launches || []).map(launch => {
        const channels = launch.launch_channels || [];
        
        return {
          launchId: launch.id,
          launchName: launch.name,
          totalChannels: channels.length,
          activeChannels: channels.filter(c => c.status === 'active').length,
          totalBudgetPlanned: channels.reduce((sum, c) => sum + (c.budget_planned_gbp || 0), 0),
          totalBudgetSpent: channels.reduce((sum, c) => sum + (c.budget_spent_gbp || 0), 0),
          mqlTarget: channels.reduce((sum, c) => sum + (c.mql_target || 0), 0),
          mqlActual: 0, // This data would come from integration metrics
          sqlTarget: channels.reduce((sum, c) => sum + (c.sql_target || 0), 0),
          sqlActual: 0, // This data would come from integration metrics
          pipelineTarget: channels.reduce((sum, c) => sum + (c.forecast_pipeline_gbp || 0), 0),
          pipelineActual: channels.reduce((sum, c) => sum + (c.actual_pipeline_gbp || 0), 0),
          roiTarget: channels.length > 0 ? channels.reduce((sum, c) => sum + (c.roi_pct_forecast || 0), 0) / channels.length : 0,
          roiActual: channels.length > 0 ? channels.reduce((sum, c) => sum + (c.roi_pct_actual || 0), 0) / channels.length : 0,
          channels: channels.map(c => ({
            channelType: c.channel_type,
            name: c.name,
            budgetPlanned: c.budget_planned_gbp || 0,
            budgetSpent: c.budget_spent_gbp || 0,
            status: c.status,
            mqlTarget: c.mql_target || 0,
            mqlActual: 0, // This data would come from integration metrics
            roiForecast: c.roi_pct_forecast || 0,
            roiActual: c.roi_pct_actual || 0,
          }))
        };
      });
    },
    enabled: !!user && !!productId,
    refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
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

  const totalMetrics = campaigns?.reduce((acc, campaign) => ({
    totalBudgetPlanned: acc.totalBudgetPlanned + campaign.totalBudgetPlanned,
    totalBudgetSpent: acc.totalBudgetSpent + campaign.totalBudgetSpent,
    mqlTarget: acc.mqlTarget + campaign.mqlTarget,
    mqlActual: acc.mqlActual + campaign.mqlActual,
    pipelineTarget: acc.pipelineTarget + campaign.pipelineTarget,
    pipelineActual: acc.pipelineActual + campaign.pipelineActual,
  }), {
    totalBudgetPlanned: 0,
    totalBudgetSpent: 0,
    mqlTarget: 0,
    mqlActual: 0,
    pipelineTarget: 0,
    pipelineActual: 0,
  });

  const getPerformanceIndicator = (actual: number, target: number) => {
    if (target === 0) return { color: 'text-muted-foreground', icon: null };
    const ratio = actual / target;
    if (ratio >= 1) return { color: 'text-[#52c49d]', icon: <VeeTrendingUp className="h-4 w-4" /> };
    if (ratio >= 0.8) return { color: 'text-[#594CE8]', icon: <Target className="h-4 w-4" /> };
    return { color: 'text-[#c9201d]', icon: <TrendingDown className="h-4 w-4" /> };
  };

  return (
    <div className="space-y-6">
      {/* Header with Refresh */}
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold">Campaign Performance</h2>
          <p className="text-muted-foreground">Real-time tracking of your GTM campaigns</p>
        </div>
        <Button variant="outline" onClick={() => refetch()} className="flex items-center gap-2">
          <RefreshCw className="h-4 w-4" />
          Refresh Data
        </Button>
      </div>

      {/* Overall Performance Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Budget Utilization</p>
                <div className="text-2xl font-bold">
                  {totalMetrics?.totalBudgetPlanned ? 
                    Math.round((totalMetrics.totalBudgetSpent / totalMetrics.totalBudgetPlanned) * 100) : 0
                  }%
                </div>
                <p className="text-xs text-muted-foreground">
                  £{(totalMetrics?.totalBudgetSpent || 0).toLocaleString()} / £{(totalMetrics?.totalBudgetPlanned || 0).toLocaleString()}
                </p>
              </div>
              <DollarSign className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">MQL Performance</p>
                <div className="text-2xl font-bold flex items-center gap-1">
                  {totalMetrics?.mqlActual || 0}
                  {getPerformanceIndicator(totalMetrics?.mqlActual || 0, totalMetrics?.mqlTarget || 0).icon}
                </div>
                <p className="text-xs text-muted-foreground">
                  Target: {totalMetrics?.mqlTarget || 0}
                </p>
              </div>
              <Users className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pipeline Generated</p>
                <div className="text-2xl font-bold flex items-center gap-1">
                  £{(totalMetrics?.pipelineActual || 0).toLocaleString()}
                  {getPerformanceIndicator(totalMetrics?.pipelineActual || 0, totalMetrics?.pipelineTarget || 0).icon}
                </div>
                <p className="text-xs text-muted-foreground">
                  Target: £{(totalMetrics?.pipelineTarget || 0).toLocaleString()}
                </p>
              </div>
              <Target className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Campaigns</p>
                <div className="text-2xl font-bold">
                  {campaigns?.reduce((sum, c) => sum + c.activeChannels, 0) || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Total: {campaigns?.reduce((sum, c) => sum + c.totalChannels, 0) || 0}
                </p>
              </div>
              <BarChart3 className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Campaign Details */}
      <div className="grid gap-6">
        {campaigns?.map((campaign) => (
          <Card key={campaign.launchId}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle>{campaign.launchName}</CardTitle>
                  <CardDescription>
                    {campaign.activeChannels} of {campaign.totalChannels} channels active
                  </CardDescription>
                </div>
                <Badge variant={campaign.activeChannels > 0 ? "default" : "secondary"}>
                  {campaign.activeChannels > 0 ? "Active" : "Planned"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Campaign Summary */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Budget</p>
                  <div className="font-medium">£{campaign.totalBudgetPlanned.toLocaleString()}</div>
                  <Progress 
                    value={campaign.totalBudgetPlanned > 0 ? (campaign.totalBudgetSpent / campaign.totalBudgetPlanned) * 100 : 0} 
                    className="mt-1"
                  />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">MQLs</p>
                  <div className={`font-medium ${getPerformanceIndicator(campaign.mqlActual, campaign.mqlTarget).color}`}>
                    {campaign.mqlActual} / {campaign.mqlTarget}
                  </div>
                  <Progress 
                    value={campaign.mqlTarget > 0 ? Math.min((campaign.mqlActual / campaign.mqlTarget) * 100, 100) : 0} 
                    className="mt-1"
                  />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Pipeline</p>
                  <div className={`font-medium ${getPerformanceIndicator(campaign.pipelineActual, campaign.pipelineTarget).color}`}>
                    £{campaign.pipelineActual.toLocaleString()}
                  </div>
                  <Progress 
                    value={campaign.pipelineTarget > 0 ? Math.min((campaign.pipelineActual / campaign.pipelineTarget) * 100, 100) : 0} 
                    className="mt-1"
                  />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">ROI</p>
                  <div className={`font-medium ${getPerformanceIndicator(campaign.roiActual, campaign.roiTarget).color}`}>
                    {campaign.roiActual.toFixed(1)}% / {campaign.roiTarget.toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* Channel Breakdown */}
              {campaign.channels.length > 0 && (
                <div>
                  <h4 className="font-medium mb-3">Channel Performance</h4>
                  <div className="space-y-2">
                    {campaign.channels.map((channel, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-muted/50 rounded-ds-8">
                        <div className="flex items-center gap-3">
                          <Mail className="h-4 w-4" />
                          <div>
                            <p className="font-medium">{channel.name}</p>
                            <p className="text-sm text-muted-foreground capitalize">
                              {channel.channelType.replace('_', ' ')} • {channel.status}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">£{channel.budgetPlanned.toLocaleString()}</p>
                          <p className="text-sm text-muted-foreground">
                            MQL: {channel.mqlActual}/{channel.mqlTarget}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {!campaigns?.length && (
        <Card>
          <CardContent className="p-8 text-center">
            <BarChart3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No Campaign Data</h3>
            <p className="text-muted-foreground">
              Create launch campaigns to start tracking performance metrics.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}