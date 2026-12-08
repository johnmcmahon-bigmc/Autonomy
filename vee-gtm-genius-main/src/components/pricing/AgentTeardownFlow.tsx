import { ArrowRight } from "@/components/icons/ds";
import { getIntegrationIcon } from '@/lib/integrationIcons';
import type { AgentTeardown } from '@/lib/pricingData';

interface AgentTeardownFlowProps {
  teardown: AgentTeardown;
}

function creditColor(credits: number): string {
  if (credits === 0) return 'text-[#323052] bg-[#F5F3FF]';
  if (credits <= 10) return 'text-[#0D4BA8] bg-[#ECF5FF]';
  if (credits <= 40) return 'text-[#594CE8] bg-[#F5F3FF]';
  return 'text-[#594CE8] bg-[#F5F3FF]';
}

export function AgentTeardownFlow({ teardown }: AgentTeardownFlowProps) {
  return (
    <div className="space-y-4">
      {/* Flow steps — horizontal on desktop, vertical on mobile */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-1 flex-wrap">
        {teardown.steps.map((step, index) => (
          <div key={index} className="flex items-center gap-1">
            {/* Step node */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-ds-8 border border-border/60 bg-white min-w-0">
              {step.icon && (
                <img
                  src={getIntegrationIcon(step.icon)}
                  alt=""
                  className="h-4 w-4 object-contain shrink-0"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              )}
              <span className="text-xs text-foreground whitespace-nowrap">
                {step.label}
              </span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${creditColor(
                  step.credits
                )}`}
              >
                {step.credits === 0 ? 'FREE' : `${step.credits}`}
              </span>
            </div>

            {/* Arrow between steps */}
            {index < teardown.steps.length - 1 && (
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0 hidden sm:block" />
            )}
          </div>
        ))}
      </div>

      {/* Math expression */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-muted-foreground">Total:</span>
        <span className="font-mono text-sm bg-muted/50 px-3 py-1 rounded-md inline-flex items-center gap-1">
          <span className="text-muted-foreground">
            {teardown.mathExpression.split('=')[0].trim()} ={' '}
          </span>
          <span className="font-bold text-corp-accent">
            {teardown.totalCredits} Credits
          </span>
        </span>
      </div>
    </div>
  );
}
