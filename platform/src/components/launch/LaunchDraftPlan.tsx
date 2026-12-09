import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Lock, X } from "@/components/icons/ds";
import { ClipboardCheck } from "lucide-react";
import { VeeRocket, VeeTrendingUp } from '@/components/icons/VeeIcons';
import { CustomSparklesIcon } from '@/components/stars/canvas/icons/FlowIcons';
import PageHeader from "@/components/layout/PageHeader";
import { useLaunches } from "@/hooks/useLaunches";
import { LaunchTask } from "@/hooks/useLaunchTasks";
import { useCurrentProduct } from "@/hooks/useCurrentProduct";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useSlackChannels } from "@/hooks/useSlackChannels";
import { useSlackUsers } from "@/hooks/useSlackUsers";
import { LaunchOwnerAssignment } from "@/components/launch/LaunchOwnerAssignment";
import { OwnerAssignmentDropdown } from "@/components/launch/OwnerAssignmentDropdown";
import { supabase } from "@/integrations/supabase/client";
import { ensureRLSContext } from "@/lib/supabaseRLS";
import { useUser } from "@clerk/clerk-react";

interface Candidate {
  id: string;
  name: string;
  source: 'linear' | 'productboard' | 'prodpad';
  date: string;
  sourceData?: any;
}

interface LaunchDraftPlanProps {
  candidate: Candidate | null;
  onBack: () => void;
  onLocked: () => void;
}

interface DraftTask {
  id: string;
  stage: 'pre_launch' | 'launch' | 'post_launch';
  sub_stage: 'planning' | 'content_assets' | 'channels_motions' | 'enablement' | 'monitoring' | 'retro';
  title: string;
  description: string;
  due_date: string;
  task_owner_id?: string;
  notify: boolean;
  ai_suggested: boolean;
  sort_order: number;
}

