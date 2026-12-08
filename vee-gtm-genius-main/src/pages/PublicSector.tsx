import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Cable, Wrench, Sparkles, Landmark } from 'lucide-react';
import { GitBranch, ArrowRight } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PUBLIC_SECTOR_TEMPLATES } from '@/data/publicSectorTemplates';
import { PublicSectorDirectory } from '@/components/publicSector/PublicSectorDirectory';

const primitives: {
  key: 'skills' | 'connectors' | 'tools' | 'policies' | 'procedures';
  icon: typeof Sparkles;
  name: string;
  body: string;
}[] = [
  { key: 'skills',     icon: Sparkles,   name: 'Skills',     body: 'What an agent can do — triage a repair, recalculate an award, redact a document, draft a decision.' },
  { key: 'connectors', icon: Cable,      name: 'Connectors', body: 'What it can reach — NEC Housing, Capita Academy, Idox Uniform, GOV.UK Notify, the MASH.' },
  { key: 'tools',      icon: Wrench,     name: 'Tools',      body: 'How it acts — a call to a system of record, a form submission, a scheduled outbound message.' },
  { key: 'policies',   icon: ShieldCheck,name: 'Policies',   body: 'What it must and must not do — statutory duties, data-minimisation, safeguarding, accessibility.' },
  { key: 'procedures', icon: GitBranch,  name: 'Procedures', body: 'How a public service is actually delivered, step by step — the canvas is the procedure.' },
];

export default function PublicSector() {
  const [dir, setDir] = useState<null | 'skills' | 'connectors' | 'policies'>(null);

  const openFor = (k: typeof primitives[number]['key']) => {
    if (k === 'skills' || k === 'connectors' || k === 'policies') setDir(k);
  };

  return (
    <div className="mx-auto max-w-6xl py-10 px-4">
      <div className="flex items-center gap-2 mb-4">
        <Landmark className="h-5 w-5 text-[#065F46]" />
        <Badge className="bg-[#065F46]/10 text-[#065F46] border-[#065F46]/20" variant="outline">
          Public Sector · Demo mode
        </Badge>
      </div>

      <h1 className="text-4xl font-semibold text-foreground max-w-3xl leading-tight">
        Autonomous Public Services on Vee
      </h1>
      <p className="text-lg text-muted-foreground mt-3 max-w-3xl">
        The same DAG, canvas and registry Vee uses for GTM — reframed for local and central government.
        Skills, connectors and tools you already know; policies and procedures as first-class citizens.
      </p>

      <div className="mt-6">
        <Button asChild className="bg-[#0F766E] hover:bg-[#0F766E]/90 text-[#F8F8FF]">
          <Link to="/public-services">
            Open the Public Services workspace <ArrowRight className="h-4 w-4 ml-1.5" />
          </Link>
        </Button>
        <p className="text-xs text-muted-foreground mt-2">
          Service areas, ontology, train, canvas, test, deploy, analyse and operator — the full operating layer.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-8 items-stretch">
        {primitives.map((p) => {
          const clickable = p.key === 'skills' || p.key === 'connectors' || p.key === 'policies';
          const content = (
            <Card
              className={`p-4 h-full flex flex-col border-[#065F46]/20 bg-white/60 backdrop-blur-sm ${clickable ? 'cursor-pointer hover:border-[#065F46]/50 hover:shadow-sm transition-all' : ''}`}
            >
              <div className="w-9 h-9 rounded-full bg-[#065F46]/10 flex items-center justify-center mb-3">
                <p.icon className="h-4 w-4 text-[#065F46]" />
              </div>
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                {p.name}
                {clickable && <ArrowRight className="h-3 w-3 text-[#065F46]" />}
              </h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{p.body}</p>
            </Card>
          );
          if (!clickable) return <div key={p.key} className="h-full">{content}</div>;
          return (
            <button key={p.key} type="button" onClick={() => openFor(p.key)} className="text-left h-full">
              {content}
            </button>
          );
        })}
      </div>


      <div className="flex items-center justify-between mt-12 mb-4">
        <div>
          <h2 className="text-xl font-semibold text-foreground">Service Routine templates</h2>
          <p className="text-sm text-muted-foreground">Open a template to walk through it on the canvas.</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDir('skills')}
            className="text-[#065F46] border-[#065F46]/30 hover:bg-[#065F46]/10 hover:text-[#065F46] hover:border-[#065F46]/50"
          >
            <Sparkles className="h-3.5 w-3.5 mr-1.5" /> Skills
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDir('connectors')}
            className="text-[#065F46] border-[#065F46]/30 hover:bg-[#065F46]/10 hover:text-[#065F46] hover:border-[#065F46]/50"
          >
            <Cable className="h-3.5 w-3.5 mr-1.5" /> Connectors
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="text-[#065F46] border-[#065F46]/30 hover:bg-[#065F46]/10 hover:text-[#065F46] hover:border-[#065F46]/50"
          >
            <Link to="/policies">
              <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
              Policies
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4 items-stretch">
        {PUBLIC_SECTOR_TEMPLATES.map((t) => (
          <Card key={t.id} className="p-5 h-full flex flex-col hover:border-[#065F46]/40 hover:shadow-card transition-all">
            <Badge className="bg-[#065F46]/10 text-[#065F46] border-[#065F46]/20 mb-3 capitalize self-start" variant="outline">
              {t.domain}
            </Badge>
            <h3 className="text-base font-semibold text-foreground">{t.title}</h3>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed flex-1">{t.summary}</p>
            <Button asChild variant="ghost" size="sm" className="mt-4 -ml-2 text-[#065F46] hover:bg-[#065F46]/10 hover:text-[#065F46] self-start">
              <Link to={`/public-sector/routines/${t.id}`}>
                Open on canvas <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Link>
            </Button>
          </Card>
        ))}
      </div>


      <div className="mt-14 rounded-ds-24 bg-gradient-to-br from-[#065F46]/10 to-transparent p-6 border border-[#065F46]/20">
        <h3 className="text-lg font-semibold text-foreground">Why this matters</h3>
        <p className="text-sm text-muted-foreground mt-2 max-w-3xl leading-relaxed">
          Vee already models Skills (what agents do), Connectors (what they reach) and Tools (how they act).
          Public Sector mode adds Policies and Procedures — the two primitives that turn "an agent doing work"
          into "a public service being delivered accountably". Every material step is loggable and reconstructable
          for an ombudsman, and every guardrail traces back to a statute, regulation or standard.
        </p>
      </div>

      <PublicSectorDirectory
        open={dir !== null}
        onClose={() => setDir(null)}
        initialTab={dir ?? 'skills'}
      />
    </div>
  );
}
