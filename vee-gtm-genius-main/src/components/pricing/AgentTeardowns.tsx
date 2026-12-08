import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@/components/ui/accordion';
import { AgentTeardownFlow } from './AgentTeardownFlow';
import { AGENT_TEARDOWNS } from '@/lib/pricingData';

function costBadgeColor(credits: number): string {
  if (credits <= 10) return 'bg-[#F5F3FF] text-[#323052] border-[#E1DBFF]';
  if (credits <= 50) return 'bg-[#ECF5FF] text-[#0D4BA8] border-[#E1DBFF]';
  if (credits <= 100) return 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]';
  return 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]';
}

export function AgentTeardowns() {
  return (
    <section data-header-theme="light" className="py-20 px-4 bg-muted/30">
      <div className="container mx-auto max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl font-bold text-foreground mb-3">
            See exactly what agents cost
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Real workflows, real credit costs. Every node is broken down so you
            know exactly where your credits go — and how much you save with
            unmetered connective tissue.
          </p>
        </motion.div>

        <Accordion type="single" collapsible className="space-y-2">
          {AGENT_TEARDOWNS.map((teardown, index) => (
            <motion.div
              key={teardown.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.3,
                delay: index * 0.03,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <AccordionItem
                value={teardown.id}
                className="border border-border/60 rounded-ds-12 px-4 bg-white"
              >
                <AccordionTrigger className="hover:no-underline py-4">
                  <div className="flex items-center gap-3 flex-1 min-w-0 text-left">
                    <span className="text-sm font-semibold text-foreground truncate">
                      {teardown.name}
                    </span>
                    <Badge
                      className={`shrink-0 text-xs font-bold ${costBadgeColor(
                        teardown.totalCredits
                      )}`}
                    >
                      {teardown.totalCredits} Credits
                    </Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-4">
                  <AgentTeardownFlow teardown={teardown} />
                </AccordionContent>
              </AccordionItem>
            </motion.div>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
