import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useToast } from '@/hooks/use-toast';

export interface LaunchTemplate {
  id: string;
  organization_id: string;
  name: string;
  launch_type: string;
  launch_type_id?: string;
  description?: string;
  template_data: any;
  tasks_template: any;
  industry_tags: string[];
  market_tags: string[];
  timeline_weeks: number;
  template_version: number;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
  // Relations
  launch_type_name?: string;
  stages?: LaunchTemplateStage[];
}

export interface LaunchTemplateStage {
  id: string;
  template_id: string;
  name: string;
  description?: string;
  stage_key: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
  tasks?: LaunchTemplateTask[];
}

export interface LaunchTemplateTask {
  id: string;
  template_stage_id: string;
  title: string;
  description?: string;
  sub_stage?: string;
  due_offset_days: number;
  estimated_hours: number;
  owner_role?: string;
  sort_order: number;
  ai_suggested: boolean;
  is_required: boolean;
  created_at: string;
  updated_at: string;
}

export function useLaunchTemplates(organizationId?: string) {
  const [templates, setTemplates] = useState<LaunchTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useUser();
  const { toast } = useToast();

  const fetchTemplates = async () => {
    if (!user || !organizationId) {
      setIsLoading(false);
      return;
    }

    try {
      await ensureRLSContext(user.id);
      
      const { data, error: fetchError } = await supabase
        .from('launch_templates')
        .select(`
          *,
          launch_types!launch_type_id (
            name
          )
        `)
        .eq('organization_id', organizationId)
        .eq('is_active', true)
        .order('name');

      if (fetchError) throw fetchError;

      const templatesWithTypeNames = (data || []).map(template => ({
        ...template,
        launch_type_name: template.launch_types?.name || template.launch_type
      }));

      setTemplates(templatesWithTypeNames);
      setError(null);
    } catch (err) {
      console.error('Error fetching launch templates:', err);
      setError((err as Error).message);
      toast({
        title: "Error loading templates",
        description: "Failed to load launch templates. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTemplateWithStages = async (templateId: string): Promise<LaunchTemplate | null> => {
    if (!user) return null;

    try {
      await ensureRLSContext(user.id);
      
      const { data: template, error: templateError } = await supabase
        .from('launch_templates')
        .select(`
          *,
          launch_types!launch_type_id (
            name
          )
        `)
        .eq('id', templateId)
        .single();

      if (templateError) throw templateError;

      const { data: stages, error: stagesError } = await supabase
        .from('launch_template_stages')
        .select(`
          *,
          launch_template_tasks (*)
        `)
        .eq('template_id', templateId)
        .order('sort_order');

      if (stagesError) throw stagesError;

      const stagesWithTasks = stages?.map(stage => ({
        ...stage,
        tasks: stage.launch_template_tasks?.sort((a: any, b: any) => a.sort_order - b.sort_order) || []
      })) || [];

      return {
        ...template,
        launch_type_name: template.launch_types?.name || template.launch_type,
        stages: stagesWithTasks
      };
    } catch (err) {
      console.error('Error fetching template with stages:', err);
      toast({
        title: "Error loading template",
        description: "Failed to load template details. Please try again.",
        variant: "destructive"
      });
      return null;
    }
  };

  const createTemplate = async (templateData: Partial<LaunchTemplate>): Promise<LaunchTemplate | null> => {
    if (!user || !organizationId) return null;

    try {
      await ensureRLSContext(user.id);
      
      const insertData = {
        organization_id: organizationId,
        name: templateData.name || 'New Template',
        launch_type: templateData.launch_type || 'product',
        description: templateData.description || null,
        template_data: templateData.template_data || {},
        tasks_template: templateData.tasks_template || {},
        industry_tags: templateData.industry_tags || [],
        market_tags: templateData.market_tags || [],
        timeline_weeks: templateData.timeline_weeks || 8,
        template_version: templateData.template_version || 1,
        is_active: templateData.is_active !== false,
        created_by: user.id,
        ...templateData
      };

      const { data, error: createError } = await supabase
        .from('launch_templates')
        .insert([insertData])
        .select()
        .single();

      if (createError) throw createError;

      await fetchTemplates();
      
      toast({
        title: "Template created",
        description: `Template "${templateData.name}" has been created successfully.`
      });

      return data;
    } catch (err) {
      console.error('Error creating template:', err);
      toast({
        title: "Error creating template",
        description: "Failed to create template. Please try again.",
        variant: "destructive"
      });
      return null;
    }
  };

  const updateTemplate = async (templateId: string, updates: Partial<LaunchTemplate>): Promise<boolean> => {
    if (!user) return false;

    try {
      await ensureRLSContext(user.id);
      
      const { error: updateError } = await supabase
        .from('launch_templates')
        .update(updates)
        .eq('id', templateId);

      if (updateError) throw updateError;

      await fetchTemplates();
      
      toast({
        title: "Template updated",
        description: "Template has been updated successfully."
      });

      return true;
    } catch (err) {
      console.error('Error updating template:', err);
      toast({
        title: "Error updating template",
        description: "Failed to update template. Please try again.",
        variant: "destructive"
      });
      return false;
    }
  };

  const deleteTemplate = async (templateId: string): Promise<boolean> => {
    if (!user) return false;

    try {
      await ensureRLSContext(user.id);
      
      const { error: deleteError } = await supabase
        .from('launch_templates')
        .update({ is_active: false })
        .eq('id', templateId);

      if (deleteError) throw deleteError;

      await fetchTemplates();
      
      toast({
        title: "Template deleted",
        description: "Template has been deleted successfully."
      });

      return true;
    } catch (err) {
      console.error('Error deleting template:', err);
      toast({
        title: "Error deleting template",
        description: "Failed to delete template. Please try again.",
        variant: "destructive"
      });
      return false;
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, [user, organizationId]);

  const refetch = () => {
    setIsLoading(true);
    fetchTemplates();
  };

  return {
    templates,
    isLoading,
    error,
    refetch,
    fetchTemplateWithStages,
    createTemplate,
    updateTemplate,
    deleteTemplate
  };
}