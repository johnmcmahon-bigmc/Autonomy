import { Card, CardContent } from "@/components/ui/card";
import { ArrowRight, FileText, Brain, Target, BarChart3 } from "@/components/icons/ds";
import { VeeShield } from '@/components/icons/VeeIcons';

const inputSources = [
  { icon: FileText, label: 'Documents' },
  { icon: BarChart3, label: 'Deals' },
  { icon: Target, label: 'Feedback' },
  { icon: Brain, label: 'AI R&D' },
];

const outputs = [
  { icon: Target, label: 'GTM Strategy' },
  { icon: VeeShield, label: 'Battlecards' },
  { icon: BarChart3, label: 'Roadmap Recommendations' },
  { icon: Brain, label: 'Strategy Suggestions' },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-20 px-4 min-h-screen flex items-center">
      <div className="container mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-5xl font-bold mb-6 text-foreground">
            How Vee Works
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Our AI engine transforms your scattered data into strategic GTM assets.
          </p>
        </div>
        
        <div className="flex flex-col lg:flex-row items-center justify-center space-y-8 lg:space-y-0 lg:space-x-8">
          {/* Inputs */}
          <div className="flex flex-col space-y-4">
            <h3 className="text-xl font-semibold text-center text-foreground mb-4">Inputs</h3>
            {inputSources.map((input, index) => (
              <Card key={index} className="glassmorphic-panel hover-scale">
                <CardContent className="p-6 flex items-center space-x-4">
                  <input.icon className="h-8 w-8 text-primary" />
                  <span className="text-lg font-medium text-foreground">
                    {input.label}
                  </span>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Arrow */}
          <div className="flex items-center">
            <ArrowRight className="h-12 w-12 text-primary animate-pulse" />
          </div>

          {/* GTM AI Engine */}
          <Card className="glassmorphic-panel mx-8">
            <CardContent className="p-8 text-center">
              <Brain className="h-16 w-16 text-primary mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-foreground mb-2">
                GTM AI Engine
              </h3>
              <p className="text-muted-foreground mb-4">
                Agent memory, integrations, secure AI sandboxing
              </p>
              <div className="flex space-x-2 justify-center">
                {[1, 2, 3].map((dot) => (
                  <div 
                    key={dot}
                    className="w-2 h-2 bg-primary rounded-full animate-pulse"
                    style={{ animationDelay: `${dot * 0.2}s` }}
                  ></div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Arrow */}
          <div className="flex items-center">
            <ArrowRight className="h-12 w-12 text-primary animate-pulse" />
          </div>

          {/* Outputs */}
          <div className="flex flex-col space-y-4">
            <h3 className="text-xl font-semibold text-center text-foreground mb-4">Outputs</h3>
            {outputs.map((output, index) => (
              <Card key={index} className="glassmorphic-panel hover-scale">
                <CardContent className="p-6 flex items-center space-x-4">
                  <output.icon className="h-8 w-8 text-primary" />
                  <span className="text-lg font-medium text-foreground">
                    {output.label}
                  </span>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}