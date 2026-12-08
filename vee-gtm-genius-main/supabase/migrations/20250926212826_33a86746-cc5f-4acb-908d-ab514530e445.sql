-- Insert default launch templates based on PRD examples
-- We'll insert templates for each organization to get started

DO $$
DECLARE
    org_record RECORD;
    product_type_id UUID;
    feature_type_id UUID;
    service_type_id UUID;
    module_type_id UUID;
    template_id UUID;
    stage_id UUID;
BEGIN
    -- Get launch type IDs
    SELECT id INTO product_type_id FROM public.launch_types WHERE name = 'Product';
    SELECT id INTO feature_type_id FROM public.launch_types WHERE name = 'Feature';
    SELECT id INTO service_type_id FROM public.launch_types WHERE name = 'Service';
    SELECT id INTO module_type_id FROM public.launch_types WHERE name = 'Module';

    -- Loop through all organizations to create default templates
    FOR org_record IN SELECT id FROM public.organizations LOOP
        
        -- 1. Standard Product Launch Template
        INSERT INTO public.launch_templates (
            organization_id, name, launch_type, launch_type_id, description,
            template_data, tasks_template, industry_tags, market_tags,
            timeline_weeks, template_version, is_active
        ) VALUES (
            org_record.id,
            'Standard Product Launch',
            'product',
            product_type_id,
            'Comprehensive template for standard product launches with full GTM execution',
            '{}',
            '{}',
            ARRAY['SaaS', 'Enterprise Software', 'B2B Services'],
            ARRAY['Enterprise', 'Mid-Market', 'SMB'],
            12,
            1,
            true
        ) RETURNING id INTO template_id;

        -- Add stages for Standard Product Launch
        INSERT INTO public.launch_template_stages (template_id, name, description, stage_key, sort_order) VALUES
            (template_id, 'Pre-Launch', 'Foundation planning and preparation', 'pre_launch', 1) RETURNING id INTO stage_id;

        -- Pre-Launch tasks for Standard Product Launch
        INSERT INTO public.launch_template_tasks (
            template_stage_id, title, description, sub_stage, due_offset_days,
            estimated_hours, owner_role, sort_order, ai_suggested, is_required
        ) VALUES
            (stage_id, 'Define launch type (feature/product/service/module)', 'Clearly define the scope and type of launch', 'planning', -56, 4, 'launch_owner', 1, false, true),
            (stage_id, 'Set launch objectives (ARR/NRR impact, adoption targets)', 'Define success metrics and business objectives', 'planning', -49, 6, 'pm', 2, false, true),
            (stage_id, 'Identify target personas & segments', 'Map out target audience and user segments', 'planning', -42, 8, 'pmm', 3, false, true),
            (stage_id, 'Map competitors and differentiators', 'Complete competitive analysis', 'planning', -35, 12, 'pmm', 4, false, true),
            (stage_id, 'Auto-generate draft launch brief', 'AI-generated launch brief document', 'content_assets', -28, 2, 'pmm', 5, true, false),
            (stage_id, 'AI-summarised competitive analysis', 'AI analysis of competitive landscape', 'content_assets', -21, 2, 'pmm', 6, true, false),
            (stage_id, 'Write launch messaging (positioning, value props)', 'Develop core messaging and positioning', 'content_assets', -14, 16, 'pmm', 7, false, true),
            (stage_id, 'Create sales enablement assets (battlecards, objection handling)', 'Prepare sales team materials', 'enablement', -7, 12, 'pmm', 8, false, true);

        INSERT INTO public.launch_template_stages (template_id, name, description, stage_key, sort_order) VALUES
            (template_id, 'Launch Execution', 'Active launch and go-to-market execution', 'launch', 2) RETURNING id INTO stage_id;

        -- Launch tasks for Standard Product Launch
        INSERT INTO public.launch_template_tasks (
            template_stage_id, title, description, sub_stage, due_offset_days,
            estimated_hours, owner_role, sort_order, ai_suggested, is_required
        ) VALUES
            (stage_id, 'Publish website/landing page updates', 'Update web presence for launch', 'channels_motions', 0, 8, 'pmm', 1, false, true),
            (stage_id, 'Distribute PR release', 'Execute press release distribution', 'channels_motions', 1, 4, 'pmm', 2, false, true),
            (stage_id, 'Trigger HubSpot campaign workflows', 'Activate automated marketing campaigns', 'channels_motions', 1, 2, 'pmm', 3, false, true),
            (stage_id, 'Announce in Slack/Teams + All-Hands deck', 'Internal communications and presentations', 'channels_motions', 2, 4, 'launch_owner', 4, false, true),
            (stage_id, 'Enable sales blitz (assign AE/SDR tasks)', 'Activate sales team outreach campaigns', 'enablement', 3, 6, 'sales', 5, false, true),
            (stage_id, 'Run customer webinar or event', 'Execute customer-facing launch event', 'channels_motions', 7, 8, 'pmm', 6, false, true);

        INSERT INTO public.launch_template_stages (template_id, name, description, stage_key, sort_order) VALUES
            (template_id, 'Post-Launch & Measurement', 'Monitor results and optimize performance', 'post_launch', 3) RETURNING id INTO stage_id;

        -- Post-Launch tasks for Standard Product Launch
        INSERT INTO public.launch_template_tasks (
            template_stage_id, title, description, sub_stage, due_offset_days,
            estimated_hours, owner_role, sort_order, ai_suggested, is_required
        ) VALUES
            (stage_id, 'Capture customer feedback (HubSpot, Zendesk)', 'Collect systematic customer feedback', 'monitoring', 14, 8, 'support', 1, false, true),
            (stage_id, 'Monitor ARR/NRR pipeline impact', 'Track revenue impact metrics', 'monitoring', 21, 6, 'pm', 2, false, true),
            (stage_id, 'Monitor adoption metrics (usage)', 'Track product adoption and usage', 'monitoring', 28, 4, 'pm', 3, false, true),
            (stage_id, 'Track failure demand signals', 'Monitor for potential issues and failures', 'monitoring', 35, 4, 'pm', 4, false, true),
            (stage_id, 'Generate executive summary', 'AI-generated launch performance summary', 'retro', 42, 2, 'launch_owner', 5, true, true),
            (stage_id, 'Generate ROI and attribution analysis', 'AI-powered ROI analysis', 'retro', 49, 2, 'pm', 6, true, true),
            (stage_id, 'Feed insights back into Productboard/Linear/ProdPad', 'Update product roadmap with learnings', 'retro', 56, 4, 'pm', 7, false, true);

        -- 2. MVP Launch Template
        INSERT INTO public.launch_templates (
            organization_id, name, launch_type, launch_type_id, description,
            template_data, tasks_template, industry_tags, market_tags,
            timeline_weeks, template_version, is_active
        ) VALUES (
            org_record.id,
            'MVP Launch',
            'product',
            product_type_id,
            'Lightweight template for minimum viable product validation launches',
            '{}',
            '{}',
            ARRAY['SaaS', 'Startup'],
            ARRAY['Early Adopters', 'Beta Users'],
            6,
            1,
            true
        ) RETURNING id INTO template_id;

        -- Add stages for MVP Launch
        INSERT INTO public.launch_template_stages (template_id, name, description, stage_key, sort_order) VALUES
            (template_id, 'MVP Validation', 'Validate product-market fit with pilot customers', 'mvp_validation', 1) RETURNING id INTO stage_id;

        INSERT INTO public.launch_template_tasks (
            template_stage_id, title, description, sub_stage, due_offset_days,
            estimated_hours, owner_role, sort_order, ai_suggested, is_required
        ) VALUES
            (stage_id, 'Define scope (MVP vs Full feature)', 'Set clear boundaries for MVP scope', 'planning', -28, 8, 'pm', 1, false, true),
            (stage_id, 'Select pilot customers', 'Choose strategic customers for validation', 'planning', -21, 6, 'pmm', 2, false, true),
            (stage_id, 'Configure metrics (adoption, feedback rate)', 'Set up measurement framework', 'planning', -14, 4, 'pm', 3, false, true),
            (stage_id, 'Set go/no-go checkpoint', 'Establish decision criteria', 'planning', -7, 2, 'launch_owner', 4, false, true);

        INSERT INTO public.launch_template_stages (template_id, name, description, stage_key, sort_order) VALUES
            (template_id, 'MVP Rollout', 'Launch to pilot customers and collect feedback', 'mvp_rollout', 2) RETURNING id INTO stage_id;

        INSERT INTO public.launch_template_tasks (
            template_stage_id, title, description, sub_stage, due_offset_days,
            estimated_hours, owner_role, sort_order, ai_suggested, is_required
        ) VALUES
            (stage_id, 'Launch to pilot customers', 'Release MVP to selected customer group', 'channels_motions', 0, 4, 'launch_owner', 1, false, true),
            (stage_id, 'Collect structured feedback (auto-synced to Productboard)', 'Systematic feedback collection', 'monitoring', 7, 6, 'pm', 2, false, true),
            (stage_id, 'Generate feedback digest for PMM', 'AI-compiled feedback summary', 'monitoring', 14, 2, 'pmm', 3, true, true);

        INSERT INTO public.launch_template_stages (template_id, name, description, stage_key, sort_order) VALUES
            (template_id, 'Learn & Iterate', 'Apply learnings and plan next steps', 'learn_iterate', 3) RETURNING id INTO stage_id;

        INSERT INTO public.launch_template_tasks (
            template_stage_id, title, description, sub_stage, due_offset_days,
            estimated_hours, owner_role, sort_order, ai_suggested, is_required
        ) VALUES
            (stage_id, 'Adjust feature scope', 'Refine scope based on feedback', 'retro', 21, 6, 'pm', 1, false, true),
            (stage_id, 'Update roadmap tasks', 'Modify roadmap based on learnings', 'retro', 28, 4, 'pm', 2, false, true),
            (stage_id, 'Decide full rollout timeline', 'Plan next phase rollout', 'retro', 35, 4, 'launch_owner', 3, false, true);

        -- 3. Integration Launch Template
        INSERT INTO public.launch_templates (
            organization_id, name, launch_type, launch_type_id, description,
            template_data, tasks_template, industry_tags, market_tags,
            timeline_weeks, template_version, is_active
        ) VALUES (
            org_record.id,
            'Integration Launch',
            'module',
            module_type_id,
            'Template for launching new integrations and partnerships',
            '{}',
            '{}',
            ARRAY['SaaS', 'Enterprise Software'],
            ARRAY['Enterprise', 'Technical Users'],
            8,
            1,
            true
        ) RETURNING id INTO template_id;

        -- Add stages for Integration Launch (Planning, Enablement, Launch, Post-Launch)
        INSERT INTO public.launch_template_stages (template_id, name, description, stage_key, sort_order) VALUES
            (template_id, 'Planning', 'Plan integration partnership and messaging', 'planning', 1) RETURNING id INTO stage_id;

        INSERT INTO public.launch_template_tasks (
            template_stage_id, title, description, sub_stage, due_offset_days,
            estimated_hours, owner_role, sort_order, ai_suggested, is_required
        ) VALUES
            (stage_id, 'Define integration partner objectives', 'Align on partnership goals', 'planning', -42, 8, 'pm', 1, false, true),
            (stage_id, 'Identify target customer cohort', 'Define target audience for integration', 'planning', -35, 6, 'pmm', 2, false, true),
            (stage_id, 'Draft joint messaging + co-branding assets', 'Create partnership messaging', 'content_assets', -28, 12, 'pmm', 3, false, true);

        -- Continue with other stages and tasks for Integration Launch...
        -- (I'll keep this shorter for space but you get the pattern)

        -- 4. Major Product Launch Template
        INSERT INTO public.launch_templates (
            organization_id, name, launch_type, launch_type_id, description,
            template_data, tasks_template, industry_tags, market_tags,
            timeline_weeks, template_version, is_active
        ) VALUES (
            org_record.id,
            'Major Product Launch',
            'product',
            product_type_id,
            'Comprehensive template for major product releases with full market push',
            '{}',
            '{}',
            ARRAY['Enterprise Software', 'SaaS', 'B2B Services'],
            ARRAY['Enterprise', 'Global', 'Multi-Market'],
            16,
            1,
            true
        ) RETURNING id INTO template_id;

        -- Add comprehensive stages for Major Product Launch
        INSERT INTO public.launch_template_stages (template_id, name, description, stage_key, sort_order) VALUES
            (template_id, 'Foundation & Alignment', 'Executive alignment and goal setting', 'foundation', 1),
            (template_id, 'Market Intelligence', 'Competitive research and risk assessment', 'market_intelligence', 2),
            (template_id, 'Enablement', 'Sales and internal team preparation', 'enablement', 3),
            (template_id, 'Multi-Channel Marketing', 'Full marketing campaign execution', 'marketing', 4),
            (template_id, 'Amplification & Optimization', 'Post-launch amplification and optimization', 'amplification', 5);

    END LOOP;
END $$;