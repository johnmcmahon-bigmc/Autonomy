import { useAuth } from '@/contexts/AuthContext';
import { useOnboarding } from '@/hooks/useOnboarding';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BarChart3, Users, Target, MessageSquare } from "@/components/icons/ds";
import { VeeSettings } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { Link } from 'react-router-dom';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import ProductCopilot from '@/components/copilot/ProductCopilot';

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const { isCompleted, loading } = useOnboarding();
  const { productId } = useCurrentProduct();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <img src="/lovable-uploads/d4e4fd8e-0df8-426d-a33c-048f8f8aa67b.png" alt="Vee Logo" className="h-8 mx-auto mb-4" />
          <p className="text-muted-foreground">Loading your workspace...</p>
        </div>
      </div>
    );
  }

  if (!isCompleted()) {
    return <OnboardingWizard />;
  }

  return (
    <div className="min-h-screen">
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            MULTI-AGENT AI GTM PLATFORM
          </h1>
          <h2 className="text-lg sm:text-xl lg:text-2xl font-semibold mb-2 sm:mb-4">Launch Faster. Sell Smarter. Win More.</h2>
          <p className="text-sm sm:text-base lg:text-lg text-muted-foreground">
            Vee automates sales, marketing, and product tasks with AI maximising alignment, sales enablement, and sales velocity.
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 mb-8">
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center space-x-2">
                <Users className="h-6 w-6 sm:h-8 sm:w-8 text-primary shrink-0" />
                <div>
                  <p className="text-xl sm:text-2xl font-bold">3</p>
                  <p className="text-xs sm:text-sm text-muted-foreground">Personas</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center space-x-2">
                <Target className="h-6 w-6 sm:h-8 sm:w-8 text-primary shrink-0" />
                <div>
                  <p className="text-xl sm:text-2xl font-bold">2</p>
                  <p className="text-xs sm:text-sm text-muted-foreground">ICPs</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center space-x-2">
                <MessageSquare className="h-6 w-6 sm:h-8 sm:w-8 text-primary shrink-0" />
                <div>
                  <p className="text-xl sm:text-2xl font-bold">1</p>
                  <p className="text-xs sm:text-sm text-muted-foreground">Messaging</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center space-x-2">
                <BarChart3 className="h-6 w-6 sm:h-8 sm:w-8 text-primary shrink-0" />
                <div>
                  <p className="text-xl sm:text-2xl font-bold">4</p>
                  <p className="text-xs sm:text-sm text-muted-foreground">Battlecards</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* GTM Modules */}
        <div className="grid lg:grid-cols-3 gap-6 mb-8">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Your GTM Assets</CardTitle>
              <CardDescription>AI-generated strategic materials ready for your team</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 bg-accent/50 rounded-ds-8">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-sm">Buyer Personas</h4>
                    <Badge variant="secondary">Ready</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">Strategic decision makers with detailed motivations and pain points</p>
                  <Button variant="outline" size="sm" asChild><Link to="/personas">View Personas</Link></Button>
                </div>

                <div className="p-4 bg-accent/50 rounded-ds-8">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-sm">Messaging Framework</h4>
                    <Badge variant="secondary">Ready</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">Core messaging pillars aligned with your value propositions</p>
                  <Button variant="outline" size="sm" asChild><Link to="/messaging">View Messaging</Link></Button>
                </div>

                <div className="p-4 bg-accent/50 rounded-ds-8">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-sm">Competitive Battlecards</h4>
                    <Badge variant="secondary">Ready</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">Strategic competitive intelligence and positioning guides</p>
                  <Button variant="outline" size="sm" asChild><Link to="/battlecards">View Battlecards</Link></Button>
                </div>

                <div className="p-4 bg-accent/50 rounded-ds-8">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-sm">GTM Roadmap</h4>
                    <Badge variant="secondary">Ready</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">Strategic launch plan with phases and key milestones</p>
                  <Button variant="outline" size="sm" asChild><Link to="/gtm">View Roadmap</Link></Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest AI generations and updates</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-[#52c49d] rounded-full shrink-0"></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">Personas updated</p>
                    <p className="text-xs text-muted-foreground">2 hours ago</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-[#0D4BA8] rounded-full shrink-0"></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">New battlecard generated</p>
                    <p className="text-xs text-muted-foreground">5 hours ago</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-[#594CE8] rounded-full shrink-0"></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">HubSpot sync completed</p>
                    <p className="text-xs text-muted-foreground">1 day ago</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Generate new insights or update your existing strategies</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Button className="bg-primary hover:bg-primary/90 w-full" asChild>
                <Link to="/personas">
                  <CustomBoltIcon className="mr-2 h-4 w-4" color="currentColor" />
                  New Persona
                </Link>
              </Button>
              <Button variant="outline" className="w-full" asChild>
                <Link to="/gtm-intelligence">
                  <BarChart3 className="mr-2 h-4 w-4" />
                  Market Analysis
                </Link>
              </Button>
              <Button variant="outline" className="w-full" asChild>
                <Link to="/messaging">
                  <MessageSquare className="mr-2 h-4 w-4" />
                  Refresh Messaging
                </Link>
              </Button>
              <Button variant="outline" className="w-full" asChild>
                <Link to="/icp">
                  <VeeSettings className="mr-2 h-4 w-4" />
                  Manage ICPs
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
      
      {productId && <ProductCopilot productId={productId} />}
    </div>
  );
}
