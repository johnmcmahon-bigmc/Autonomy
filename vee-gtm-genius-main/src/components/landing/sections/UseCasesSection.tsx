import { useState, useEffect } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Target, Megaphone, Package } from "@/components/icons/ds";
import { HeartHandshake } from "lucide-react";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';

const useCases = [
  {
    id: 'marketing',
    icon: Megaphone,
    team: 'Product Marketing Teams',
    tagline: 'Craft the perfect narrative from product truth.',
    description: 'Transform product features into compelling market messages with AI that understands your unique value proposition.',
    features: [
      'Automated positioning frameworks',
      'Message consistency across channels',
      'Campaign performance optimization',
      'Content strategy alignment',
      'Competitive differentiation analysis',
      'Market research synthesis'
    ],
    color: 'from-[#594CE8] to-[#c9201d]'
  },
  {
    id: 'sales',
    icon: Target,
    team: 'Sales Teams',
    tagline: 'Close faster with real-time enablement.',
    description: 'Equip your sales team with AI-powered battlecards, competitive insights, and deal-specific messaging that updates in real-time.',
    features: [
      'Dynamic battlecards for every deal',
      'Real-time competitive intelligence',
      'Personalized sales sequences',
      'Win/loss analysis automation',
      'Objection handling frameworks',
      'Deal velocity optimization'
    ],
    color: 'from-[#0D4BA8] to-[#0D4BA8]'
  },
  {
    id: 'product',
    icon: Package,
    team: 'Product Teams',
    tagline: 'Prioritize what actually moves revenue.',
    description: 'Connect product decisions to market reality with AI that analyzes customer feedback and competitive landscape.',
    features: [
      'Revenue-based feature prioritization',
      'Market feedback synthesis',
      'Competitive feature analysis',
      'Roadmap impact scoring',
      'Customer journey mapping',
      'Feature adoption tracking'
    ],
    color: 'from-[#52c49d] to-[#52c49d]'
  },
  {
    id: 'executive',
    icon: VeeTrendingUp,
    team: 'CEO / COO',
    tagline: 'Run GTM with Strategic Precision',
    description: 'Align every team on what drives revenue—and prove ROI faster.',
    features: [
      'Live ROI Dashboard',
      'Org-wide GTM Memory',
      'GTM Health Reports',
      'Cross-Team Sync',
      'Strategic alignment tracking',
      'Revenue impact analysis'
    ],
    color: 'from-[#594CE8] to-[#c9201d]'
  },
  {
    id: 'customer-success',
    icon: HeartHandshake,
    team: 'Customer Success',
    tagline: 'Turn Feedback Into Retention Strategy',
    description: 'Close the loop between feedback, enablement, and roadmap.',
    features: [
      'Customer Feedback Sync',
      'Persona Validation',
      'Upsell & Expansion Content',
      'Churn Risk Signals',
      'Account health scoring',
      'Renewal optimization'
    ],
    color: 'from-[#52c49d] to-[#0D4BA8]'
  },
];

export function UseCasesSection() {
  const [activeUseCase, setActiveUseCase] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveUseCase((prev) => (prev + 1) % useCases.length);
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  const currentUseCase = useCases[activeUseCase];

  return (
    <section id="use-cases" className="py-20 px-4 min-h-screen flex items-center">
      <div className="container mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-5xl font-bold mb-6 text-foreground">
            Role-Based Use Cases
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Tailored solutions for every team in your go-to-market strategy.
          </p>
        </div>
        
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Team Selector */}
          <div className="space-y-4">
            {useCases.map((useCase, index) => (
              <Card 
                key={useCase.id}
                className={`glassmorphic-panel cursor-pointer transition-all duration-500 min-h-[120px] ${
                  index === activeUseCase 
                    ? 'border-primary bg-primary/10 scale-105' 
                    : 'hover:bg-white/5'
                }`}
                onClick={() => setActiveUseCase(index)}
              >
                <CardContent className="p-6 h-full flex items-center">
                  <div className="flex items-center space-x-4">
                    <div className={`p-3 rounded-full bg-gradient-to-r ${useCase.color} bg-opacity-20`}>
                      <useCase.icon className="h-6 w-6 text-corp-violet-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-foreground">
                        {useCase.team}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {useCase.tagline}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Morphing Panel */}
          <Card className="glassmorphic-panel min-h-[600px] flex items-center">
            <CardContent className="p-8 w-full">
              <div 
                key={currentUseCase.id}
                className="animate-fade-in"
              >
                <div className="flex items-center space-x-4 mb-6">
                  <div className={`p-4 rounded-full bg-gradient-to-r ${currentUseCase.color} bg-opacity-20`}>
                    <currentUseCase.icon className="h-8 w-8 text-corp-violet-white" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-foreground">
                      {currentUseCase.team}
                    </h3>
                    <p className="text-lg text-primary">
                      {currentUseCase.tagline}
                    </p>
                  </div>
                </div>
                
                <p className="text-foreground mb-6 text-lg">
                  {currentUseCase.description}
                </p>
                
                <div className="space-y-3 mb-6">
                  {currentUseCase.features.map((feature, index) => (
                    <div 
                      key={index} 
                      className="flex items-center space-x-3 animate-slide-in-up"
                      style={{ animationDelay: `${index * 0.1}s` }}
                    >
                      <div className="w-2 h-2 bg-primary rounded-full"></div>
                      <span className="text-foreground">{feature}</span>
                    </div>
                  ))}
                </div>
                
                <Button className="glassmorphic-cta">
                  Explore {currentUseCase.team.split(' ')[0]} Solutions
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}