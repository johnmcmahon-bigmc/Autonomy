import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { ParticleFaceMorph } from '@/components/discover/ParticleFaceMorph';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useJoinWaitlist } from '@/hooks/useJoinWaitlist';
import { useToast } from '@/hooks/use-toast';
import SEO from '@/components/SEO';

const EMAIL_PATTERN = '[a-z0-9._%+\\-]+@[a-z0-9.\\-]+\\.[a-z]{2,}$';

export default function Waitlist() {
  const location = useLocation();
  const { toast } = useToast();
  const joinWaitlist = useJoinWaitlist();

  const formRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [submittedName, setSubmittedName] = useState<string | null>(null);

  // Scroll + focus when arriving with #join (triggered by the nav "Sign in" button).
  useEffect(() => {
    if (location.hash !== '#join') return;
    // Small delay so motion mount doesn't race the scroll.
    const t = setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      nameInputRef.current?.focus();
    }, 150);
    return () => clearTimeout(t);
  }, [location.key, location.hash]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = name.trim();
    try {
      await joinWaitlist.mutateAsync({
        name: trimmedName,
        company: company.trim(),
        work_email: workEmail.trim().toLowerCase(),
      });
      setSubmittedName(trimmedName);
    } catch (err: any) {
      const msg =
        err?.code === '23505'
          ? "You're already on the list — we'll be in touch."
          : err?.message || 'Something went wrong. Please try again.';
      toast({
        title: 'Could not join waitlist',
        description: msg,
        variant: 'destructive',
      });
    }
  }

  return (
    <div
      className="min-h-screen font-jakarta antialiased"
      style={{
        backgroundColor: '#323052',
        backgroundImage: "url('/agents-hero-bg.svg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center top',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed',
      }}
    >
      <SEO
        title="Join the Waitlist"
        description="Be first in line for Vee — the agentic GTM alignment OS that automates product, marketing, and sales execution."
        canonicalPath="/waitlist"
      />
      <PublicHeader />

      {/* ═══ HERO + FORM ═════════════════════════════════════════════════ */}
      <section
        data-header-theme="dark"
        className="relative overflow-hidden px-4 sm:px-6 flex flex-col items-center justify-center"
        style={{ minHeight: '100vh' }}
      >
        <ParticleFaceMorph />

        <div className="relative z-10 max-w-4xl mx-auto text-center w-full flex flex-col items-center gap-16">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="text-5xl sm:text-6xl lg:text-[4.5rem] text-corp-violet-white tracking-tight leading-[1.1] drop-shadow-card-lg"
          >
            Agentic Workflows.
            <br />
            <span
              style={{
                WebkitTextFillColor: 'transparent',
                backgroundImage:
                  'linear-gradient(90deg, #ffffff 0%, #E1DBFF 55%, #E1DBFF 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
              }}
            >
              Human Outcomes.
            </span>
          </motion.h1>

          <div className="w-full" ref={formRef} id="join">
            <p className="text-center uppercase tracking-[0.3em] text-xs font-semibold text-[#C7C7DF] mb-6">
              Make me a VIP for launch
            </p>

          <AnimatePresence mode="wait">
            {submittedName ? (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.4 }}
                className="rounded-ds-16 border border-white/10 backdrop-blur-md shadow-card-lg px-8 py-12 text-center"
                style={{ backgroundColor: 'rgba(21,25,33,0.8)' }}
              >
                <div
                  className="w-16 h-16 rounded-full mx-auto mb-6 flex items-center justify-center"
                  style={{ backgroundColor: 'rgba(89,76,232,0.15)' }}
                >
                  <VeeCircleCheck className="h-8 w-8" color="#594CE8" />
                </div>
                <h2 className="text-3xl text-corp-violet-white font-extrabold mb-4">
                  You're In, {submittedName}.
                </h2>
                <p className="max-w-xl mx-auto" style={{ color: '#C7C7DF' }}>
                  We're launching Summer 2026 and we can't wait for you to access Vee. It is
                  genuinely going to blow people's minds.
                </p>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3 }}
                onSubmit={handleSubmit}
                className="rounded-ds-16 border border-white/10 backdrop-blur-md shadow-card-lg p-4"
                style={{ backgroundColor: 'rgba(21,25,33,0.8)' }}
              >
                <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
                  <Input
                    ref={nameInputRef}
                    name="name"
                    type="text"
                    required
                    placeholder="Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="flex-1 h-12 bg-white/5 border-white/10 text-corp-violet-white placeholder:text-corp-violet-white/40 focus-visible:ring-[#594CE8]"
                  />
                  <Input
                    name="company"
                    type="text"
                    required
                    placeholder="Company"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="flex-1 h-12 bg-white/5 border-white/10 text-corp-violet-white placeholder:text-corp-violet-white/40 focus-visible:ring-[#594CE8]"
                  />
                  <Input
                    name="work_email"
                    type="email"
                    required
                    pattern={EMAIL_PATTERN}
                    title="Enter a valid work email"
                    placeholder="Work Email"
                    value={workEmail}
                    onChange={(e) => setWorkEmail(e.target.value)}
                    className="flex-1 h-12 bg-white/5 border-white/10 text-corp-violet-white placeholder:text-corp-violet-white/40 focus-visible:ring-[#594CE8]"
                  />
                  <Button
                    type="submit"
                    disabled={joinWaitlist.isPending}
                    className="h-12 px-8 bg-white text-black font-bold hover:bg-white/90 disabled:opacity-70"
                  >
                    {joinWaitlist.isPending ? 'Launching…' : 'Launch'}
                  </Button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
