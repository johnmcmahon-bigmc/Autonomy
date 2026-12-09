import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Users, Target, Lightbulb } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

const nodes = [
  { id: 'product', label: 'Product', icon: Lightbulb, position: { x: 15, y: 20 } },
  { id: 'marketing', label: 'Marketing', icon: Target, position: { x: 85, y: 20 } },
  { id: 'sales', label: 'Sales', icon: Users, position: { x: 15, y: 80 } },
  { id: 'enablement', label: 'Enablement', icon: CustomBoltIcon, position: { x: 85, y: 80 } }
];

export function VisionSection() {
  const [activeConnections, setActiveConnections] = useState<string[]>([]);
  const [veeGlow, setVeeGlow] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          // Start the animation sequence
          setTimeout(() => setVeeGlow(true), 500);
          setTimeout(() => setActiveConnections(['product']), 1000);
          setTimeout(() => setActiveConnections(['product', 'marketing']), 1500);
          setTimeout(() => setActiveConnections(['product', 'marketing', 'sales']), 2000);
          setTimeout(() => setActiveConnections(['product', 'marketing', 'sales', 'enablement']), 2500);
        }
      },
      { threshold: 0.5 }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} className="py-20 px-4 bg-gradient-to-b from-accent/5 to-background">
      <div className="container mx-auto">
        <div className="text-center mb-16 animate-fade-in">
          <h2 className="text-5xl font-bold mb-6 text-foreground">
            Our Vision: The GTM Engine
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            We're not building another GTM plan. We're building a living, breathing GTM engine that connects every piece of your go-to-market strategy.
          </p>
        </div>

        <div className="relative max-w-4xl mx-auto">
          {/* Background grid for visual appeal */}
          <div className="absolute inset-0 bg-grid-pattern opacity-5"></div>
          
          {/* Connection lines */}
          <svg className="absolute inset-0 w-full h-full" style={{ zIndex: 1 }}>
            {nodes.map((fromNode, fromIndex) => 
              nodes.slice(fromIndex + 1).map((toNode) => {
                const isActive = activeConnections.includes(fromNode.id) && activeConnections.includes(toNode.id);
                return (
                  <line
                    key={`${fromNode.id}-${toNode.id}`}
                    x1={`${fromNode.position.x}%`}
                    y1={`${fromNode.position.y}%`}
                    x2={`${toNode.position.x}%`}
                    y2={`${toNode.position.y}%`}
                    stroke="url(#connectionGradient)"
                    strokeWidth="2"
                    className={`transition-all duration-1000 ${
                      isActive ? 'opacity-100' : 'opacity-20'
                    }`}
                    strokeDasharray={isActive ? "0" : "5,5"}
                  />
                );
              })
            )}
            
            {/* Lines to center Vee node */}
            {nodes.map((node) => {
              const isActive = activeConnections.includes(node.id);
              return (
                <line
                  key={`${node.id}-center`}
                  x1={`${node.position.x}%`}
                  y1={`${node.position.y}%`}
                  x2="50%"
                  y2="50%"
                  stroke="url(#centerGradient)"
                  strokeWidth="3"
                  className={`transition-all duration-800 ${
                    isActive ? 'opacity-100' : 'opacity-10'
                  }`}
                />
              );
            })}

            {/* Gradient definitions */}
            <defs>
              <linearGradient id="connectionGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.8"/>
                <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity="0.8"/>
              </linearGradient>
              <linearGradient id="centerGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="hsl(var(--primary))"/>
                <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.5"/>
              </linearGradient>
            </defs>
          </svg>

          {/* Node cards */}
          <div className="relative h-96 w-full" style={{ zIndex: 2 }}>
            {nodes.map((node) => {
              const Icon = node.icon;
              const isActive = activeConnections.includes(node.id);
              
              return (
                <Card
                  key={node.id}
                  className={`absolute w-24 h-24 flex items-center justify-center transition-all duration-800 cursor-pointer ${
                    isActive 
                      ? 'bg-primary/20 border-primary shadow-card shadow-primary/25 scale-110' 
                      : 'bg-card/50 border-border hover:bg-card/80'
                  }`}
                  style={{
                    left: `calc(${node.position.x}% - 3rem)`,
                    top: `calc(${node.position.y}% - 3rem)`,
                  }}
                >
                  <CardContent className="p-0 flex flex-col items-center justify-center">
                    <Icon 
                      className={`h-6 w-6 transition-all duration-500 ${
                        isActive ? 'text-primary scale-125' : 'text-muted-foreground'
                      }`} 
                    />
                    <span 
                      className={`text-xs font-medium mt-1 transition-colors duration-500 ${
                        isActive ? 'text-primary' : 'text-muted-foreground'
                      }`}
                    >
                      {node.label}
                    </span>
                  </CardContent>
                </Card>
              );
            })}

            {/* Central Vee node */}
            <Card
              className={`absolute w-32 h-32 flex items-center justify-center transition-all duration-1000 ${
                veeGlow 
                  ? 'bg-primary/30 border-primary shadow-card-lg shadow-primary/50 scale-125' 
                  : 'bg-card border-border'
              }`}
              style={{
                left: 'calc(50% - 4rem)',
                top: 'calc(50% - 4rem)',
              }}
            >
              <CardContent className="p-0 flex flex-col items-center justify-center">
                <img 
                  src="/lovable-uploads/d4e4fd8e-0df8-426d-a33c-048f8f8aa67b.png" 
                  alt="Vee Logo" 
                  className={`h-8 w-8 transition-all duration-1000 ${veeGlow ? 'scale-125 drop-shadow-card' : ''}`}
                />
                <span 
                  className={`text-sm font-bold mt-1 transition-all duration-1000 ${
                    veeGlow ? 'text-primary' : 'text-muted-foreground'
                  }`}
                >
                  Vee
                </span>
                {veeGlow && (
                  <div className="absolute inset-0 rounded-ds-12 bg-primary/10 blur-xl animate-pulse"></div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="text-center mt-12 animate-fade-in" style={{ animationDelay: '3s' }}>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto italic">
            "When everything connects, magic happens. When teams align, companies win."
          </p>
        </div>
      </div>
    </section>
  );
}