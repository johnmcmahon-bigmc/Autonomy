import { Button } from "@/components/ui/button";
import { ArrowRight } from "@/components/icons/ds";
import { Link } from "react-router-dom";
import { UseCasesSection } from "@/components/landing/sections/UseCasesSection";

export default function UseCases() {
  return (
    <div className="min-h-screen bg-background">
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
          <h1 className="text-5xl md:text-6xl font-bold mb-6 text-foreground">
            Role-Based Use Cases
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Discover how Vee transforms workflows for product marketing, sales, and product teams with AI-powered insights.
          </p>
        </div>
      </section>

      {/* Use Cases Section */}
      <UseCasesSection />

      {/* CTA Section */}
      <section className="py-20 px-4 bg-primary">
        <div className="container mx-auto text-center">
          <h2 className="text-4xl font-bold text-primary-foreground mb-6">
            Ready to Transform Your Team's Workflow?
          </h2>
          <p className="text-xl text-primary-foreground/90 mb-8 max-w-2xl mx-auto">
            See how Vee can accelerate your team's specific use cases and drive better results.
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