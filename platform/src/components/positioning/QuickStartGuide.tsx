import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Target, Building, Lightbulb } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

export const QuickStartGuide: React.FC = () => {
  const steps = [
    {
      icon: Target,
      title: "Define Your Anchors",
      description: "Start with category, use case, and alternative to anchor your positioning",
      fields: ["Category", "Use Case", "Alternative", "Company", "Persona"]
    },
    {
      icon: Building,
      title: "Describe the Problem",
      description: "Articulate the core problem and break it down into sub-problems",
      fields: ["Problem Summary", "Sub-Problems"]
    },
    {
      icon: Lightbulb,
      title: "Build Your Arguments",
      description: "Create compelling arguments linking capabilities to benefits",
      fields: ["Pillar", "Capabilities", "Features", "Benefits"]
    },
    {
      icon: CustomBoltIcon,
      title: "Generate Narratives",
      description: "AI-powered narratives based on your positioning framework",
      fields: ["One-Liner", "Elevator Pitch", "Long Form"]
    }
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Start Guide</CardTitle>
        <CardDescription>
          Follow these steps to build a comprehensive positioning canvas
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <div key={index} className="flex gap-4 p-4 rounded-ds-8 border bg-muted/20">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <Icon className="h-4 w-4 text-primary" />
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-medium text-sm">{step.title}</h4>
                    <Badge variant="outline" className="text-xs">
                      Step {index + 1}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">
                    {step.description}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {step.fields.map((field) => (
                      <Badge key={field} variant="secondary" className="text-xs">
                        {field}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};