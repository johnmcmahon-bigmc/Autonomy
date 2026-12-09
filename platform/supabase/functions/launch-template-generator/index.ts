import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface TemplateGenerationRequest {
  launch_id: string
  template_id: string
  launch_type: string
  industry_tags: string[]
  market_tags: string[]
  product_info: {
    name: string
    description?: string
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Verify JWT authentication
    const _authHeader = req.headers.get('Authorization');
    if (!_authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const _authClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: _authHeader! } } });
    const { data: { user: _user }, error: _authErr } = await _authClient.auth.getUser();
    if (_authErr || !_user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const requestData: TemplateGenerationRequest = await req.json()
    console.log('Template generation request:', requestData)

    // Get the template data
    const { data: template, error: templateError } = await supabaseClient
      .from('launch_templates')
      .select('*')
      .eq('id', requestData.template_id)
      .single()

    if (templateError) throw templateError

    // Generate stages and tasks from template
    const templateData = template.template_data || {}
    const stages = templateData.stages || []
    const tasks = templateData.tasks || []

    if (stages.length === 0 || tasks.length === 0) {
      console.log('Template has no stages/tasks, using fallback generation')
      // Fallback: create basic stages if template is empty
      const basicStages = [
        {
          name: 'Pre-Launch',
          description: 'Preparation and setup phase',
          order_index: 0,
          launch_id: requestData.launch_id
        },
        {
          name: 'Launch',
          description: 'Go-to-market execution',
          order_index: 1,
          launch_id: requestData.launch_id
        },
        {
          name: 'Post-Launch',
          description: 'Follow-up and optimization',
          order_index: 2,
          launch_id: requestData.launch_id
        }
      ]

      // Insert stages
      const { data: createdStages, error: stagesError } = await supabaseClient
        .from('launch_stages')
        .insert(basicStages)
        .select()

      if (stagesError) throw stagesError

      // Create basic tasks for each stage
      const basicTasks = [
        {
          stage_id: createdStages[0].id,
          title: 'Define Launch Strategy',
          description: 'Outline the launch approach and key objectives',
          assigned_to: null,
          due_date: null,
          status: 'pending',
          order_index: 0
        },
        {
          stage_id: createdStages[0].id,
          title: 'Prepare Marketing Materials',
          description: 'Create assets, content, and enablement materials',
          assigned_to: null,
          due_date: null,
          status: 'pending',
          order_index: 1
        },
        {
          stage_id: createdStages[1].id,
          title: 'Execute Launch Campaign',
          description: 'Deploy marketing campaigns and notify customers',
          assigned_to: null,
          due_date: null,
          status: 'pending',
          order_index: 0
        },
        {
          stage_id: createdStages[2].id,
          title: 'Monitor Performance',
          description: 'Track launch metrics and gather feedback',
          assigned_to: null,
          due_date: null,
          status: 'pending',
          order_index: 0
        }
      ]

      const { error: tasksError } = await supabaseClient
        .from('launch_tasks')
        .insert(basicTasks)

      if (tasksError) throw tasksError

      console.log(`Created ${basicStages.length} stages and ${basicTasks.length} tasks for launch ${requestData.launch_id}`)
    } else {
      // Use template stages and tasks
      const stageInserts = stages.map((stage: any, index: number) => ({
        ...stage,
        launch_id: requestData.launch_id,
        order_index: index
      }))

      const { data: createdStages, error: stagesError } = await supabaseClient
        .from('launch_stages')
        .insert(stageInserts)
        .select()

      if (stagesError) throw stagesError

      // Map template tasks to created stages
      const taskInserts = tasks.map((task: any) => {
        const stageIndex = task.stage_index || 0
        const targetStage = createdStages[stageIndex]
        
        return {
          ...task,
          stage_id: targetStage?.id || createdStages[0].id,
          launch_id: undefined, // Remove if exists in template
          stage_index: undefined // Remove template field
        }
      })

      const { error: tasksError } = await supabaseClient
        .from('launch_tasks')
        .insert(taskInserts)

      if (tasksError) throw tasksError

      console.log(`Created ${stages.length} stages and ${tasks.length} tasks from template for launch ${requestData.launch_id}`)
    }

    return new Response(JSON.stringify({
      success: true,
      launch_id: requestData.launch_id,
      message: 'Launch stages and tasks generated successfully'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('Error in launch-template-generator:', error)
    
    return new Response(JSON.stringify({ 
      error: (error as Error).message || 'Internal server error',
      success: false
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})