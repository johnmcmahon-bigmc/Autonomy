import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SlackUser {
  id: string;
  slack_user_id: string;
  display_name: string;
}

interface Launch {
  id: string;
  product_id: string;
  name: string;
  launch_owner_id?: string;
  metadata?: { notifications_enabled?: boolean };
}

interface LaunchTask {
  id: string;
  launch_id: string;
  title: string;
  due_date: string | null;
  status: string;
  task_owner_id: string | null;
  stage: string;
}

interface LaunchStage {
  id: string;
  stage_key: string;
  name: string;
  stage_owner_id?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Starting launch task reminders check...');

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
    const twoDaysFromNow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Get all active launches with notifications enabled
    const { data: launches, error: launchesError } = await supabase
      .from('launches')
      .select('id, product_id, name, launch_owner_id, metadata')
      .in('status', ['locked', 'in_progress'])
      .returns<Launch[]>();

    if (launchesError) {
      console.error('Error fetching launches:', launchesError);
      throw launchesError;
    }

    console.log(`Found ${launches?.length || 0} active launches`);

    const filteredLaunches = (launches || []).filter(launch => {
      const notificationsEnabled = launch.metadata?.notifications_enabled !== false; // Default to true
      return notificationsEnabled;
    });

    console.log(`Processing ${filteredLaunches.length} launches with notifications enabled`);

    for (const launch of filteredLaunches) {
      try {
        console.log(`Processing launch: ${launch.name}`);

        // Get tasks for this launch
        const { data: tasks, error: tasksError } = await supabase
          .from('launch_tasks')
          .select('id, launch_id, title, due_date, status, task_owner_id, stage')
          .eq('launch_id', launch.id)
          .not('task_owner_id', 'is', null)
          .neq('status', 'done')
          .returns<LaunchTask[]>();

        if (tasksError) {
          console.error(`Error fetching tasks for launch ${launch.id}:`, tasksError);
          continue;
        }

        // Get launch stages for context
        const { data: stages, error: stagesError } = await supabase
          .from('launch_stages')
          .select('id, stage_key, name, stage_owner_id')
          .eq('launch_id', launch.id)
          .returns<LaunchStage[]>();

        if (stagesError) {
          console.error(`Error fetching stages for launch ${launch.id}:`, stagesError);
          continue;
        }

        // Get Slack users for this product
        const { data: slackUsers, error: slackUsersError } = await supabase
          .from('slack_users')
          .select('id, slack_user_id, display_name')
          .eq('product_id', launch.product_id)
          .returns<SlackUser[]>();

        if (slackUsersError) {
          console.error(`Error fetching Slack users for product ${launch.product_id}:`, slackUsersError);
          continue;
        }

        // Get Slack integration
        const { data: integration, error: integrationError } = await supabase
          .from('integrations')
          .select('id')
          .eq('product_id', launch.product_id)
          .eq('integration_type', 'slack')
          .single();

        if (integrationError || !integration) {
          console.log(`No Slack integration found for product ${launch.product_id}`);
          continue;
        }

        // Process tasks and send reminders
        for (const task of tasks || []) {
          if (!task.due_date || !task.task_owner_id) continue;

          const assignedUser = slackUsers.find(u => u.slack_user_id === task.task_owner_id);
          if (!assignedUser) continue;

          const taskDueDate = new Date(task.due_date).toISOString().split('T')[0];
          const launchOwner = slackUsers.find(u => u.slack_user_id === launch.launch_owner_id);
          const stage = stages?.find(s => s.stage_key === task.stage);
          const stageOwner = stage ? slackUsers.find(u => u.slack_user_id === stage.stage_owner_id) : null;

          let messageType = '';
          
          if (taskDueDate < today) {
            messageType = 'task_overdue';
          } else if (taskDueDate === today) {
            messageType = 'task_due_today';
          } else if (taskDueDate === twoDaysFromNow) {
            messageType = 'task_due_soon';
          }

          if (messageType) {
            const dmMessage = {
              task_name: task.title,
              launch_name: launch.name,
              due_date: task.due_date,
              stage_name: stage?.name || task.stage,
              launch_owner_name: launchOwner && launchOwner.slack_user_id !== task.task_owner_id ? launchOwner.display_name : null,
              stage_owner_name: stageOwner && stageOwner.slack_user_id !== task.task_owner_id ? stageOwner.display_name : null,
              launch_url: `https://vee.lovable.app/launch/${launch.id}`
            };

            console.log(`Sending ${messageType} reminder for task "${task.title}" to ${assignedUser.display_name}`);

            // Send DM via slack-messaging function
            const { error: dmError } = await supabase.functions.invoke('slack-messaging', {
              body: {
                operation: 'send_dm',
                integration_id: integration.id,
                user_id: task.task_owner_id,
                message: dmMessage,
                message_type: messageType
              }
            });

            if (dmError) {
              console.error(`Failed to send ${messageType} DM:`, dmError);
            }
          }
        }

        console.log(`Finished processing launch: ${launch.name}`);
      } catch (error) {
        console.error(`Error processing launch ${launch.id}:`, error);
      }
    }

    console.log('Launch task reminders check completed');

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Processed ${filteredLaunches.length} launches`,
        processedCount: filteredLaunches.length
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Error in launch-task-reminders:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});