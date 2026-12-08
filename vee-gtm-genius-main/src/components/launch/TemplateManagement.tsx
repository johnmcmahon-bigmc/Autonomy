import { useState } from "react";
import { Plus, Trash2, Copy } from "@/components/icons/ds";
import { Edit2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useLaunchTemplates } from "@/hooks/useLaunchTemplates";
import { TemplateBuilder } from "./TemplateBuilder";
import { useToast } from "@/hooks/use-toast";
import type { LaunchTemplate } from "@/hooks/useLaunchTemplates";

interface TemplateManagementProps {
  organizationId: string;
}

export function TemplateManagement({ organizationId }: TemplateManagementProps) {
  const { templates, isLoading: loading, deleteTemplate } = useLaunchTemplates(organizationId);
  const { toast } = useToast();
  const [editingTemplate, setEditingTemplate] = useState<LaunchTemplate | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const handleDeleteTemplate = async (templateId: string, templateName: string) => {
    if (window.confirm(`Are you sure you want to delete "${templateName}"? This action cannot be undone.`)) {
      try {
        await deleteTemplate(templateId);
        toast({
          title: "Template deleted",
          description: `"${templateName}" has been removed.`,
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to delete template. Please try again.",
          variant: "destructive",
        });
      }
    }
  };

  const handleEditTemplate = (template: LaunchTemplate) => {
    setEditingTemplate(template);
    setIsEditDialogOpen(true);
  };

  const handleCloseEdit = () => {
    setEditingTemplate(null);
    setIsEditDialogOpen(false);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">Loading templates...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Launch Templates</CardTitle>
            <CardDescription>
              Manage reusable launch templates with predefined stages and tasks
            </CardDescription>
          </div>
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Create Template
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Launch Template</DialogTitle>
              </DialogHeader>
              <TemplateBuilder
                organizationId={organizationId}
                onClose={() => setIsCreateDialogOpen(false)}
              />
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {templates.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <div className="mb-4">No templates found</div>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Your First Template
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => (
              <Card key={template.id} className="relative">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{template.name}</CardTitle>
                      <CardDescription className="text-sm line-clamp-2">
                        {template.description}
                      </CardDescription>
                    </div>
                    <div className="flex gap-1 ml-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleEditTemplate(template)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleDeleteTemplate(template.id, template.name)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1">
                      <Badge variant="secondary">{template.launch_type}</Badge>
                      {template.industry_tags?.map((tag) => (
                        <Badge key={tag} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Timeline: {template.timeline_weeks} weeks
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {template.stages?.length || 0} stages
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Edit Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Template</DialogTitle>
            </DialogHeader>
            {editingTemplate && (
              <TemplateBuilder
                organizationId={organizationId}
                template={editingTemplate}
                onClose={handleCloseEdit}
              />
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}