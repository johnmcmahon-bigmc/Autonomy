import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { DollarSign, Target, Users, RefreshCw } from "@/components/icons/ds";
import { PieChart, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';

interface ROIAttributionDashboardProps {
  productId: string;
}

interface AttributionROI {
  launchId: string;
  launchName: string;
  totalInvestment: number;
  attributedRevenue: number;
  attributedDeals: number;
  roiMultiple: number;
  roiPercentage: number;
  channelBreakdown: {
    channelType: string;
    investment: number;
    attributedRevenue: number;
    dealCount: number;
    roi: number;
    confidence: number;
  }[];
  recentAttributions: {
    dealName: string;
    amount: number;
    channel: string;
    confidence: number;
    createdAt: string;
  }[];
}

export function ROIAttributionDashboard({ productId }: ROIAttributionDashboardProps) {
  const { user } = useUser();

  const { data: roiData, isLoading, refetch } = useQuery({
    queryKey: ['roi-attribution', productId],
    queryFn: async (): Promise<AttributionROI[]> => {
      if (!user?.id) return [];
      
      await ensureRLSContext(user.id);
      
      // Get launches with their channels and attributions
      const { data: launches, error: launchError } = await supabase
        .from('launches')
        .select(`
          id,
          name,
          launch_channels (
            id,
            channel_type,
            budget_planned_gbp,
            budget_spent_gbp
          ),
          launch_tactics!inner (
            id,
            tactic_type,
            launch_id
          )
        `)
        .eq('product_id', productId);

      if (launchError) throw launchError;

      // Transform data into ROI metrics
      return (launches || []).map(launch => {
        const channels = launch.launch_channels || [];
        const tactics = launch.launch_tactics || [];
        
        // Calculate total investment
        const totalInvestment = channels.reduce((sum, c) => sum + (c.budget_spent_gbp || c.budget_planned_gbp || 0), 0);
        
        // Placeholder for attribution data - in real implementation, would fetch separately
        const allAttributions: any[] = [];
        
        // Calculate attributed revenue
        const attributedRevenue = 0; // Would be calculated from attribution data
        
        // Channel breakdown
        const channelBreakdown = channels.map(channel => {
          const channelInvestment = channel.budget_spent_gbp || channel.budget_planned_gbp || 0;
          
          return {
            channelType: channel.channel_type,
            investment: channelInvestment,
            attributedRevenue: 0, // Would be calculated from attribution data
            dealCount: 0, // Would be calculated from attribution data
            roi: channelInvestment > 0 ? 0 : 0, // Would be calculated from actual ROI data
            confidence: 0.75 // Placeholder confidence
          };
        });

        // Recent attributions - placeholder data
        const recentAttributions: any[] = [];

        return {
          launchId: launch.id,
          launchName: launch.name,
          totalInvestment,
          attributedRevenue,
          attributedDeals: allAttributions.length,
          roiMultiple: totalInvestment > 0 ? attributedRevenue / totalInvestment : 0,
          roiPercentage: totalInvestment > 0 ? ((attributedRevenue - totalInvestment) / totalInvestment) * 100 : 0,
          channelBreakdown,
          recentAttributions
        };
      });
    },
    enabled: !!user && !!productId,
    refetchInterval: 10 * 60 * 1000, // Refresh every 10 minutes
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

  const overallMetrics = roiData?.reduce((acc, launch) => ({
    totalInvestment: acc.totalInvestment + launch.totalInvestment,
    totalAttributedRevenue: acc.totalAttributedRevenue + launch.attributedRevenue,
    totalDeals: acc.totalDeals + launch.attributedDeals,
  }), {
    totalInvestment: 0,
    totalAttributedRevenue: 0,
    totalDeals: 0,
  });

  const overallROI = overallMetrics && overallMetrics.totalInvestment > 0 ? 
    overallMetrics.totalAttributedRevenue / overallMetrics.totalInvestment : 0;

  const getROIColor = (roi: number) => {
    if (roi >= 3) return 'text-[#52c49d]';
    if (roi >= 2) return 'text-[#0D4BA8]';
    if (roi >= 1) return 'text-[#594CE8]';
    return 'text-[#c9201d]';
  };

  const getROIIcon = (roi: number) => {
    if (roi >= 1) return <ArrowUpRight className="h-4 w-4" />;
    return <ArrowDownRight className="h-4 w-4" />;
  };

  return (
    <div className="space-y-6">
      {/* Header with Refresh */}
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold">ROI Attribution</h2>
          <p className="text-muted-foreground">Revenue attribution and return on investment analysis</p>
        </div>
        <Button variant="outline" onClick={() => refetch()} className="flex items-center gap-2">
          <RefreshCw className="h-4 w-4" />
          Refresh Data
        </Button>
      </div>

      {/* Overall ROI Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Investment</p>
                <div className="text-2xl font-bold">
                  £{(overallMetrics?.totalInvestment || 0).toLocaleString()}
                </div>
              </div>
              <DollarSign className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Attributed Revenue</p>
                <div className="text-2xl font-bold text-[#52c49d]">
                  £{(overallMetrics?.totalAttributedRevenue || 0).toLocaleString()}
                </div>
              </div>
              <VeeTrendingUp className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">ROI Multiple</p>
                <div className={`text-2xl font-bold flex items-center gap-1 ${getROIColor(overallROI)}`}>
                  {overallROI.toFixed(1)}x
                  {getROIIcon(overallROI)}
                </div>
                <p className="text-xs text-muted-foreground">
                  {((overallROI - 1) * 100).toFixed(0)}% return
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
                <p className="text-sm font-medium text-muted-foreground">Attributed Deals</p>
                <div className="text-2xl font-bold">
                  {overallMetrics?.totalDeals || 0}
                </div>
              </div>
              <Users className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Launch-by-Launch ROI Analysis */}
      <div className="space-y-6">
        {roiData?.map((launch) => (
          <Card key={launch.launchId}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle>{launch.launchName}</CardTitle>
                  <CardDescription>
                    {launch.attributedDeals} attributed deals • ROI: {launch.roiMultiple.toFixed(1)}x
                  </CardDescription>
                </div>
                <Badge variant={launch.roiMultiple >= 2 ? "default" : launch.roiMultiple >= 1 ? "secondary" : "destructive"}>
                  {launch.roiPercentage >= 0 ? '+' : ''}{launch.roiPercentage.toFixed(0)}% ROI
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Launch Summary */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Investment</p>
                  <div className="font-medium">£{launch.totalInvestment.toLocaleString()}</div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Attributed Revenue</p>
                  <div className="font-medium text-[#52c49d]">£{launch.attributedRevenue.toLocaleString()}</div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Net Return</p>
                  <div className={`font-medium ${launch.attributedRevenue > launch.totalInvestment ? 'text-[#52c49d]' : 'text-[#c9201d]'}`}>
                    £{(launch.attributedRevenue - launch.totalInvestment).toLocaleString()}
                  </div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Payback</p>
                  <div className="font-medium">
                    {launch.roiMultiple >= 1 ? 'Achieved' : `${(launch.roiMultiple * 100).toFixed(0)}%`}
                  </div>
                </div>
              </div>

              {/* Channel ROI Breakdown */}
              {launch.channelBreakdown.length > 0 && (
                <div>
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <PieChart className="h-4 w-4" />
                    Channel ROI Breakdown
                  </h4>
                  <div className="space-y-3">
                    {launch.channelBreakdown
                      .filter(channel => channel.investment > 0 || channel.attributedRevenue > 0)
                      .map((channel, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-muted/50 rounded-ds-8">
                        <div className="flex items-center gap-3">
                          <div className="flex flex-col">
                            <p className="font-medium capitalize">{channel.channelType.replace('_', ' ')}</p>
                            <p className="text-sm text-muted-foreground">
                              {channel.dealCount} deals • {Math.round(channel.confidence * 100)}% avg confidence
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`font-medium flex items-center gap-1 ${getROIColor(channel.roi)}`}>
                            {channel.roi.toFixed(1)}x ROI
                            {getROIIcon(channel.roi)}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            £{channel.attributedRevenue.toLocaleString()} / £{channel.investment.toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent Attributions */}
              {launch.recentAttributions.length > 0 && (
                <div>
                  <h4 className="font-medium mb-3">Recent Deal Attributions</h4>
                  <div className="space-y-2">
                    {launch.recentAttributions.slice(0, 5).map((attr, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-muted/30 rounded">
                        <div>
                          <p className="font-medium text-sm">{attr.dealName}</p>
                          <p className="text-xs text-muted-foreground capitalize">
                            {attr.channel.replace('_', ' ')} • {Math.round(attr.confidence * 100)}% confidence
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium text-[#52c49d]">£{attr.amount.toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(attr.createdAt).toLocaleDateString()}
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

      {!roiData?.length && (
        <Card>
          <CardContent className="p-8 text-center">
            <VeeTrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No ROI Data Available</h3>
            <p className="text-muted-foreground">
              Connect HubSpot and create launch campaigns to start tracking ROI attribution.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}