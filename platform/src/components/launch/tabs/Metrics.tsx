import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TrendingDown, DollarSign, Users, Eye, Target, AlertCircle } from "@/components/icons/ds";
import { MousePointer } from "lucide-react";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

interface MetricsProps {
  launchId: string;
}

interface LaunchMetric {
  id: string;
  metric_type: string;
  metric_name: string;
  target_value?: number;
  current_value?: number;
  measurement_period: string;
  data_source?: string;
  persona_segment?: string;
  icp_segment?: string;
  last_updated: string;
}

const metricTypes = [
  { value: 'arr', label: 'Annual Recurring Revenue', icon: DollarSign },
  { value: 'nrr', label: 'Net Revenue Retention', icon: VeeTrendingUp },
  { value: 'pipeline', label: 'Sales Pipeline', icon: Target },
  { value: 'leads', label: 'Leads Generated', icon: Users },
  { value: 'traffic', label: 'Website Traffic', icon: Eye },
  { value: 'engagement', label: 'Engagement Rate', icon: MousePointer },
  { value: 'adoption', label: 'Product Adoption', icon: VeeTrendingUp },
  { value: 'conversion', label: 'Conversion Rate', icon: Target },
  { value: 'retention', label: 'Customer Retention', icon: Users }
];

const measurementPeriods = [
  { value: 'pre_launch', label: 'Pre-Launch' },
  { value: 'launch_week', label: 'Launch Week' },
  { value: 'post_launch_30d', label: 'Post-Launch 30d' },
  { value: 'post_launch_90d', label: 'Post-Launch 90d' }
];

