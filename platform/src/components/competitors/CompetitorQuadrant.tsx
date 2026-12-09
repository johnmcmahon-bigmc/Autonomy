
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CompetitorHub } from "@/hooks/useCompetitorHub";

interface CompetitorQuadrantProps {
  competitors: CompetitorHub[];
}

export function CompetitorQuadrant({ competitors }: CompetitorQuadrantProps) {
  const quadrantSize = 400;
  const margin = 40;
  
  const getQuadrantColor = (placement: string) => {
    switch (placement) {
      case 'Leader': return 'bg-[#52c49d]';
      case 'Visionary': return 'bg-[#0D4BA8]';
      case 'Challenger': return 'bg-[#594CE8]';
      case 'Niche': return 'bg-[#676597]';
      default: return 'bg-muted';
    }
  };

  const getQuadrantLabel = (x: number, y: number) => {
    if (x >= 50 && y >= 50) return 'Leaders';
    if (x < 50 && y >= 50) return 'Visionaries';
    if (x >= 50 && y < 50) return 'Challengers';
    return 'Niche Players';
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Competitive Quadrant</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="relative" style={{ width: quadrantSize + margin * 2, height: quadrantSize + margin * 2 }}>
          {/* Background grid */}
          <svg 
            width={quadrantSize + margin * 2} 
            height={quadrantSize + margin * 2}
            className="absolute inset-0"
          >
            {/* Grid lines */}
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="hsl(var(--muted))" strokeWidth="1" opacity="0.3"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
            
            {/* Quadrant dividers */}
            <line 
              x1={margin + quadrantSize / 2} 
              y1={margin} 
              x2={margin + quadrantSize / 2} 
              y2={margin + quadrantSize} 
              stroke="hsl(var(--border))" 
              strokeWidth="2" 
            />
            <line 
              x1={margin} 
              y1={margin + quadrantSize / 2} 
              x2={margin + quadrantSize} 
              y2={margin + quadrantSize / 2} 
              stroke="hsl(var(--border))" 
              strokeWidth="2" 
            />
            
            {/* Axis labels */}
            <text 
              x={margin + quadrantSize / 2} 
              y={margin + quadrantSize + 20} 
              textAnchor="middle" 
              className="text-sm fill-muted-foreground"
            >
              Ability to Execute →
            </text>
            <text 
              x={20} 
              y={margin + quadrantSize / 2} 
              textAnchor="middle" 
              className="text-sm fill-muted-foreground"
              transform={`rotate(-90, 20, ${margin + quadrantSize / 2})`}
            >
              Vision →
            </text>
          </svg>

          {/* Quadrant labels */}
          <div className="absolute top-2 left-1/2 transform -translate-x-1/2 text-xs font-medium text-muted-foreground">
            Visionaries
          </div>
          <div className="absolute top-2 right-2 text-xs font-medium text-muted-foreground">
            Leaders
          </div>
          <div className="absolute bottom-2 left-2 text-xs font-medium text-muted-foreground">
            Niche Players
          </div>
          <div className="absolute bottom-2 right-2 text-xs font-medium text-muted-foreground">
            Challengers
          </div>

          {/* Competitor dots - now supports 0-100 scale */}
          {competitors.map((competitor) => {
            if (!competitor.quadrant_execution || !competitor.quadrant_vision) return null;
            
            // Normalize to 0-100 scale if values are 0-10 (legacy)
            const executionScore = competitor.quadrant_execution <= 10 
              ? competitor.quadrant_execution * 10 
              : competitor.quadrant_execution;
            const visionScore = competitor.quadrant_vision <= 10 
              ? competitor.quadrant_vision * 10 
              : competitor.quadrant_vision;
            
            const x = margin + (executionScore / 100) * quadrantSize;
            const y = margin + quadrantSize - (visionScore / 100) * quadrantSize;
            
            return (
              <div
                key={competitor.id}
                className="absolute transform -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
                style={{ left: x, top: y }}
              >
                <div className={`w-4 h-4 rounded-full ${getQuadrantColor(competitor.quadrant_placement || '')} opacity-80 hover:opacity-100 transition-opacity`} />
                <div className="absolute top-6 left-1/2 transform -translate-x-1/2 bg-popover text-popover-foreground text-xs px-2 py-1 rounded border border-border opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10 shadow-card">
                  <div className="font-medium">{competitor.name}</div>
                  <div className="text-muted-foreground">
                    Execution: {Math.round(executionScore)}/100<br/>
                    Vision: {Math.round(visionScore)}/100<br/>
                    Threat: {competitor.threat_score}/10
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-6 flex flex-wrap gap-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#52c49d]" />
            <span className="text-sm">Leaders</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#0D4BA8]" />
            <span className="text-sm">Visionaries</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#594CE8]" />
            <span className="text-sm">Challengers</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#676597]" />
            <span className="text-sm">Niche Players</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