export default function LaunchDraftPlan({ candidate, onBack, onLocked }: LaunchDraftPlanProps) {
  const [draftTasks, setDraftTasks] = useState<DraftTask[]>([]);
  const [showLockDialog, setShowLockDialog] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<string>('');
  const [launchName, setLaunchName] = useState(candidate?.name || '');
  const [launchDate, setLaunchDate] = useState(candidate?.date || '');
  const [launchOwnerId, setLaunchOwnerId] = useState<string | null>(null);
  const [isLocking, setIsLocking] = useState(false);
  const [showExplainer, setShowExplainer] = useState(() => {
    return localStorage.getItem('vee.launchplan.explainer.dismissed') !== 'true';
  });
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set());
  const { product } = useCurrentProduct();
  const { createLaunch } = useLaunches(product?.id);
  const { toast } = useToast();
  const { channels, isLoading: channelsLoading } = useSlackChannels(product?.id);
  const { users: slackUsers } = useSlackUsers(product?.id);
  const { user } = useUser();

  // Generate draft tasks when component mounts
  useEffect(() => {
    const tasks = generateDraftTasks(candidate?.date);
    setDraftTasks(tasks);
  }, [candidate?.date]);

  // Auto-select first channel when channels load
  useEffect(() => {
    if (channels.length > 0 && !selectedChannel) {
      setSelectedChannel(channels[0].id);
    }
  }, [channels, selectedChannel]);

  const generateDraftTasks = (launchDate?: string): DraftTask[] => {
    const baseDate = launchDate ? new Date(launchDate) : new Date();
    const tasks: DraftTask[] = [];
    let taskId = 1;

    // Pre-Launch: Planning & Alignment
    const planningTasks = [
      { title: "Define launch type (feature, product, portfolio)", ai: false, offset: -30 },
      { title: "Set launch objectives (ARR impact, adoption, NRR)", ai: false, offset: -28 },
      { title: "Identify target personas & segments", ai: false, offset: -26 },
      { title: "Map competitors and differentiators", ai: false, offset: -24 },
      { title: "Auto-generate draft launch plan from context", ai: true, offset: -22 },
      { title: "AI-summarised competitive intel", ai: true, offset: -20 },
    ];

    planningTasks.forEach((task, index) => {
      const dueDate = new Date(baseDate);
      dueDate.setDate(dueDate.getDate() + task.offset);
      
      tasks.push({
        id: `task-${taskId++}`,
        stage: 'pre_launch',
        sub_stage: 'planning',
        title: task.title,
        description: '',
        due_date: dueDate.toISOString().split('T')[0],
        notify: task.ai,
        ai_suggested: task.ai,
        sort_order: index
      });
    });

    // Pre-Launch: Content & Assets
    const contentTasks = [
      { title: "Write launch messaging (positioning, key narratives)", ai: false, offset: -18 },
      { title: "Create sales enablement assets (battlecards, FAQs)", ai: false, offset: -16 },
      { title: "Auto-generate content drafts from product docs", ai: true, offset: -14 },
      { title: "Asset repurposing (multiple formats)", ai: true, offset: -12 },
    ];

    contentTasks.forEach((task, index) => {
      const dueDate = new Date(baseDate);
      dueDate.setDate(dueDate.getDate() + task.offset);
      
      tasks.push({
        id: `task-${taskId++}`,
        stage: 'pre_launch',
        sub_stage: 'content_assets',
        title: task.title,
        description: '',
        due_date: dueDate.toISOString().split('T')[0],
        notify: task.ai,
        ai_suggested: task.ai,
        sort_order: index
      });
    });

    // Pre-Launch: Enablement
    const enablementTasks = [
      { title: "Run internal kick-off", ai: false, offset: -10 },
      { title: "Deliver sales training (features, positioning)", ai: false, offset: -8 },
      { title: "Auto-generate battlecards from CRM transcripts", ai: true, offset: -6 },
      { title: "Draft enablement decks from product docs", ai: true, offset: -4 },
    ];

    enablementTasks.forEach((task, index) => {
      const dueDate = new Date(baseDate);
      dueDate.setDate(dueDate.getDate() + task.offset);
      
      tasks.push({
        id: `task-${taskId++}`,
        stage: 'pre_launch',
        sub_stage: 'enablement',
        title: task.title,
        description: '',
        due_date: dueDate.toISOString().split('T')[0],
        notify: task.ai,
        ai_suggested: task.ai,
        sort_order: index
      });
    });

    // Launch tasks
    const launchTasks = [
      { title: "Publish comms (email, socials, press)", ai: false, offset: 0 },
      { title: "Launch event / webinar execution", ai: false, offset: 0 },
      { title: "Real-time monitoring dashboard", ai: true, offset: 0 },
      { title: "AI-generated daily launch brief", ai: true, offset: 1 },
    ];

    launchTasks.forEach((task, index) => {
      const dueDate = new Date(baseDate);
      dueDate.setDate(dueDate.getDate() + task.offset);
      
      tasks.push({
        id: `task-${taskId++}`,
        stage: 'launch',
        sub_stage: 'monitoring',
        title: task.title,
        description: '',
        due_date: dueDate.toISOString().split('T')[0],
        notify: task.ai,
        ai_suggested: task.ai,
        sort_order: index
      });
    });

    // Post-Launch tasks
    const postLaunchTasks = [
      { title: "Review launch performance vs objectives", ai: false, offset: 7 },
      { title: "Collect feedback (customers, sales, CS)", ai: false, offset: 10 },
      { title: "AI-compiled retro report", ai: true, offset: 14 },
      { title: "Predictive churn/NRR analysis", ai: true, offset: 21 },
    ];

    postLaunchTasks.forEach((task, index) => {
      const dueDate = new Date(baseDate);
      dueDate.setDate(dueDate.getDate() + task.offset);
      
      tasks.push({
        id: `task-${taskId++}`,
        stage: 'post_launch',
        sub_stage: 'retro',
        title: task.title,
        description: '',
        due_date: dueDate.toISOString().split('T')[0],
        notify: task.ai,
        ai_suggested: task.ai,
        sort_order: index
      });
    });

    return tasks;
  };

  const updateTask = (taskId: string, updates: Partial<DraftTask>) => {
    setDraftTasks(prev => prev.map(task => 
      task.id === taskId ? { ...task, ...updates } : task
    ));
  };

  const dismissExplainer = () => {
    setShowExplainer(false);
    localStorage.setItem('vee.launchplan.explainer.dismissed', 'true');
  };

  const toggleTaskSelection = (taskId: string) => {
    setSelectedTasks(prev => {
      const newSet = new Set(prev);
      if (newSet.has(taskId)) {
        newSet.delete(taskId);
      } else {
        newSet.add(taskId);
      }
      return newSet;
    });
  };

  const toggleStageSelection = (stage: string) => {
    const stageTasks = groupedTasks[stage] || [];
    const stageTaskIds = stageTasks.map(task => task.id);
    const allSelected = stageTaskIds.every(id => selectedTasks.has(id));
    
    setSelectedTasks(prev => {
      const newSet = new Set(prev);
      if (allSelected) {
        // Deselect all tasks in this stage
        stageTaskIds.forEach(id => newSet.delete(id));
      } else {
        // Select all tasks in this stage
        stageTaskIds.forEach(id => newSet.add(id));
      }
      return newSet;
    });
  };

  const handleLockAndPush = () => {
    if (!product?.id) {
      toast({
        title: "No Product Selected",
        description: "Please ensure you have a product selected to create a launch plan.",
        variant: "destructive",
      });
      return;
    }
    
    if (channels.length === 0) {
      toast({
        title: "No Slack Integration",
        description: "Please connect Slack first to push tasks to channels.",
        variant: "destructive",
      });
      return;
    }
    setShowLockDialog(true);
  };

  const confirmLockAndPush = async () => {
    if (!product?.id || !selectedChannel || !user) return;

    setIsLocking(true);
    try {
      // Re-ensure RLS context before operations
      await ensureRLSContext(user.id);

      // Create the launch
      const { data: newLaunch, error: createError } = await supabase
        .from('launches')
        .insert({
          name: launchName,
          product_id: product.id,
          launch_date: launchDate,
          launch_owner_id: launchOwnerId,
          source_system: candidate?.source || 'manual',
          source_id: candidate?.source === 'linear' 
            ? candidate?.sourceData?.linear_id || candidate?.id.replace('linear-', '')
            : candidate?.source === 'productboard' 
              ? candidate?.sourceData?.productboard_id || candidate?.id.replace('productboard-', '')
              : candidate?.source === 'prodpad'
                ? candidate?.sourceData?.prodpad_id || candidate?.id.replace('prodpad-', '')
                : null,
          metadata: candidate ? {
            ...(candidate.source === 'prodpad' ? { prodpad_initiative_id: candidate?.sourceData?.prodpad_id } : {}),
            ...(candidate.source === 'productboard' ? { productboard_release_id: candidate?.sourceData?.productboard_id } : {}),
            ...(candidate.source === 'linear' ? { linear_project_id: candidate?.sourceData?.linear_id } : {})
          } : null,
          status: 'locked',
          description: `Launch plan for ${launchName}`,
        })
        .select()
        .single();

      if (createError) {
        console.error('Error creating launch:', createError);
        throw createError;
      }

      console.log('Created launch:', newLaunch)

      // Trigger release specifics sync if we have a source
      if (candidate?.source && newLaunch.id) {
        console.log('Triggering release specifics sync for new launch')
        supabase.functions.invoke('sync-release-specifics', {
          body: { launchId: newLaunch.id }
        }).catch(error => {
          console.error('Failed to sync release specifics:', error)
          // Don't block launch creation if sync fails
        })
      }

      // Create default launch stages
      const defaultStages = [
        { stage_key: 'pre_launch', name: 'Pre-Launch', sort_order: 1 },
        { stage_key: 'launch', name: 'Launch', sort_order: 2 },
        { stage_key: 'post_launch', name: 'Post-Launch', sort_order: 3 }
      ];

      const { error: stagesError } = await supabase
        .from('launch_stages')
        .insert(
          defaultStages.map(stage => ({
            launch_id: newLaunch.id,
            stage_key: stage.stage_key,
            name: stage.name,
            sort_order: stage.sort_order
          }))
        );

      if (stagesError) {
        console.error('Error creating launch stages:', stagesError);
        // Don't throw here, just log - stages can be created later
      }

      // Re-ensure RLS context before task creation
      await ensureRLSContext(user.id);

        // Use bulk insert for tasks to avoid RLS race conditions
      const tasksToInsert = draftTasks.map((task, index) => ({
        launch_id: newLaunch.id,
        stage: task.stage,
        sub_stage: task.sub_stage,
        title: task.title,
        description: task.description || null,
        status: 'todo' as const,
        due_date: task.due_date || null,
        task_owner_id: task.task_owner_id || null,
        notify: task.notify,
        notify_channel_id: task.notify ? selectedChannel : null,
        ai_suggested: task.ai_suggested,
        sort_order: index,
      }));

      const { error: taskError } = await supabase
        .from('launch_tasks')
        .insert(tasksToInsert);

      if (taskError) {
        console.error('Failed to create tasks:', taskError);
        throw new Error(`Failed to create tasks: ${taskError.message}`);
      }

      // Get Slack integration for proper API call
      const { data: integration } = await supabase
        .from('integrations')
        .select('id')
        .eq('product_id', product.id)
        .eq('integration_type', 'slack')
        .single();

      if (!integration) {
        throw new Error('Slack integration not found');
      }

      // Send launch notification to Slack with structured message
      const { error: slackError } = await supabase.functions.invoke('slack-messaging', {
        body: {
          operation: 'send_message',
          integration_id: integration.id,
          channel_id: selectedChannel,
          message: {
            launch_name: launchName,
            launch_date: launchDate,
            task_count: draftTasks.length,
            launch_id: newLaunch.id
          },
          message_type: 'launch_started'
        }
      });

      // Send DMs to assigned users
      if (integration) {
        for (const task of draftTasks) {
          if (task.task_owner_id) {
            const taskOwner = slackUsers.find(u => u.slack_user_id === task.task_owner_id);
            const launchOwner = slackUsers.find(u => u.slack_user_id === launchOwnerId);
            
            if (taskOwner) {
              const dmMessage = {
                task_name: task.title,
                launch_name: launchName,
                due_date: task.due_date,
                launch_owner_name: launchOwner && launchOwner.slack_user_id !== task.task_owner_id ? launchOwner.display_name : null,
                launch_url: `https://vee.lovable.app/launch/${newLaunch.id}`
              };
              
              // Send DM (don't await to avoid blocking)
              supabase.functions.invoke('slack-messaging', {
                body: {
                  operation: 'send_dm',
                  integration_id: integration.id,
                  user_id: task.task_owner_id,
                  message: dmMessage,
                  message_type: 'task_assignment'
                }
              }).catch(err => console.error('Failed to send task assignment DM:', err));
            }
          }
        }
        
        // DM launch owner if assigned
        if (launchOwnerId) {
          const launchOwner = slackUsers.find(u => u.slack_user_id === launchOwnerId);
          if (launchOwner) {
            const dmMessage = {
              launch_name: launchName,
              launch_url: `https://vee.lovable.app/launch/${newLaunch.id}`
            };
            
            supabase.functions.invoke('slack-messaging', {
              body: {
                operation: 'send_dm',
                integration_id: integration.id,
                user_id: launchOwnerId,
                message: dmMessage,
                message_type: 'launch_owner_assignment'
              }
            }).catch(err => console.error('Failed to send launch owner DM:', err));
          }
        }
      }

      if (slackError) {
        console.error('Failed to send Slack message:', slackError);
        toast({
          title: "Launch Plan Created",
          description: `${draftTasks.length} tasks created successfully. Slack notification failed but launch plan is active.`,
          variant: "default",
        });
      } else {
        toast({
          title: "Launch Plan Locked!",
          description: `${draftTasks.length} tasks created and pushed to Slack. Your launch plan is now active.`,
        });
      }

      setShowLockDialog(false);
      onLocked();
    } catch (error) {
      console.error('Error locking launch:', error);
      const errorMessage = error instanceof Error 
        ? error.message 
        : (error as any)?.message 
        ? (error as any).message 
        : "Failed to lock launch plan. Please try again.";
        
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLocking(false);
    }
  };

  const getStageTitle = (stage: string) => {
    switch (stage) {
      case 'pre_launch': return 'Pre-Launch';
      case 'launch': return 'Launch';
      case 'post_launch': return 'Post-Launch';
      default: return stage;
    }
  };

  const getStageIcon = (stage: string) => {
    switch (stage) {
      case 'pre_launch': return ClipboardCheck;
      case 'launch': return VeeRocket;
      case 'post_launch': return VeeTrendingUp;
      default: return ClipboardCheck;
    }
  };

  const getStageSubtitle = (stage: string) => {
    switch (stage) {
      case 'pre_launch': return 'Scope, audience, objectives, readiness';
      case 'launch': return 'Go-to-market activities and live monitoring';
      case 'post_launch': return 'Results, feedback, and retro actions';
      default: return '';
    }
  };

  const getSubStageColor = (subStage: string) => {
    const colors = {
      planning: 'bg-[#594CE8] text-[#F8F8FF]',
      content_assets: 'bg-[#52c49d] text-[#F8F8FF]',
      channels_motions: 'bg-[#F5F3FF] text-[#594CE8] dark:bg-[#594CE8] dark:text-[#E1DBFF]',
      enablement: 'bg-[#F5F3FF] text-[#594CE8] dark:bg-[#594CE8] dark:text-[#E1DBFF]',
      monitoring: 'bg-[#F5F3FF] text-[#594CE8] dark:bg-[#594CE8] dark:text-[#E1DBFF]',
      retro: 'bg-[#F5F3FF] text-[#323052] dark:bg-[#0c0c1d] dark:text-[#E1DBFF]',
    };
    return colors[subStage as keyof typeof colors] || colors.planning;
  };

  const renderTaskCard = (task: DraftTask) => {
    const isSelected = selectedTasks.has(task.id);
    
    return (
      <Card 
        key={task.id} 
        className={`mb-3 relative ${isSelected ? 'ring-2 ring-primary/50' : ''}`}
        style={{ boxShadow: '1px 1px 5px 5px #C7C7DF2e' }}
      >
        {/* Task Selection Circle */}
        <div className="absolute top-3 right-3 z-10">
          <div 
            className={`w-5 h-5 rounded-full border-2 transition-colors cursor-pointer ${
              isSelected 
                ? 'bg-primary border-primary' 
                : 'border-muted-foreground/30 bg-background hover:border-primary/50'
            }`}
            onClick={(e) => {
              e.stopPropagation();
              toggleTaskSelection(task.id);
            }}
          >
            {isSelected && (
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
        
        <CardContent className="pt-4 pr-10">
            <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Input
                value={task.title}
                onChange={(e) => updateTask(task.id, { title: e.target.value })}
                className="flex-1 font-medium"
              />
              {task.ai_suggested && (
                <Badge className="bg-primary/10 text-primary border-primary/20">
                  <CustomSparklesIcon className="w-3 h-3 mr-1" color="currentColor" />
                  AI
                </Badge>
              )}
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Owner:</span>
              <OwnerAssignmentDropdown
                currentOwner={slackUsers.find(u => u.slack_user_id === task.task_owner_id) || null}
                users={slackUsers}
                onAssign={(user) => updateTask(task.id, { task_owner_id: user?.slack_user_id || null })}
                placeholder="Assign task owner"
              />
            </div>
          
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={task.due_date}
                onChange={(e) => updateTask(task.id, { due_date: e.target.value })}
                className="w-auto"
              />
            </div>
            
            <Badge className={getSubStageColor(task.sub_stage)}>
              {task.sub_stage.replace('_', ' ')}
            </Badge>
          </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  const groupedTasks = draftTasks.reduce((acc, task) => {
    if (!acc[task.stage]) acc[task.stage] = [];
    acc[task.stage].push(task);
    return acc;
  }, {} as Record<string, DraftTask[]>);

  return (
    <div className="space-y-6">
      <PageHeader 
        title={candidate ? `Launch Plan: ${candidate.name}` : "Create Launch Plan"}
        actions={
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Selection
          </Button>
        }
      />

      {/* Explainer Banner */}
      {showExplainer && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="font-semibold text-lg mb-2">Plan it. Launch it. Learn from it.</h3>
                <p className="text-muted-foreground">
                  Every launch runs through three phases. Use this board to plan, execute, and measure outcomes.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={dismissExplainer}
                className="ml-4 text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Launch Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!candidate && (
            <>
              <div>
                <label className="text-sm font-medium">Launch Name</label>
                <Input
                  value={launchName}
                  onChange={(e) => setLaunchName(e.target.value)}
                  placeholder="Enter launch name..."
                />
              </div>
              <div>
                <label className="text-sm font-medium">Launch Date</label>
                <Input
                  type="date"
                  value={launchDate}
                  onChange={(e) => setLaunchDate(e.target.value)}
                />
              </div>
            </>
          )}
          <LaunchOwnerAssignment
            productId={product?.id || ''}
            currentOwnerId={launchOwnerId}
            onOwnerChange={setLaunchOwnerId}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {(['pre_launch', 'launch', 'post_launch'] as const).map(stage => {
          const StageIcon = getStageIcon(stage);
          const stageTasks = groupedTasks[stage] || [];
          const stageTaskIds = stageTasks.map(task => task.id);
          const allSelected = stageTaskIds.length > 0 && stageTaskIds.every(id => selectedTasks.has(id));
          const someSelected = stageTaskIds.some(id => selectedTasks.has(id));
          
          return (
            <div key={stage} className="space-y-4">
              <div className="sticky top-4">
                <div className="p-4 bg-muted rounded-ds-8">
                  {/* Stage Header with Icon and Select All */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <StageIcon className="w-5 h-5 text-primary" />
                      <h3 className="text-lg font-semibold">{getStageTitle(stage)}</h3>
                    </div>
                    {stageTasks.length > 0 && (
                      <div 
                        className={`w-5 h-5 rounded border-2 transition-colors cursor-pointer flex items-center justify-center ${
                          allSelected 
                            ? 'bg-primary border-primary' 
                            : someSelected
                            ? 'bg-primary/50 border-primary'
                            : 'border-muted-foreground/30 bg-background hover:border-primary/50'
                        }`}
                        onClick={() => toggleStageSelection(stage)}
                      >
                        {allSelected ? (
                          <svg className="w-3 h-3 text-primary-foreground" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        ) : someSelected ? (
                          <svg className="w-3 h-3 text-primary-foreground" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
                          </svg>
                        ) : null}
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">
                    {getStageSubtitle(stage)}
                  </p>
                </div>
              </div>
              <div className="space-y-3">
                {stageTasks.map(renderTaskCard)}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Button 
          onClick={handleLockAndPush}
          size="lg"
          disabled={!product?.id}
          className="bg-gradient-to-r from-primary to-[#0D4BA8] hover:from-primary/90 hover:to-[#0D4BA8]/90"
        >
          <Lock className="w-4 h-4 mr-2" />
          Lock & Push to Slack
        </Button>
      </div>

      <Dialog open={showLockDialog} onOpenChange={setShowLockDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Push Tasks to Slack</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Choose a Slack channel to receive launch plan notifications and updates.
            </p>
            
            <div>
              <label className="text-sm font-medium">Slack Channel</label>
              <Select value={selectedChannel} onValueChange={setSelectedChannel}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a channel..." />
                </SelectTrigger>
                <SelectContent>
                  {channels.map((channel) => (
                    <SelectItem key={channel.id} value={channel.id}>
                      #{channel.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setShowLockDialog(false)}
              disabled={isLocking}
            >
              Cancel
            </Button>
            <Button 
              onClick={confirmLockAndPush} 
              disabled={!selectedChannel || isLocking}
            >
              {isLocking ? "Locking..." : "Lock & Push"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}