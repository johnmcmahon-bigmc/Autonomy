import { useState } from 'react';
import { MessageCircle, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { MetaLabel } from '@/components/stars/canvas/conversationModalKit';
import type { ServiceArea } from '@/data/serviceAreaRegistry';

interface GuidanceState {
  tone: string;
  readingAge: string;
  answerLength: string;
  empathy: string;
  plainEnglish: boolean;
  multilingual: boolean;
  citation: string;
  prohibited: string;
  sayIDontKnow: string;
  whenToClarify: string;
  whenToEscalate: string;
}

const SELECT = 'mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

export function TrainGuidancePanel({ area }: { area: ServiceArea }) {
  const [g, setG] = useState<GuidanceState>({
    tone: area.guidance.tone,
    readingAge: area.guidance.readingAge,
    answerLength: area.guidance.answerLength,
    empathy: 'High',
    plainEnglish: true,
    multilingual: true,
    citation: 'When answering from policy',
    prohibited: 'No firm promises on dates; no legal advice; no admission of liability',
    sayIDontKnow: 'When the approved knowledge does not cover the question',
    whenToClarify: 'When the intent confidence is below threshold or a required field is ambiguous',
    whenToEscalate: 'On safeguarding, vulnerability, complaint risk or explicit request for a human',
  });
  const patch = <K extends keyof GuidanceState>(k: K, v: GuidanceState[K]) => setG((p) => ({ ...p, [k]: v }));
  const [dirty, setDirty] = useState(false);
  const set = <K extends keyof GuidanceState>(k: K, v: GuidanceState[K]) => { patch(k, v); setDirty(true); };

  return (
    <div className="space-y-4">
      <Card className="p-4 bg-mt-accent/5 border-mt-accent/15 flex items-start gap-2">
        <Sparkles className="h-4 w-4 text-mt-accent mt-0.5 shrink-0" />
        <p className="text-xs text-muted-foreground">
          This behaviour profile is inherited by every <span className="font-medium text-foreground">Conversation Response</span> node in {area.name},
          so replies stay consistent, plain and on-tone across channels.
        </p>
      </Card>

      <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <MetaLabel>Tone</MetaLabel>
            <Input value={g.tone} onChange={(e) => set('tone', e.target.value)} className="mt-1.5 h-9 text-sm bg-background border-input rounded-ds-8" />
          </div>
          <div>
            <MetaLabel>Empathy level</MetaLabel>
            <select value={g.empathy} onChange={(e) => set('empathy', e.target.value)} className={SELECT}>
              {['Standard', 'High', 'Very high'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <div>
            <MetaLabel>Reading age</MetaLabel>
            <select value={g.readingAge} onChange={(e) => set('readingAge', e.target.value)} className={SELECT}>
              {['Age 9', 'Age 12', 'Age 16'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <div>
            <MetaLabel>Answer length</MetaLabel>
            <select value={g.answerLength} onChange={(e) => set('answerLength', e.target.value)} className={SELECT}>
              {['One line', 'Short — 2–3 sentences', 'Short with next steps', 'Structured'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <div>
            <MetaLabel>Citation requirement</MetaLabel>
            <select value={g.citation} onChange={(e) => set('citation', e.target.value)} className={SELECT}>
              {['Always', 'When answering from policy', 'Never'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <div className="flex items-end gap-4 pb-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={g.plainEnglish} onChange={(e) => set('plainEnglish', e.target.checked)} className="h-3.5 w-3.5 accent-mt-accent" />
              <span className="text-xs text-muted-foreground">Plain English required</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={g.multilingual} onChange={(e) => set('multilingual', e.target.checked)} className="h-3.5 w-3.5 accent-mt-accent" />
              <span className="text-xs text-muted-foreground">Multilingual</span>
            </label>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <MetaLabel>Prohibited wording</MetaLabel>
            <textarea value={g.prohibited} onChange={(e) => set('prohibited', e.target.value)} rows={2}
              className="mt-1.5 w-full rounded-ds-8 border border-input bg-background px-3 py-2 text-xs resize-y focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <MetaLabel>Say “I don’t know” when</MetaLabel>
              <textarea value={g.sayIDontKnow} onChange={(e) => set('sayIDontKnow', e.target.value)} rows={3}
                className="mt-1.5 w-full rounded-ds-8 border border-input bg-background px-3 py-2 text-xs resize-y focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <MetaLabel>Clarify when</MetaLabel>
              <textarea value={g.whenToClarify} onChange={(e) => set('whenToClarify', e.target.value)} rows={3}
                className="mt-1.5 w-full rounded-ds-8 border border-input bg-background px-3 py-2 text-xs resize-y focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <MetaLabel>Escalate when</MetaLabel>
              <textarea value={g.whenToEscalate} onChange={(e) => set('whenToEscalate', e.target.value)} rows={3}
                className="mt-1.5 w-full rounded-ds-8 border border-input bg-background px-3 py-2 text-xs resize-y focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between mt-4 pt-4 border-t border-border/40">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <MessageCircle className="h-3.5 w-3.5" /> Applies to all Conversation Response nodes in {area.name}
          </span>
          <button
            disabled={!dirty}
            onClick={() => setDirty(false)}
            className="rounded-full px-4 h-8 text-xs font-semibold text-mt-accent-fg disabled:opacity-40"
            style={{ backgroundColor: area.accent }}
          >
            {dirty ? 'Save guidance' : 'Saved'}
          </button>
        </div>
      </Card>
    </div>
  );
}
