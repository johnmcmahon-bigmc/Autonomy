-- Phase 1: Extend launch_channels table with GTM automation fields
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS budget_planned_gbp DECIMAL(15,2) DEFAULT 0;
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS budget_committed_gbp DECIMAL(15,2) DEFAULT 0;  
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS budget_spent_gbp DECIMAL(15,2) DEFAULT 0;
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS mql_target INTEGER DEFAULT 0;
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS sql_target INTEGER DEFAULT 0;
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS pipeline_target_gbp DECIMAL(15,2) DEFAULT 0;
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS forecast_pipeline_gbp DECIMAL(15,2) DEFAULT 0;
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS actual_pipeline_gbp DECIMAL(15,2) DEFAULT 0;
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS roi_pct_forecast DECIMAL(5,2) DEFAULT 0;
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS roi_pct_actual DECIMAL(5,2) DEFAULT 0;
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS risk_score INTEGER DEFAULT 0 CHECK (risk_score >= 0 AND risk_score <= 100);
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS progress_pct INTEGER DEFAULT 0 CHECK (progress_pct >= 0 AND progress_pct <= 100);
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS owner_user_id TEXT;
ALTER TABLE public.launch_channels ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'planned' CHECK (status IN ('planned', 'in_flight', 'paused', 'completed', 'cancelled'));

-- Create launch_tactics table
CREATE TABLE IF NOT EXISTS public.launch_tactics (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    launch_id UUID NOT NULL,
    channel_id UUID REFERENCES public.launch_channels(id) ON DELETE CASCADE,
    tactic_type TEXT NOT NULL,
    objective TEXT DEFAULT 'lead_gen' CHECK (objective IN ('awareness', 'traffic', 'lead_gen', 'opgen', 'retention')),
    flight_start DATE,
    flight_end DATE,
    budget_planned_gbp DECIMAL(15,2) DEFAULT 0,
    budget_spent_gbp DECIMAL(15,2) DEFAULT 0,
    mql_target INTEGER DEFAULT 0,
    sql_target INTEGER DEFAULT 0,
    pipeline_target_gbp DECIMAL(15,2) DEFAULT 0,
    kpis_json JSONB DEFAULT '{}',
    platform_ref_json JSONB DEFAULT '{}',
    status TEXT DEFAULT 'planned' CHECK (status IN ('planned', 'in_flight', 'paused', 'completed', 'cancelled')),
    progress_pct INTEGER DEFAULT 0 CHECK (progress_pct >= 0 AND progress_pct <= 100),
    unified_campaign_spec JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create ad_assets table (creative library)
CREATE TABLE IF NOT EXISTS public.ad_assets (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('image', 'video', 'copy', 'headline', 'cta', 'audience', 'utm_template')),
    title TEXT NOT NULL,
    content_json JSONB DEFAULT '{}',
    file_url TEXT,
    tags TEXT[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create utm_definitions table
CREATE TABLE IF NOT EXISTS public.utm_definitions (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    launch_id UUID NOT NULL,
    template TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create metrics_timeseries table
CREATE TABLE IF NOT EXISTS public.metrics_timeseries (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    launch_id UUID NOT NULL,
    channel_id UUID REFERENCES public.launch_channels(id) ON DELETE CASCADE,
    tactic_id UUID REFERENCES public.launch_tactics(id) ON DELETE CASCADE,
    provider TEXT,
    metric_date DATE NOT NULL DEFAULT CURRENT_DATE,
    impressions BIGINT DEFAULT 0,
    clicks BIGINT DEFAULT 0,
    spend_gbp DECIMAL(15,2) DEFAULT 0,
    leads INTEGER DEFAULT 0,
    form_submits INTEGER DEFAULT 0,
    conversions INTEGER DEFAULT 0,
    revenue_gbp DECIMAL(15,2) DEFAULT 0,
    raw_json JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create crm_touchpoints table
CREATE TABLE IF NOT EXISTS public.crm_touchpoints (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL,
    contact_id TEXT,
    account_id TEXT,
    deal_id TEXT,
    touch_datetime TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    utm_json JSONB DEFAULT '{}',
    source_provider TEXT,
    launch_id UUID,
    tactic_id UUID REFERENCES public.launch_tactics(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create ai_generations table
CREATE TABLE IF NOT EXISTS public.ai_generations (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    launch_id UUID NOT NULL,
    artifact_type TEXT NOT NULL CHECK (artifact_type IN ('channel_plan', 'ad_copy', 'pr_headline', 'post_series', 'email_nurture', 'sales_script', 'objection_rebuttal', 'one_pager', 'video_script')),
    prompt TEXT,
    input_context_json JSONB DEFAULT '{}',
    output_json JSONB DEFAULT '{}',
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'rejected')),
    approved_by TEXT,
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create agent_runs table
CREATE TABLE IF NOT EXISTS public.agent_runs (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    launch_id UUID NOT NULL,
    agent_type TEXT NOT NULL CHECK (agent_type IN ('gtm_agent', 'enablement_agent')),
    state TEXT DEFAULT 'drafting' CHECK (state IN ('drafting', 'awaiting_approval', 'pushing_live', 'monitoring', 'optimising', 'completed', 'error')),
    log_text TEXT,
    cost_estimate_tokens INTEGER DEFAULT 0,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    ended_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Extend integrations table for OAuth tokens
ALTER TABLE public.integrations ADD COLUMN IF NOT EXISTS oauth_access_token_enc TEXT;
ALTER TABLE public.integrations ADD COLUMN IF NOT EXISTS oauth_refresh_token_enc TEXT;  
ALTER TABLE public.integrations ADD COLUMN IF NOT EXISTS scopes TEXT[];
ALTER TABLE public.integrations ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.integrations ADD COLUMN IF NOT EXISTS metadata_json JSONB DEFAULT '{}';

-- Enable RLS for all new tables
ALTER TABLE public.launch_tactics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.utm_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.metrics_timeseries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_touchpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for launch_tactics
CREATE POLICY "Users can view tactics for their launches" ON public.launch_tactics
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = launch_tactics.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

CREATE POLICY "Users can create tactics for their launches" ON public.launch_tactics
FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = launch_tactics.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

CREATE POLICY "Users can update tactics for their launches" ON public.launch_tactics
FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = launch_tactics.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

CREATE POLICY "Users can delete tactics for their launches" ON public.launch_tactics
FOR DELETE USING (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = launch_tactics.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

-- RLS Policies for other tables (org-scoped)
CREATE POLICY "Org members can view ad_assets" ON public.ad_assets
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.team_members tm
        JOIN public.teams t ON t.id = tm.team_id
        WHERE t.organization_id = ad_assets.organization_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

CREATE POLICY "Org members can manage ad_assets" ON public.ad_assets
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.team_members tm
        JOIN public.teams t ON t.id = tm.team_id
        WHERE t.organization_id = ad_assets.organization_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

-- Similar policies for other tables (using same pattern)
CREATE POLICY "Users can view utm_definitions for their launches" ON public.utm_definitions
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = utm_definitions.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

CREATE POLICY "Users can manage utm_definitions for their launches" ON public.utm_definitions
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = utm_definitions.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

-- Set updated_at triggers
CREATE TRIGGER set_updated_at_launch_tactics 
    BEFORE UPDATE ON public.launch_tactics 
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at_ad_assets 
    BEFORE UPDATE ON public.ad_assets 
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at_ai_generations 
    BEFORE UPDATE ON public.ai_generations 
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();