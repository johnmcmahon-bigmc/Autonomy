import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Brain, AlertTriangle, Target, RefreshCw, Lightbulb, BarChart3 } from "@/components/icons/ds";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { useToast } from '@/hooks/use-toast';

interface PredictiveInsightsDashboardProps {
  productId: string;
}

interface PredictiveInsight {
  id: string;
  type: 'opportunity' | 'risk' | 'optimization' | 'forecast';
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  confidence: number;
  actionable: boolean;
  recommendation: string;
  metrics: {
    current: number;
    predicted: number;
    timeframe: string;
    improvement: number;
  };
}

export function PredictiveInsightsDashboard({ productId }: PredictiveInsightsDashboardProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [generatingInsights, setGeneratingInsights] = useState(false);

  const { data: insights, isLoading, refetch } = useQuery({
    queryKey: ['predictive-insights', productId],
    queryFn: async (): Promise<PredictiveInsight[]> => {
      if (!user?.id) return [];
      
      await ensureRLSContext(user.id);
      
      // Get campaign data for analysis
      const { data: launches, error } = await supabase
        .from('launches')
        .select(`
          id,
          name,
          status,
          launch_date,
          launch_channels (
            id,
            channel_type,
            status,
            budget_planned_gbp,
            budget_spent_gbp,
            mql_target,
            sql_target,
            forecast_pipeline_gbp,
            actual_pipeline_gbp,
            roi_pct_forecast,
            roi_pct_actual
          ),
          launch_tactics!inner (
            id,
            tactic_type
          )
        `)
        .eq('product_id', productId);

      if (error) throw error;

      // Generate mock insights based on real data patterns
      // In a real implementation, this would call an AI service
      const mockInsights: PredictiveInsight[] = [];

      // Analyze performance patterns
      (launches || []).forEach(launch => {
        const channels = launch.launch_channels || [];
        const tactics = launch.launch_tactics || [];
        
        // Budget utilization insight
        const totalPlanned = channels.reduce((sum, c) => sum + (c.budget_planned_gbp || 0), 0);
        const totalSpent = channels.reduce((sum, c) => sum + (c.budget_spent_gbp || 0), 0);
        const utilization = totalPlanned > 0 ? totalSpent / totalPlanned : 0;
        
        if (utilization < 0.5 && totalPlanned > 0) {
          mockInsights.push({
            id: `budget-${launch.id}`,
            type: 'opportunity',
            title: 'Underutilized Budget Opportunity',
            description: `${launch.name} has used only ${Math.round(utilization * 100)}% of planned budget`,
            impact: 'high',
            confidence: 0.85,
            actionable: true,
            recommendation: 'Consider reallocating unused budget to high-performing channels or extending campaign duration',
            metrics: {
              current: totalSpent,
              predicted: totalPlanned,
              timeframe: '30 days',
              improvement: ((totalPlanned - totalSpent) / totalSpent) * 100
            }
          });
        }

        // MQL performance prediction - using placeholder data since actual metrics aren't stored in channels
        const mqlActual = 0; // This would come from integration metrics
        const mqlTarget = channels.reduce((sum, c) => sum + (c.mql_target || 0), 0);
        const mqlPerformance = mqlTarget > 0 ? mqlActual / mqlTarget : 0;
        
        if (mqlPerformance < 0.7) {
          mockInsights.push({
            id: `mql-${launch.id}`,
            type: 'risk',
            title: 'MQL Target at Risk',
            description: `${launch.name} is ${Math.round((1 - mqlPerformance) * 100)}% behind MQL targets`,
            impact: 'high',
            confidence: 0.78,
            actionable: true,
            recommendation: 'Optimize targeting or increase spend on top-performing channels',
            metrics: {
              current: mqlActual,
              predicted: Math.round(mqlTarget * 0.85),
              timeframe: 'End of campaign',
              improvement: -15
            }
          });
        }

        // Channel optimization insights
        channels.forEach(channel => {
          const channelROI = channel.roi_pct_actual || 0;
          const channelForecast = channel.roi_pct_forecast || 0;
          
          if (channelROI > channelForecast * 1.2) {
            mockInsights.push({
              id: `channel-${channel.id}`,
              type: 'opportunity',
              title: `${channel.channel_type.toUpperCase()} Outperforming`,
              description: `This channel is delivering ${Math.round(channelROI)}% ROI vs ${Math.round(channelForecast)}% forecast`,
              impact: 'medium',
              confidence: 0.92,
              actionable: true,
              recommendation: 'Consider increasing budget allocation to this high-performing channel',
              metrics: {
                current: channelROI,
                predicted: channelROI * 1.3,
                timeframe: '30 days',
                improvement: 30
              }
            });
          }
        });
      });

      // Add general forecasting insights
      if (launches && launches.length > 0) {
        const totalAttributedValue = launches.reduce((sum, launch) => {
          const channels = launch.launch_channels || [];
          return sum + channels.reduce((channelSum, channel) => {
            return channelSum + (channel.actual_pipeline_gbp || 0);
          }, 0);
        }, 0);

        if (totalAttributedValue > 0) {
          mockInsights.push({
            id: 'revenue-forecast',
            type: 'forecast',
            title: 'Revenue Trend Analysis',
            description: 'Based on current attribution patterns, projected revenue acceleration',
            impact: 'high',
            confidence: 0.74,
            actionable: true,
            recommendation: 'Maintain current campaign momentum and consider scaling successful tactics',
            metrics: {
              current: totalAttributedValue,
              predicted: totalAttributedValue * 1.45,
              timeframe: '90 days',
              improvement: 45
            }
          });
        }
      }

      return mockInsights.slice(0, 8); // Limit to top 8 insights
    },
    enabled: !!user && !!productId,
    staleTime: 15 * 60 * 1000, // 15 minutes
  });

  const generateNewInsights = async () => {
    setGeneratingInsights(true);
    try {
      // In a real implementation, this would call an AI service
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      await refetch();
      
      toast({
        title: "Insights Updated",
        description: "Generated new predictive insights based on latest data",
      });
    } catch (error: any) {
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate new insights",
        variant: "destructive",
      });
    } finally {
      setGeneratingInsights(false);
    }
  };

  const getInsightIcon = (type: string) => {
    switch (type) {
      case 'opportunity': return <VeeTrendingUp className="h-5 w-5" />;
      case 'risk': return <AlertTriangle className="h-5 w-5" />;
      case 'optimization': return <Target className="h-5 w-5" />;
      case 'forecast': return <BarChart3 className="h-5 w-5" />;
      default: return <Lightbulb className="h-5 w-5" />;
    }
  };

  const getInsightColor = (type: string) => {
    switch (type) {
      case 'opportunity': return 'border-[#E1DBFF] bg-[#F5F3FF]';
      case 'risk': return 'border-[#E1DBFF] bg-[#F5F3FF]';
      case 'optimization': return 'border-[#E1DBFF] bg-[#ECF5FF]';
      case 'forecast': return 'border-[#E1DBFF] bg-[#F5F3FF]';
      default: return 'border-[#E1DBFF] bg-[#F8F8FF]';
    }
  };

  const getImpactBadge = (impact: string) => {
    switch (impact) {
      case 'high': return <Badge variant="destructive">High Impact</Badge>;
      case 'medium': return <Badge variant="secondary">Medium Impact</Badge>;
      case 'low': return <Badge variant="outline">Low Impact</Badge>;
      default: return <Badge variant="outline">Unknown</Badge>;
    }
  };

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

  return (
    <div className="space-y-6">
      {/* Header with Generate Button */}
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold">Predictive Insights</h2>
          <p className="text-muted-foreground">AI-powered recommendations and forecasts for your campaigns</p>
        </div>
        <Button 
          onClick={generateNewInsights} 
          disabled={generatingInsights}
          className="flex items-center gap-2"
        >
          {generatingInsights ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <CustomBoltIcon className="h-4 w-4" color="currentColor" />
          )}
          {generatingInsights ? 'Analyzing...' : 'Generate Insights'}
        </Button>
      </div>

      {/* Insights Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <VeeTrendingUp className="h-5 w-5 text-[#52c49d]" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Opportunities</p>
                <div className="text-2xl font-bold">
                  {insights?.filter(i => i.type === 'opportunity').length || 0}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[#c9201d]" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Risks</p>
                <div className="text-2xl font-bold">
                  {insights?.filter(i => i.type === 'risk').length || 0}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-[#0D4BA8]" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Optimizations</p>
                <div className="text-2xl font-bold">
                  {insights?.filter(i => i.type === 'optimization').length || 0}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-[#594CE8]" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Avg Confidence</p>
                <div className="text-2xl font-bold">
                  {insights && insights.length > 0 ? 
                    Math.round(insights.reduce((sum, i) => sum + i.confidence, 0) / insights.length * 100) : 0
                  }%
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Insights Cards */}
      <div className="space-y-4">
        {insights?.map((insight) => (
          <Card key={insight.id} className={`border-l-4 ${getInsightColor(insight.type)}`}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  {getInsightIcon(insight.type)}
                  <div>
                    <CardTitle className="text-lg">{insight.title}</CardTitle>
                    <CardDescription>{insight.description}</CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getImpactBadge(insight.impact)}
                  <Badge variant="outline">
                    {Math.round(insight.confidence * 100)}% confidence
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Metrics Prediction */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/50 rounded-ds-8">
                <div>
                  <p className="text-sm text-muted-foreground">Current</p>
                  <div className="font-medium">
                    {insight.type === 'forecast' || insight.metrics.current > 1000 ? 
                      `£${insight.metrics.current.toLocaleString()}` : 
                      insight.metrics.current
                    }
                  </div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Predicted</p>
                  <div className="font-medium text-primary">
                    {insight.type === 'forecast' || insight.metrics.predicted > 1000 ? 
                      `£${insight.metrics.predicted.toLocaleString()}` : 
                      insight.metrics.predicted
                    }
                  </div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Timeframe</p>
                  <div className="font-medium">{insight.metrics.timeframe}</div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Improvement</p>
                  <div className={`font-medium ${insight.metrics.improvement >= 0 ? 'text-[#52c49d]' : 'text-[#c9201d]'}`}>
                    {insight.metrics.improvement >= 0 ? '+' : ''}{insight.metrics.improvement.toFixed(0)}%
                  </div>
                </div>
              </div>

              {/* Recommendation */}
              <Alert>
                <Lightbulb className="h-4 w-4" />
                <AlertDescription>
                  <strong>Recommendation:</strong> {insight.recommendation}
                </AlertDescription>
              </Alert>

              {/* Action Button */}
              {insight.actionable && (
                <div className="flex justify-end">
                  <Button variant="outline" size="sm">
                    Take Action
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {!insights?.length && (
        <Card>
          <CardContent className="p-8 text-center">
            <Brain className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No Insights Available</h3>
            <p className="text-muted-foreground mb-4">
              Generate AI-powered insights based on your campaign data.
            </p>
            <Button onClick={generateNewInsights} disabled={generatingInsights}>
              <CustomBoltIcon className="mr-2 h-4 w-4" color="currentColor" />
              Generate Insights
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}