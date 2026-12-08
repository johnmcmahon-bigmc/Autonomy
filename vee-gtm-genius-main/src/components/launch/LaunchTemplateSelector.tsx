import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, ArrowLeft, Clock, Users, Target } from "@/components/icons/ds";
import { useLaunchTemplates } from "@/hooks/useLaunchTemplates";
import { useCurrentProduct } from "@/hooks/useCurrentProduct";

interface LaunchTemplate {
  id: string;
  name: string;
  description?: string;
  launch_type_name?: string;
  timeline_weeks: number;
  industry_tags: string[];
  market_tags: string[];
  template_data: any;
}

interface LaunchType {
  id: string;
  name: string;
  description: string;
  category: string;
}

interface LaunchTemplateSelectorProps {
  launchType: LaunchType;
  onTemplateSelected: (template: LaunchTemplate) => void;
  onBack: () => void;
}

export default function LaunchTemplateSelector({ 
  launchType, 
  onTemplateSelected, 
  onBack 
}: LaunchTemplateSelectorProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<LaunchTemplate | null>(null);
  const { product } = useCurrentProduct();
  const { templates, isLoading } = useLaunchTemplates(product?.portfolio?.team?.organization?.id);

  // Filter templates by launch type
  const filteredTemplates = templates.filter(template => 
    template.launch_type_name?.toLowerCase() === launchType.name.toLowerCase() ||
    template.launch_type?.toLowerCase().replace('_', ' ') === launchType.name.toLowerCase()
  );

  const handleTemplateClick = (template: LaunchTemplate) => {
    setSelectedTemplate(selectedTemplate?.id === template.id ? null : template);
  };

  const handleContinue = () => {
    if (selectedTemplate) {
      onTemplateSelected(selectedTemplate);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-semibold mb-2">Choose a {launchType.name} Template</h2>
        <p className="text-muted-foreground">
          Select a launch template that matches your needs and timeline.
        </p>
      </div>

      {filteredTemplates.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <Target className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No templates found</h3>
            <p className="text-muted-foreground mb-4">
              No templates are available for {launchType.name} launches yet.
            </p>
            <Button variant="outline" onClick={onBack}>
              Choose Different Type
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-6xl mx-auto">
            {filteredTemplates.map((template) => {
              const isSelected = selectedTemplate?.id === template.id;
              
              return (
                <Card 
                  key={template.id}
                  className={`cursor-pointer transition-all duration-200 hover:shadow-card relative ${
                    isSelected 
                      ? 'ring-2 ring-primary shadow-card shadow-primary/20' 
                      : 'hover:border-primary/50'
                  }`}
                  onClick={() => handleTemplateClick(template)}
                >
                  {/* Selection Circle */}
                  <div className="absolute top-4 right-4 z-10">
                    <div 
                      className={`w-6 h-6 rounded-full border-2 transition-colors ${
                        isSelected 
                          ? 'bg-primary border-primary' 
                          : 'border-muted-foreground/30 bg-background'
                      }`}
                    >
                      {isSelected && (
                        <svg 
                          className="w-4 h-4 text-primary-foreground absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2" 
                          fill="currentColor" 
                          viewBox="0 0 20 20"
                        >
                          <path 
                            fillRule="evenodd" 
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" 
                            clipRule="evenodd" 
                          />
                        </svg>
                      )}
                    </div>
                  </div>

                  <CardHeader className="pb-4">
                    <div className="pr-8">
                      <CardTitle className="text-lg mb-2 line-clamp-2">
                        {template.name}
                      </CardTitle>
                      {template.description && (
                        <CardDescription className="text-sm line-clamp-3">
                          {template.description}
                        </CardDescription>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="pt-0">
                    <div className="space-y-3">
                      {/* Timeline */}
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock className="w-4 h-4" />
                        <span>{template.timeline_weeks} weeks timeline</span>
                      </div>

                      {/* Industry Tags */}
                      {template.industry_tags && template.industry_tags.length > 0 && (
                        <div className="flex gap-1 flex-wrap">
                          {template.industry_tags.slice(0, 3).map((tag, index) => (
                            <Badge key={index} variant="secondary" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                          {template.industry_tags.length > 3 && (
                            <Badge variant="secondary" className="text-xs">
                              +{template.industry_tags.length - 3} more
                            </Badge>
                          )}
                        </div>
                      )}

                      {/* Market Tags */}
                      {template.market_tags && template.market_tags.length > 0 && (
                        <div className="flex gap-1 flex-wrap">
                          {template.market_tags.slice(0, 2).map((tag, index) => (
                            <Badge key={index} variant="outline" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                          {template.market_tags.length > 2 && (
                            <Badge variant="outline" className="text-xs">
                              +{template.market_tags.length - 2} more
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="flex justify-center gap-4">
            <Button variant="outline" onClick={onBack} className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              Back to Types
            </Button>
            <Button 
              onClick={handleContinue} 
              disabled={!selectedTemplate}
              className="gap-2"
            >
              Continue
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </>
      )}
    </div>
  );
}