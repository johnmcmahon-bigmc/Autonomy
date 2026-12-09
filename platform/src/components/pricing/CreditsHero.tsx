import { motion } from 'framer-motion';
import { ArrowLeft } from "@/components/icons/ds";
import { Link } from 'react-router-dom';

export function CreditsHero() {
  return (
    <section
      data-header-theme="dark"
      className="relative overflow-hidden px-4 flex flex-col items-center justify-center text-center"
      style={{
        background:
          'linear-gradient(135deg, rgb(72, 0, 140) 0%, rgb(30, 0, 80) 50%, rgb(100, 20, 60) 100%)',
        minHeight: '45vh',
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
        {/* Breadcrumb */}
        <Link
          to="/pricing"
          className="inline-flex items-center gap-1.5 text-corp-violet-white/50 hover:text-corp-violet-white/80 text-sm mb-8 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Pricing
        </Link>

        <h1
          className="font-bold mb-4 leading-tight tracking-tight text-corp-violet-white"
          style={{ fontSize: 'clamp(2.2rem, 5vw, 3.5rem)' }}
        >
          We don't tax your logic.{' '}
          <span
            style={{
              WebkitTextFillColor: 'transparent',
              backgroundImage:
                'linear-gradient(90deg, #ffffff 0%, #E1DBFF 55%, #E1DBFF 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
            }}
          >
            You only pay for outcomes.
          </span>
        </h1>

        <p className="text-lg sm:text-xl text-corp-violet-white/70 max-w-2xl mx-auto leading-relaxed">
          Generic automation tools charge you every time data moves from one step
          to another. If you build a complex revenue workflow, you are penalised
          for being thorough. Vee is different. We provide the connective
          tissue — CRM syncing, routing, and formatting — completely free. You only
          spend Vee Credits on cognitive reasoning and premium outcomes.
        </p>
      </motion.div>
    </section>
  );
}
