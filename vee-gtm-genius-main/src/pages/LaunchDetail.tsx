import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, User, Calendar, FileText, MessageSquare, Target, Megaphone, FolderOpen, AlertTriangle, ChevronDown, Video, Package, Bell, Filter, Users, Lightbulb, RefreshCw } from "@/components/icons/ds";
import { CalendarDays, BellOff, Share2, Loader2 } from "lucide-react";
import { VeeActivity, VeeTrendingUp } from '@/components/icons/VeeIcons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import ExecutiveSummary from '@/components/launch/ExecutiveSummary';
import { OwnerAssignmentDropdown } from '@/components/launch/OwnerAssignmentDropdown';
import { UserAvatar } from '@/components/launch/UserAvatar';
import { LaunchMessaging } from '@/components/launch/tabs/LaunchMessaging';
import { PersonasAndICP } from '@/components/launch/tabs/PersonasAndICP';
import { ChannelsAndMotions } from '@/components/launch/tabs/ChannelsAndMotions';
import { Events } from '@/components/launch/tabs/Events';
import { Assets } from '@/components/launch/tabs/Assets';
import { Metrics } from '@/components/launch/tabs/Metrics';
import { Risks } from '@/components/launch/tabs/Risks';
import { EnhancedMessageboard } from '@/components/launch/tabs/EnhancedMessageboard';
import ReleaseSpecifics from '@/components/launch/tabs/ReleaseSpecifics';
import { Enablement } from '@/components/launch/tabs/Enablement';
import { ReleaseNotesEditor } from '@/components/release-notes/ReleaseNotesEditor';
import { useLaunchStages } from '@/hooks/useLaunchStages';
import { useLaunchTasks } from '@/hooks/useLaunchTasks';
import { Launch } from '@/hooks/useLaunches';
import { useSlackUsers, type SlackUser } from '@/hooks/useSlackUsers';
import { useWorkspaceMembers } from '@/hooks/useWorkspaceMembers';
import { useLaunchReadiness } from '@/hooks/useLaunchReadiness';
import { usePageHeader } from '@/components/ui/page-header';
import { LaunchHero } from '@/components/launch/LaunchHero';
import { LaunchMissionControl } from '@/components/launch/LaunchMissionControl';
import { PlanWorkspace } from '@/components/launch/plan/PlanWorkspace';
import { LaunchInsightsWorkspace } from '@/components/launch/insights/LaunchInsightsWorkspace';
import { GTMWorkspace } from '@/components/launch/gtm/GTMWorkspace';
import { LaunchDailyDigest } from '@/components/launch/LaunchDailyDigest';

