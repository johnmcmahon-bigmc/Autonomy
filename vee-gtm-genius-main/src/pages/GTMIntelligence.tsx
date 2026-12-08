import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BarChart3, Users, Target, Plus, ExternalLink, RefreshCw } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { getFaviconUrl, getWebsiteLogo, getPlaceholderImage } from "@/lib/imageUtils"
import { ArticleImage } from "@/components/ArticleImage"
import SEO from "@/components/SEO"
import { PageHeader } from "@/components/ui/page-header"
import { GradientHero, HeroBadge, type HeroBadgeTone } from "@/components/ui/gradient-hero"
import { InlineAgentAction } from "@/components/strategy/InlineAgentAction"

export default function GTMIntelligence() {
  const [activeCompetitor, setActiveCompetitor] = useState("highspot")
  const [trendingArticles, setTrendingArticles] = useState<any[]>([])
  const [loadingArticles, setLoadingArticles] = useState(false)
  const [productId, setProductId] = useState<string | null>(null)
  const { user } = useAuth()
  const { toast } = useToast()

  const competitors = [
    {
      id: "highspot",
      name: "Highspot",
      logo: "🏢",
      threatScore: 6.8,
      category: "Sales Enablement",
      tags: ["Enterprise", "Incumbent"],
      metrics: {
        marketPenetration: 7.5,
        functionalBreadth: 6.2,
        csat: 8.0,
        abilityToExecute: 9.1,
        innovationPace: 5.8,
        brandStrength: 8.8
      }
    },
    {
      id: "donna",
      name: "Donna",
      logo: "👥",
      threatScore: 6.6,
      category: "Sales Agent",
      tags: ["Enterprise", "Incumbent"],
      metrics: {
        marketPenetration: 2.5,
        functionalBreadth: 6.2,
        csat: 7.0,
        abilityToExecute: 7.3,
        innovationPace: 8.8,
        brandStrength: 6.0
      }
    },
    {
      id: "heysam",
      name: "Hey Sam",
      logo: "👋",
      threatScore: 8.5,
      category: "Sales Agent",
      tags: ["Start Up", "AI Assistant"],
      metrics: {
        marketPenetration: 4.0,
        functionalBreadth: 6.7,
        csat: 8.9,
        abilityToExecute: 8.6,
        innovationPace: 9.0,
        brandStrength: 7.0
      }
    },
    {
      id: "seismic",
      name: "Seismic",
      logo: "📊",
      threatScore: 6.8,
      category: "Sales Enablement",
      tags: ["Enterprise", "Good automation"],
      metrics: {
        marketPenetration: 7.5,
        functionalBreadth: 6.2,
        csat: 8.0,
        abilityToExecute: 9.1,
        innovationPace: 5.8,
        brandStrength: 8.8
      }
    }
  ]

  const selectedCompetitor = competitors.find(c => c.id === activeCompetitor)

  useEffect(() => {
    loadProductId();
  }, [user]);

  useEffect(() => {
    if (productId) {
      loadTrendingArticles();
    }
  }, [productId]);

  const loadProductId = async () => {
    if (!user) return;

    try {
      // Get the first product for the user
      const { data: teamMembers } = await supabase
        .from('team_members')
        .select('team_id')
        .eq('user_id', user.id);

      if (!teamMembers || teamMembers.length === 0) return;

      const { data: portfolios } = await supabase
        .from('portfolios')
        .select('id')
        .eq('team_id', teamMembers[0].team_id);

      if (!portfolios || portfolios.length === 0) return;

      const { data: products } = await supabase
        .from('products')
        .select('id')
        .eq('portfolio_id', portfolios[0].id);

      if (products && products.length > 0) {
        setProductId(products[0].id);
      }
    } catch (error) {
      console.error('Error loading product ID:', error);
    }
  };

  const loadTrendingArticles = async () => {
    if (!productId) return;
    
    setLoadingArticles(true);
    
    try {
      console.log('Loading cached articles for product:', productId);
      
      // First, try to load cached articles from today or yesterday
      const { data: cachedArticles, error: cacheError } = await supabase
        .from('cached_articles')
        .select('*')
        .eq('product_id', productId)
        .gte('cache_date', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0]) // Last 24 hours
        .order('created_at', { ascending: false })
        .limit(15);

      if (!cacheError && cachedArticles && cachedArticles.length >= 8) {
        console.log(`Found ${cachedArticles.length} cached articles`);
        const formattedArticles = cachedArticles.map(article => ({
          title: article.title,
          url: article.url,
          imageUrl: article.image_url,
          image_url: article.image_url,
          summary: article.summary,
          source: article.source,
          category: 'Cached'
        }));
        
        // Ensure we have at least 12 articles, pad with sample articles if needed
        const sampleFallback = [
          {
            title: "The Future of HR Document Management in 2024",
            summary: "Exploring how AI and automation are transforming employee document workflows and compliance processes.",
            source: "HR Technology Today",
            category: "HR Tech",
            url: "#",
            image_url: null
          },
          {
            title: "Digital Transformation in Employee Onboarding",
            summary: "How modern organizations are streamlining employee document collection and processing.",
            source: "Workforce Management",
            category: "Digital Transformation",
            url: "#",
            image_url: null
          },
          {
            title: "Compliance Automation: The New Standard for HR",
            summary: "Automated compliance tracking and document management reducing HR administrative burden.",
            source: "Enterprise HR Solutions",
            category: "Compliance",
            url: "#",
            image_url: null
          },
          {
            title: "AI-Powered Employee Analytics: 2024 Trends",
            summary: "How artificial intelligence is reshaping workforce analytics and decision-making processes.",
            source: "Workforce Analytics Today",
            category: "AI & Analytics",
            url: "#",
            image_url: null
          },
          {
            title: "Remote Work Documentation Standards",
            summary: "Best practices for maintaining document security and accessibility in hybrid work environments.",
            source: "Remote Work Insights",
            category: "Remote Work",
            url: "#",
            image_url: null
          },
          {
            title: "Employee Data Privacy: New Regulations 2024",
            summary: "Understanding the latest privacy regulations affecting employee document management systems.",
            source: "Privacy & Compliance Review",
            category: "Privacy",
            url: "#",
            image_url: null
          }
        ];
        
        const finalArticles = formattedArticles.length >= 12 
          ? formattedArticles.slice(0, 15)
          : [...formattedArticles, ...sampleFallback.slice(0, 12 - formattedArticles.length)];
        
        setTrendingArticles(finalArticles);
        return;
      }

      console.log('No sufficient cached articles found, falling back to samples');

      {
        // Show sample articles (ensure at least 12)
        const sampleArticles = [
          {
            title: "5 key skills of a manager in the era of digital transformation",
            summary: "Essential leadership capabilities for modern digital business transformation.",
            source: "Management Today",
            category: "Management",
            url: "#"
          },
          {
            title: "How Data Analytics helps you make better decisions",
            summary: "Leveraging data-driven insights for strategic business decision making.",
            source: "Analytics Insight",
            category: "Analytics", 
            url: "#"
          },
          {
            title: "How to build a KPI system: a step-by-step guide",
            summary: "Complete framework for implementing effective key performance indicators.",
            source: "Business Strategy Review",
            category: "Strategy",
            url: "#"
          },
          {
            title: "The Future of HR Document Management in 2024",
            summary: "Exploring how AI and automation are transforming employee document workflows and compliance processes.",
            source: "HR Technology Today",
            category: "HR Tech",
            url: "#",
            image_url: null
          },
          {
            title: "Digital Transformation in Employee Onboarding",
            summary: "How modern organizations are streamlining employee document collection and processing.",
            source: "Workforce Management",
            category: "Digital Transformation",
            url: "#",
            image_url: null
          },
          {
            title: "Compliance Automation: The New Standard for HR",
            summary: "Automated compliance tracking and document management reducing HR administrative burden.",
            source: "Enterprise HR Solutions",
            category: "Compliance",
            url: "#",
            image_url: null
          },
          {
            title: "AI-Powered Employee Analytics: 2024 Trends",
            summary: "How artificial intelligence is reshaping workforce analytics and decision-making processes.",
            source: "Workforce Analytics Today",
            category: "AI & Analytics",
            url: "#",
            image_url: null
          },
          {
            title: "Remote Work Documentation Standards",
            summary: "Best practices for maintaining document security and accessibility in hybrid work environments.",
            source: "Remote Work Insights",
            category: "Remote Work",
            url: "#",
            image_url: null
          },
          {
            title: "Employee Data Privacy: New Regulations 2024",
            summary: "Understanding the latest privacy regulations affecting employee document management systems.",
            source: "Privacy & Compliance Review",
            category: "Privacy",
            url: "#",
            image_url: null
          },
          {
            title: "Workplace Automation: 2024 Implementation Guide",
            summary: "Step-by-step approach to implementing automation in employee-facing processes.",
            source: "Automation Today",
            category: "Automation",
            url: "#",
            image_url: null
          },
          {
            title: "Employee Experience Platform Trends",
            summary: "Latest developments in platforms designed to improve overall employee experience.",
            source: "EX Platform Review",
            category: "Employee Experience",
            url: "#",
            image_url: null
          },
          {
            title: "Cloud-Based HR Systems: Security Best Practices",
            summary: "Essential security measures for protecting employee data in cloud-based HR systems.",
            source: "Cloud Security Today",
            category: "Security",
            url: "#",
            image_url: null
          }
        ];
        setTrendingArticles(sampleArticles);
        return;
      }

      // Fallback to sample articles if no cached articles (ensure 12 minimum)
      console.log('Using fallback sample articles');
      setTrendingArticles([
        {
          title: "The Future of HR Document Management in 2024",
          summary: "Exploring how AI and automation are transforming employee document workflows and compliance processes.",
          source: "HR Technology Today",
          category: "HR Tech",
          url: "#",
          image_url: null
        },
        {
          title: "Digital Transformation in Employee Onboarding",
          summary: "How modern organizations are streamlining employee document collection and processing.",
          source: "Workforce Management",
          category: "Digital Transformation",
          url: "#",
          image_url: null
        },
        {
          title: "Compliance Automation: The New Standard for HR",
          summary: "Automated compliance tracking and document management reducing HR administrative burden.",
          source: "Enterprise HR Solutions",
          category: "Compliance",
          url: "#",
          image_url: null
        },
        {
          title: "AI-Powered Employee Analytics: 2024 Trends",
          summary: "How artificial intelligence is reshaping workforce analytics and decision-making processes.",
          source: "Workforce Analytics Today",
          category: "AI & Analytics",
          url: "#",
          image_url: null
        },
        {
          title: "Remote Work Documentation Standards",
          summary: "Best practices for maintaining document security and accessibility in hybrid work environments.",
          source: "Remote Work Insights",
          category: "Remote Work",
          url: "#",
          image_url: null
        },
        {
          title: "Employee Data Privacy: New Regulations 2024",
          summary: "Understanding the latest privacy regulations affecting employee document management systems.",
          source: "Privacy & Compliance Review",
          category: "Privacy",
          url: "#",
          image_url: null
        },
        {
          title: "Workplace Automation: 2024 Implementation Guide",
          summary: "Step-by-step approach to implementing automation in employee-facing processes.",
          source: "Automation Today",
          category: "Automation",
          url: "#",
          image_url: null
        },
        {
          title: "Employee Experience Platform Trends",
          summary: "Latest developments in platforms designed to improve overall employee experience.",
          source: "EX Platform Review",
          category: "Employee Experience",
          url: "#",
          image_url: null
        },
        {
          title: "Cloud-Based HR Systems: Security Best Practices",
          summary: "Essential security measures for protecting employee data in cloud-based HR systems.",
          source: "Cloud Security Today",
          category: "Security",
          url: "#",
          image_url: null
        },
        {
          title: "Machine Learning in HR: Practical Applications",
          summary: "Real-world applications of machine learning technologies in human resources management.",
          source: "ML in HR Today",
          category: "Machine Learning",
          url: "#",
          image_url: null
        },
        {
          title: "Employee Self-Service Portal Best Practices",
          summary: "Designing effective self-service portals that improve employee satisfaction and reduce HR workload.",
          source: "Self-Service Solutions",
          category: "Self-Service",
          url: "#",
          image_url: null
        },
        {
          title: "Blockchain for Employee Verification",
          summary: "Exploring blockchain technology applications in employee credential and document verification.",
          source: "Blockchain HR",
          category: "Blockchain",
          url: "#",
          image_url: null
        }
      ]);
      
    } catch (error) {
      console.error('Error loading trending articles:', error);
      toast({
        title: "Error",
        description: "Failed to load trending articles. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoadingArticles(false);
    }
  };

  const refreshArticles = () => {
    loadTrendingArticles();
  };

  return (
    <div className="space-y-6">
      {/* SEO */}
      <SEO title="GTM Intelligence" description="Competitive landscape analysis and market intelligence." />

      <PageHeader
        title="GTM Intelligence"
        subtitle="Stay ahead with competitive intelligence and market insights."
        actions={
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Competitor
          </Button>
        }
      />

      {(() => {
        const total = competitors.length;
        const highThreat = competitors.filter((c) => c.threatScore >= 7).length;
        const avgThreat =
          total === 0
            ? 0
            : (competitors.reduce((sum, c) => sum + c.threatScore, 0) / total).toFixed(1);
        const status: HeroBadgeTone =
          highThreat >= 2 ? 'needs_review' : total >= 3 ? 'healthy' : 'stale';
        const statusLabel =
          highThreat >= 2 ? 'High-threat alert' : total >= 3 ? 'Healthy' : 'Limited coverage';
        return (
          <GradientHero
            eyebrow="Tools · Intelligence"
            title="GTM Intelligence"
            description="Daily market signals, competitor moves and trending narratives — turn weak signals into pipeline before the competition."
            ariaLabel="GTM Intelligence overview"
            badges={
              <>
                <HeroBadge tone={status}>{statusLabel}</HeroBadge>
                {loadingArticles && <HeroBadge tone="neutral">Refreshing…</HeroBadge>}
              </>
            }
            metrics={[
              { label: 'Competitors tracked', value: total.toString() },
              { label: 'High threat', value: highThreat.toString() },
              { label: 'Avg threat', value: `${avgThreat}/10` },
              { label: 'Trending articles', value: trendingArticles.length.toString() },
            ]}
          />
        );
      })()}

      {/* Inline agent: daily intelligence brief */}
      <InlineAgentAction
        libraryAgentId="sls_017"
        label="Run today's GTM brief"
        description="Run the Daily Sales Intelligence Brief for the latest signals across competitors, accounts, and market moves."
      />

      <Tabs defaultValue="landscape" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="landscape">Competitive Landscape</TabsTrigger>
          <TabsTrigger value="quadrant">Competitor Quadrant</TabsTrigger>
          <TabsTrigger value="trends">Trending Articles</TabsTrigger>
          <TabsTrigger value="heatmaps">Heatmaps</TabsTrigger>
        </TabsList>

        <TabsContent value="landscape" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Competitor Threat Analysis */}
            <Card>
              <CardHeader>
                <CardTitle>Competitor Threat</CardTitle>
                <CardDescription>Overall threat assessment by market penetration and capabilities</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {competitors.map((competitor) => (
                  <div 
                    key={competitor.id}
                    className={`p-4 rounded-ds-8 border cursor-pointer transition-colors ${
                      activeCompetitor === competitor.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50'
                    }`}
                    onClick={() => setActiveCompetitor(competitor.id)}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{competitor.logo}</span>
                        <div>
                          <h4 className="font-semibold">{competitor.name}</h4>
                          <p className="text-sm text-muted-foreground">{competitor.category}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold">{competitor.threatScore}</div>
                        <div className="text-xs text-muted-foreground">Threat Score</div>
                      </div>
                    </div>
                    <div className="flex gap-2 mb-2">
                      {competitor.tags.map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                      ))}
                    </div>
                    <Progress value={competitor.threatScore * 10} className="h-2" />
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Detailed Competitor Analysis */}
            {selectedCompetitor && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
                    <span className="text-2xl">{selectedCompetitor.logo}</span>
                    {selectedCompetitor.name}
                  </CardTitle>
                  <CardDescription>Detailed competitive analysis and metrics</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span>Market Penetration</span>
                          <span>{selectedCompetitor.metrics.marketPenetration}</span>
                        </div>
                        <Progress value={selectedCompetitor.metrics.marketPenetration * 10} className="h-2" />
                      </div>
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span>Functional Breadth</span>
                          <span>{selectedCompetitor.metrics.functionalBreadth}</span>
                        </div>
                        <Progress value={selectedCompetitor.metrics.functionalBreadth * 10} className="h-2" />
                      </div>
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span>CSAT</span>
                          <span>{selectedCompetitor.metrics.csat}</span>
                        </div>
                        <Progress value={selectedCompetitor.metrics.csat * 10} className="h-2" />
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span>Ability to Execute</span>
                          <span>{selectedCompetitor.metrics.abilityToExecute}</span>
                        </div>
                        <Progress value={selectedCompetitor.metrics.abilityToExecute * 10} className="h-2" />
                      </div>
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span>Innovation Pace</span>
                          <span>{selectedCompetitor.metrics.innovationPace}</span>
                        </div>
                        <Progress value={selectedCompetitor.metrics.innovationPace * 10} className="h-2" />
                      </div>
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span>Brand Strength</span>
                          <span>{selectedCompetitor.metrics.brandStrength}</span>
                        </div>
                        <Progress value={selectedCompetitor.metrics.brandStrength * 10} className="h-2" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Automation Levels */}
          <Card>
            <CardHeader>
              <CardTitle>Automation Levels Through Agentic AI</CardTitle>
              <CardDescription>Market positioning and competitive automation capabilities</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64 bg-muted/20 rounded-ds-8 flex items-center justify-center">
                <p className="text-muted-foreground">Competitive positioning chart visualization</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="quadrant" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Competitor Quadrant</CardTitle>
              <CardDescription>Strategic positioning analysis</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-96 bg-muted/20 rounded-ds-8 flex items-center justify-center">
                <p className="text-muted-foreground">Competitor quadrant chart will be implemented here</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends" className="space-y-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-semibold">Trending Articles</h2>
              <p className="text-sm text-muted-foreground">
                {productId && trendingArticles.length > 0 
                  ? "AI-powered insights relevant to your product and market"
                  : "Connect your AI intelligence source to get personalized trending articles"
                }
              </p>
            </div>
            {productId && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={refreshArticles}
                disabled={loadingArticles}
              >
                {loadingArticles ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4 mr-2" />
                )}
                Refresh
              </Button>
            )}
          </div>

          {loadingArticles ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Card key={i} className="overflow-hidden">
                  <div className="aspect-video bg-muted/50 animate-pulse" />
                  <CardContent className="p-4 space-y-2">
                    <div className="h-4 bg-muted/50 rounded animate-pulse" />
                    <div className="h-4 bg-muted/50 rounded w-3/4 animate-pulse" />
                    <div className="h-6 bg-muted/50 rounded w-20 animate-pulse" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {trendingArticles.map((article, index) => (
                <Card key={index} className="overflow-hidden group hover:shadow-card transition-shadow">
                  <ArticleImage
                    imageUrl={article.image_url}
                    articleUrl={article.url}
                    title={article.title}
                    category={article.category}
                    className="aspect-video"
                  />
                  <CardContent className="p-4">
                    <h3 className="font-semibold mb-2 line-clamp-2 group-hover:text-primary transition-colors">
                      {article.title}
                    </h3>
                    {article.summary && (
                      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                        {article.summary}
                      </p>
                    )}
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="text-xs">
                        {article.category || article.source}
                      </Badge>
                      {article.url && article.url !== "#" ? (
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          asChild
                          className="text-xs"
                        >
                          <a 
                            href={article.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex items-center gap-1"
                          >
                            Read More
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </Button>
                      ) : (
                        <Button variant="ghost" size="sm" className="text-xs">
                          More
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {!loadingArticles && trendingArticles.length === 0 && (
            <Card className="p-8 text-center">
              <div className="space-y-4">
                <VeeTrendingUp className="w-12 h-12 mx-auto text-muted-foreground" />
                <div>
                  <h3 className="text-lg font-semibold mb-2">No articles available</h3>
                  <p className="text-muted-foreground mb-4">
                    Connect an AI intelligence source to automatically discover trending articles relevant to your product and market.
                  </p>
                  <Button asChild>
                    <a href="/integrations">Browse Apps</a>
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="heatmaps" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Sales Performance & Forecasting</CardTitle>
                <CardDescription>Win Rate vs Sales Cycle Length by ICP/Pitch</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 bg-muted/20 rounded-ds-8 flex items-center justify-center">
                  <p className="text-muted-foreground">Sales performance chart</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>GTM Execution & Marketing Effectiveness</CardTitle>
                <CardDescription>Performance metrics and effectiveness tracking</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 bg-muted/20 rounded-ds-8 flex items-center justify-center">
                  <p className="text-muted-foreground">Marketing effectiveness metrics</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}