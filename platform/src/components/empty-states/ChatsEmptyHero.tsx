import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, MessageSquare, Star, Users, Package, BarChart3 } from '@/components/icons/ds';
import { Button } from '@/components/ui/button';
import { COMMON_QUESTIONS } from '@/components/chat/chatCardUtils';
import { CommonQuestionCard } from '@/components/chat/CommonQuestionCard';
import { HeroPanel } from './HeroPanel';
import { ConnectStackPanel } from './ConnectStackPanel';
import { cn } from '@/lib/utils';

const CATEGORY_CHIPS = [
  { label: 'Pipeline', icon: BarChart3 },
  { label: 'Launches', icon: Star },
  { label: 'Competitors', icon: Users },
  { label: 'Customers', icon: Users },
  { label: 'Product', icon: Package },
] as const;

interface Props {
  onAsk: (prompt: string) => void;
}

export function ChatsEmptyHero({ onAsk }: Props) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onAsk(trimmed);
  };

  return (
    <div className="space-y-4">
      <HeroPanel
        pillLabel="Vee AI"
        title={
          <>
            Ask anything.
            <span className="block">
              Get answers that{' '}
              <span className="bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] bg-clip-text text-transparent">
                drive impact.
              </span>
            </span>
          </>
        }
        description="Vee connects your data, apps, and teams to give you clear, trusted answers — instantly."
        body={
          <div className="space-y-3 max-w-lg">
            <form onSubmit={submit} className="relative">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask your first question..."
                className="w-full h-12 pr-12 pl-4 rounded-full bg-white border border-[#E1DBFF] text-sm placeholder:text-muted-foreground focus:outline-none focus:border-[#594CE8] focus:ring-2 focus:ring-[#594CE8]/20"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                className={cn(
                  'absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full grid place-items-center transition-all',
                  draft.trim()
                    ? 'bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] text-white hover:opacity-95'
                    : 'bg-[#F0EBFF] text-[#A99CFF]',
                )}
                aria-label="Ask"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_CHIPS.map(({ label, icon: Icon }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => onAsk(`Tell me about ${label.toLowerCase()}.`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E1DBFF] text-xs font-medium text-foreground hover:border-[#594CE8] hover:text-[#594CE8] transition-colors"
                >
                  <Icon className="h-3 w-3" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        }
        illustrationSrc="/empty-states/Chats.png"
        illustrationAlt="Vee AI"
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)] gap-4">
        <section className="rounded-[24px] border border-[#E1DBFF] bg-white p-5 shadow-[0_2px_12px_rgba(89,76,232,0.05)]">
          <div className="flex items-end justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-foreground inline-flex items-center gap-2">
                <span className="text-[#594CE8]">✨</span>
                Try these example questions
              </h3>
              <p className="text-xs text-muted-foreground">Click a question to see example answers from your data.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/discover')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#594CE8] hover:underline"
            >
              View all examples
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
            {COMMON_QUESTIONS.slice(0, 5).map((q) => (
              <CommonQuestionCard
                key={q.title}
                question={q}
                onClick={() => onAsk(q.prompt)}
              />
            ))}
          </div>
        </section>

        <aside className="rounded-[24px] border border-[#E1DBFF] bg-white p-5 shadow-[0_2px_12px_rgba(89,76,232,0.05)] flex flex-col">
          <div className="flex items-start justify-between mb-1">
            <p className="text-sm font-semibold text-foreground">Turn answers into agents</p>
            <span className="h-7 w-7 grid place-items-center rounded-full bg-[#F0EBFF] text-[#594CE8]">
              <MessageSquare className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mb-3">
            Save your best questions as agents so your team can reuse them anytime.
          </p>
          <ul className="space-y-2 text-xs text-foreground flex-1">
            <li className="flex gap-2"><span className="text-[#594CE8]">•</span> Revisit &amp; reuse — save questions you ask often</li>
            <li className="flex gap-2"><span className="text-[#594CE8]">•</span> Share with your team — keep everyone aligned</li>
            <li className="flex gap-2"><span className="text-[#594CE8]">•</span> Automate insights — let agents run and notify you</li>
          </ul>
          <Button
            onClick={() => navigate('/star-registry')}
            className="mt-4 w-full rounded-full bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] text-white hover:opacity-95"
          >
            Create your first agent
          </Button>
        </aside>
      </div>

      <ConnectStackPanel className="lg:hidden" />
    </div>
  );
}
