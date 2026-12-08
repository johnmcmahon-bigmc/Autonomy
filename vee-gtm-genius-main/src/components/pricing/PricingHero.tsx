import { motion } from 'framer-motion';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import type { BillingPeriod } from '@/lib/pricingData';

interface PricingHeroProps {
  billingPeriod: BillingPeriod;
  onPeriodChange: (period: BillingPeriod) => void;
}

export function PricingHero({ billingPeriod, onPeriodChange }: PricingHeroProps) {
  const isAnnual = billingPeriod === 'annual';

  return (
    <section
      data-header-theme="dark"
      className="relative overflow-hidden px-4 flex flex-col items-center justify-center text-center"
      style={{
        backgroundColor: '#323052',
        backgroundImage: "url('/agents-hero-bg.svg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center top',
        backgroundRepeat: 'no-repeat',
        minHeight: '50vh',
        paddingTop: '140px',
        paddingBottom: '64px',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 max-w-3xl mx-auto"
      >
        <h1
          className="font-bold mb-4 leading-tight tracking-tight text-corp-violet-white"
          style={{ fontSize: 'clamp(2.4rem, 5.5vw, 4rem)' }}
        >
          Pricing Built for{' '}
          <span
            style={{
              WebkitTextFillColor: 'transparent',
              backgroundImage:
                'linear-gradient(90deg, #ffffff 0%, #E1DBFF 55%, #E1DBFF 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
            }}
          >
            Outcomes.
          </span>
        </h1>

        <p className="text-lg sm:text-xl text-corp-violet-white/70 mb-10 max-w-2xl mx-auto leading-relaxed">
          Never pay for basic tasks. You only spend credits on the high-value AI
          and generative assets that power your go-to-market engine.
        </p>

        {/* Billing Toggle */}
        <div className="flex items-center justify-center gap-3">
          <span
            className={`text-sm font-medium transition-colors ${
              !isAnnual ? 'text-corp-violet-white' : 'text-corp-violet-white/50'
            }`}
          >
            Monthly
          </span>
          <Switch
            checked={isAnnual}
            onCheckedChange={(checked) =>
              onPeriodChange(checked ? 'annual' : 'monthly')
            }
            className="data-[state=checked]:bg-white/30 data-[state=unchecked]:bg-white/20 border-white/30"
          />
          <span
            className={`text-sm font-medium transition-colors ${
              isAnnual ? 'text-corp-violet-white' : 'text-corp-violet-white/50'
            }`}
          >
            Annually
          </span>
          {isAnnual && (
            <Badge className="bg-[#52c49d]/20 text-[#52c49d] border-[#52c49d]/30 text-xs">
              Save ~20%
            </Badge>
          )}
        </div>
      </motion.div>
    </section>
  );
}
