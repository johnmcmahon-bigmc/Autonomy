
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { X } from "@/components/icons/ds";
import { getIntegrationIcon } from '@/lib/integrationIcons';

interface TechStackCardProps {
  name: string;
  onRemove: () => void;
  showRemove?: boolean;
}

export function TechStackCard({ name, onRemove, showRemove = true }: TechStackCardProps) {
  const iconPath = getIntegrationIcon(name);

  return (
    <Card className="group relative hover:shadow-card transition-shadow">
      <CardContent className="p-3 flex items-center gap-3">
        <img 
          src={iconPath} 
          alt={`${name} logo`} 
          className="w-8 h-8 object-contain"
        />
        <span className="text-sm font-medium">{name}</span>
        {showRemove && (
          <Button
            variant="ghost"
            size="sm"
            className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 hover:bg-destructive hover:text-destructive-foreground"
            onClick={onRemove}
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
