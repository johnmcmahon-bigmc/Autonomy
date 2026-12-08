import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BarChart3, TrendingDown, Users, Eye, Download, Target, Clock, DollarSign, Award, AlertTriangle } from "@/components/icons/ds";
import { VeeCircleCheck, VeeTrendingUp } from '@/components/icons/VeeIcons';

export default function EnablementInsights() {
  usePageHeader("Enablement Insights", "Performance analytics and ROI tracking for your enablement activities.");

  // Mock data - will be replaced with real data
  const insights = {
    contentPerformance: [
      {
        name: "Enterprise Security Whitepaper",
        views: 245,
        downloads: 67,
        conversionRate: 27.3,
        dealInfluence: 8,
        revenue: 450000
      },
      {
        name: "Product Demo Video",
        views: 198,
        downloads: 45,
        conversionRate: 22.7,
        dealInfluence: 6,
        revenue: 280000
      },
      {
        name: "ROI Calculator",
        views: 156,
        downloads: 89,
        conversionRate: 57.1,
        dealInfluence: 12,
        revenue: 680000
      }
    ],
    buyerEngagement: [
      {
        company: "Acme Corp",
        roomName: "Enterprise Deal",
        engagementScore: 87,
        timeSpent: "2h 34m",
        tasksCompleted: 4,
        totalTasks: 5,
        dealValue: 150000,
        status: "negotiation"
      },
      {
        company: "TechStart Inc", 
        roomName: "Security Review",
        engagementScore: 92,
        timeSpent: "3h 12m",
        tasksCompleted: 4,
        totalTasks: 4,
        dealValue: 75000,
        status: "closed_won"
      }
    ],
    aiPackPerformance: [
      {
        name: "Salesforce Battlecard",
        type: "battlecard",
        usage: 45,
        winRate: 73,
        avgDealSize: 125000,
        lastUpdated: "2024-01-18"
      },
      {
        name: "Security Objections",
        type: "objection_handling", 
        usage: 32,
        winRate: 68,
        avgDealSize: 98000,
        lastUpdated: "2024-01-17"
      }
    ]
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { color: string; label: string }> = {
      negotiation: { color: "bg-[#594CE8]/10 text-[#594CE8] border-[#E1DBFF]", label: "Negotiation" },
      closed_won: { color: "bg-[#52c49d] text-[#F8F8FF]", label: "Closed Won" },
      closed_lost: { color: "bg-[#c9201d]/10 text-[#c9201d] border-[#E1DBFF]", label: "Closed Lost" }
    };
    
    const variant = variants[status] || variants.negotiation;
    return (
      <Badge variant="outline" className={variant.color}>
        {variant.label}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <SEO 
        title="Enablement Insights" 
        description="Performance analytics and ROI tracking for your enablement activities." 
      />

      {/* Key Metrics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Content Views
            </CardTitle>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {insights.contentPerformance.reduce((sum, item) => sum + item.views, 0).toLocaleString()}
            </div>
            <div className="flex items-center text-xs text-[#52c49d] mt-1">
              <VeeTrendingUp className="h-3 w-3 mr-1" />
              +23% from last month
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Download Rate
            </CardTitle>
            <Download className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">34.2%</div>
            <div className="flex items-center text-xs text-[#52c49d] mt-1">
              <VeeTrendingUp className="h-3 w-3 mr-1" />
              +5.2% from last month
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Influenced Revenue
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${insights.contentPerformance.reduce((sum, item) => sum + item.revenue, 0).toLocaleString()}
            </div>
            <div className="flex items-center text-xs text-[#52c49d] mt-1">
              <VeeTrendingUp className="h-3 w-3 mr-1" />
              +18% from last month
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg. Engagement
            </CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Math.round(insights.buyerEngagement.reduce((sum, item) => sum + item.engagementScore, 0) / insights.buyerEngagement.length)}%
            </div>
            <div className="flex items-center text-xs text-[#c9201d] mt-1">
              <TrendingDown className="h-3 w-3 mr-1" />
              -2% from last month
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Content Performance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Top Performing Content
          </CardTitle>
          <CardDescription>
            Content assets ranked by deal influence and conversion rates
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {insights.contentPerformance.map((item, index) => (
              <div key={index} className="flex items-center justify-between p-4 border rounded-ds-8">
                <div className="flex-1">
                  <div className="font-medium">{item.name}</div>
                  <div className="text-sm text-muted-foreground mt-1">
                    {item.views} views • {item.downloads} downloads • {item.dealInfluence} deals influenced
                  </div>
                </div>
                <div className="flex items-center gap-6 text-sm">
                  <div className="text-center">
                    <div className="font-semibold">{item.conversionRate}%</div>
                    <div className="text-xs text-muted-foreground">Conversion</div>
                  </div>
                  <div className="text-center">
                    <div className="font-semibold">${item.revenue.toLocaleString()}</div>
                    <div className="text-xs text-muted-foreground">Influenced</div>
                  </div>
                  <div className="flex items-center">
                    {item.conversionRate > 30 ? (
                      <Award className="h-4 w-4 text-[#52c49d]" />
                    ) : item.conversionRate > 20 ? (
                      <VeeCircleCheck className="h-4 w-4 text-[#0D4BA8]" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-[#594CE8]" />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Buyer Room Engagement & AI Pack Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Buyer Room Engagement */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Buyer Room Engagement
            </CardTitle>
            <CardDescription>
              Performance metrics for active buyer rooms
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {insights.buyerEngagement.map((room, index) => (
                <div key={index} className="p-4 border rounded-ds-8">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className="font-medium">{room.company}</div>
                      <div className="text-sm text-muted-foreground">{room.roomName}</div>
                    </div>
                    {getStatusBadge(room.status)}
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-center text-sm">
                    <div>
                      <div className="font-semibold text-lg">{room.engagementScore}%</div>
                      <div className="text-xs text-muted-foreground">Engagement</div>
                    </div>
                    <div>
                      <div className="font-semibold text-lg">{room.timeSpent}</div>
                      <div className="text-xs text-muted-foreground">Time Spent</div>
                    </div>
                    <div>
                      <div className="font-semibold text-lg">{room.tasksCompleted}/{room.totalTasks}</div>
                      <div className="text-xs text-muted-foreground">Tasks Done</div>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Deal Value</span>
                    <span className="font-semibold">${room.dealValue.toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* AI Pack Performance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5" />
              AI Pack Performance
            </CardTitle>
            <CardDescription>
              Usage and success metrics for AI-generated content
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {insights.aiPackPerformance.map((pack, index) => (
                <div key={index} className="p-4 border rounded-ds-8">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className="font-medium">{pack.name}</div>
                      <Badge variant="outline" className="text-xs mt-1">
                        {pack.type.replace('_', ' ')}
                      </Badge>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium">{pack.usage} uses</div>
                      <div className="text-xs text-muted-foreground">This month</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-center">
                    <div>
                      <div className="font-semibold text-lg text-[#52c49d]">{pack.winRate}%</div>
                      <div className="text-xs text-muted-foreground">Win Rate</div>
                    </div>
                    <div>
                      <div className="font-semibold text-lg">${pack.avgDealSize.toLocaleString()}</div>
                      <div className="text-xs text-muted-foreground">Avg Deal Size</div>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Updated {pack.lastUpdated}
                    </div>
                    <Button variant="ghost" size="sm">
                      View Details
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}