import { useState, useEffect } from "react";
import { Plus, Trash2, GripVertical, Save } from "@/components/icons/ds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLaunchTemplates } from "@/hooks/useLaunchTemplates";
import { useLaunchTypes } from "@/hooks/useLaunchTypes";
import { useToast } from "@/hooks/use-toast";
import type { LaunchTemplate, LaunchTemplateStage, LaunchTemplateTask } from "@/hooks/useLaunchTemplates";

interface TemplateBuilderProps {
  organizationId: string;
  template?: LaunchTemplate;
  onClose: () => void;
}

interface StageFormData {
  id?: string;
  name: string;
  description?: string;
  stage_key: string;
  sort_order: number;
  tasks: TaskFormData[];
}

interface TaskFormData {
  id?: string;
  title: string;
  description?: string;
  sub_stage?: string;
  due_offset_days: number;
  estimated_hours: number;
  owner_role?: string;
  sort_order: number;
  ai_suggested: boolean;
  is_required: boolean;
}

const INDUSTRY_OPTIONS = [
  "SaaS", "Enterprise", "Consumer", "Healthcare", "Fintech", "EdTech", 
  "E-commerce", "Gaming", "Cybersecurity", "AI/ML", "Mobile", "Other"
];

export function TemplateBuilder({ organizationId, template, onClose }: TemplateBuilderProps) {
  const { createTemplate, updateTemplate } = useLaunchTemplates(organizationId);
  const { launchTypes } = useLaunchTypes();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: template?.name || "",
    description: template?.description || "",
    launch_type: template?.launch_type || "",
    timeline_weeks: template?.timeline_weeks || 4,
    industry_tags: template?.industry_tags || [],
  });

  const [stages, setStages] = useState<StageFormData[]>([]);
  const [newIndustryTag, setNewIndustryTag] = useState("");

  useEffect(() => {
    if (template?.stages) {
      setStages(template.stages.map((stage, index) => ({
        id: stage.id,
        name: stage.name,
        description: stage.description,
        stage_key: stage.stage_key,
        sort_order: stage.sort_order,
        tasks: stage.tasks?.map((task, taskIndex) => ({
          id: task.id,
          title: task.title,
          description: task.description,
          sub_stage: task.sub_stage,
          due_offset_days: task.due_offset_days,
          estimated_hours: task.estimated_hours,
          owner_role: task.owner_role,
          sort_order: task.sort_order,
          ai_suggested: task.ai_suggested,
          is_required: task.is_required,
        })) || []
      })));
    } else {
      // Start with one empty stage
      setStages([{
        name: "",
        description: "",
        stage_key: "stage_1",
        sort_order: 0,
        tasks: []
      }]);
    }
  }, [template]);

  const addStage = () => {
    setStages(prev => [...prev, {
      name: "",
      description: "",
      stage_key: `stage_${prev.length + 1}`,
      sort_order: prev.length,
      tasks: []
    }]);
  };

  const removeStage = (index: number) => {
    setStages(prev => prev.filter((_, i) => i !== index).map((stage, i) => ({
      ...stage,
      sort_order: i
    })));
  };

  const updateStage = (index: number, updates: Partial<StageFormData>) => {
    setStages(prev => prev.map((stage, i) => 
      i === index ? { ...stage, ...updates } : stage
    ));
  };

  const addTask = (stageIndex: number) => {
    setStages(prev => prev.map((stage, i) => 
      i === stageIndex 
        ? { 
            ...stage, 
            tasks: [...stage.tasks, {
              title: "",
              description: "",
              sub_stage: "",
              due_offset_days: 0,
              estimated_hours: 0,
              owner_role: "",
              sort_order: stage.tasks.length,
              ai_suggested: false,
              is_required: true,
            }]
          }
        : stage
    ));
  };

  const removeTask = (stageIndex: number, taskIndex: number) => {
    setStages(prev => prev.map((stage, i) => 
      i === stageIndex 
        ? {
            ...stage,
            tasks: stage.tasks.filter((_, j) => j !== taskIndex).map((task, j) => ({
              ...task,
              sort_order: j
            }))
          }
        : stage
    ));
  };

  const updateTask = (stageIndex: number, taskIndex: number, updates: Partial<TaskFormData>) => {
    setStages(prev => prev.map((stage, i) => 
      i === stageIndex 
        ? {
            ...stage,
            tasks: stage.tasks.map((task, j) => 
              j === taskIndex ? { ...task, ...updates } : task
            )
          }
        : stage
    ));
  };

  const addIndustryTag = () => {
    if (newIndustryTag && !formData.industry_tags.includes(newIndustryTag)) {
      setFormData(prev => ({
        ...prev,
        industry_tags: [...prev.industry_tags, newIndustryTag]
      }));
      setNewIndustryTag("");
    }
  };

  const removeIndustryTag = (tag: string) => {
    setFormData(prev => ({
      ...prev,
      industry_tags: prev.industry_tags.filter(t => t !== tag)
    }));
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast({
        title: "Error",
        description: "Template name is required",
        variant: "destructive",
      });
      return;
    }

    if (stages.length === 0 || stages.some(s => !s.name.trim())) {
      toast({
        title: "Error",
        description: "At least one stage with a name is required",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const templateData = {
        ...formData,
        organization_id: organizationId,
        is_active: true,
        template_data: { stages },
        tasks_template: stages.flatMap(stage => stage.tasks),
      };

      if (template) {
        await updateTemplate(template.id, templateData);
        toast({
          title: "Template updated",
          description: "Your launch template has been updated successfully.",
        });
      } else {
        await createTemplate(templateData);
        toast({
          title: "Template created",
          description: "Your launch template has been created successfully.",
        });
      }
      
      onClose();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save template. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Basic Information */}
      <Card>
        <CardHeader>
          <CardTitle>Basic Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Template Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Standard Product Launch"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="launch_type">Launch Type</Label>
              <Select 
                value={formData.launch_type} 
                onValueChange={(value) => setFormData(prev => ({ ...prev, launch_type: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select launch type" />
                </SelectTrigger>
                <SelectContent>
                  {launchTypes.map((type) => (
                    <SelectItem key={type.id} value={type.name}>
                      {type.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Describe when and how this template should be used..."
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="timeline">Estimated Timeline (weeks)</Label>
            <Input
              id="timeline"
              type="number"
              value={formData.timeline_weeks}
              onChange={(e) => setFormData(prev => ({ ...prev, timeline_weeks: parseInt(e.target.value) || 0 }))}
              min={1}
              max={52}
            />
          </div>

          <div className="space-y-2">
            <Label>Industry Tags</Label>
            <div className="flex gap-2 mb-2">
              <Select value={newIndustryTag} onValueChange={setNewIndustryTag}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Add industry tag" />
                </SelectTrigger>
                <SelectContent>
                  {INDUSTRY_OPTIONS.filter(option => !formData.industry_tags.includes(option)).map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={addIndustryTag} disabled={!newIndustryTag}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-1">
              {formData.industry_tags.map((tag) => (
                <Badge key={tag} variant="secondary" className="cursor-pointer" onClick={() => removeIndustryTag(tag)}>
                  {tag} ×
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stages */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Launch Stages</CardTitle>
            <Button onClick={addStage} variant="outline" size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Add Stage
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {stages.map((stage, stageIndex) => (
            <Card key={stageIndex} className="border-dashed">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Stage {stageIndex + 1}</span>
                  </div>
                  {stages.length > 1 && (
                    <Button
                      onClick={() => removeStage(stageIndex)}
                      variant="ghost"
                      size="sm"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Stage Name</Label>
                    <Input
                      value={stage.name}
                      onChange={(e) => updateStage(stageIndex, { name: e.target.value })}
                      placeholder="e.g., Pre-Launch Preparation"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Input
                      value={stage.description || ""}
                      onChange={(e) => updateStage(stageIndex, { description: e.target.value })}
                      placeholder="Stage description..."
                    />
                  </div>
                </div>

                {/* Tasks */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Tasks</Label>
                    <Button
                      onClick={() => addTask(stageIndex)}
                      variant="outline"
                      size="sm"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Task
                    </Button>
                  </div>
                  <div className="space-y-2 pl-4 border-l-2 border-dashed border-border">
                    {stage.tasks.map((task, taskIndex) => (
                      <div key={taskIndex} className="grid grid-cols-12 gap-2 items-end">
                        <div className="col-span-4">
                          <Input
                            value={task.title}
                            onChange={(e) => updateTask(stageIndex, taskIndex, { title: e.target.value })}
                            placeholder="Task title"
                            className="text-sm"
                          />
                        </div>
                        <div className="col-span-3">
                          <Input
                            value={task.owner_role || ""}
                            onChange={(e) => updateTask(stageIndex, taskIndex, { owner_role: e.target.value })}
                            placeholder="Owner role"
                            className="text-sm"
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            value={task.due_offset_days}
                            onChange={(e) => updateTask(stageIndex, taskIndex, { due_offset_days: parseInt(e.target.value) || 0 })}
                            placeholder="Days"
                            className="text-sm"
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            value={task.estimated_hours}
                            onChange={(e) => updateTask(stageIndex, taskIndex, { estimated_hours: parseInt(e.target.value) || 0 })}
                            placeholder="Hours"
                            className="text-sm"
                          />
                        </div>
                        <div className="col-span-1">
                          <Button
                            onClick={() => removeTask(stageIndex, taskIndex)}
                            variant="ghost"
                            size="sm"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    {stage.tasks.length === 0 && (
                      <div className="text-sm text-muted-foreground italic">
                        No tasks yet. Click "Add Task" to get started.
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <>Saving...</>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              {template ? "Update Template" : "Create Template"}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}