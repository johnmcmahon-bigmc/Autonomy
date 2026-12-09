import { useState } from 'react';
import { ChevronDown, ChevronRight, Check } from '@/components/icons/ds';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { cn } from '@/lib/utils';

const ACCENT = '#594CE8';

interface Props {
  question: string;
  options?: string[];
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  defaultOpen?: boolean;
}

// Map common channel keywords surfaced in clarify_context questions to a
// recognisable integration logo (Slack / Email / Teams / HubSpot / Linear …).
// Falls back to the Vee mark when no keyword matches.
const KEYWORD_TO_ASSET: Array<[RegExp, string]> = [
  [/slack/i, 'Slack'],
  [/teams|microsoft teams/i, 'MS Teams'],
  [/email|inbox|mail/i, 'Outlook'],
  [/gmail/i, 'Gmail' as string],
  [/hubspot/i, 'HubSpot'],
  [/salesforce/i, 'Salesforce'],
  [/pipedrive/i, 'Pipedrive'],
  [/linear/i, 'Linear'],
  [/jira/i, 'Jira'],
  [/notion/i, 'Notion'],
  [/productboard/i, 'Productboard'],
  [/zoom/i, 'Zoom'],
  [/calendar/i, 'Google Calendar'],
];

function pickAsset(question: string): string {
  for (const [rx, asset] of KEYWORD_TO_ASSET) {
    if (rx.test(question)) return getIntegrationIcon(asset);
  }
  return getIntegrationIcon('Vee');
}

export function ClarificationPanel({
  question,
  options,
  value,
  onChange,
  onSubmit,
  defaultOpen = false,
}: Props) {
  const [open, setOpen] = useState<boolean>(defaultOpen);
  const answered = value.trim().length > 0;
  const iconUrl = pickAsset(question);

  return (
    <div
      className={cn(
        'rounded-ds-12 border bg-white/70 dark:bg-[#14171E]/60 backdrop-blur-sm transition-colors',
        answered ? 'border-primary/40' : 'border-border/70 hover:border-primary/30',
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left"
      >
        <img
          src={iconUrl}
          alt=""
          className="h-5 w-5 rounded-ds-4 object-contain shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground truncate">
            {question}
          </p>
          {answered && (
            <p className="text-[11px] text-muted-foreground truncate mt-0.5">
              Answer: <span className="text-foreground">{value}</span>
            </p>
          )}
        </div>
        <span className="text-[10px] text-muted-foreground shrink-0">
          {answered ? <Check className="h-3.5 w-3.5" style={{ color: ACCENT }} /> : 'optional'}
        </span>
        {open ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-3 pb-3 -mt-1">
          <div className="ml-7 border-t border-border/50 pt-2.5">
            {options && options.length > 0 ? (
              <div className="flex flex-col gap-1">
                {options.map((opt) => {
                  const selected = value === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChange(selected ? '' : opt)}
                      className={cn(
                        'flex items-center justify-between w-full text-left text-sm rounded-ds-8 px-2.5 py-2 border transition-colors',
                        selected
                          ? 'border-primary bg-primary/10 text-foreground'
                          : 'border-border/60 hover:border-primary/40 hover:bg-muted/40 text-foreground',
                      )}
                    >
                      <span>{opt}</span>
                      {selected && <Check className="h-3.5 w-3.5" style={{ color: ACCENT }} />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <textarea
                rows={2}
                placeholder="Type your answer… (leave blank to skip)"
                className="w-full text-sm bg-background border border-border/70 rounded-ds-8 px-3 py-2 outline-none focus:border-primary/60 transition-colors resize-y"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    onSubmit();
                  }
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