// Helper function to format stage names (remove underscores, convert to proper case)
const formatStageName = (name: string): string => {
  return name
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

export default function LaunchDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useUser();
  const { toast } = useToast();
  
  // Set page title in header
  usePageHeader('Launch Plan');
  
  const [launch, setLaunch] = useState<Launch | null>(null);
  const [loading, setLoading] = useState(true);
  const [overallProgress, setOverallProgress] = useState(0);
  const [activeTab, setActiveTab] = useState('summary');
  const [activeSubTab, setActiveSubTab] = useState('messaging');
  const [taskFilter, setTaskFilter] = useState<'all' | 'my-tasks'>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [selectedTasks, setSelectedTasks] = useState<string[]>([]);
  const [bulkActionVisible, setBulkActionVisible] = useState(false);
  
  const { stages, updateStageOwner, isLoading: stagesLoading } = useLaunchStages(id);
  const { tasks, updateTaskOwner, updateTaskStatus, bulkUpdateTaskOwners, bulkUpdateTaskDueDates, isLoading: tasksLoading } = useLaunchTasks(id);
  const { users: slackUsers, isLoading: usersLoading } = useSlackUsers(launch?.product_id);
  const { data: workspaceMembers = [] } = useWorkspaceMembers();
  const { data: readiness, isLoading: readinessLoading } = useLaunchReadiness(id, launch?.launch_date);

  // Workspace members are the authoritative directory for the launch-owner
  // dropdown — Slack users are still used for stage/task assignment because
  // those flows DM the assignee. The owner dropdown stores the Clerk user_id
  // in `launches.launch_owner_id`; if the chosen member also has a linked
  // Slack account we can find them by email and still send the DM.
  const launchOwnerOptions: SlackUser[] = workspaceMembers
    .filter(m => !m.suspended)
    .map(m => ({
      id: m.user_id,
      slack_user_id: m.user_id,
      display_name: m.full_name || m.username || m.email || 'Unnamed member',
      email: m.email,
      avatar_url: m.avatar_url,
      is_bot: false,
      is_deleted: false,
    }));

  // Get current user's Slack ID for "My tasks" filter
  const currentSlackUser = slackUsers.find(u => u.email === user?.emailAddresses?.[0]?.emailAddress);
  const currentSlackUserId = currentSlackUser?.slack_user_id;

  useEffect(() => {
    if (!id || !user) return;

    const fetchLaunchData = async () => {
      try {
        setLoading(true);

        const { data, error: launchError } = await supabase.rpc('get_launch_by_id' as any, {
          p_user_id: user.id,
          p_launch_id: id
        });

        if (launchError) throw launchError;
        if (data && (data as any[]).length > 0) {
          setLaunch((data as any[])[0] as Launch);
        } else {
          setLaunch(null);
        }

      } catch (error) {
        console.error('Error fetching launch data:', error);
        toast({
          title: "Error",
          description: "Failed to load launch details",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchLaunchData();
  }, [id, user]);

  useEffect(() => {
    if (tasks.length > 0) {
      const completedTasks = tasks.filter(task => task.status === 'done').length;
      const progress = Math.round((completedTasks / tasks.length) * 100);
      setOverallProgress(progress);
    }
  }, [tasks]);

  const updateLaunchStatus = async (newStatus: Launch['status']) => {
    if (!launch || !user) return;

    try {
      await ensureRLSContext(user.id);

      // .select() forces PostgREST to return the updated row. If RLS filters
      // the row out, `data` is empty — without this the call would silently
      // succeed and the UI would flip back on the next refetch.
      const { data, error } = await supabase
        .from('launches')
        .update({ status: newStatus })
        .eq('id', launch.id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        throw new Error("You don't have permission to change this launch's status.");
      }

      setLaunch(data as Launch);

      const statusLabels = {
        'draft': 'Draft',
        'locked': 'Locked',
        'in_progress': 'Unlocked',
        'completed': 'Completed',
        'cancelled': 'Cancelled',
        'archived': 'Archived'
      };

      toast({
        title: "Status Updated",
        description: `Launch status changed to ${statusLabels[newStatus]}`,
      });

    } catch (error: any) {
      console.error('Error updating launch status:', error);
      toast({
        title: "Error",
        description: error?.message || "Failed to update launch status",
        variant: "destructive",
      });
    }
  };

  const updateLaunchOwner = async (ownerId: string | null) => {
    if (!launch || !user) return;

    try {
      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('launches')
        .update({ launch_owner_id: ownerId })
        .eq('id', launch.id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        throw new Error("You don't have permission to change this launch's owner.");
      }

      setLaunch(data as Launch);

      // Send DM to new launch owner if assigned. `ownerId` is now a Clerk
      // user_id (workspace member) — bridge to a Slack user by email so the
      // existing Slack DM flow keeps working when the chosen member also
      // has a Slack account.
      if (ownerId) {
        const member = workspaceMembers.find(m => m.user_id === ownerId);
        const slackMatch = member?.email
          ? slackUsers.find(u => u.email && u.email.toLowerCase() === member.email!.toLowerCase())
          : undefined;

        if (slackMatch) {
          const { data: integration } = await supabase
            .from('integrations')
            .select('id')
            .eq('product_id', launch.product_id)
            .eq('integration_type', 'slack')
            .single();

          if (integration) {
            const dmMessage = {
              launch_name: launch.name,
              launch_url: `https://vee.lovable.app/launch/${launch.id}`
            };

            supabase.functions.invoke('slack-messaging', {
              body: {
                operation: 'send_dm',
                integration_id: integration.id,
                user_id: slackMatch.slack_user_id,
                message: dmMessage,
                message_type: 'launch_owner_assignment'
              }
            }).catch(err => console.error('Failed to send launch owner DM:', err));
          }
        }
      }

      toast({
        title: "Launch Owner Updated",
        description: ownerId ? "Launch owner assigned successfully" : "Launch owner removed",
      });

    } catch (error: any) {
      console.error('Error updating launch owner:', error);
      toast({
        title: "Error",
        description: error?.message || "Failed to update launch owner",
        variant: "destructive",
      });
    }
  };

  const handleStageOwnerChange = async (stageId: string, ownerId: string | null) => {
    try {
      await updateStageOwner(stageId, ownerId);
      
      // Send DM to new stage owner if assigned
      if (ownerId && launch) {
        const assignedUser = slackUsers.find(u => u.slack_user_id === ownerId);
        const stage = stages.find(s => s.id === stageId);
        
        if (assignedUser && stage) {
          const { data: integration } = await supabase
            .from('integrations')
            .select('id')
            .eq('product_id', launch.product_id)
            .eq('integration_type', 'slack')
            .single();

          if (integration) {
            const dmMessage = {
              stage_name: stage.name,
              launch_name: launch.name,
              launch_url: `https://vee.lovable.app/launch/${launch.id}`
            };
            
            supabase.functions.invoke('slack-messaging', {
              body: {
                operation: 'send_dm',
                integration_id: integration.id,
                user_id: ownerId,
                message: dmMessage,
                message_type: 'stage_owner_assignment'
              }
            }).catch(err => console.error('Failed to send stage owner DM:', err));
          }
        }
      }
      
      toast({
        title: "Stage Owner Updated",
        description: ownerId ? "Stage owner assigned successfully" : "Stage owner removed",
      });
    } catch (error) {
      console.error('Error updating stage owner:', error);
      toast({
        title: "Error",
        description: "Failed to update stage owner",
        variant: "destructive",
      });
    }
  };

  const handleTaskOwnerChange = async (taskId: string, ownerId: string | null) => {
    try {
      await updateTaskOwner(taskId, ownerId);
      
      // Send DM to new task owner if assigned
      if (ownerId && launch) {
        const assignedUser = slackUsers.find(u => u.slack_user_id === ownerId);
        const task = tasks.find(t => t.id === taskId);
        
        if (assignedUser && task) {
          const { data: integration } = await supabase
            .from('integrations')
            .select('id')
            .eq('product_id', launch.product_id)
            .eq('integration_type', 'slack')
            .single();

          if (integration) {
            const launchOwner = slackUsers.find(u => u.slack_user_id === launch.launch_owner_id);
            const stage = stages.find(s => s.stage_key === task.stage);
            const stageOwner = stage ? slackUsers.find(u => u.slack_user_id === stage.stage_owner_id) : null;
            
            const dmMessage = {
              task_name: task.title,
              launch_name: launch.name,
              due_date: task.due_date,
              launch_owner_name: launchOwner && launchOwner.slack_user_id !== ownerId ? launchOwner.display_name : null,
              stage_owner_name: stageOwner && stageOwner.slack_user_id !== ownerId ? stageOwner.display_name : null,
              launch_url: `https://vee.lovable.app/launch/${launch.id}`
            };
            
            supabase.functions.invoke('slack-messaging', {
              body: {
                operation: 'send_dm',
                integration_id: integration.id,
                user_id: ownerId,
                message: dmMessage,
                message_type: 'task_assignment'
              }
            }).catch(err => console.error('Failed to send task assignment DM:', err));
          }
        }
      }
      
      toast({
        title: "Task Owner Updated",
        description: ownerId ? "Task owner assigned successfully" : "Task owner removed",
      });
    } catch (error) {
      console.error('Error updating task owner:', error);
      toast({
        title: "Error",
        description: "Failed to update task owner",
        variant: "destructive",
      });
    }
  };

  const handleTaskStatusChange = async (taskId: string, completed: boolean) => {
    try {
      await updateTaskStatus(taskId, completed);
      toast({
        title: "Task Updated",
        description: `Task marked as ${completed ? 'done' : 'todo'}`,
      });
    } catch (error) {
      console.error('Error updating task:', error);
      toast({
        title: "Error",
        description: "Failed to update task status",
        variant: "destructive",
      });
    }
  };

  const toggleNotifications = async (enabled: boolean) => {
    if (!launch || !user) return;

    try {
      await ensureRLSContext(user.id);
      
      const updatedMetadata = { 
        ...(launch.metadata && typeof launch.metadata === 'object' ? launch.metadata : {}), 
        notifications_enabled: enabled 
      };
      
      const { error } = await supabase
        .from('launches')
        .update({ metadata: updatedMetadata })
        .eq('id', launch.id);

      if (error) throw error;

      setLaunch(prev => prev ? { ...prev, metadata: updatedMetadata } : null);

      toast({
        title: "Notifications Updated",
        description: `Slack notifications ${enabled ? 'enabled' : 'disabled'} for this launch`,
      });

    } catch (error) {
      console.error('Error updating notifications:', error);
      toast({
        title: "Error",
        description: "Failed to update notification settings",
        variant: "destructive",
      });
    }
  };

  const handleBulkOwnerAssign = async (ownerId: string | null) => {
    try {
      await bulkUpdateTaskOwners(selectedTasks, ownerId);
      setSelectedTasks([]);
      setBulkActionVisible(false);
      toast({
        title: "Tasks Updated",
        description: `${selectedTasks.length} tasks ${ownerId ? 'assigned' : 'unassigned'}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update task owners",
        variant: "destructive",
      });
    }
  };

  const handleBulkDueDateUpdate = async (dueDate: string) => {
    try {
      await bulkUpdateTaskDueDates(selectedTasks, dueDate || null);
      setSelectedTasks([]);
      setBulkActionVisible(false);
      toast({
        title: "Tasks Updated",
        description: `Due date updated for ${selectedTasks.length} tasks`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update due dates",
        variant: "destructive",
      });
    }
  };

  // Filter tasks based on current filters
  const filteredTasks = tasks.filter(task => {
    const matchesPersonalFilter = taskFilter === 'all' || 
      (taskFilter === 'my-tasks' && task.task_owner_id === currentSlackUserId);
    
    const matchesAssigneeFilter = assigneeFilter === 'all' || 
      (assigneeFilter === 'unassigned' && !task.task_owner_id) ||
      task.task_owner_id === assigneeFilter;
      
    return matchesPersonalFilter && matchesAssigneeFilter;
  });

  const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;

  const gtmTabs = [
    { id: 'messaging', label: 'Messaging', icon: Megaphone },
    { id: 'personas', label: 'Personas & ICP', icon: Target },
    { id: 'channels', label: 'Channels', icon: MessageSquare },
    { id: 'events', label: 'Events', icon: CalendarDays },
    { id: 'enablement', label: 'Enablement', icon: Video },
    { id: 'assets', label: 'Assets', icon: FolderOpen },
    { id: 'messageboard', label: 'Messageboard', icon: MessageSquare }
  ];

  const insightsTabs = [
    { id: 'metrics', label: 'Metrics', icon: VeeActivity },
    { id: 'risks', label: 'Risks', icon: AlertTriangle },
    { id: 'release-specifics', label: 'Release Specifics', icon: Package },
    { id: 'release-notes', label: 'Release Notes', icon: FileText }
  ];

  const renderTabContent = () => {
    console.info('renderTabContent called with activeTab:', activeTab);
    if (activeTab === 'stages') {
      console.info('About to render stages content');
      return renderStagesContent();
    }
    
    if (activeTab === 'gtm') {
      switch (activeSubTab) {
        case 'messaging':
          return <LaunchMessaging launchId={id!} />;
        case 'personas':
          return <PersonasAndICP launchId={id!} />;
        case 'channels':
          return <ChannelsAndMotions launchId={id!} />;
        case 'events':
          return <Events launchId={id!} />;
        case 'enablement':
          return <Enablement launchId={id!} />;
        case 'assets':
          return <Assets launchId={id!} />;
        case 'messageboard':
          return (
            <ErrorBoundary>
              <EnhancedMessageboard launchId={id!} />
            </ErrorBoundary>
          );
        default:
          return <LaunchMessaging launchId={id!} />;
      }
    }
    
    if (activeTab === 'insights') {
      switch (activeSubTab) {
        case 'metrics':
          return <Metrics launchId={id!} />;
        case 'risks':
          return <Risks launchId={id!} />;
        case 'release-specifics':
          const metadata = launch?.metadata && typeof launch?.metadata === 'object' ? launch.metadata as Record<string, any> : {};
          return <ReleaseSpecifics 
            launchId={id!} 
            productboardReleaseId={metadata?.productboard_release_id}
            prodpadInitiativeId={metadata?.prodpad_initiative_id || (launch?.source_system === 'prodpad' ? launch?.source_id : undefined)}
          />;
        case 'release-notes':
          return <ReleaseNotesEditor launchId={id!} launchName={launch?.name || 'Launch'} />;
        default:
          return <Metrics launchId={id!} />;
      }
    }
    
    if (activeTab === 'summary') {
      const metadata = launch?.metadata && typeof launch?.metadata === 'object' ? launch.metadata as Record<string, any> : {};
      return readiness ? (
        <LaunchMissionControl
          launchId={id!}
          productboardReleaseId={metadata?.productboard_release_id}
          productId={launch?.product_id}
          readiness={readiness}
        />
      ) : (
        <ExecutiveSummary launchId={id!} productboardReleaseId={metadata?.productboard_release_id} />
      );
    }
    
    return null;
  };

  const renderStagesContent = () => {
    console.info('renderStagesContent called', { stagesLoading, tasksLoading, usersLoading, stages, tasks, slackUsers });
    // Show loading state if any data is still loading
    if (stagesLoading || tasksLoading || usersLoading) {
      return (
        <div className="space-y-6">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-1/3"></div>
            <div className="h-32 bg-muted rounded"></div>
            <div className="h-32 bg-muted rounded"></div>
          </div>
        </div>
      );
    }

    // Ensure we have valid arrays to work with and add error handling
    try {
      const validStages = Array.isArray(stages) ? stages : [];
      const validTasks = Array.isArray(tasks) ? tasks : [];
      const validSlackUsers = Array.isArray(slackUsers) ? slackUsers : [];

      // Early return if no stages
      if (validStages.length === 0) {
        return (
          <div className="text-center py-8">
            <p className="text-muted-foreground">No launch stages found.</p>
          </div>
        );
      }

    return (
      <div className="space-y-6">
        {/* Notification Settings Card */}
        {validSlackUsers.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {(launch?.metadata && typeof launch?.metadata === 'object' && (launch.metadata as Record<string, any>)?.notifications_enabled !== false) ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                  <CardTitle className="text-sm">Slack Notifications</CardTitle>
                </div>
                <Switch
                  checked={(launch?.metadata && typeof launch?.metadata === 'object' && (launch.metadata as Record<string, any>)?.notifications_enabled !== false)}
                  onCheckedChange={toggleNotifications}
                  disabled={launch?.status === 'archived'}
                />
              </div>
            </CardHeader>
          </Card>
        )}

        {/* Filters and Bulk Actions */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <div className="flex flex-row gap-2 flex-wrap">
                <div className="flex gap-2">
                  <Button
                    variant={taskFilter === 'all' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setTaskFilter('all')}
                  >
                    All Tasks
                  </Button>
                  {currentSlackUserId && (
                    <Button
                      variant={taskFilter === 'my-tasks' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setTaskFilter('my-tasks')}
                    >
                      My Tasks
                    </Button>
                  )}
                </div>
                
                <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Filter by assignee" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Assignees</SelectItem>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                     {validSlackUsers.map((user) => (
                       <SelectItem key={user.slack_user_id || user.id || user.display_name} value={user.slack_user_id || user.id || user.display_name}>
                         {user.display_name}
                       </SelectItem>
                     ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedTasks.length > 0 && (
                <div className="flex gap-2">
                  <span className="text-sm text-muted-foreground self-center">
                    {selectedTasks.length} selected
                  </span>
                  <OwnerAssignmentDropdown
                    currentOwner={null}
                    users={validSlackUsers}
                    onAssign={(user) => handleBulkOwnerAssign(user?.slack_user_id || null)}
                    placeholder="Bulk assign"
                  />
                  <Input
                    type="date"
                    className="w-40"
                    onChange={(e) => handleBulkDueDateUpdate(e.target.value)}
                    placeholder="Bulk due date"
                  />
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setSelectedTasks([])}
                  >
                    Clear
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
        </Card>

        {validStages.map((stage) => {
          try {
            // Ensure stage has required properties
            if (!stage || !stage.id || !stage.name) {
              console.warn('Invalid stage object:', stage);
              return null;
            }

            const stageTasks = filteredTasks.filter(task => task && task.stage === stage.stage_key);
            const completedTasks = stageTasks.filter(task => task && task.status === 'done').length;
            const stageProgress = stageTasks.length > 0 ? (completedTasks / stageTasks.length) * 100 : 0;
            const stageOwner = validSlackUsers.find(u => u && u.slack_user_id === stage.stage_owner_id) || null;

        return (
          <Card key={stage.id}>
            <CardHeader>
              <div className="space-y-3">
                {/* Stage name row */}
                <div>
                  <CardTitle>{formatStageName(stage.name)}</CardTitle>
                </div>
                
                {/* Progress and task count row */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Progress value={stageProgress} className="flex-1 h-2" />
                    <span className="text-sm font-medium text-muted-foreground">
                      {Math.round(stageProgress)}%
                    </span>
                  </div>
                  <Badge variant="muted">
                    {completedTasks} of {stageTasks.length} tasks completed
                  </Badge>
                </div>
                
                {/* Owner assignment row */}
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Owner:</span>
                   <OwnerAssignmentDropdown
                      currentOwner={stageOwner}
                      users={validSlackUsers}
                      onAssign={(user) => handleStageOwnerChange(stage.id, user?.slack_user_id || null)}
                      placeholder="Assign stage owner"
                      disabled={launch?.status === 'archived'}
                    />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {stageTasks.map((task) => {
                  try {
                    // Ensure task has required properties
                    if (!task || !task.id || !task.title) {
                      console.warn('Invalid task object:', task);
                      return null;
                    }

                    const taskOwner = validSlackUsers.find(u => u && u.slack_user_id === task.task_owner_id) || null;
                    
                    return (
                    <div key={task.id} className="bg-muted/50 rounded-ds-8 overflow-hidden">
                      <div className="p-3 space-y-3">
                        {/* Task Title Row */}
                        <div className="flex items-center gap-3">
                          {selectedTasks.length > 0 && (
                            <Checkbox
                              checked={selectedTasks.includes(task.id)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setSelectedTasks(prev => [...prev, task.id]);
                                } else {
                                  setSelectedTasks(prev => prev.filter(id => id !== task.id));
                                }
                              }}
                              disabled={launch?.status === 'archived'}
                            />
                          )}
                          <div className="relative">
                             <div 
                               className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-colors ${
                                 task.status === 'done' 
                                   ? 'bg-primary border-primary' 
                                   : 'border-muted-foreground hover:border-primary'
                               } ${launch?.status === 'archived' ? 'opacity-50 cursor-not-allowed' : ''}`}
                               onClick={() => launch?.status !== 'archived' && handleTaskStatusChange(task.id, task.status !== 'done')}
                             >
                              {task.status === 'done' && (
                                <svg 
                                  className="w-3 h-3 text-primary-foreground absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2" 
                                  fill="currentColor" 
                                  viewBox="0 0 20 20"
                                >
                                  <path 
                                    fillRule="evenodd" 
                                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" 
                                    clipRule="evenodd" 
                                  />
                                </svg>
                              )}
                            </div>
                          </div>
                          <h4 className="font-medium flex-1">{task.title}</h4>
                        </div>
                        
                        {/* Owner Assignment Row with Status Badge */}
                        <div className="flex items-center justify-between gap-2 text-sm">
                           <div className="flex items-center gap-2">
                             <span className="text-muted-foreground">Owner:</span>
                              <OwnerAssignmentDropdown
                                currentOwner={taskOwner}
                                users={validSlackUsers}
                                onAssign={(user) => handleTaskOwnerChange(task.id, user?.slack_user_id || null)}
                                placeholder="Assign task owner"
                                disabled={launch?.status === 'archived'}
                              />
                           </div>
                          <Badge variant={task.status === 'done' ? 'success' : 'muted'}>
                            {task.status === 'done' ? 'Done' : 'Todo'}
                          </Badge>
                        </div>
                      </div>
                      
                      {/* Card Footer with Sub Stage */}
                      {task.sub_stage && (
                        <div className="px-3 py-2 bg-accent">
                          <span className="text-xs font-medium text-accent-foreground">
                            {task.sub_stage.charAt(0).toUpperCase() + task.sub_stage.slice(1)}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                  } catch (taskError) {
                    console.error('Error rendering task:', taskError, task);
                    return null;
                  }
                }).filter(Boolean)}
              </div>
            </CardContent>
          </Card>
        );
        } catch (stageError) {
          console.error('Error rendering stage:', stageError, stage);
          return null;
        }
        }).filter(Boolean)}
      </div>
    );
    } catch (error) {
      console.error('Error in renderStagesContent:', error);
      return (
        <div className="text-center py-8">
          <p className="text-destructive">Error loading stages content. Please refresh the page.</p>
        </div>
      );
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/3"></div>
          <div className="h-64 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  if (!launch) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Launch Not Found</h1>
          <Button onClick={() => navigate('/launch-plan')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Launches
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header — back link + title + owner/status (compact, sits above hero) */}
      <div className="space-y-3">
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/launch-plan')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Launches
          </Button>
        </div>

        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            {launch?.name}
          </h1>
          {launch?.description && (
            <p className="text-muted-foreground mt-1.5 max-w-3xl">{launch?.description}</p>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Owner</span>
            <OwnerAssignmentDropdown
              currentOwner={launchOwnerOptions.find(u => u.slack_user_id === launch?.launch_owner_id) || null}
              users={launchOwnerOptions}
              onAssign={(user) => updateLaunchOwner(user?.slack_user_id || null)}
              placeholder="Assign launch owner"
              disabled={launch?.status === 'archived'}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Status</span>
            <Select value={launch?.status} onValueChange={updateLaunchStatus}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="locked">Locked</SelectItem>
                <SelectItem value="in_progress">Unlocked</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Premium hero strip — readiness score, completion, phase timeline, KPI tiles */}
      {readiness && (
        <LaunchHero readiness={readiness} loading={readinessLoading} />
      )}

      {/* Navigation */}
      {isDesktop ? (
        /* Desktop Navigation */
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="summary">Summary</TabsTrigger>
            <TabsTrigger value="stages">Plan</TabsTrigger>
            <TabsTrigger value="gtm">GTM</TabsTrigger>
            <TabsTrigger value="insights">Insights</TabsTrigger>
          </TabsList>
          
          <TabsContent value="summary" className="mt-6">
            {(() => {
              const metadata = launch?.metadata && typeof launch?.metadata === 'object' ? launch.metadata as Record<string, any> : {};
              return readiness ? (
                <div className="space-y-6">
                  <LaunchDailyDigest launchName={launch?.name ?? 'Launch'} readiness={readiness} />
                  <LaunchMissionControl
                    launchId={id!}
                    productboardReleaseId={metadata?.productboard_release_id}
                    productId={launch?.product_id}
                    readiness={readiness}
                  />
                </div>
              ) : (
                <ExecutiveSummary launchId={id!} productboardReleaseId={metadata?.productboard_release_id} />
              );
            })()}
          </TabsContent>
          <TabsContent value="stages" className="space-y-6">
            <ErrorBoundary>
              {readiness ? (
                <PlanWorkspace
                  launchId={id!}
                  readiness={readiness}
                  stages={stages}
                  tasks={tasks}
                  launchOwnerName={
                    slackUsers.find((u) => u.slack_user_id === launch?.launch_owner_id)?.display_name ?? null
                  }
                  launchDate={launch?.launch_date ?? null}
                >
                  {renderStagesContent()}
                </PlanWorkspace>
              ) : (
                renderStagesContent()
              )}
            </ErrorBoundary>
          </TabsContent>
          <TabsContent value="gtm" className="mt-6">
            {readiness ? (
              <GTMWorkspace
                launchId={id!}
                productId={launch?.product_id ?? null}
                readiness={readiness}
                subTabsNav={
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {gtmTabs.map((tab) => (
                      <Button
                        key={tab.id}
                        variant={activeSubTab === tab.id ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setActiveSubTab(tab.id)}
                        className="flex items-center gap-2 whitespace-nowrap"
                        data-tab-icon-tintable
                      >
                        <tab.icon className="h-4 w-4" />
                        {tab.label}
                      </Button>
                    ))}
                  </div>
                }
              >
                {renderTabContent()}
              </GTMWorkspace>
            ) : (
              renderTabContent()
            )}
          </TabsContent>
          <TabsContent value="insights" className="mt-6">
            {readiness ? (
              <LaunchInsightsWorkspace
                launchId={id!}
                productId={launch?.product_id ?? null}
                readiness={readiness}
                subTabsNav={
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {insightsTabs.map((tab) => (
                      <Button
                        key={tab.id}
                        variant={activeSubTab === tab.id ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setActiveSubTab(tab.id)}
                        className="flex items-center gap-2 whitespace-nowrap"
                      >
                        <tab.icon className="h-4 w-4" />
                        {tab.label}
                      </Button>
                    ))}
                  </div>
                }
              >
                {renderTabContent()}
              </LaunchInsightsWorkspace>
            ) : (
              renderTabContent()
            )}
          </TabsContent>
        </Tabs>
      ) : (
        /* Mobile Navigation */
        <div className="space-y-4">
          {/* Main Tab Navigation */}
          <div className="flex bg-muted rounded-ds-8 p-1">
            {['summary', 'stages', 'gtm', 'insights'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                  activeTab === tab
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab === 'summary' && 'Summary'}
                {tab === 'stages' && 'Plan'}
                {tab === 'gtm' && 'GTM'}
                {tab === 'insights' && 'Insights'}
              </button>
            ))}
          </div>
          
          {/* Sub-tab Dropdown for GTM and Insights */}
          {(activeTab === 'gtm' || activeTab === 'insights') && (
            <Select value={activeSubTab} onValueChange={setActiveSubTab}>
              <SelectTrigger className="w-full" data-tab-icon-tintable>
                <SelectValue>
                  {activeTab === 'gtm' && (
                    <div className="flex items-center gap-2">
                      {(() => {
                        const tab = gtmTabs.find(t => t.id === activeSubTab);
                        return tab ? (
                          <>
                            <tab.icon className="h-4 w-4" />
                            {tab.label}
                          </>
                        ) : null;
                      })()}
                    </div>
                  )}
                  {activeTab === 'insights' && (
                    <div className="flex items-center gap-2">
                      {(() => {
                        const tab = insightsTabs.find(t => t.id === activeSubTab);
                        return tab ? (
                          <>
                            <tab.icon className="h-4 w-4" />
                            {tab.label}
                          </>
                        ) : null;
                      })()}
                    </div>
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(activeTab === 'gtm' ? gtmTabs : insightsTabs).map((tab) => (
                  <SelectItem key={tab.id} value={tab.id}>
                    <div className="flex items-center gap-2">
                      <tab.icon className="h-4 w-4" />
                      {tab.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          
          {/* Content */}
          <div className="mt-6">
            {activeTab === 'summary' ? (
              (() => {
                const metadata = launch?.metadata && typeof launch?.metadata === 'object' ? launch.metadata as Record<string, any> : {};
                return readiness ? (
                  <div className="space-y-6">
                    <LaunchDailyDigest launchName={launch?.name ?? 'Launch'} readiness={readiness} />
                    <LaunchMissionControl
                      launchId={id!}
                      productboardReleaseId={metadata?.productboard_release_id}
                      productId={launch?.product_id}
                      readiness={readiness}
                    />
                  </div>
                ) : (
                  <ExecutiveSummary launchId={id!} productboardReleaseId={metadata?.productboard_release_id} />
                );
              })()
            ) : activeTab === 'stages' ? (
              <ErrorBoundary>
                {readiness ? (
                  <PlanWorkspace
                    launchId={id!}
                    readiness={readiness}
                    stages={stages}
                    tasks={tasks}
                    launchOwnerName={
                      slackUsers.find((u) => u.slack_user_id === launch?.launch_owner_id)?.display_name ?? null
                    }
                    launchDate={launch?.launch_date ?? null}
                  >
                    {renderStagesContent()}
                  </PlanWorkspace>
                ) : (
                  renderStagesContent()
                )}
              </ErrorBoundary>
            ) : activeTab === 'gtm' && readiness ? (
              <GTMWorkspace
                launchId={id!}
                productId={launch?.product_id ?? null}
                readiness={readiness}
              >
                {renderTabContent()}
              </GTMWorkspace>
            ) : activeTab === 'insights' && readiness ? (
              <LaunchInsightsWorkspace
                launchId={id!}
                productId={launch?.product_id ?? null}
                readiness={readiness}
              >
                {renderTabContent()}
              </LaunchInsightsWorkspace>
            ) : (
              renderTabContent()
            )}
          </div>
        </div>
      )}
    </div>
  );
}