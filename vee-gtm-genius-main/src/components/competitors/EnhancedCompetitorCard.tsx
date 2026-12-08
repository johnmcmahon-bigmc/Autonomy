
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { CompetitorHub } from "@/hooks/useCompetitorHub";
import { Trophy, AlertTriangle, Globe, Edit, Trash2 } from "@/components/icons/ds";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';

interface EnhancedCompetitorCardProps {
  competitor: CompetitorHub;
  metrics?: any;
  onEdit: (competitor: CompetitorHub) => void;
  onDelete: (id: string) => void;
  onViewBattlecard: (competitor: CompetitorHub) => void;
}

export function EnhancedCompetitorCard({ 
  competitor, 
  metrics, 
  onEdit, 
  onDelete, 
  onViewBattlecard 
}: EnhancedCompetitorCardProps) {
  
  const getThreatColor = (score?: number) => {
    if (!score) return 'text-muted-foreground';
    if (score >= 8) return 'text-destructive';
    if (score >= 6) return 'text-warning';
    return 'text-success';
  };

  const getQuadrantBadgeColor = (placement?: string) => {
    switch (placement) {
      case 'Leader': return 'bg-[#52c49d] text-[#F8F8FF]';
      case 'Visionary': return 'bg-[#594CE8] text-[#F8F8FF]';
      case 'Challenger': return 'bg-[#F5F3FF] text-[#594CE8]';
      case 'Niche': return 'bg-[#F5F3FF] text-[#323052]';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const metricLabels = {
    market_penetration: 'Market Penetration',
    functional_breadth: 'Functional Breadth',
    csat: 'Customer Satisfaction',
    ability_to_execute: 'Execution Ability',
    innovation_pace: 'Innovation Pace',
    brand: 'Brand Strength'
  };

  return (
    <Card className="h-full hover:shadow-card transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            {competitor.logo_url && (
              <img 
                src={competitor.logo_url} 
                alt={`${competitor.name} logo`}
                className="w-8 h-8 rounded object-cover"
              />
            )}
            <div>
              <CardTitle className="text-lg">{competitor.name}</CardTitle>
              <div className="flex items-center gap-2 mt-1">
                <Badge 
                  variant="outline" 
                  className={`text-xs ${getQuadrantBadgeColor(competitor.quadrant_placement)}`}
                >
                  {competitor.quadrant_placement || 'Unranked'}
                </Badge>
                {competitor.relevance_rank && (
                  <Badge variant="secondary" className="text-xs">
                    Rank #{competitor.relevance_rank}
                  </Badge>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => onEdit(competitor)}>
              <Edit className="h-4 w-4" />
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Competitor</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to delete "{competitor.name}"? This action cannot be undone and will be logged in the Updates tab.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => onDelete(competitor.id)}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Threat Score */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium flex items-center gap-1">
            <AlertTriangle className="h-4 w-4" />
            Threat Score
          </span>
          <span className={`text-lg font-bold ${getThreatColor(competitor.threat_score)}`}>
            {competitor.threat_score ? `${competitor.threat_score}/10` : 'N/A'}
          </span>
        </div>

        {/* Description */}
        {competitor.blurb && (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {competitor.blurb}
          </p>
        )}

        {/* Relevance Rationale */}
        {competitor.relevance_rationale && (
          <div className="bg-muted/50 p-3 rounded-ds-8">
            <h4 className="text-xs font-medium text-muted-foreground mb-1">Why Relevant</h4>
            <p className="text-sm">{competitor.relevance_rationale}</p>
          </div>
        )}

        {/* Metrics Progress Bars */}
        {metrics && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium">Performance Metrics</h4>
            {Object.entries(metricLabels).map(([key, label]) => {
              const value = metrics[key] || 0;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{label}</span>
                    <span className="text-muted-foreground">{value}/10</span>
                  </div>
                  <Progress value={value * 10} className="h-2" />
                </div>
              );
            })}
          </div>
        )}

        {/* Tags */}
        {competitor.tags && competitor.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {competitor.tags.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="outline" className="text-xs">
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

        {/* Recent Developments */}
        {competitor.recent_developments && competitor.recent_developments.length > 0 && (
          <div>
            <h4 className="text-sm font-medium mb-2 flex items-center gap-1">
              <VeeTrendingUp className="h-4 w-4" />
              Recent Activity
            </h4>
            <div className="space-y-1">
              {competitor.recent_developments.slice(0, 2).map((dev: any, idx: number) => (
                <div key={idx} className="text-xs text-muted-foreground">
                  • {dev.title || dev}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <Button 
            variant="outline" 
            size="sm" 
            className="flex-1"
            onClick={() => onViewBattlecard(competitor)}
          >
            <Trophy className="h-4 w-4 mr-1" />
            Battlecard
          </Button>
          {competitor.website && (
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => window.open(competitor.website, '_blank')}
            >
              <Globe className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
