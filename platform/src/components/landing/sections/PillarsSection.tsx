import { Card, CardContent } from "@/components/ui/card";
import { Target, MessageSquare, GitBranch, BarChart3 } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

const pillars = [
  {
    icon: Target,
    title: "Alignment",
    description: "Product, marketing, and sales moving as one unified force",
    delay: "0s"
  },
  {
    icon: CustomBoltIcon,
    title: "Adaptation", 
    description: "Real-time intelligence that evolves with market feedback",
    delay: "0.1s"
  },
  {
    icon: MessageSquare,
    title: "Feedback",
    description: "Continuous loops between customer insights and strategy",
    delay: "0.2s"
  },
  {
    icon: GitBranch,
    title: "Orchestration",
    description: "Automated workflows that connect every GTM touchpoint",
    delay: "0.3s"
  },
  {
    icon: BarChart3,
    title: "Outcomes",
    description: "Measurable impact on revenue, efficiency, and growth",
    delay: "0.4s"
  }
];

export function PillarsSection() {
  return (
    <section className="py-20 px-4 bg-gradient-to-b from-background to-accent/5">
      <div className="container mx-auto">
        <div className="text-center mb-16 animate-fade-in">
          <h2 className="text-5xl font-bold mb-6 text-foreground">
            The Five Pillars of GTM Magic
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            True go-to-market excellence isn't about perfect plans—it's about building a living, breathing system that adapts, learns, and wins.
          </p>
        </div>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
          {pillars.map((pillar, index) => {
            const Icon = pillar.icon;
            return (
              <Card 
                key={pillar.title}
                className="modern-panel-hover animate-slide-in-up group cursor-pointer"
                style={{ animationDelay: pillar.delay }}
              >
                <CardContent className="p-6 text-center h-full flex flex-col">
                  <div className="mb-4 flex justify-center">
                    <div className="p-3 rounded-ds-16 bg-primary/10 group-hover:bg-primary/20 transition-colors duration-300">
                      <Icon className="h-8 w-8 text-primary group-hover:scale-110 transition-transform duration-300" />
                    </div>
                  </div>
                  
                  <h3 className="text-xl font-bold text-foreground mb-3 group-hover:text-primary transition-colors duration-300">
                    {pillar.title}
                  </h3>
                  
                  <p className="text-sm text-muted-foreground leading-relaxed flex-1">
                    {pillar.description}
                  </p>
                  
                  {/* Glow effect on hover */}
                  <div className="absolute inset-0 rounded-ds-12 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                    <div className="absolute inset-0 rounded-ds-12 bg-primary/5 blur-xl"></div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}