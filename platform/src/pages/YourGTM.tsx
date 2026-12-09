import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Calendar, User, Target, Plus, Edit, MapPin } from "@/components/icons/ds";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import SEO from "@/components/SEO"
import { usePageHeader } from "@/components/ui/page-header"

export default function YourGTM() {
  usePageHeader("Your GTM Roadmap", "Strategic go-to-market execution timeline and milestones.");
  
  const roadmapItems = [
    {
      quarter: "Q1 2024",
      title: "Product-Led Growth",
      status: "completed",
      progress: 100,
      owner: "Sarah Chen",
      activities: ["Free trial optimization", "In-app onboarding", "Usage analytics"],
      metrics: ["30% trial-to-paid conversion", "40% user activation"],
      completion: "Achieved 32% trial conversion (target: 30%)"
    },
    {
      quarter: "Q2 2024", 
      title: "Enterprise Sales Motion",
      status: "in-progress",
      progress: 65,
      owner: "Mike Rodriguez",
      activities: ["Enterprise pricing tiers", "Sales enablement", "Customer success"],
      metrics: ["$2M ARR target", "15 enterprise deals"],
      completion: "On track - $1.3M ARR, 10 deals closed"
    },
    {
      quarter: "Q3 2024",
      title: "Partner Channel Development", 
      status: "planned",
      progress: 15,
      owner: "Alex Kim",
      activities: ["Partner program launch", "Integration marketplace", "Co-marketing"],
      metrics: ["20% revenue from partners", "50 active partners"],
      completion: "Program design phase"
    },
    {
      quarter: "Q4 2024",
      title: "International Expansion",
      status: "planned", 
      progress: 0,
      owner: "Emma Thompson",
      activities: ["EU market entry", "Localization", "Regional partnerships"],
      metrics: ["$500K international ARR", "GDPR compliance"],
      completion: "Market research in progress"
    }
  ]

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-[#52c49d]'
      case 'in-progress': return 'bg-primary'
      case 'planned': return 'bg-muted'
      default: return 'bg-muted'
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed': return <Badge className="bg-[#52c49d]">Completed</Badge>
      case 'in-progress': return <Badge>In Progress</Badge>
      case 'planned': return <Badge variant="secondary">Planned</Badge>
      default: return <Badge variant="outline">Draft</Badge>
    }
  }

  return (
    <div className="space-y-6">
      <SEO title="Your GTM Roadmap" description="Strategic go-to-market execution timeline and milestones." />
      
      <div className="flex justify-end mb-6">
        <div className="flex gap-2">
          <Button variant="outline">
            <Calendar className="w-4 h-4 mr-2" />
            View Calendar
          </Button>
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Add Milestone
          </Button>
        </div>
      </div>

      {/* Progress Overview */}
      <div className="grid md:grid-cols-4 gap-4">
        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Overall Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">45%</div>
            <Progress value={45} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-1">2024 GTM Plan</p>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Motions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">2</div>
            <p className="text-xs text-muted-foreground mt-1">Currently executing</p>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Revenue Impact</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">$1.8M</div>
            <p className="text-xs text-muted-foreground mt-1">YTD contribution</p>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Next Milestone</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">18</div>
            <p className="text-xs text-muted-foreground mt-1">Days to Q3 launch</p>
          </CardContent>
        </Card>
      </div>

      {/* GTM Roadmap Timeline */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <MapPin className="w-5 h-5 text-primary" />
          2024 GTM Execution Plan
        </h2>
        
        <div className="space-y-6">
          {roadmapItems.map((item, index) => (
            <Card key={index} className="bg-card/50 backdrop-blur-sm border-border/50">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex flex-col items-center">
                      <div className={`w-4 h-4 rounded-full ${getStatusColor(item.status)}`} />
                      {index < roadmapItems.length - 1 && (
                        <div className="w-0.5 h-16 bg-border/50 mt-2" />
                      )}
                    </div>
                    <div>
                      <CardTitle className="flex items-center gap-3">
                        {item.title}
                        {getStatusBadge(item.status)}
                      </CardTitle>
                      <CardDescription>
                        {item.quarter} • Owner: {item.owner}
                      </CardDescription>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" className="border-border/50">
                    <Edit className="w-3 h-3 mr-1" />
                    Edit
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid lg:grid-cols-3 gap-6">
                  {/* Progress */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <VeeTrendingUp className="w-4 h-4 text-primary" />
                      <h4 className="font-semibold text-sm">Progress</h4>
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span>Completion</span>
                        <span className="text-primary">{item.progress}%</span>
                      </div>
                      <Progress value={item.progress} className="h-2" />
                      <p className="text-xs text-muted-foreground mt-2">
                        {item.completion}
                      </p>
                    </div>
                  </div>

                  {/* Key Activities */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 text-primary" />
                      <h4 className="font-semibold text-sm">Key Activities</h4>
                    </div>
                    <ul className="space-y-2">
                      {item.activities.map((activity, i) => (
                        <li key={i} className="text-sm flex items-start gap-2">
                          <span className="text-primary mt-1">•</span>
                          {activity}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Success Metrics */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <VeeTrendingUp className="w-4 h-4 text-primary" />
                      <h4 className="font-semibold text-sm">Success Metrics</h4>
                    </div>
                    <div className="space-y-2">
                      {item.metrics.map((metric, i) => (
                        <div key={i} className="p-2 bg-primary/10 rounded border border-primary/20">
                          <p className="text-sm font-medium text-primary">{metric}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Resource Allocation */}
      <Card className="bg-card/50 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5 text-primary" />
            Resource Allocation
          </CardTitle>
          <CardDescription>
            Team allocation across GTM motions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-accent/30 rounded-ds-8 border border-border/50">
              <div className="text-2xl font-bold text-primary">8</div>
              <p className="text-sm text-muted-foreground mt-1">Sales Team</p>
              <div className="mt-2">
                <Badge variant="secondary">Enterprise</Badge>
              </div>
            </div>
            <div className="text-center p-4 bg-accent/30 rounded-ds-8 border border-border/50">
              <div className="text-2xl font-bold text-primary">5</div>
              <p className="text-sm text-muted-foreground mt-1">Marketing Team</p>
              <div className="mt-2">
                <Badge variant="secondary">PLG + Enterprise</Badge>
              </div>
            </div>
            <div className="text-center p-4 bg-accent/30 rounded-ds-8 border border-border/50">
              <div className="text-2xl font-bold text-primary">3</div>
              <p className="text-sm text-muted-foreground mt-1">Partner Team</p>
              <div className="mt-2">
                <Badge variant="secondary">Channels</Badge>
              </div>
            </div>
            <div className="text-center p-4 bg-accent/30 rounded-ds-8 border border-border/50">
              <div className="text-2xl font-bold text-primary">2</div>
              <p className="text-sm text-muted-foreground mt-1">Intl Team</p>
              <div className="mt-2">
                <Badge variant="secondary">Expansion</Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}