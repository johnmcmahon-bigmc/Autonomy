import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { DollarSign, Target, AlertTriangle, Wand2, Play, RefreshCw, Users } from "@/components/icons/ds";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';

interface ChannelOverviewCardProps {
  channels: any[];
  onGeneratePlan: () => void;
  onPushLive: () => void;
  onSyncNow: () => void;
  isGenerating?: boolean;
  isPushing?: boolean;
  isSyncing?: boolean;
}

interface ChannelMetrics {
  activeChannels: number;
  totalTactics: number;
  totalBudgetPlanned: number;
  avgProgress: number;
  forecastPipeline: number;
  actualPipeline: number;
  roiForecast: number;
  roiActual: number;
  riskScore: number;
}

export function ChannelOverviewCard({ 
  channels, 
  onGeneratePlan, 
  onPushLive, 
  onSyncNow,
  isGenerating = false,
  isPushing = false,
  isSyncing = false
}: ChannelOverviewCardProps) {

  // Calculate metrics from channels data
  const metrics: ChannelMetrics = channels.reduce(
    (acc, channel) => {
      const isActive = ['planned', 'in_flight'].includes(channel.status);
      const tacticCount = channel.tactics ? channel.tactics.length : 0;
      
      return {
        activeChannels: acc.activeChannels + (isActive ? 1 : 0),
        totalTactics: acc.totalTactics + tacticCount,
        totalBudgetPlanned: acc.totalBudgetPlanned + (channel.budget_planned_gbp || 0),
        avgProgress: acc.avgProgress + (channel.progress_pct || 0),
        forecastPipeline: acc.forecastPipeline + (channel.forecast_pipeline_gbp || 0),
        actualPipeline: acc.actualPipeline + (channel.actual_pipeline_gbp || 0),
        roiForecast: acc.roiForecast + (channel.roi_pct_forecast || 0),
        roiActual: acc.roiActual + (channel.roi_pct_actual || 0),
        riskScore: Math.max(acc.riskScore, channel.risk_score || 0)
      };
    },
    {
      activeChannels: 0,
      totalTactics: 0,
      totalBudgetPlanned: 0,
      avgProgress: 0,
      forecastPipeline: 0,
      actualPipeline: 0,
      roiForecast: 0,
      roiActual: 0,
      riskScore: 0
    }
  );

  // Calculate weighted average progress
  const weightedProgress = channels.length > 0 
    ? channels.reduce((sum, ch) => sum + (ch.progress_pct || 0) * (ch.budget_planned_gbp || 1), 0) / 
      channels.reduce((sum, ch) => sum + (ch.budget_planned_gbp || 1), 0)
    : 0;

  const avgROI = channels.length > 0 ? metrics.roiForecast / channels.length : 0;
  const actualROI = channels.length > 0 ? metrics.roiActual / channels.length : 0;

  const getRiskBadgeColor = (score: number) => {
    if (score < 40) return 'bg-[#52c49d] text-[#F8F8FF]';
    if (score < 70) return 'bg-[#F5F3FF] text-[#594CE8]';
    return 'bg-[#F5F3FF] text-[#c9201d]';
  };

  const getRiskLabel = (score: number) => {
    if (score < 40) return 'Low Risk';
    if (score < 70) return 'Medium Risk';
    return 'High Risk';
  };

  if (channels.length === 0) {
    return (
      <Card className="bg-gradient-to-br from-background via-background to-muted/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="w-5 h-5" />
            Channels & GTM
          </CardTitle>
          <CardDescription>
            AI-powered channel planning and execution
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center py-8">
          <div className="mb-6">
            <Users className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No channels planned yet</h3>
            <p className="text-muted-foreground mb-4 max-w-md mx-auto">
              Generate an AI-powered channel plan with budgets, forecasts, and tactics to kickstart your GTM motion.
            </p>
          </div>
          <Button 
            onClick={onGeneratePlan}
            disabled={isGenerating}
            className="bg-gradient-to-r from-primary to-[#0D4BA8] hover:from-primary/90 hover:to-[#0D4BA8]/90"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Generating Plan...
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4 mr-2" />
                Generate Plan
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-gradient-to-br from-background via-background to-muted/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5" />
              Channels & GTM Overview
            </CardTitle>
            <CardDescription>
              Multi-channel campaign performance and forecasts
            </CardDescription>
          </div>
          <Badge className={getRiskBadgeColor(metrics.riskScore)}>
            <AlertTriangle className="w-3 h-3 mr-1" />
            {getRiskLabel(metrics.riskScore)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">{metrics.activeChannels}</div>
            <div className="text-sm text-muted-foreground">Active Channels</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">{metrics.totalTactics}</div>
            <div className="text-sm text-muted-foreground">Total Tactics</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">
              £{metrics.totalBudgetPlanned.toLocaleString()}
            </div>
            <div className="text-sm text-muted-foreground">Budget Planned</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">{Math.round(weightedProgress)}%</div>
            <div className="text-sm text-muted-foreground">Avg Progress</div>
          </div>
        </div>

        {/* Progress Bar */}
        <div>
          <div className="flex justify-between text-sm mb-2">
            <span>Campaign Progress</span>
            <span>{Math.round(weightedProgress)}%</span>
          </div>
          <Progress value={weightedProgress} className="h-2" />
        </div>

        {/* Pipeline & ROI */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-muted/30 rounded-ds-8 p-4">
            <div className="flex items-center gap-2 mb-2">
              <VeeTrendingUp className="w-4 h-4 text-primary" />
              <span className="font-medium">Pipeline Forecast</span>
            </div>
            <div className="text-2xl font-bold">
              £{metrics.forecastPipeline.toLocaleString()}
            </div>
            {metrics.actualPipeline > 0 && (
              <div className="text-sm text-muted-foreground">
                Actual: £{metrics.actualPipeline.toLocaleString()}
              </div>
            )}
          </div>
          
          <div className="bg-muted/30 rounded-ds-8 p-4">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="w-4 h-4 text-primary" />
              <span className="font-medium">ROI Forecast</span>
            </div>
            <div className="text-2xl font-bold">
              {avgROI.toFixed(1)}%
            </div>
            {actualROI > 0 && (
              <div className="text-sm text-muted-foreground">
                Actual: {actualROI.toFixed(1)}%
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3">
          <Button 
            onClick={onGeneratePlan}
            disabled={isGenerating}
            variant="outline"
            size="sm"
          >
            {isGenerating ? (
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Wand2 className="w-4 h-4 mr-2" />
            )}
            {isGenerating ? 'Generating...' : 'Generate Plan'}
          </Button>
          
          <Button 
            onClick={onPushLive}
            disabled={isPushing || metrics.activeChannels === 0}
            variant="outline"
            size="sm"
          >
            {isPushing ? (
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Play className="w-4 h-4 mr-2" />
            )}
            {isPushing ? 'Pushing...' : 'Push Live'}
          </Button>
          
          <Button 
            onClick={onSyncNow}
            disabled={isSyncing}
            variant="outline"
            size="sm"
          >
            {isSyncing ? (
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-2" />
            )}
            {isSyncing ? 'Syncing...' : 'Sync Now'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}