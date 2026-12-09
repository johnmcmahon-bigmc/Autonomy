import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Target, Users, Award } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { Link } from "react-router-dom";
import SEO from "@/components/SEO";

export function About() {
  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="About"
        description="Vee is the world's first Agentic GTM Alignment OS — automating product, marketing, and sales alignment to accelerate go-to-market execution."
        canonicalPath="/about"
      />
      {/* Header */}
      <header className="border-b border-border/20 bg-black/95 backdrop-blur-lg sticky top-0 z-50">
        <div className="container mx-auto px-4 h-[90px] flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-2">
            <img src="/lovable-uploads/d4e4fd8e-0df8-426d-a33c-048f8f8aa67b.png" alt="Vee Logo" className="h-8" />
          </Link>
          <Link to="/">
            <Button variant="ghost" className="text-corp-violet-white/70 hover:text-corp-violet-white">
              Back to Home
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-4 bg-gradient-to-br from-primary/10 to-secondary/10">
        <div className="container mx-auto text-center">
          <Badge variant="secondary" className="mb-6">ABOUT VEE</Badge>
          <h1 className="text-5xl md:text-6xl font-bold mb-6 text-foreground">
            Reimagining GTM Strategy with AI
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            We're building the future of go-to-market strategy, where AI agents work alongside product teams 
            to create alignment, accelerate insights, and drive revenue growth.
          </p>
        </div>
      </section>

      {/* Mission Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-4xl font-bold mb-6 text-foreground">Our Mission</h2>
              <p className="text-lg text-muted-foreground mb-6">
                Vee exists to solve the fundamental disconnect between product development and market reality. 
                Too many brilliant products fail not because they're poorly built, but because they're poorly positioned, 
                messaged, and sold.
              </p>
              <p className="text-lg text-muted-foreground mb-8">
                We believe that with the right AI-powered insights and strategic frameworks, every product team 
                can achieve perfect product-market alignment and sustainable growth.
              </p>
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <Target className="h-6 w-6 text-primary" />
                  <span className="text-lg text-foreground">Align product development with market needs</span>
                </div>
                <div className="flex items-center space-x-3">
                  <Users className="h-6 w-6 text-primary" />
                  <span className="text-lg text-foreground">Empower teams with data-driven insights</span>
                </div>
                <div className="flex items-center space-x-3">
                  <CustomBoltIcon className="h-6 w-6 text-primary" color="currentColor" />
                  <span className="text-lg text-foreground">Accelerate time-to-market and revenue growth</span>
                </div>
              </div>
            </div>
            <div className="relative">
              <div className="bg-card rounded-ds-16 shadow-card-lg p-8 border border-border">
                <div className="space-y-6">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-primary rounded-ds-8 flex items-center justify-center">
                      <Award className="h-6 w-6 text-primary-foreground" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-card-foreground">Excellence in Innovation</h3>
                      <p className="text-sm text-muted-foreground">Pushing the boundaries of AI-powered GTM</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-secondary rounded-ds-8 flex items-center justify-center">
                      <Users className="h-6 w-6 text-secondary-foreground" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-card-foreground">Customer-Centric Design</h3>
                      <p className="text-sm text-muted-foreground">Every feature built with user success in mind</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-accent rounded-ds-8 flex items-center justify-center">
                      <CustomBoltIcon className="h-6 w-6 text-accent-foreground" color="currentColor" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-card-foreground">Speed and Efficiency</h3>
                      <p className="text-sm text-muted-foreground">Delivering results faster than traditional methods</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem We're Solving */}
      <section className="py-20 px-4 bg-muted/50">
        <div className="container mx-auto text-center">
          <h2 className="text-4xl font-bold mb-6 text-foreground">The Problem We're Solving</h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto mb-12">
            The cost of misalignment between product, sales, and marketing teams is staggering. 
            Companies lose billions annually due to poor GTM execution.
          </p>
          
          <div className="grid md:grid-cols-3 gap-8">
            <Card className="border border-border bg-card">
              <CardContent className="p-6 text-center">
                <div className="text-4xl font-bold text-primary mb-2">$1B+</div>
                <h3 className="text-lg font-semibold mb-2 text-card-foreground">Revenue Lost</h3>
                <p className="text-muted-foreground">
                  Annual revenue lost in the US alone due to sales and marketing misalignment
                </p>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardContent className="p-6 text-center">
                <div className="text-4xl font-bold text-primary mb-2">90%</div>
                <h3 className="text-lg font-semibold mb-2 text-card-foreground">Outdated Content</h3>
                <p className="text-muted-foreground">
                  Of sales reps feel their enablement content is out of date
                </p>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardContent className="p-6 text-center">
                <div className="text-4xl font-bold text-primary mb-2">67%</div>
                <h3 className="text-lg font-semibold mb-2 text-card-foreground">Lost Opportunities</h3>
                <p className="text-muted-foreground">
                  Of leads are lost due to poor lead nurturing and positioning
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Our Solution */}
      <section className="py-20 px-4">
        <div className="container mx-auto text-center">
          <h2 className="text-4xl font-bold mb-6 text-foreground">Our Solution</h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto mb-12">
            Vee transforms how product teams approach go-to-market strategy by providing AI-powered insights, 
            automated asset generation, and real-time market intelligence.
          </p>
          
          <div className="space-y-8">
            <div className="text-center">
              <h3 className="text-2xl font-semibold mb-4 text-foreground">How Vee Works</h3>
              <div className="grid md:grid-cols-4 gap-8">
                <div className="space-y-4">
                  <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto">
                    <span className="text-2xl font-bold text-primary-foreground">1</span>
                  </div>
                  <h4 className="font-semibold text-foreground">Connect Your Data</h4>
                  <p className="text-muted-foreground">Upload documents and connect integrations</p>
                </div>
                
                <div className="space-y-4">
                  <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto">
                    <span className="text-2xl font-bold text-primary-foreground">2</span>
                  </div>
                  <h4 className="font-semibold text-foreground">AI Analysis</h4>
                  <p className="text-muted-foreground">Our AI agents analyze and extract insights</p>
                </div>
                
                <div className="space-y-4">
                  <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto">
                    <span className="text-2xl font-bold text-primary-foreground">3</span>
                  </div>
                  <h4 className="font-semibold text-foreground">Generate Assets</h4>
                  <p className="text-muted-foreground">Create personas, positioning, and messaging</p>
                </div>
                
                <div className="space-y-4">
                  <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto">
                    <span className="text-2xl font-bold text-primary-foreground">4</span>
                  </div>
                  <h4 className="font-semibold text-foreground">Execute & Scale</h4>
                  <p className="text-muted-foreground">Deploy insights across your GTM strategy</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-primary">
        <div className="container mx-auto text-center">
          <h2 className="text-4xl font-bold text-primary-foreground mb-6">
            Ready to Transform Your GTM Strategy?
          </h2>
          <p className="text-xl text-primary-foreground/90 mb-8 max-w-2xl mx-auto">
            Join product teams who are already using AI to build better go-to-market strategies.
          </p>
          <Link to="/">
            <Button size="lg" variant="secondary" className="text-lg px-8">
              Get Started Today <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-border bg-card">
        <div className="container mx-auto text-center">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <img src="/lovable-uploads/d4e4fd8e-0df8-426d-a33c-048f8f8aa67b.png" alt="Vee Logo" className="h-6" />
          </div>
          <p className="text-sm text-muted-foreground">© 2025 Vee. GTM. On Autopilot.</p>
        </div>
      </footer>
    </div>
  );
}