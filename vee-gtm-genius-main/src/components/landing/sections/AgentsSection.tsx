import { useState } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Brain, Target } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

const agents = [
  {
    id: 'max',
    name: 'Max',
    role: 'Product Marketing Agent',
    icon: Brain,
    description: 'Orchestrates go-to-market strategy with AI-powered insights and positioning.',
    features: [
      'Market positioning analysis',
      'Persona development',
      'Messaging frameworks',
      'GTM strategy optimization'
    ]
  },
  {
    id: 'isabella',
    name: 'Isabella',
    role: 'Sales Agent',
    icon: Target,
    description: 'Automates sales enablement with real-time battlecards and competitive positioning.',
    features: [
      'Real-time competitive analysis',
      'Auto-generated battlecards',
      'Deal-specific messaging',
      'Sales material optimization'
    ]
  },
  {
    id: 'will',
    name: 'Will',
    role: 'Product Ops Agent',
    icon: CustomBoltIcon,
    description: 'Connects product development with market feedback for strategic prioritization.',
    features: [
      'Feature prioritization',
      'Market feedback analysis',
      'Roadmap optimization',
      'Revenue impact scoring'
    ]
  },
];

export function AgentsSection() {
  const [selectedAgent, setSelectedAgent] = useState('max');

  return (
    <section id="agents" className="py-20 px-4 min-h-screen flex items-center">
      <div className="container mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-5xl font-bold mb-6 text-foreground">
            Your GTM Dream Team – Powered by AI
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Meet your AI agents that work 24/7 to align your product, marketing, and sales efforts.
          </p>
        </div>
        
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Agent Cards */}
          <div className="space-y-4">
            {agents.map((agent) => (
              <Card 
                key={agent.id}
                className={`glassmorphic-panel cursor-pointer transition-all duration-300 ${
                  selectedAgent === agent.id ? 'border-primary bg-primary/10' : 'hover:bg-white/5'
                }`}
                onClick={() => setSelectedAgent(agent.id)}
              >
                <CardContent className="p-6">
                  <div className="flex items-center space-x-4">
                    <div className="p-3 rounded-full bg-primary/20">
                      <agent.icon className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-foreground">
                        {agent.name}
                      </h3>
                      <p className="text-muted-foreground">{agent.role}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Selected Agent Details */}
          <div className="glassmorphic-panel p-8">
            {agents
              .filter(agent => agent.id === selectedAgent)
              .map(agent => (
                <div key={agent.id} className="animate-fade-in">
                  <div className="flex items-center space-x-4 mb-6">
                    <div className="p-4 rounded-full bg-primary/20">
                      <agent.icon className="h-8 w-8 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-foreground">
                        {agent.name}
                      </h3>
                      <p className="text-lg text-primary">{agent.role}</p>
                    </div>
                  </div>
                  
                  <p className="text-foreground mb-6 text-lg">
                    {agent.description}
                  </p>
                  
                  <div className="space-y-3">
                    {agent.features.map((feature, index) => (
                      <div key={index} className="flex items-center space-x-3">
                        <div className="w-2 h-2 bg-primary rounded-full"></div>
                        <span className="text-foreground">{feature}</span>
                      </div>
                    ))}
                  </div>
                  
                  <Button className="glassmorphic-cta mt-6">
                    Learn More About {agent.name}
                  </Button>
                </div>
              ))}
          </div>
        </div>
      </div>
    </section>
  );
}