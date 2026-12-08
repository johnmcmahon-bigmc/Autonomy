import { ArrowRight } from 'lucide-react';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import type { CommonQuestion } from './chatCardUtils';

interface CommonQuestionCardProps {
  question: CommonQuestion;
  onClick: () => void;
}

/**
 * One prompt suggestion in the Common Questions section. Mirrors the
 * pattern from `WorkspaceLanding`'s QUESTION_CARDS but rendered as a wider
 * card so the description has room to breathe — that section was
 * deliberately compact for the empty-state "Ask a question" mode, but on
 * My Chats the cards are more prominent.
 */
export function CommonQuestionCard({ question, onClick }: CommonQuestionCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="vee-liquid-surface group flex flex-col items-start gap-3 px-5 py-5 rounded-ds-12 bg-card/45 hover:bg-card/65 text-left transition-all duration-200 hover:-translate-y-0.5 w-full h-full min-h-[140px] border border-border/30 shadow-card hover:shadow-card-lg"
    >
      <div className="flex w-full items-center justify-between gap-3">
        <div className="flex gap-1 items-center">
          {question.integrations.slice(0, 3).map((name) => (
            <img
              key={name}
              src={getIntegrationIcon(name)}
              alt={name}
              className="h-5 w-5 object-contain rounded-sm"
              loading="lazy"
            />
          ))}
        </div>
        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
      </div>
      {/* flex-1 spacer pushes the title+description block down so the
          icon row sits at the top and content fills the card vertically.
          Without it, the cards collapse to content height and the 2x3
          grid ends up shorter than the Agent Opportunity tile beside
          it — recent-chats below then overlapped that taller column. */}
      <div className="flex-1" aria-hidden="true" />
      <div className="space-y-1.5 w-full">
        <p className="text-sm font-semibold text-foreground leading-tight">{question.title}</p>
        <p className="text-[12px] text-muted-foreground leading-snug line-clamp-2">
          {question.description}
        </p>
      </div>
    </button>
  );
}
