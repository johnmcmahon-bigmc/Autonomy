
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CompetitorChange } from "@/hooks/useCompetitorHub";
import { TrendingDown, Minus, Clock, ExternalLink } from "@/components/icons/ds";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';

interface CompetitorUpdatesLogProps {
  changes: CompetitorChange[];
  competitors: any[];
}

export function CompetitorUpdatesLog({ changes, competitors }: CompetitorUpdatesLogProps) {
  const getImpactIcon = (impact: string) => {
    switch (impact) {
      case 'increase': return <VeeTrendingUp className="h-4 w-4 text-[#52c49d]" />;
      case 'decrease': return <TrendingDown className="h-4 w-4 text-[#c9201d]" />;
      default: return <Minus className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getChangeTypeBadge = (type: string) => {
    const colors = {
      funding: 'bg-[#52c49d] text-[#F8F8FF]',
      launch: 'bg-[#594CE8] text-[#F8F8FF]',
      pricing_change: 'bg-[#F5F3FF] text-[#594CE8]',
      gtm_shift: 'bg-[#F5F3FF] text-[#594CE8]',
      messaging_shift: 'bg-[#F5F3FF] text-[#594CE8]',
      acquisition: 'bg-[#F5F3FF] text-[#c9201d]',
      other: 'bg-[#F5F3FF] text-[#323052]'
    };
    
    return colors[type as keyof typeof colors] || colors.other;
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInHours < 48) return '1 day ago';
    return `${Math.floor(diffInHours / 24)} days ago`;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Recent Competitor Updates
        </CardTitle>
      </CardHeader>
      <CardContent>
        {changes.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No recent updates detected</p>
            <p className="text-sm">New changes will appear here as they're discovered</p>
          </div>
        ) : (
          <div className="space-y-4">
            {changes.map((change) => {
              const competitor = competitors.find(c => c.id === change.competitor_id);
              const impacts = change.impacts as any || {};
              
              return (
                <div key={change.id} className="border rounded-ds-8 p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div>
                        <h4 className="font-medium">{competitor?.name || 'Unknown Competitor'}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge 
                            variant="outline" 
                            className={`text-xs ${getChangeTypeBadge(change.change_type)}`}
                          >
                            {change.change_type.replace('_', ' ').toUpperCase()}
                          </Badge>
                          {change.confidence && (
                            <Badge variant="secondary" className="text-xs">
                              {Math.round(change.confidence * 100)}% confidence
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <div className="text-sm text-muted-foreground">
                        {formatTimeAgo(change.detected_at)}
                      </div>
                      {change.source && (
                        <a 
                          href={change.source} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-xs text-[#0D4BA8] hover:text-[#0D4BA8] flex items-center gap-1 mt-1"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Source
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Change Summary */}
                  {change.summary && (
                    <p className="text-sm text-muted-foreground">{change.summary}</p>
                  )}

                  {/* Impact Summary */}
                  {impacts && Object.keys(impacts).length > 0 && (
                    <div className="bg-muted/30 rounded-ds-8 p-3 space-y-2">
                      <h5 className="text-xs font-medium text-muted-foreground">IMPACT ANALYSIS</h5>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        {impacts.threat_score && (
                          <div className="flex items-center gap-2">
                            {getImpactIcon(impacts.threat_score)}
                            <span>Threat Score</span>
                            {impacts.new_threat_score && (
                              <Badge variant="outline" className="text-xs">
                                {impacts.new_threat_score}/10
                              </Badge>
                            )}
                          </div>
                        )}
                        {impacts.quadrant && impacts.quadrant !== 'no_change' && (
                          <div className="flex items-center gap-2">
                            <VeeTrendingUp className="h-4 w-4 text-[#0D4BA8]" />
                            <span>Quadrant</span>
                            <Badge variant="outline" className="text-xs">
                              {impacts.quadrant}
                            </Badge>
                          </div>
                        )}
                        {impacts.reason && (
                          <div className="col-span-2 text-xs text-muted-foreground">
                            <strong>Reason:</strong> {impacts.reason}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
