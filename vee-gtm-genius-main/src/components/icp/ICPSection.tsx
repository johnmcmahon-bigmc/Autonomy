
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ChevronDown, ChevronUp } from "@/components/icons/ds";

interface ICPSectionProps {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  progress?: number;
  defaultExpanded?: boolean;
}

export function ICPSection({ 
  title, 
  icon, 
  children, 
  progress, 
  defaultExpanded = true 
}: ICPSectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <Card className="bg-card/50 backdrop-blur-sm border-border/50">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            {icon}
            {title}
          </CardTitle>
          <div className="flex items-center gap-2">
            {typeof progress === 'number' && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>{progress}%</span>
                <Progress value={progress} className="w-16 h-2" />
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              {isExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </CardHeader>
      {isExpanded && (
        <CardContent>
          {children}
        </CardContent>
      )}
    </Card>
  );
}
