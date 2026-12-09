-- Fix missing RLS policies for remaining tables

-- RLS policies for metrics_timeseries
CREATE POLICY "Users can view metrics for their launches" ON public.metrics_timeseries
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = metrics_timeseries.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

CREATE POLICY "Users can manage metrics for their launches" ON public.metrics_timeseries
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = metrics_timeseries.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

-- RLS policies for crm_touchpoints
CREATE POLICY "Org members can view crm_touchpoints" ON public.crm_touchpoints
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.team_members tm
        JOIN public.teams t ON t.id = tm.team_id
        WHERE t.organization_id = crm_touchpoints.organization_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

CREATE POLICY "Org members can manage crm_touchpoints" ON public.crm_touchpoints
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.team_members tm
        JOIN public.teams t ON t.id = tm.team_id
        WHERE t.organization_id = crm_touchpoints.organization_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

-- RLS policies for ai_generations
CREATE POLICY "Users can view ai_generations for their launches" ON public.ai_generations
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = ai_generations.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

CREATE POLICY "Users can manage ai_generations for their launches" ON public.ai_generations
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = ai_generations.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

-- RLS policies for agent_runs
CREATE POLICY "Users can view agent_runs for their launches" ON public.agent_runs
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = agent_runs.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);

CREATE POLICY "Users can manage agent_runs for their launches" ON public.agent_runs
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.launches l
        JOIN public.products pr ON pr.id = l.product_id
        JOIN public.portfolios p ON p.id = pr.portfolio_id
        JOIN public.team_members tm ON tm.team_id = p.team_id
        WHERE l.id = agent_runs.launch_id 
        AND tm.user_id = get_current_clerk_user_id()
    )
);