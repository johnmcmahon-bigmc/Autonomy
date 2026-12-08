import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FolderOpen, Brain, Users, BarChart3, Upload, Target } from "@/components/icons/ds";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { Link } from "react-router-dom";

export default function EnablementDashboard() {
  usePageHeader("Enablement Hub", "Autonomous GTM enablement that adapts, learns, and delivers just-in-time content to accelerate deals.");

  const stats = [
    { label: "Active Assets", value: "247", change: "+12%", icon: FolderOpen },
    { label: "AI Packs Generated", value: "18", change: "+5", icon: Brain },
    { label: "Active Buyer Rooms", value: "6", change: "+2", icon: Users },
    { label: "Engagement Score", value: "87%", change: "+3%", icon: VeeTrendingUp },
  ];

  const quickActions = [
    {
      title: "Upload Assets",
      description: "Add new content to your enablement library",
      icon: Upload,
      action: "Upload Content",
      href: "/enablement/content-library"
    },
    {
      title: "Generate AI Pack",
      description: "Create battlecards, scripts & objection handling",
      icon: CustomBoltIcon,
      action: "Generate Pack",
      href: "/enablement/ai-packs"
    },
    {
      title: "Create Buyer Room",
      description: "Set up a new deal microsite for prospects",
      icon: Target,
      action: "New Room",
      href: "/enablement/buyer-rooms"
    }
  ];

  return (
    <div className="space-y-6">
      <SEO 
        title="Enablement Hub" 
        description="Autonomous GTM enablement that adapts, learns, and delivers just-in-time content to accelerate deals." 
      />
      
      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.label}
              </CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground">
                {stat.change} from last month
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {quickActions.map((action, index) => (
          <Card key={index} className="group hover:shadow-card transition-shadow cursor-pointer">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-ds-8 group-hover:bg-primary/20 transition-colors">
                  <action.icon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-lg">{action.title}</CardTitle>
                  <CardDescription>{action.description}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Button asChild className="w-full">
                <Link to={action.href}>{action.action}</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Activity & Key Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 bg-[#52c49d] rounded-full" />
                  <div>
                    <p className="text-sm font-medium">New battlecard generated</p>
                    <p className="text-xs text-muted-foreground">Competitor Analysis - Salesforce</p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">2h ago</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 bg-[#0D4BA8] rounded-full" />
                  <div>
                    <p className="text-sm font-medium">Buyer room created</p>
                    <p className="text-xs text-muted-foreground">Acme Corp - Enterprise Deal</p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">4h ago</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 bg-[#594CE8] rounded-full" />
                  <div>
                    <p className="text-sm font-medium">Asset uploaded</p>
                    <p className="text-xs text-muted-foreground">Q4 Product Roadmap.pdf</p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">1d ago</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Enablement Sections</CardTitle>
            <CardDescription>Access your enablement tools</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" asChild className="h-20 flex-col">
                <Link to="/enablement/content-library">
                  <FolderOpen className="h-6 w-6 mb-2" />
                  Content Library
                </Link>
              </Button>
              <Button variant="outline" asChild className="h-20 flex-col">
                <Link to="/enablement/ai-packs">
                  <Brain className="h-6 w-6 mb-2" />
                  AI Packs
                </Link>
              </Button>
              <Button variant="outline" asChild className="h-20 flex-col">
                <Link to="/enablement/buyer-rooms">
                  <Users className="h-6 w-6 mb-2" />
                  Buyer Rooms
                </Link>
              </Button>
              <Button variant="outline" asChild className="h-20 flex-col">
                <Link to="/enablement/insights">
                  <BarChart3 className="h-6 w-6 mb-2" />
                  Insights
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}