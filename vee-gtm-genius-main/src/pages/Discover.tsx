import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { ParticleFaceMorph } from '@/components/discover/ParticleFaceMorph';
import { Search, X, ArrowRight } from "@/components/icons/ds";
import { AgentDiscoverCard } from '@/components/discover/AgentDiscoverCard';
import { PlaybookCard } from '@/components/discover/PlaybookCard';
import { CategoryFilter } from '@/components/discover/CategoryFilter';
import { useAgentSearch } from '@/hooks/useAgentSearch';
import { PLAYBOOKS, agentMatchesCategory, type CategoryId } from '@/data/playbooks';

// ─── Constants ───────────────────────────────────────────────────────────────
const TRENDING_VISIBLE = 8;

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function Discover() {
  const { results, query, setQuery, loading, agents } = useAgentSearch();
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
  const [showAllAgents, setShowAllAgents] = useState(false);

  function handleQueryChange(q: string) {
    setQuery(q);
    setShowAllAgents(false);
  }

  function handleSearch() {
    // Search is live — this is a no-op, but keeps the button accessible
  }

  // Filter playbooks by category
  const filteredPlaybooks = useMemo(() => {
    if (!activeCategory) return PLAYBOOKS;
    const catLabel = activeCategory === 'sales-revenue' ? 'Sales & Revenue'
      : activeCategory === 'product-strategy' ? 'Product Strategy'
      : activeCategory === 'customer-success' ? 'Customer Success'
      : 'Exec Operations';
    return PLAYBOOKS.filter(p => p.category === catLabel);
  }, [activeCategory]);

  // Filter agents by category (and search query)
  const filteredAgents = useMemo(() => {
    const base = query ? results : agents;
    if (!activeCategory) return base;
    return base.filter(a => agentMatchesCategory(a, activeCategory));
  }, [results, agents, query, activeCategory]);

  const trendingAgents = showAllAgents ? filteredAgents : filteredAgents.slice(0, TRENDING_VISIBLE);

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

      <PublicHeader />

      {/* ═══ HERO — full-viewport section with 3D particle face ═══════════ */}
      <section
        data-header-theme="dark"
        className="relative overflow-hidden px-4 sm:px-6 flex flex-col items-center justify-end"
        style={{
          minHeight: '100vh',
          paddingBottom: '64px',
        }}
      >
        {/* 3D Particle Face background */}
        <ParticleFaceMorph />

        {/* Hero content — sits above the 3D canvas at the bottom */}
        <div className="relative z-10 max-w-4xl mx-auto text-center w-full mt-auto">
          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="text-5xl sm:text-6xl lg:text-[4.5rem] text-corp-violet-white tracking-tight leading-[1.1] mb-12 drop-shadow-card-lg"
          >
            Agentic Workflows.
            <br />
            <span
              style={{
                WebkitTextFillColor: 'transparent',
                backgroundImage: 'linear-gradient(90deg, #ffffff 0%, #E1DBFF 55%, #E1DBFF 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
              }}
            >
              Human Outcomes.
            </span>
          </motion.h1>

          {/* ── Search bar ── */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.18 }}
            className="relative max-w-2xl mx-auto"
          >
            <div className="relative flex items-center rounded-full border border-[#323052] bg-[#10141A] focus-within:border-[#594CE8] focus-within:ring-1 focus-within:ring-[#594CE8] shadow-card-lg transition-all">
              <Search className="absolute left-5 h-5 w-5 text-[#918EB1] pointer-events-none" />
              <input
                type="text"
                placeholder="Search by role, metric, or intent..."
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="w-full bg-transparent px-4 py-3.5 pl-12 pr-32 text-base text-corp-violet-white placeholder:text-[#676597] outline-none rounded-full"
              />
              {query && (
                <button
                  onClick={() => handleQueryChange('')}
                  className="absolute right-28 text-corp-violet-white/30 hover:text-corp-violet-white transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                onClick={handleSearch}
                className="absolute right-2 rounded-full bg-[#594CE8] text-[#F8F8FF] px-6 py-2.5 text-sm font-[600] hover:bg-[#594CE8] transition-colors"
              >
                Find
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ═══ MAIN CONTENT — all dark ═══════════════════════════════════════ */}
      <main className="pb-20" style={{ backgroundColor: '#0c0c1d' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">

          {/* ── DISCOVER BY FUNCTION ── */}
          <section>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#676597] mb-4">
              Discover by Function
            </p>
            <CategoryFilter activeCategory={activeCategory} onSelect={setActiveCategory} />
          </section>

          {/* ── STRATEGIC PLAYBOOKS ── */}
          {filteredPlaybooks.length > 0 && (
            <section>
              <h2 className="text-xl font-bold text-corp-violet-white mb-6">Strategic Playbooks</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredPlaybooks.map((pb) => (
                  <PlaybookCard key={pb.id} playbook={pb} />
                ))}
              </div>
            </section>
          )}

          {/* ── TRENDING AGENTS ── */}
          <section>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-corp-violet-white">
                  {query ? 'Search Results' : showAllAgents ? 'All Agents' : 'Trending Agents'}
                </h2>
                {!query && !showAllAgents && (
                  <span className="w-2 h-2 rounded-full bg-[#52c49d] animate-pulse" />
                )}
              </div>
              {!query && !showAllAgents && filteredAgents.length > TRENDING_VISIBLE && (
                <button
                  onClick={() => setShowAllAgents(true)}
                  className="flex items-center gap-1 text-sm text-[#918EB1] hover:text-corp-violet-white transition-colors"
                >
                  View all {filteredAgents.length}+
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-72 rounded-ds-12 bg-white/[0.03] animate-pulse" />
                ))}
              </div>
            ) : filteredAgents.length === 0 ? (
              <div className="text-center py-20">
                <p className="text-sm font-medium text-[#918EB1]">No agents match your search</p>
                <button
                  onClick={() => { handleQueryChange(''); setActiveCategory(null); }}
                  className="text-sm text-[#594CE8] mt-2 hover:underline"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {trendingAgents.map((agent) => (
                    <AgentDiscoverCard key={agent.id} agent={agent} />
                  ))}
                </div>

                {/* Load more */}
                {!showAllAgents && filteredAgents.length > TRENDING_VISIBLE && (
                  <div className="flex justify-center pt-8">
                    <button
                      onClick={() => setShowAllAgents(true)}
                      className="flex items-center gap-2 rounded-ds-8 border border-white/[0.1] bg-white/[0.04] px-6 py-2.5 text-sm font-medium text-corp-violet-white/70 hover:bg-white/[0.08] hover:text-corp-violet-white transition-all"
                    >
                      View all {filteredAgents.length} agents
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
