import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { COGNITIVE_ENGINES } from '@/lib/pricingData';

const TIER_COLORS: Record<string, string> = {
  'Fast AI': 'bg-[#ECF5FF] text-[#0D4BA8] border-[#E1DBFF]',
  'Balanced AI': 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]',
  'Smart AI': 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]',
};

export function CognitiveEnginesSection() {
  return (
    <section data-header-theme="light" className="py-20 px-4 bg-muted/30">
      <div className="container mx-auto max-w-5xl">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-foreground mb-3">
            The Cognitive Engines
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Predictable, flat-rate AI. Choose the intelligence tier that matches
            the complexity of the task — from rapid triage to deep strategic
            reasoning.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {COGNITIVE_ENGINES.map((engine, index) => (
            <motion.div
              key={engine.tier}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.4,
                delay: index * 0.1,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <Card className="h-full border border-border">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <Badge
                      className={`text-sm font-semibold px-3 py-1 ${
                        TIER_COLORS[engine.tier] || ''
                      }`}
                    >
                      {engine.tier}
                    </Badge>
                    <span className="text-2xl font-bold text-foreground">
                      {engine.credits}{' '}
                      <span className="text-sm font-normal text-muted-foreground">
                        credits
                      </span>
                    </span>
                  </div>

                  {/* Model logos */}
                  <div className="flex items-center gap-3 mb-4">
                    {engine.modelIcons.map((icon) => (
                      <img
                        key={icon}
                        src={getIntegrationIcon(icon)}
                        alt={`${icon} logo`}
                        className="h-6 w-6 object-contain"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ))}
                  </div>

                  {/* Model names */}
                  <div className="mb-4">
                    {engine.models.map((model) => (
                      <p
                        key={model}
                        className="text-xs text-muted-foreground"
                      >
                        {model}
                      </p>
                    ))}
                  </div>

                  <p className="text-sm text-foreground leading-relaxed">
                    {engine.description}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
