-- Expand launch templates system to support unlimited stages and tasks
-- Add launch types and industry/market context

-- First, create launch_types table for the core launch types
CREATE TABLE IF NOT EXISTS public.launch_types (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE, -- Feature, Product, Service, Module
    description text,
    category text NOT NULL, -- product, feature, business, technical
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Add RLS for launch_types (read-only for all authenticated users)
ALTER TABLE public.launch_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view launch types" ON public.launch_types
    FOR SELECT USING (true);

-- Insert default launch types
INSERT INTO public.launch_types (name, description, category) VALUES
    ('Feature', 'Individual feature releases and enhancements', 'feature'),
    ('Product', 'Full product launches and major versions', 'product'),
    ('Service', 'Service offerings and business launches', 'business'),
    ('Module', 'Integration and partnership launches', 'technical')
ON CONFLICT (name) DO NOTHING;

-- Update launch_templates table to support enhanced structure
ALTER TABLE public.launch_templates 
ADD COLUMN IF NOT EXISTS launch_type_id uuid REFERENCES public.launch_types(id),
ADD COLUMN IF NOT EXISTS industry_tags text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS market_tags text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS timeline_weeks integer DEFAULT 8,
ADD COLUMN IF NOT EXISTS template_version integer DEFAULT 1;

-- Create launch_template_stages table for unlimited stages
CREATE TABLE IF NOT EXISTS public.launch_template_stages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    template_id uuid NOT NULL REFERENCES public.launch_templates(id) ON DELETE CASCADE,
    name text NOT NULL,
    description text,
    stage_key text NOT NULL, -- pre_launch, launch, post_launch, or custom keys
    sort_order integer NOT NULL DEFAULT 0,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Add RLS for template stages
ALTER TABLE public.launch_template_stages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage template stages for their org templates" ON public.launch_template_stages
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.launch_templates lt
            JOIN public.team_members tm ON (
                EXISTS (
                    SELECT 1 FROM public.teams t 
                    WHERE t.id = tm.team_id 
                    AND t.organization_id = lt.organization_id
                )
            )
            WHERE lt.id = launch_template_stages.template_id 
            AND tm.user_id = get_current_clerk_user_id()
        )
    );

-- Create launch_template_tasks table for unlimited tasks per stage
CREATE TABLE IF NOT EXISTS public.launch_template_tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    template_stage_id uuid NOT NULL REFERENCES public.launch_template_stages(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text,
    sub_stage text, -- planning, content_assets, channels_motions, enablement, monitoring, retro
    due_offset_days integer NOT NULL DEFAULT 0, -- Days relative to launch date (negative = before)
    estimated_hours integer DEFAULT 0,
    owner_role text, -- launch_owner, pm, pmm, engineering, design, sales, support
    sort_order integer NOT NULL DEFAULT 0,
    ai_suggested boolean DEFAULT false,
    is_required boolean DEFAULT true,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Add RLS for template tasks
ALTER TABLE public.launch_template_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage template tasks for their org templates" ON public.launch_template_tasks
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.launch_template_stages lts
            JOIN public.launch_templates lt ON lt.id = lts.template_id
            JOIN public.team_members tm ON (
                EXISTS (
                    SELECT 1 FROM public.teams t 
                    WHERE t.id = tm.team_id 
                    AND t.organization_id = lt.organization_id
                )
            )
            WHERE lts.id = launch_template_tasks.template_stage_id 
            AND tm.user_id = get_current_clerk_user_id()
        )
    );

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_launch_template_stages_template_id ON public.launch_template_stages(template_id);
CREATE INDEX IF NOT EXISTS idx_launch_template_tasks_stage_id ON public.launch_template_tasks(template_stage_id);
CREATE INDEX IF NOT EXISTS idx_launch_templates_organization_id ON public.launch_templates(organization_id);
CREATE INDEX IF NOT EXISTS idx_launch_templates_launch_type_id ON public.launch_templates(launch_type_id);

-- Add triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION update_launch_template_timestamps()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_launch_types_updated_at
    BEFORE UPDATE ON public.launch_types
    FOR EACH ROW EXECUTE FUNCTION update_launch_template_timestamps();

CREATE TRIGGER update_launch_template_stages_updated_at
    BEFORE UPDATE ON public.launch_template_stages
    FOR EACH ROW EXECUTE FUNCTION update_launch_template_timestamps();

CREATE TRIGGER update_launch_template_tasks_updated_at
    BEFORE UPDATE ON public.launch_template_tasks
    FOR EACH ROW EXECUTE FUNCTION update_launch_template_timestamps();