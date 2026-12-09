import { Button } from "@/components/ui/button";
import { SignInButton, useUser } from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowRight } from "@/components/icons/ds";
import linkedinIcon from "@/assets/linkedin-icon.png";
import { getOnboardingStatus } from "@/lib/onboardingHelpers";
import { PublicHeader } from "./layout/PublicHeader";

import { ManifestoHero } from "./landing/sections/ManifestoHero";
import { ProductShowcaseSection } from "./landing/sections/ProductShowcaseSection";
import { ProblemSection } from "./landing/sections/ProblemSection";
import { SolutionSection } from "./landing/sections/SolutionSection";
import { BuildIn60Section } from "./landing/sections/BuildIn60Section";
import { AgentLibrarySection } from "./landing/sections/AgentLibrarySection";
import { IntegrationsSection } from "./landing/sections/IntegrationsSection";
import ConvergingSwarm from "./landing/ConvergingSwarm";

export function LandingPage() {
  const { user, isLoaded } = useUser();
  const navigate = useNavigate();
  const [checkingStatus, setCheckingStatus] = useState(false);

  useEffect(() => {
    const checkOnboarding = async () => {
      if (!user || !isLoaded || checkingStatus) return;
      setCheckingStatus(true);
      try {
        const status = await getOnboardingStatus(user.id);
        if (status.shouldRedirectToDashboard) navigate('/workspace');
        else if (status.shouldRedirectToOnboarding) navigate('/onboarding');
      } catch {
        navigate('/onboarding');
      } finally {
        setCheckingStatus(false);
      }
    };
    checkOnboarding();
  }, [user, isLoaded, navigate]);

  return (
    <div className="min-h-screen bg-white overflow-x-hidden">
      <PublicHeader />

      {/* 1. Hero (full-viewport, sits behind fixed header) */}
      <ManifestoHero />

      {/* 2. Product Showcase — browser mockup demo */}
      <ProductShowcaseSection />

      {/* 3. Problem — hidden */}
      {/* <ProblemSection /> */}

      {/* 4. Solution — hidden */}
      {/* <SolutionSection /> */}

      {/* 5. Build in 60 Seconds — hidden */}
      {/* <BuildIn60Section /> */}

      {/* 6. Agent Library — hidden */}
      {/* <AgentLibrarySection /> */}

      {/* 7. Integrations — removed */}

      {/* 8. Final CTA */}
      <section
        data-header-theme="dark"
        className="relative overflow-hidden min-h-screen flex items-center justify-center px-4"
        style={{ background: 'linear-gradient(135deg, rgb(20, 0, 50) 0%, rgb(15, 0, 40) 50%, rgb(40, 5, 25) 100%)' }}
      >
        {/* Three.js converging swarm */}
        <ConvergingSwarm />

        {/* Dark overlay so text stays legible over the particles */}
        <div
          className="absolute inset-0 z-[1]"
          style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 50%, rgba(10,0,30,0.55) 0%, rgba(10,0,30,0.75) 100%)' }}
        />

        {/* Content */}
        <div className="relative z-10 container mx-auto text-center max-w-3xl font-jakarta">
          <p className="text-corp-violet-white/50 text-xs font-semibold tracking-widest uppercase mb-6 font-jakarta">Get Started</p>
          <h2 className="text-4xl sm:text-5xl font-bold text-corp-violet-white mb-6 leading-tight font-jakarta">
            Build your first agent{' '}
            <span
              style={{
                WebkitTextFillColor: 'transparent',
                backgroundImage: 'linear-gradient(90deg, #E1DBFF 0%, #E1DBFF 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
              }}
            >
              in 60 seconds.
            </span>
          </h2>
          <p className="text-lg text-corp-violet-white/80 mb-10 max-w-xl mx-auto leading-relaxed font-jakarta">
            No code. No consultants. No implementation timelines. Wire up your tools and let autonomous agents execute your GTM strategy from day one.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <SignInButton mode="modal">
              <Button size="lg" className="font-semibold px-8 h-12 text-base font-jakarta text-white [&_svg]:text-white">
                Start building <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </SignInButton>
            <Button
              size="lg"
              variant="ghost"
              className="text-corp-violet-white/80 hover:text-corp-violet-white hover:bg-white/10 h-12 w-full sm:w-auto font-jakarta"
              onClick={() => document.getElementById('product')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Watch it work
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer data-header-theme="light" className="py-8 px-4 border-t border-border bg-white">
        <div className="container mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <img
              src="/lovable-uploads/Vee_logo-color.svg"
              alt="Vee Logo"
              className="h-6 cursor-pointer"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              onError={(e) => {
                e.currentTarget.src = "/lovable-uploads/d4e4fd8e-0df8-426d-a33c-048f8f8aa67b.png";
              }}
            />
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Link to="/terms-and-conditions" className="hover:text-foreground transition-colors">Terms and Conditions</Link>
              <span>|</span>
              <Link to="/privacy-policy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">Copyright Vee © 2026. All Rights Reserved</p>
          <a href="https://www.linkedin.com/company/vee-gtm" target="_blank" rel="noopener noreferrer">
            <img src={linkedinIcon} alt="Vee on LinkedIn" className="h-10 w-10 rounded-full hover:opacity-80 transition-opacity" />
          </a>
        </div>
      </footer>
    </div>
  );
}
