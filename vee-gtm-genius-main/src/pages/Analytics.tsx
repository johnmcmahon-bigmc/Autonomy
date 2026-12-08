import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BarChart3, Target, Brain, DollarSign, AlertTriangle } from "@/components/icons/ds";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { CampaignPerformanceTracker } from '@/components/analytics/CampaignPerformanceTracker';
import { ROIAttributionDashboard } from '@/components/analytics/ROIAttributionDashboard';
import { PredictiveInsightsDashboard } from '@/components/analytics/PredictiveInsightsDashboard';
import { useTokenUsage } from '@/hooks/useTokenUsage';
import { Badge } from '@/components/ui/badge';
import SEO from '@/components/SEO';

function ExecutionCostTab() {
  const { executionCosts, modelBreakdown, totalSpend, isLoading } = useTokenUsage(30);

  if (isLoading) {
    return <div className="text-muted-foreground text-sm py-8 text-center">Loading cost data…</div>;
  }

  if (executionCosts.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <DollarSign className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-40" />
          <h3 className="font-medium mb-1">No execution cost data yet</h3>
          <p className="text-sm text-muted-foreground">Token usage is tracked automatically once your first STAR runs.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Spend</CardDescription>
            <CardTitle className="text-2xl">${totalSpend.toFixed(4)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Executions Tracked</CardDescription>
            <CardTitle className="text-2xl">{executionCosts.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Models Used</CardDescription>
            <CardTitle className="text-2xl">{modelBreakdown.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Per-execution table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CustomBoltIcon className="h-4 w-4" color="#594CE8" />
            Execution Cost Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {executionCosts.map((exec) => {
              const budgetPct = Math.min((exec.total_cost_usd / exec.budget_usd) * 100, 100);
              const overBudget = exec.total_cost_usd > exec.budget_usd;
              return (
                <div key={exec.execution_id} className="px-6 py-4 flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{exec.star_name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {exec.node_count} node{exec.node_count !== 1 ? 's' : ''} ·{' '}
                      {exec.started_at ? new Date(exec.started_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'} ·{' '}
                      {exec.models.map(m => m.split('/').pop()).join(', ')}
                    </p>
                    {/* Budget bar */}
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${overBudget ? 'bg-[#c9201d]' : 'bg-[#594CE8]'}`}
                          style={{ width: `${budgetPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                        ${exec.total_cost_usd.toFixed(4)} / ${exec.budget_usd.toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {overBudget && (
                      <AlertTriangle className="h-3.5 w-3.5 text-[#c9201d]" />
                    )}
                    <Badge
                      variant="outline"
                      className={`text-[10px] capitalize ${
                        exec.status === 'completed' ? 'border-[#52c49d]/40 text-[#52c49d]' :
                        exec.status === 'failed' ? 'border-[#c9201d]/40 text-[#c9201d]' :
                        exec.status === 'awaiting_async' || exec.status === 'awaiting_approval' ? 'border-[#594CE8]/40 text-[#594CE8]' :
                        'border-muted text-muted-foreground'
                      }`}
                    >
                      {exec.status.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Per-model breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Model Usage Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {modelBreakdown.map((m) => (
              <div key={m.model_id} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{m.model_id.split('/').pop()}</p>
                  <p className="text-xs text-muted-foreground">{m.call_count} calls · {(m.input_tokens + m.output_tokens).toLocaleString()} tokens</p>
                </div>
                <span className="text-sm font-mono">${m.total_cost_usd.toFixed(4)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Analytics() {
  const { productId } = useCurrentProduct();

  if (!productId) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="p-8 text-center">
            <h3 className="text-lg font-medium mb-2">No Product Selected</h3>
            <p className="text-muted-foreground">
              Please select a product to view analytics and insights.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <>
      <SEO 
        title="Analytics & Insights - Vee" 
        description="Real-time campaign performance tracking, ROI attribution, and predictive insights for your GTM campaigns"
      />
      
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2 bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            Analytics & Insights
          </h1>
          <p className="text-lg text-muted-foreground">
            Real-time campaign performance, ROI attribution, and AI-powered predictive insights
          </p>
        </div>

        <Tabs defaultValue="performance" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="performance" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Campaign Performance
            </TabsTrigger>
            <TabsTrigger value="roi" className="flex items-center gap-2">
              <VeeTrendingUp className="h-4 w-4" />
              ROI Attribution
            </TabsTrigger>
            <TabsTrigger value="insights" className="flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Predictive Insights
            </TabsTrigger>
            <TabsTrigger value="costs" className="flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Execution Cost
            </TabsTrigger>
          </TabsList>

          <TabsContent value="performance" className="space-y-6">
            <CampaignPerformanceTracker productId={productId} />
          </TabsContent>

          <TabsContent value="roi" className="space-y-6">
            <ROIAttributionDashboard productId={productId} />
          </TabsContent>

          <TabsContent value="insights" className="space-y-6">
            <PredictiveInsightsDashboard productId={productId} />
          </TabsContent>

          <TabsContent value="costs" className="space-y-6">
            <ExecutionCostTab />
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}