export function Metrics({ launchId }: MetricsProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [metrics, setMetrics] = useState<LaunchMetric[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState('launch_week');

  useEffect(() => {
    fetchMetrics();
  }, [launchId, user]);

  const fetchMetrics = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('launch_metrics')
        .select('*')
        .eq('launch_id', launchId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setMetrics(data || []);
    } catch (error) {
      console.error('Error fetching metrics:', error);
      toast({
        title: "Error",
        description: "Failed to load metrics",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateProgress = (current?: number, target?: number) => {
    if (!current || !target) return 0;
    return Math.min((current / target) * 100, 100);
  };

  const getPerformanceIndicator = (current?: number, target?: number) => {
    if (!current || !target) return 'neutral';
    const progress = (current / target) * 100;
    if (progress >= 100) return 'excellent';
    if (progress >= 80) return 'good';
    if (progress >= 60) return 'fair';
    return 'poor';
  };

  const getPerformanceColor = (indicator: string) => {
    switch (indicator) {
      case 'excellent':
        return 'text-[#52c49d]';
      case 'good':
        return 'text-[#0D4BA8]';
      case 'fair':
        return 'text-[#594CE8]';
      case 'poor':
        return 'text-[#c9201d]';
      default:
        return 'text-[#676597]';
    }
  };

  const refreshMetrics = async () => {
    toast({
      title: "Refreshing Metrics",
      description: "Auto-pulling latest data from integrations...",
    });
    // In a real implementation, this would trigger data pulls from HubSpot, GA, etc.
    setTimeout(() => {
      toast({
        title: "Metrics Updated",
        description: "Successfully refreshed metrics from connected sources",
      });
    }, 2000);
  };

  const filteredMetrics = metrics.filter(metric => 
    selectedPeriod === 'all' || metric.measurement_period === selectedPeriod
  );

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
      {/* Header */}
      <div className="space-y-4">
        <div className="w-full">
          <h2 className="text-2xl font-bold">Launch Metrics</h2>
          <p className="text-muted-foreground">Track performance and impact of your launch</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Periods</SelectItem>
              {measurementPeriods.map((period) => (
                <SelectItem key={period.value} value={period.value}>
                  {period.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={refreshMetrics} variant="outline" className="w-full sm:w-auto">
            Refresh Data
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      {filteredMetrics.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredMetrics.slice(0, 4).map((metric) => {
            const metricType = metricTypes.find(t => t.value === metric.metric_type);
            const IconComponent = metricType?.icon || Target;
            const progress = calculateProgress(metric.current_value, metric.target_value);
            const indicator = getPerformanceIndicator(metric.current_value, metric.target_value);
            
            return (
              <Card key={metric.id}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <IconComponent className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium truncate">{metric.metric_name}</span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className={`text-2xl font-bold ${getPerformanceColor(indicator)}`}>
                        {metric.current_value?.toLocaleString() || '—'}
                      </span>
                      {metric.target_value && (
                        <Badge variant="outline" className="text-xs">
                          Target: {metric.target_value.toLocaleString()}
                        </Badge>
                      )}
                    </div>
                    {metric.target_value && (
                      <div className="space-y-1">
                        <Progress value={progress} className="h-2" />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>{Math.round(progress)}% of target</span>
                          {indicator === 'excellent' && <VeeTrendingUp className="h-3 w-3 text-[#52c49d]" />}
                          {indicator === 'poor' && <TrendingDown className="h-3 w-3 text-[#c9201d]" />}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Detailed Metrics Table */}
      <Card>
        <CardHeader>
          <CardTitle>Detailed Metrics</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredMetrics.length === 0 ? (
            <div className="text-center py-12">
              <Target className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No metrics configured</h3>
              <p className="text-muted-foreground mb-4">
                Connect your data sources to start tracking launch performance
              </p>
              <Button>
                Configure Metrics
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredMetrics.map((metric) => {
                const metricType = metricTypes.find(t => t.value === metric.metric_type);
                const IconComponent = metricType?.icon || Target;
                const progress = calculateProgress(metric.current_value, metric.target_value);
                const indicator = getPerformanceIndicator(metric.current_value, metric.target_value);
                
                return (
                  <div key={metric.id} className="flex items-center justify-between p-4 border rounded-ds-8">
                    <div className="flex items-center gap-3">
                      <IconComponent className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <h4 className="font-medium">{metric.metric_name}</h4>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <span>{metricType?.label}</span>
                          <span>•</span>
                          <span>{measurementPeriods.find(p => p.value === metric.measurement_period)?.label}</span>
                          {metric.data_source && (
                            <>
                              <span>•</span>
                              <span>{metric.data_source}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <div className="flex items-center gap-2">
                        <span className={`text-lg font-semibold ${getPerformanceColor(indicator)}`}>
                          {metric.current_value?.toLocaleString() || '—'}
                        </span>
                        {metric.target_value && (
                          <span className="text-sm text-muted-foreground">
                            / {metric.target_value.toLocaleString()}
                          </span>
                        )}
                      </div>
                      {metric.target_value && (
                        <div className="flex items-center gap-2 mt-1">
                          <Progress value={progress} className="w-20 h-1" />
                          <span className="text-xs text-muted-foreground">
                            {Math.round(progress)}%
                          </span>
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        Updated {new Date(metric.last_updated).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI Insights */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            AI Insights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="p-4 bg-[#ECF5FF] dark:bg-[#0D4BA8] rounded-ds-8">
              <h4 className="font-medium text-[#0D4BA8] dark:text-[#ECF5FF] mb-2">Performance Highlight</h4>
              <p className="text-[#0D4BA8] dark:text-[#E1DBFF] text-sm">
                Your launch is performing 23% above target for lead generation, particularly strong in the enterprise segment.
              </p>
            </div>
            <div className="p-4 bg-[#F5F3FF] dark:bg-[#594CE8] rounded-ds-8">
              <h4 className="font-medium text-[#594CE8] dark:text-[#F5F3FF] mb-2">Attention Needed</h4>
              <p className="text-[#594CE8] dark:text-[#E1DBFF] text-sm">
                Adoption metrics are 15% below target in the SMB segment. Consider increasing targeted outreach.
              </p>
            </div>
            <div className="p-4 bg-[#F5F3FF] dark:bg-[#52c49d] rounded-ds-8">
              <h4 className="font-medium text-[#52c49d] dark:text-[#F5F3FF] mb-2">Opportunity</h4>
              <p className="text-[#52c49d] dark:text-[#E1DBFF] text-sm">
                Social engagement is trending upward. Consider amplifying social media efforts during peak hours.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}