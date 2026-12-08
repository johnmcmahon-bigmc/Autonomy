import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { CONNECTIVE_TISSUE_APPS } from '@/lib/pricingData';

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  'Systems of Record':
    'Unmetered. Agents freely read/write states, check pipelines, and sync tickets.',
  Communications:
    'Unmetered. Agents freely route internal alerts, format documents, and send standard emails.',
  Social:
    'Unmetered. Agents can freely post on your/your company\'s behalf.',
};

export function ConnectiveTissueGrid() {
  return (
    <section data-header-theme="light" className="py-20 px-4 bg-white">
      <div className="container mx-auto max-w-5xl">
        {/* Section header */}
        <div className="text-center mb-12">
          <Badge className="bg-[#F5F3FF] text-[#323052] border-[#E1DBFF] mb-4 text-sm font-semibold px-4 py-1">
            0 Credits — Completely Free
          </Badge>
          <h2 className="text-3xl font-bold text-foreground mb-3">
            The Zero-Cost Foundation
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Every integration below is unmetered. Build complex, multi-step
            workflows across your entire GTM stack without spending a single
            credit.
          </p>
        </div>

        {/* Logo grid */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
          {CONNECTIVE_TISSUE_APPS.map((app, index) => (
            <Tooltip key={app.name}>
              <TooltipTrigger asChild>
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    duration: 0.3,
                    delay: index * 0.02,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="flex flex-col items-center gap-2 p-3 rounded-ds-12 border border-border/50 hover:border-[#594CE8] hover:bg-[#F5F3FF]/30 transition-all cursor-default"
                >
                  <img
                    src={getIntegrationIcon(app.name)}
                    alt={`${app.displayName || app.name} logo`}
                    className="h-8 w-8 object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <span className="text-[11px] text-muted-foreground text-center leading-tight truncate w-full">
                    {app.displayName || app.name}
                  </span>
                  <span className="text-[10px] font-semibold text-[#323052]">
                    FREE
                  </span>
                </motion.div>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs text-xs">
                {CATEGORY_DESCRIPTIONS[app.category] || 'Unmetered. 0 credits.'}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </div>
    </section>
  );
}
