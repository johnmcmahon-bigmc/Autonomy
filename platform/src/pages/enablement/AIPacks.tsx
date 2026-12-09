import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import EmptyState from "@/components/ui/empty-state";
import { Brain, MessageSquare, FileText, RefreshCw, Calendar, Target, Users, Play } from "@/components/icons/ds";
import { VeeShield, VeeTrendingUp } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

export default function AIPacks() {
  usePageHeader("AI Packs", "Autonomous battlecards, objection handling, and sales scripts generated from your GTM intelligence.");

  // Mock data - will be replaced with real data
  const aiPacks = [
    {
      id: "1",
      title: "Salesforce Competitive Battlecard",
      packType: "battlecard",
      description: "Complete competitive analysis and positioning against Salesforce CRM",
      personaTags: ["Sales Director", "VP Sales"],
      competitorTags: ["Salesforce"],
      lastRefreshed: "2024-01-15",
      performanceScore: 92,
      usageCount: 45,
      isAutoRefresh: true
    },
    {
      id: "2",
      title: "Security & Compliance Objection Handling",
      packType: "objection_handling", 
      description: "Comprehensive responses to security and compliance concerns",
      personaTags: ["CISO", "IT Director"],
      competitorTags: [],
      lastRefreshed: "2024-01-12",
      performanceScore: 88,
      usageCount: 32,
      isAutoRefresh: true
    },
    {
      id: "3",
      title: "Enterprise Demo Script - Technical",
      packType: "sales_script",
      description: "Technical demo flow for enterprise prospects",
      personaTags: ["Developer", "Architect"],
      competitorTags: [],
      lastRefreshed: "2024-01-10",
      performanceScore: 85,
      usageCount: 28,
      isAutoRefresh: false
    }
  ];

  const packTypeIcons = {
    battlecard: VeeShield,
    objection_handling: MessageSquare,
    sales_script: FileText,
    competitive_intel: Brain
  };

  const packTypeColors = {
    battlecard: "bg-[#c9201d]/10 text-[#c9201d] border-[#E1DBFF]",
    objection_handling: "bg-[#594CE8] text-[#F8F8FF]",
    sales_script: "bg-[#52c49d] text-[#F8F8FF]",
    competitive_intel: "bg-[#594CE8]/10 text-[#594CE8] border-[#E1DBFF]"
  };

  const packTypeLabels = {
    battlecard: "Battlecard",
    objection_handling: "Objection Handling",
    sales_script: "Sales Script", 
    competitive_intel: "Competitive Intel"
  };

  return (
    <div className="space-y-6">
      <SEO 
        title="AI Packs" 
        description="Autonomous battlecards, objection handling, and sales scripts generated from your GTM intelligence." 
      />

      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-[#52c49d] rounded-full animate-pulse" />
            <span className="text-sm text-muted-foreground">Auto-generation active</span>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh All
          </Button>
          <Button>
            <CustomBoltIcon className="h-4 w-4 mr-2" color="currentColor" />
            Generate Pack
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Packs
            </CardTitle>
            <Brain className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{aiPacks.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Usage
            </CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {aiPacks.reduce((sum, pack) => sum + pack.usageCount, 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg. Performance
            </CardTitle>
            <VeeTrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Math.round(aiPacks.reduce((sum, pack) => sum + pack.performanceScore, 0) / aiPacks.length)}%
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Auto-Refresh
            </CardTitle>
            <RefreshCw className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {aiPacks.filter(pack => pack.isAutoRefresh).length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Packs Grid */}
      {aiPacks.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {aiPacks.map((pack) => {
            const IconComponent = packTypeIcons[pack.packType as keyof typeof packTypeIcons] || Brain;
            return (
              <Card key={pack.id} className="group hover:shadow-card transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-ds-8">
                        <IconComponent className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-lg">{pack.title}</CardTitle>
                        <CardDescription className="text-sm">
                          {pack.description}
                        </CardDescription>
                      </div>
                    </div>
                    {pack.isAutoRefresh && (
                      <div className="flex items-center gap-1 text-xs text-[#52c49d]">
                        <RefreshCw className="h-3 w-3" />
                        Auto
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {/* Pack Type Badge */}
                    <div>
                      <Badge 
                        variant="outline" 
                        className={packTypeColors[pack.packType as keyof typeof packTypeColors]}
                      >
                        {packTypeLabels[pack.packType as keyof typeof packTypeLabels]}
                      </Badge>
                    </div>

                    {/* Persona Tags */}
                    {pack.personaTags.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Users className="h-3 w-3" />
                          Target Personas
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {pack.personaTags.map((tag) => (
                            <Badge key={tag} variant="secondary" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Competitor Tags */}
                    {pack.competitorTags.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <VeeShield className="h-3 w-3" />
                          Competitors
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {pack.competitorTags.map((tag) => (
                            <Badge key={tag} variant="outline" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Performance Metrics */}
                    <div className="flex justify-between items-center text-sm">
                      <div className="flex items-center gap-2">
                        <VeeTrendingUp className="h-3 w-3 text-[#52c49d]" />
                        <span className="text-muted-foreground">Performance:</span>
                        <span className="font-medium text-[#52c49d]">{pack.performanceScore}%</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Target className="h-3 w-3 text-[#0D4BA8]" />
                        <span className="text-muted-foreground">Used:</span>
                        <span className="font-medium">{pack.usageCount}x</span>
                      </div>
                    </div>

                    {/* Last Refreshed */}
                    <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-3">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Updated {pack.lastRefreshed}
                      </div>
                      {pack.isAutoRefresh && (
                        <div className="text-[#52c49d]">Auto-refresh enabled</div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 pt-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        <Play className="h-3 w-3 mr-1" />
                        View Pack
                      </Button>
                      <Button size="sm" className="flex-1">
                        <RefreshCw className="h-3 w-3 mr-1" />
                        Refresh
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Brain}
          title="No AI Packs Generated"
          description="Start creating autonomous enablement content powered by your GTM intelligence."
        >
          <Button>
            <CustomBoltIcon className="h-4 w-4 mr-2" color="currentColor" />
            Generate First Pack
          </Button>
        </EmptyState>
      )}
    </div>
  );
}