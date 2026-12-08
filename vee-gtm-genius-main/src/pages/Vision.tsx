import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ChartContainer, ChartConfig, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Area, AreaChart } from "recharts"
import { Plus, Search, Filter, Target, Calendar } from "@/components/icons/ds";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import SEO from "@/components/SEO"
import { usePageHeader } from "@/components/ui/page-header"

export default function Vision() {
  usePageHeader("Vision", "Track your mission progress and strategic objectives.");
  // Chart data for progress overview
  const chartData = [
    { date: "Nov 5", progress: 12, target: 18 },
    { date: "Nov 7", progress: 18, target: 22 },
    { date: "Nov 9", progress: 25, target: 28 },
    { date: "Nov 11", progress: 32, target: 35 },
    { date: "Nov 13", progress: 38, target: 42 },
    { date: "Nov 15", progress: 45, target: 48 },
    { date: "Nov 17", progress: 49, target: 52 },
  ]

  const chartConfig: ChartConfig = {
    progress: {
      label: "Actual Progress",
      color: "hsl(var(--primary))",
    },
    target: {
      label: "Target Progress", 
      color: "hsl(var(--muted-foreground))",
    },
  }

  const missions = [
    {
      id: 1,
      title: "Increase in market share by 15%",
      status: "off_track",
      progress: 20,
      completionDate: "28.08",
      metrics: {
        current: "20%",
        target: "15%"
      }
    },
    {
      id: 2,
      title: "Increase in market share by 15%",
      status: "active",
      progress: 50,
      completionDate: "28.08",
      metrics: {
        current: "50%",
        target: "15%"
      }
    },
    {
      id: 3,
      title: "Increase in market share by 15%",
      status: "active",
      progress: 67,
      completionDate: "28.08",
      metrics: {
        current: "67%",
        target: "15%"
      }
    },
    {
      id: 4,
      title: "Increase in market share by 15%",
      status: "active",
      progress: 88,
      completionDate: "28.08",
      metrics: {
        current: "88%",
        target: "15%"
      }
    }
  ]

  const objectives = [
    {
      id: 1,
      type: "Company Objective",
      title: "Unified Value Execution Education",
      owner: "Eleanor P",
      completion: 52,
      keyMetrics: [
        { name: "Achieve 500+ scale up sign-ups", progress: 30 },
        { name: "Secure £1.2M ARR in 12 months", progress: 18 }
      ],
      completionDate: "Q4 2025",
      inProcess: true
    },
    {
      id: 2,
      type: "Sales Objective",
      title: "Increase Pipeline Efficiency",
      owner: "Savannah Nguyen",
      completion: 45,
      keyMetrics: [
        { name: "Improve close rate on ICP deals by 18%", progress: 50 },
        { name: "Secure £1.2M ARR in 12 months", progress: 18 }
      ],
      completionDate: "Q2 2026",
      inProcess: true
    },
    {
      id: 3,
      type: "Product Objective",
      title: "Expand TAM with Sales Tech Integration",
      owner: "Dianne Russell",
      completion: 25,
      keyMetrics: [
        { name: "Integrate with Salesforce, PipeDrive, Going Clay", progress: 40 },
        { name: "Secure £1.2M ARR in 12 months", progress: 18 }
      ],
      completionDate: "Q4 2025",
      inProcess: true
    },
    {
      id: 4,
      type: "Company Objective", 
      title: "Build Multi-Channel Growth Strategy",
      owner: "Arlene McCoy",
      completion: 50,
      keyMetrics: [
        { name: "Achieve 500+ scale up sign-ups", progress: 30 },
        { name: "Secure £1.2M ARR in 12 months", progress: 18 }
      ],
      completionDate: "Q4 2025",
      inProcess: true
    }
  ]

  const getStatusColor = (status: string) => {
    switch (status) {
      case "off_track":
        return "destructive"
      case "active":
        return "default"
      case "completed":
        return "secondary"
      default:
        return "default"
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case "off_track":
        return "Off Track"
      case "active":
        return "Active"
      case "completed":
        return "Completed"
      default:
        return status
    }
  }

  return (
    <div className="space-y-6">
      {/* SEO */}
      <SEO title="Vision" description="Track your mission progress and strategic objectives." />
      
      {/* Action buttons */}
      <div className="flex justify-end">
        <div className="flex gap-2">
          <Select>
            <SelectTrigger className="w-[120px]">
              <SelectValue placeholder="Filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
          <Select>
            <SelectTrigger className="w-[120px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="on-track">On Track</SelectItem>
              <SelectItem value="off-track">Off Track</SelectItem>
            </SelectContent>
          </Select>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add
          </Button>
        </div>
      </div>

      {/* Mission Progress Cards */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Measure your Mission</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {missions.map((mission) => (
            <Card key={mission.id} className={`${mission.status === 'off_track' ? 'border-destructive' : ''}`}>
              <CardContent className="p-4">
                <div className="flex justify-between items-start mb-3">
                  <Badge variant={getStatusColor(mission.status) as any} className="text-xs">
                    {getStatusText(mission.status)}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{mission.metrics.current}</span>
                </div>
                
                <h3 className="font-semibold text-sm mb-3">{mission.title}</h3>
                
                <div className="space-y-2">
                  <Progress value={mission.progress} className="h-2" />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Completion date: {mission.completionDate}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Progress Chart */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Progress Overview</CardTitle>
              <CardDescription>49% completion rate</CardDescription>
            </div>
            <div className="flex gap-6 text-sm">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary">49%</div>
                <div className="text-muted-foreground">done</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">46 / 122</div>
                <div className="text-muted-foreground">effort</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">7</div>
                <div className="text-muted-foreground">days left</div>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <ChartContainer config={chartConfig} className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="progressGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.1}/>
                  </linearGradient>
                </defs>
                <XAxis 
                  dataKey="date" 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis 
                  domain={[0, 60]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area
                  type="monotone"
                  dataKey="progress"
                  stroke="hsl(var(--primary))"
                  strokeWidth={3}
                  fill="url(#progressGradient)"
                />
                <Line
                  type="monotone"
                  dataKey="target"
                  stroke="hsl(var(--muted-foreground))"
                  strokeWidth={2}
                  strokeDasharray="8 8"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartContainer>
          <p className="text-sm text-muted-foreground mt-4">Requires attention (60%)</p>
        </CardContent>
      </Card>

      {/* Mission Control */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Mission control</h2>
          <div className="flex gap-2">
            <Select>
              <SelectTrigger className="w-[120px]">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="company">Company</SelectItem>
                <SelectItem value="sales">Sales</SelectItem>
                <SelectItem value="product">Product</SelectItem>
              </SelectContent>
            </Select>
            <Select>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Initiatives" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Initiatives</SelectItem>
                <SelectItem value="gtm">GTM Motions</SelectItem>
                <SelectItem value="launches">Launches</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-4">
          {objectives.map((objective) => (
            <Card key={objective.id}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                      <Target className="h-4 w-4 text-primary-foreground" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-xs">{objective.type}</Badge>
                        {objective.inProcess && <Badge variant="secondary" className="text-xs">In process</Badge>}
                      </div>
                      <h3 className="font-semibold">{objective.title}</h3>
                      <p className="text-sm text-muted-foreground">Owner: {objective.owner}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold">{objective.completion}%</div>
                    <div className="text-xs text-muted-foreground">Completed</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <h4 className="text-sm font-medium mb-2">🎯 Key metrics:</h4>
                    <div className="space-y-2">
                      {objective.keyMetrics.map((metric, index) => (
                        <div key={index} className="text-sm">
                          <div className="flex justify-between mb-1">
                            <span>{metric.name}</span>
                            <span>{metric.progress}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <p>Completion date: {objective.completionDate}</p>
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <Progress value={objective.completion} className="flex-1 mr-4" />
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm">Update status</Button>
                    <Button variant="outline" size="sm">Edit</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Add Button */}
      <div className="flex justify-center">
        <Button variant="outline" className="w-full max-w-md">
          On Track
        </Button>
      </div>
    </div>
  )
}