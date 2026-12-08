import { Button } from "@/components/ui/button";
import { SignInButton } from "@clerk/clerk-react";
import { ArrowRight } from "@/components/icons/ds";
import ConvergingSwarm from "@/components/landing/ConvergingSwarm";
import { GlitchingWord } from "@/components/landing/GlitchingWord";

export function ManifestoHero() {
  return (
    <section
      data-header-theme="dark"
      className="relative min-h-screen flex items-center px-4 overflow-hidden"
      style={{
        backgroundColor: '#323052',
        backgroundImage: "url('/agents-hero-bg.svg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center top',
        backgroundRepeat: 'no-repeat',
      }}
    >
      {/* Three.js converging swarm — additively blends over the SVG backdrop */}
      <div className="absolute inset-0 z-[1] pointer-events-none">
        <ConvergingSwarm />
      </div>

      {/* Content */}
      <div className="container mx-auto relative z-10 py-20">
        <div className="max-w-3xl">
          <div className="mb-6 animate-fade-in" />

          <h1
            className="font-bold mb-6 leading-[1.05] tracking-tight text-corp-violet-white animate-fade-in"
            style={{ fontSize: 'clamp(2.8rem, 6.5vw, 5rem)' }}
          >
            <span className="sm:whitespace-nowrap">Automate <span className="block sm:inline"><GlitchingWord /></span></span>
            <br className="hidden sm:inline" />
            <span
              style={{
                WebkitTextFillColor: 'transparent',
                backgroundImage: 'linear-gradient(90deg, #ffffff 0%, #E1DBFF 55%, #E1DBFF 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
              }}
            >
              Maximise Revenue
            </span>
          </h1>

          <p
            className="text-lg sm:text-xl text-corp-violet-white/75 mb-10 max-w-lg leading-relaxed animate-fade-in"
            style={{ animationDelay: '0.3s' }}
          >
            Build powerful agents that automate product, sales, and marketing tasks with zero technical knowledge.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 animate-fade-in" style={{ animationDelay: '0.6s' }}>
            <SignInButton mode="modal">
              <Button
                size="lg"
                className="px-8 h-12 w-full sm:w-auto text-white [&_svg]:text-white"
              >
                Start building <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </SignInButton>
            <Button
              size="lg"
              variant="ghost"
              className="text-corp-violet-white/80 hover:text-corp-violet-white hover:bg-white/10 h-12 w-full sm:w-auto"
              onClick={() => document.getElementById('product')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Watch it work
            </Button>
          </div>
        </div>
      </div>

      {/* Scroll cue */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-center z-10 text-corp-violet-white/60 uppercase tracking-[0.2em] text-xs font-bold pointer-events-none select-none">
        <span className="block mb-2 text-[#c9201d] animate-bounce">↓</span>
        Scroll to Align Strategy
      </div>
    </section>
  );
}
