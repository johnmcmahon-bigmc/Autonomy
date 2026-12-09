import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Clock, AlertTriangle, Users, Calendar, Target, BarChart3 } from "@/components/icons/ds";
import { VeeActivity, VeeCircleCheck, VeeTrendingUp } from '@/components/icons/VeeIcons';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface LaunchProgressTrackerProps {
  launchId: string;
}

interface TaskProgress {
  total: number;
  completed: number;
  in_progress: number;
  blocked: number;
  overdue: number;
}

interface StageProgress {
  stage: string;
  tasks: TaskProgress;
  completion_percentage: number;
  status: 'not_started' | 'in_progress' | 'completed' | 'at_risk';
}

interface LaunchMetrics {
  overall_progress: number;
  days_to_launch: number;
  critical_path_status: 'on_track' | 'at_risk' | 'delayed';
  stakeholder_readiness: number;
  risk_score: number;
}

export const LaunchProgressTracker: React.FC<LaunchProgressTrackerProps> = ({ launchId }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [stageProgress, setStageProgress] = useState<StageProgress[]>([]);
  const [metrics, setMetrics] = useState<LaunchMetrics | null>(null);
  const [recentActivities, setRecentActivities] = useState<any[]>([]);

  useEffect(() => {
    fetchProgressData();
  }, [launchId]);

  const fetchProgressData = async () => {
    try {
      setLoading(true);

      // Fetch launch details and tasks
      const { data: launch } = await supabase
        .from('launches')
        .select('*, launch_date')
        .eq('id', launchId)
        .single();

      const { data: tasks } = await supabase
        .from('launch_tasks')
        .select('*')
        .eq('launch_id', launchId);

      const { data: activities } = await supabase
        .from('launch_monitoring_logs')
        .select('*')
        .eq('launch_id', launchId)
        .order('created_at', { ascending: false })
        .limit(10);

      if (tasks) {
        // Calculate stage-based progress
        const stages = groupTasksByStage(tasks);
        const stageProgressData = calculateStageProgress(stages);
        setStageProgress(stageProgressData);

        // Calculate overall metrics
        const metricsData = calculateLaunchMetrics(launch, tasks);
        setMetrics(metricsData);
      }

      setRecentActivities(activities || []);
    } catch (error) {
      console.error('Error fetching progress data:', error);
      toast({
        title: "Error",
        description: "Failed to fetch launch progress data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const groupTasksByStage = (tasks: any[]) => {
    return tasks.reduce((acc, task) => {
      const stage = task.stage || 'pre_launch';
      if (!acc[stage]) acc[stage] = [];
      acc[stage].push(task);
      return acc;
    }, {} as Record<string, any[]>);
  };

  const calculateStageProgress = (stages: Record<string, any[]>): StageProgress[] => {
    return Object.entries(stages).map(([stage, tasks]) => {
      const completed = tasks.filter(t => t.status === 'completed').length;
      const inProgress = tasks.filter(t => t.status === 'in_progress').length;
      const blocked = tasks.filter(t => t.status === 'blocked').length;
      const overdue = tasks.filter(t => 
        t.due_date && new Date(t.due_date) < new Date() && t.status !== 'completed'
      ).length;

      const completionPercentage = tasks.length > 0 ? (completed / tasks.length) * 100 : 0;
      
      let status: StageProgress['status'] = 'not_started';
      if (completionPercentage === 100) status = 'completed';
      else if (completionPercentage > 0) status = 'in_progress';
      if (overdue > 0 || blocked > 0) status = 'at_risk';

      return {
        stage: stage.replace('_', ' ').toUpperCase(),
        tasks: {
          total: tasks.length,
          completed,
          in_progress: inProgress,
          blocked,
          overdue
        },
        completion_percentage: completionPercentage,
        status
      };
    });
  };

  const calculateLaunchMetrics = (launch: any, tasks: any[]): LaunchMetrics => {
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    const overallProgress = tasks.length > 0 ? (completedTasks / tasks.length) * 100 : 0;
    
    const launchDate = launch?.launch_date ? new Date(launch.launch_date) : null;
    const daysToLaunch = launchDate ? Math.ceil((launchDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 0;
    
    const criticalTasks = tasks.filter(t => t.priority === 'high');
    const completedCritical = criticalTasks.filter(t => t.status === 'completed').length;
    const criticalProgress = criticalTasks.length > 0 ? (completedCritical / criticalTasks.length) * 100 : 100;
    
    let criticalPathStatus: LaunchMetrics['critical_path_status'] = 'on_track';
    if (criticalProgress < 70 && daysToLaunch <= 7) criticalPathStatus = 'delayed';
    else if (criticalProgress < 85 && daysToLaunch <= 14) criticalPathStatus = 'at_risk';

    const blockedTasks = tasks.filter(t => t.status === 'blocked').length;
    const overdueTasks = tasks.filter(t => 
      t.due_date && new Date(t.due_date) < new Date() && t.status !== 'completed'
    ).length;
    
    const riskScore = Math.min(100, (blockedTasks * 20) + (overdueTasks * 15) + (daysToLaunch < 0 ? 50 : 0));
    
    return {
      overall_progress: overallProgress,
      days_to_launch: daysToLaunch,
      critical_path_status: criticalPathStatus,
      stakeholder_readiness: Math.max(0, 100 - (blockedTasks * 10) - (overdueTasks * 5)),
      risk_score: riskScore
    };
  };

  const getStatusColor = (status: StageProgress['status']) => {
    switch (status) {
      case 'completed': return 'bg-[#52c49d] text-[#F8F8FF]';
      case 'in_progress': return 'bg-[#594CE8] text-[#F8F8FF]';
      case 'at_risk': return 'text-[#c9201d] bg-[#F5F3FF]';
      default: return 'text-[#676597] bg-[#F5F3FF]';
    }
  };

  const getCriticalPathColor = (status: LaunchMetrics['critical_path_status']) => {
    switch (status) {
      case 'on_track': return 'text-[#52c49d]';
      case 'at_risk': return 'text-[#594CE8]';
      case 'delayed': return 'text-[#c9201d]';
      default: return 'text-[#676597]';
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overall Metrics */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <VeeTrendingUp className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm font-medium">Overall Progress</p>
                  <p className="text-2xl font-bold">{Math.round(metrics.overall_progress)}%</p>
                </div>
              </div>
              <Progress value={metrics.overall_progress} className="mt-2" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <Calendar className="h-5 w-5 text-[#0D4BA8]" />
                <div>
                  <p className="text-sm font-medium">Days to Launch</p>
                  <p className="text-2xl font-bold">{metrics.days_to_launch}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <Target className={`h-5 w-5 ${getCriticalPathColor(metrics.critical_path_status)}`} />
                <div>
                  <p className="text-sm font-medium">Critical Path</p>
                  <p className={`text-lg font-semibold capitalize ${getCriticalPathColor(metrics.critical_path_status)}`}>
                    {metrics.critical_path_status.replace('_', ' ')}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <AlertTriangle className={`h-5 w-5 ${metrics.risk_score > 50 ? 'text-[#c9201d]' : metrics.risk_score > 25 ? 'text-[#594CE8]' : 'text-[#52c49d]'}`} />
                <div>
                  <p className="text-sm font-medium">Risk Score</p>
                  <p className="text-2xl font-bold">{Math.round(metrics.risk_score)}</p>
                </div>
              </div>
              <Progress 
                value={metrics.risk_score} 
                className={`mt-2 ${metrics.risk_score > 50 ? 'bg-[#F5F3FF]' : metrics.risk_score > 25 ? 'bg-[#F5F3FF]' : 'bg-[#F5F3FF]'}`}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Detailed Progress */}
      <Tabs defaultValue="stages" className="space-y-4">
        <TabsList>
          <TabsTrigger value="stages">Stage Progress</TabsTrigger>
          <TabsTrigger value="activities">Recent Activities</TabsTrigger>
        </TabsList>

        <TabsContent value="stages" className="space-y-4">
          {stageProgress.map((stage, index) => (
            <Card key={index}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{stage.stage}</CardTitle>
                  <Badge className={getStatusColor(stage.status)}>
                    {stage.status.replace('_', ' ')}
                  </Badge>
                </div>
                <Progress value={stage.completion_percentage} className="mt-2" />
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                  <div className="flex items-center space-x-2">
                    <VeeCircleCheck className="h-4 w-4 text-[#52c49d]" />
                    <span>Completed: {stage.tasks.completed}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Clock className="h-4 w-4 text-[#0D4BA8]" />
                    <span>In Progress: {stage.tasks.in_progress}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <AlertTriangle className="h-4 w-4 text-[#c9201d]" />
                    <span>Blocked: {stage.tasks.blocked}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <VeeActivity className="h-4 w-4 text-[#594CE8]" />
                    <span>Overdue: {stage.tasks.overdue}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <BarChart3 className="h-4 w-4 text-[#676597]" />
                    <span>Total: {stage.tasks.total}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="activities">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activities</CardTitle>
            </CardHeader>
            <CardContent>
              {recentActivities.length > 0 ? (
                <div className="space-y-3">
                  {recentActivities.map((activity, index) => (
                    <div key={index} className="flex items-start space-x-3 p-3 border rounded-ds-8">
                      <VeeActivity className="h-5 w-5 text-primary mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-medium">{activity.event_type}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(activity.created_at).toLocaleString()}
                        </p>
                        {activity.event_data && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {JSON.stringify(activity.event_data, null, 2)}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No recent activities found
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};