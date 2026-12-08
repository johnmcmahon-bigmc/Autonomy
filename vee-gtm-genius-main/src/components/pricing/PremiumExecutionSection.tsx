import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { PREMIUM_EXECUTION } from '@/lib/pricingData';

const CATEGORY_COLORS: Record<string, string> = {
  'Premium Data': 'bg-[#ECF5FF] text-[#0D4BA8] border-[#E1DBFF]',
  'Premium Delivery': 'bg-[#ECF5FF] text-[#0D4BA8] border-[#E1DBFF]',
  'Generative Assets': 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]',
};

export function PremiumExecutionSection() {
  return (
    <section data-header-theme="light" className="py-20 px-4 bg-white">
      <div className="container mx-auto max-w-5xl">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-foreground mb-3">
            Premium Execution
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            High-ROI outcomes that justify every credit. Data enrichment,
            direct-to-device delivery, and generative assets that replace hours
            of manual work.
          </p>
        </div>

        <div className="space-y-12">
          {PREMIUM_EXECUTION.map((group, groupIndex) => (
            <motion.div
              key={group.category}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.4,
                delay: groupIndex * 0.1,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <Badge
                className={`mb-4 text-sm font-semibold px-3 py-1 ${
                  CATEGORY_COLORS[group.category] || ''
                }`}
              >
                {group.category}
              </Badge>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.items.map((item) => (
                  <Card
                    key={item.name}
                    className="border border-border hover:border-border/80 transition-colors"
                  >
                    <CardContent className="p-5">
                      <div className="flex items-start gap-3">
                        <img
                          src={getIntegrationIcon(item.icon)}
                          alt={`${item.name} logo`}
                          className="h-8 w-8 object-contain shrink-0 mt-0.5"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <h4 className="text-sm font-semibold text-foreground truncate">
                              {item.name}
                            </h4>
                            <span className="text-sm font-bold text-corp-accent shrink-0">
                              {item.credits}{' '}
                              <span className="font-normal text-muted-foreground text-xs">
                                credits
                              </span>
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
