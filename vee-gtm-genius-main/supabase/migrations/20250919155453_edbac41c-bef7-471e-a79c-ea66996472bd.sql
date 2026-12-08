-- Create agent_conversations table for storing launch agent chat history
CREATE TABLE public.agent_conversations (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id TEXT NOT NULL,
    organization_id UUID NOT NULL,
    product_id UUID,
    conversation_type TEXT NOT NULL DEFAULT 'launch_agent',
    status TEXT NOT NULL DEFAULT 'active',
    context_data JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create agent_messages table for individual messages in conversations
CREATE TABLE public.agent_messages (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES public.agent_conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create launch_templates table for predefined task templates
CREATE TABLE public.launch_templates (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL,
    name TEXT NOT NULL,
    launch_type TEXT NOT NULL,
    description TEXT,
    template_data JSONB NOT NULL DEFAULT '{}',
    tasks_template JSONB NOT NULL DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create launch_monitoring_logs table for agent activity tracking
CREATE TABLE public.launch_monitoring_logs (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL,
    agent_type TEXT NOT NULL DEFAULT 'launch_agent',
    event_type TEXT NOT NULL,
    event_data JSONB DEFAULT '{}',
    user_id TEXT,
    launch_id UUID,
    status TEXT DEFAULT 'success',
    error_message TEXT,
    execution_time_ms INTEGER,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all new tables
ALTER TABLE public.agent_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_monitoring_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for agent_conversations
CREATE POLICY "Users can manage conversations in their org" 
    ON public.agent_conversations 
    FOR ALL 
    USING (EXISTS (
        SELECT 1 FROM team_members tm 
        JOIN teams t ON t.id = tm.team_id 
        WHERE t.organization_id = agent_conversations.organization_id 
        AND tm.user_id = get_current_clerk_user_id()
    ));

-- RLS Policies for agent_messages  
CREATE POLICY "Users can manage messages in their conversations" 
    ON public.agent_messages 
    FOR ALL 
    USING (EXISTS (
        SELECT 1 FROM agent_conversations ac
        JOIN team_members tm ON EXISTS (
            SELECT 1 FROM teams t 
            WHERE t.id = tm.team_id 
            AND t.organization_id = ac.organization_id
        )
        WHERE ac.id = agent_messages.conversation_id 
        AND tm.user_id = get_current_clerk_user_id()
    ));

-- RLS Policies for launch_templates
CREATE POLICY "Org members can view launch templates" 
    ON public.launch_templates 
    FOR SELECT 
    USING (EXISTS (
        SELECT 1 FROM team_members tm 
        JOIN teams t ON t.id = tm.team_id 
        WHERE t.organization_id = launch_templates.organization_id 
        AND tm.user_id = get_current_clerk_user_id()
    ));

CREATE POLICY "Org members can manage launch templates" 
    ON public.launch_templates 
    FOR ALL 
    USING (EXISTS (
        SELECT 1 FROM team_members tm 
        JOIN teams t ON t.id = tm.team_id 
        WHERE t.organization_id = launch_templates.organization_id 
        AND tm.user_id = get_current_clerk_user_id()
    ));

-- RLS Policies for launch_monitoring_logs
CREATE POLICY "Service role can manage monitoring logs" 
    ON public.launch_monitoring_logs 
    FOR ALL 
    USING (auth.role() = 'service_role');

CREATE POLICY "Org members can view monitoring logs" 
    ON public.launch_monitoring_logs 
    FOR SELECT 
    USING (EXISTS (
        SELECT 1 FROM team_members tm 
        JOIN teams t ON t.id = tm.team_id 
        WHERE t.organization_id = launch_monitoring_logs.organization_id 
        AND tm.user_id = get_current_clerk_user_id()
    ));

-- Create indexes for better performance
CREATE INDEX idx_agent_conversations_user_org ON public.agent_conversations (user_id, organization_id);
CREATE INDEX idx_agent_conversations_product ON public.agent_conversations (product_id);
CREATE INDEX idx_agent_messages_conversation ON public.agent_messages (conversation_id, created_at);
CREATE INDEX idx_launch_templates_org_type ON public.launch_templates (organization_id, launch_type);
CREATE INDEX idx_launch_monitoring_logs_org_event ON public.launch_monitoring_logs (organization_id, event_type, created_at);

-- Create trigger for updated_at
CREATE TRIGGER trigger_agent_conversations_updated_at
    BEFORE UPDATE ON public.agent_conversations
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trigger_launch_templates_updated_at
    BEFORE UPDATE ON public.launch_templates
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- Insert default launch templates
INSERT INTO public.launch_templates (organization_id, name, launch_type, description, tasks_template) 
SELECT 
    o.id as organization_id,
    'MVP Launch Template' as name,
    'mvp_launch' as launch_type,
    'Template for minimum viable product launches' as description,
    '{
        "pre_launch": [
            {"title": "Define MVP scope and requirements", "category": "planning", "estimated_hours": 8},
            {"title": "Set up analytics and tracking", "category": "technical", "estimated_hours": 4},
            {"title": "Create launch messaging", "category": "marketing", "estimated_hours": 6},
            {"title": "Prepare support documentation", "category": "support", "estimated_hours": 4}
        ],
        "launch": [
            {"title": "Deploy to production", "category": "technical", "estimated_hours": 2},
            {"title": "Send launch announcement", "category": "marketing", "estimated_hours": 1},
            {"title": "Monitor system performance", "category": "technical", "estimated_hours": 4}
        ],
        "post_launch": [
            {"title": "Collect user feedback", "category": "research", "estimated_hours": 6},
            {"title": "Analyze launch metrics", "category": "analytics", "estimated_hours": 4},
            {"title": "Plan next iteration", "category": "planning", "estimated_hours": 4}
        ]
    }' as tasks_template
FROM public.organizations o;

INSERT INTO public.launch_templates (organization_id, name, launch_type, description, tasks_template) 
SELECT 
    o.id as organization_id,
    'Feature Update Template' as name,
    'feature_update' as launch_type,
    'Template for feature updates and enhancements' as description,
    '{
        "pre_launch": [
            {"title": "Test feature thoroughly", "category": "testing", "estimated_hours": 6},
            {"title": "Update documentation", "category": "documentation", "estimated_hours": 3},
            {"title": "Prepare release notes", "category": "communication", "estimated_hours": 2}
        ],
        "launch": [
            {"title": "Deploy feature", "category": "technical", "estimated_hours": 1},
            {"title": "Notify users of update", "category": "communication", "estimated_hours": 1}
        ],
        "post_launch": [
            {"title": "Monitor feature adoption", "category": "analytics", "estimated_hours": 2},
            {"title": "Address user feedback", "category": "support", "estimated_hours": 4}
        ]
    }' as tasks_template
FROM public.organizations o;

INSERT INTO public.launch_templates (organization_id, name, launch_type, description, tasks_template) 
SELECT 
    o.id as organization_id,
    'Major Product Launch Template' as name,
    'major_product_launch' as launch_type,
    'Comprehensive template for major product launches' as description,
    '{
        "pre_launch": [
            {"title": "Market research and validation", "category": "research", "estimated_hours": 16},
            {"title": "Competitive analysis", "category": "research", "estimated_hours": 8},
            {"title": "Go-to-market strategy", "category": "strategy", "estimated_hours": 12},
            {"title": "Content creation and messaging", "category": "marketing", "estimated_hours": 20},
            {"title": "Sales enablement materials", "category": "sales", "estimated_hours": 12},
            {"title": "Technical infrastructure setup", "category": "technical", "estimated_hours": 16}
        ],
        "launch": [
            {"title": "Product launch event", "category": "event", "estimated_hours": 8},
            {"title": "Press and media outreach", "category": "pr", "estimated_hours": 6},
            {"title": "Social media campaign", "category": "marketing", "estimated_hours": 4},
            {"title": "Customer communications", "category": "communication", "estimated_hours": 4}
        ],
        "post_launch": [
            {"title": "Performance analysis", "category": "analytics", "estimated_hours": 8},
            {"title": "Customer feedback collection", "category": "research", "estimated_hours": 6},
            {"title": "Iterate based on learnings", "category": "planning", "estimated_hours": 8},
            {"title": "Success metrics reporting", "category": "reporting", "estimated_hours": 4}
        ]
    }' as tasks_template
FROM public.organizations o;