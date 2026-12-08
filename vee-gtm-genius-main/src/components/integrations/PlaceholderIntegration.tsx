import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ComingSoonTag } from '@/components/ui/coming-soon-tag';

interface PlaceholderIntegrationProps {
  name: string;
  description: string;
  logo: string;
  features: string[];
  comingSoon?: boolean;
}

export function PlaceholderIntegration({ 
  name, 
  description, 
  logo, 
  features, 
  comingSoon = true 
}: PlaceholderIntegrationProps) {
  return (
    <Card className="relative">
      {comingSoon && (
        <ComingSoonTag className="absolute top-4 right-4" />
      )}
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-ds-8 flex items-center justify-center">
            <img 
              src={logo} 
              alt={name} 
              className="h-8 w-8 object-contain"
            />
          </div>
          <div>
            <CardTitle>{name}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {features[0]}
          </p>
          {features.length > 1 && (
            <div className="space-y-1">
              <p className="text-xs font-medium">Key Features:</p>
              <ul className="text-xs text-muted-foreground space-y-1">
                {features.slice(1).map((feature, index) => (
                  <li key={index}>• {feature}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}