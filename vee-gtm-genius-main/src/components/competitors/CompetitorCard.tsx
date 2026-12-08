import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MoreHorizontal, ExternalLink, Edit, Trash2 } from "@/components/icons/ds";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CompetitorHub, CompetitorMetrics } from "@/hooks/useCompetitorHub";

interface CompetitorCardProps {
  competitor: CompetitorHub;
  metrics?: CompetitorMetrics;
  onEdit: (competitor: CompetitorHub) => void;
  onDelete: (id: string) => void;
  onViewBattlecard: (competitor: CompetitorHub) => void;
}

export function CompetitorCard({ 
  competitor, 
  metrics, 
  onEdit, 
  onDelete, 
  onViewBattlecard 
}: CompetitorCardProps) {
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const formatScore = (score?: number) => {
    if (!score) return 'N/A';
    return `${Math.round(score * 10)}/10`;
  };

  const getThreatLevel = () => {
    if (!metrics) return { level: 'Unknown', color: 'secondary' };
    
    const avgScore = (
      (metrics.market_penetration || 0) +
      (metrics.functional_breadth || 0) +
      (metrics.ability_to_execute || 0) +
      (metrics.innovation_pace || 0)
    ) / 4;

    if (avgScore >= 0.7) return { level: 'High', color: 'destructive' };
    if (avgScore >= 0.4) return { level: 'Medium', color: 'warning' };
    return { level: 'Low', color: 'success' };
  };

  const threatLevel = getThreatLevel();

  return (
    <Card className="h-full hover:shadow-card transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={competitor.logo_url} alt={competitor.name} />
              <AvatarFallback>{getInitials(competitor.name)}</AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-lg">{competitor.name}</CardTitle>
              {competitor.category && (
                <p className="text-sm text-muted-foreground capitalize">
                  {competitor.category}
                </p>
              )}
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(competitor)}>
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onViewBattlecard(competitor)}>
                <VeeTrendingUp className="h-4 w-4 mr-2" />
                View Battlecard
              </DropdownMenuItem>
              {competitor.website && (
                <DropdownMenuItem onClick={() => window.open(competitor.website, '_blank')}>
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Visit Website
                </DropdownMenuItem>
              )}
              <DropdownMenuItem 
                onClick={() => onDelete(competitor.id)}
                className="text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {competitor.blurb && (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {competitor.blurb}
          </p>
        )}

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Threat Level</span>
          <Badge 
            variant={threatLevel.color as any}
            className="text-xs"
          >
            {threatLevel.level}
          </Badge>
        </div>

        {metrics && (
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Market Penetration</span>
                <span className="font-medium">{formatScore(metrics.market_penetration)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Functional Breadth</span>
                <span className="font-medium">{formatScore(metrics.functional_breadth)}</span>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Execution</span>
                <span className="font-medium">{formatScore(metrics.ability_to_execute)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Innovation</span>
                <span className="font-medium">{formatScore(metrics.innovation_pace)}</span>
              </div>
            </div>
          </div>
        )}

        {competitor.tags && competitor.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {competitor.tags.slice(0, 3).map((tag, index) => (
              <Badge key={index} variant="outline" className="text-xs">
                {tag}
              </Badge>
            ))}
            {competitor.tags.length > 3 && (
              <Badge variant="outline" className="text-xs">
                +{competitor.tags.length - 3}
              </Badge>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}