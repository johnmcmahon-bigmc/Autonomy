import { useState, useCallback, useRef, useEffect } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import type { Segment } from '@/types/thinkNode';
import { serializeSegments } from '@/types/thinkNode';
import type { CanvasVariable } from '@/lib/variableResolver';
import { parseSegmentsFromTokenString } from '@/lib/parseSegmentsFromTokenString';

// ── Custom Send Arrow icon (matches workspace chat buttons) ──────────────────
function SendArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M18.07 8.50989L9.51002 4.22989C3.76002 1.34989 1.40002 3.70989 4.28002 9.45989L5.15002 11.1999C5.40002 11.7099 5.40002 12.2999 5.15002 12.8099L4.28002 14.5399C1.40002 20.2899 3.75002 22.6499 9.51002 19.7699L18.07 15.4899C21.91 13.5699 21.91 10.4299 18.07 8.50989ZM14.84 12.7499H9.44002C9.03002 12.7499 8.69002 12.4099 8.69002 11.9999C8.69002 11.5899 9.03002 11.2499 9.44002 11.2499H14.84C15.25 11.2499 15.59 11.5899 15.59 11.9999C15.59 12.4099 15.25 12.7499 14.84 12.7499Z" fill="currentColor"/>
    </svg>
  );
}

// ── Vee logo SVG (from PRD) ──────────────────────────────────────────────────
function VeeLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 84 72" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M82.9064 2.04165L74.7208 16.2195C74.1969 17.1269 72.8872 17.1269 72.3633 16.2195L65.2964 3.97927C65.0012 3.46792 64.4556 3.15292 63.8651 3.15292H61.8879C61.2974 3.15292 60.7518 3.46792 60.4566 3.97927L53.3897 16.2195C52.8658 17.1269 51.5561 17.1269 51.0322 16.2195L45.2784 6.25367C43.6737 3.47427 45.6796 2.67152e-06 48.889 2.67152e-06H81.7277C82.7755 2.67152e-06 83.4303 1.13425 82.9064 2.04165ZM60.3966 36.5223H22.6942C21.6464 36.5223 20.9916 37.6566 21.5155 38.564L29.7011 52.7418C30.225 53.6491 31.5347 53.6491 32.0586 52.7418L39.1255 40.5015C39.4207 39.9902 39.9663 39.6752 40.5568 39.6752H42.534C43.1245 39.6752 43.6701 39.9902 43.9653 40.5015L51.0322 52.7418C51.5561 53.6491 52.8658 53.6491 53.3897 52.7418L61.5753 38.564C62.0992 37.6566 61.4444 36.5223 60.3966 36.5223ZM71.1846 18.2612H12.1511C11.1033 18.2612 10.4485 19.3954 10.9724 20.3028L19.158 34.4806C19.6819 35.388 20.9916 35.388 21.5155 34.4806L28.5824 22.2404C28.8776 21.729 29.4232 21.414 30.0137 21.414H31.9909C32.5813 21.414 33.127 21.729 33.4222 22.2404L40.4891 34.4806C41.013 35.388 42.3227 35.388 42.8466 34.4806L49.9135 22.2404C50.2087 21.729 50.7543 21.414 51.3448 21.414H53.322C53.9124 21.414 54.458 21.729 54.7533 22.2404L61.8202 34.4806C62.3441 35.388 63.6538 35.388 64.1777 34.4806L72.3633 20.3028C72.8872 19.3954 72.2323 18.2612 71.1846 18.2612ZM49.8535 54.7834H33.4822C32.4345 54.7834 31.7796 55.9177 32.3035 56.8251L40.4891 71.0029C41.0129 71.9103 42.3227 71.9103 42.8466 71.0029L51.0322 56.8251C51.556 55.9177 50.9011 54.7834 49.8535 54.7834ZM22.6342 3.97927L29.7011 16.2195C30.225 17.1269 31.5347 17.1269 32.0586 16.2195L37.8123 6.25364C39.4169 3.47423 37.4111 0 34.2017 0H1.36313C0.315359 0 -0.339497 1.13424 0.184376 2.04163L8.3698 16.2195C8.89368 17.1269 10.2034 17.1269 10.7273 16.2195L17.7942 3.97927C18.0894 3.46792 18.635 3.15292 19.2255 3.15292H21.2029C21.7934 3.15292 22.339 3.46792 22.6342 3.97927Z"
        fill="currentColor"
      />
    </svg>
  );
}

// ── Inline token badge renderer (lightweight, read-only) ─────────────────────
function TokenText({ text }: { text: string }) {
  const parts = text.split(/(\{\{[^}]+\}\})/g);
  return (
    <span>
      {parts.map((part, i) => {
        if (part.startsWith('{{') && part.endsWith('}}')) {
          const inner = part.slice(2, -2).trim();
          const label = inner.split('.').pop() ?? inner;
          return (
            <span
              key={i}
              className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-md text-[11px] font-medium bg-[#F5F3FF] text-[#594CE8] border border-[#E1DBFF]/60"
            >
              @{label}
            </span>
          );
        }
        // Preserve newlines in plain text
        return part.split('\n').map((line, j, arr) => (
          <span key={`${i}-${j}`}>
            {line}
            {j < arr.length - 1 && <br />}
          </span>
        ));
      })}
    </span>
  );
}

// ── Types ────────────────────────────────────────────────────────────────────
interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  reasoning?: string;
}

interface PromptPrepModalProps {
  open: boolean;
  onClose: () => void;
  onApply: (systemBriefSegs: Segment[], instructionSegs: Segment[]) => void;
  allPanelVars: CanvasVariable[];
  selectedModel: string;
  selectedProvider: string;
  existingSystemBrief: Segment[];
  existingInstruction: Segment[];
}

// ── Component ────────────────────────────────────────────────────────────────

export function PromptPrepModal({
  open,
  onClose,
  onApply,
  allPanelVars,
  selectedModel,
  selectedProvider,
  existingSystemBrief,
  existingInstruction,
}: PromptPrepModalProps) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [generatedBrief, setGeneratedBrief] = useState('');
  const [generatedInstruction, setGeneratedInstruction] = useState('');
  const [showOverwriteConfirm, setShowOverwriteConfirm] = useState(false);
  const phase = messages.length > 0 ? 'review' : 'input';

  // Reset state when modal opens/closes
  useEffect(() => {
    if (open) {
      setMessages([]);
      setInput('');
      setGeneratedBrief('');
      setGeneratedInstruction('');
      setShowOverwriteConfirm(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  // Scroll chat to bottom on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Submit handler ─────────────────────────────────────────────────────────
  const handleSubmit = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = { role: 'user', content: trimmed };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput('');
    setIsLoading(true);

    try {
      // Build the conversation for the edge function
      // Include previous assistant responses as combined text so the AI has context
      const apiMessages = updatedMessages.map(m => {
        if (m.role === 'assistant') {
          return {
            role: 'assistant' as const,
            content: `[Previous generation]\nSystem Brief: ${generatedBrief}\nInstruction: ${generatedInstruction}${m.reasoning ? `\nReasoning: ${m.reasoning}` : ''}`,
          };
        }
        return { role: m.role, content: m.content };
      });

      const variableSchema = allPanelVars.map(v => ({
        token: v.token,
        label: v.label,
        group: v.group,
        ...(v.description ? { description: v.description } : {}),
      }));

      const { data, error } = await supabase.functions.invoke('prompt-prep-agent', {
        body: {
          messages: apiMessages,
          variable_schema: variableSchema,
          selected_model: selectedModel,
          selected_provider: selectedProvider,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const brief = data.system_brief ?? '';
      const instruction = data.instruction ?? '';
      const reasoning = data.reasoning ?? '';

      setGeneratedBrief(brief);
      setGeneratedInstruction(instruction);
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: `Generated prompt`, reasoning },
      ]);
    } catch (err: any) {
      toast({
        title: 'Generation failed',
        description: err.message ?? 'Please try again',
        variant: 'destructive',
      });
      // Remove the user message on failure so they can retry
      setMessages(messages);
    } finally {
      setIsLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [input, isLoading, messages, generatedBrief, generatedInstruction, allPanelVars, selectedModel, selectedProvider, toast]);

  // ── Keyboard handler ───────────────────────────────────────────────────────
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit],
  );

  // ── Apply handler ──────────────────────────────────────────────────────────
  const handleApply = useCallback(() => {
    const hasExisting =
      serializeSegments(existingSystemBrief).trim().length > 0 ||
      serializeSegments(existingInstruction).trim().length > 0;

    if (hasExisting && !showOverwriteConfirm) {
      setShowOverwriteConfirm(true);
      return;
    }

    const briefSegs = parseSegmentsFromTokenString(generatedBrief, allPanelVars);
    const instrSegs = parseSegmentsFromTokenString(generatedInstruction, allPanelVars);
    onApply(briefSegs, instrSegs);
    setShowOverwriteConfirm(false);
  }, [existingSystemBrief, existingInstruction, showOverwriteConfirm, generatedBrief, generatedInstruction, allPanelVars, onApply]);

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent
        hideCloseButton
        className={cn(
          'sm:max-w-[580px] p-0 gap-0 overflow-hidden rounded-ds-16 border-0',
          'bg-white',
          'shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]',
        )}
      >
        <DialogTitle className="sr-only">Prompt Prep Agent</DialogTitle>
        <DialogDescription className="sr-only">
          Describe what your Think node should do and Vee will generate an optimised system brief and instruction.
        </DialogDescription>

        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="px-5 pt-4 pb-3 border-b border-border/30 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-ds-8 bg-gradient-to-br from-[#F8F8FF] to-[#F5F3FF] border border-black/6 shadow-sm flex items-center justify-center">
              <VeeLogo className="w-5 h-5 text-[#594CE8]" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground leading-tight">Prompt Prep Agent</h3>
              <p className="text-[10px] text-muted-foreground">Describe your goal and Vee writes the prompt</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-ds-8 hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          >
            <span className="text-lg leading-none">&times;</span>
          </button>
        </div>

        {/* ── Body ────────────────────────────────────────────────────── */}
        <div className="flex flex-col" style={{ maxHeight: '65vh' }}>

          {/* Chat / Generated content area */}
          {phase === 'review' && (
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 min-h-0">

              {/* Generated System Brief */}
              <div>
                <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase">
                  System Brief
                </span>
                <div className="mt-1.5 rounded-ds-12 border border-border/50 bg-[#F8F8FF]/50 p-3 text-xs text-foreground leading-relaxed">
                  <TokenText text={generatedBrief} />
                </div>
              </div>

              {/* Generated Instruction */}
              <div>
                <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase">
                  Instruction
                </span>
                <div className="mt-1.5 rounded-ds-12 border border-[#E1DBFF]/40 bg-[#F5F3FF]/30 p-3 text-xs text-foreground leading-relaxed">
                  <TokenText text={generatedInstruction} />
                </div>
              </div>

              {/* Reasoning */}
              {messages.at(-1)?.reasoning && (
                <div className="rounded-ds-8 bg-[#F5F3FF]/60 border border-[#E1DBFF]/40 px-3 py-2">
                  <span className="text-[10px] font-semibold text-[#594CE8] uppercase tracking-wide">
                    Reasoning
                  </span>
                  <p className="text-[11px] text-[#594CE8]/80 mt-0.5 leading-relaxed">
                    {messages.at(-1)?.reasoning}
                  </p>
                </div>
              )}

              {/* Chat history (user iterations) */}
              {messages.filter(m => m.role === 'user').length > 1 && (
                <div className="space-y-2 pt-2 border-t border-border/20">
                  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase">
                    Iteration History
                  </span>
                  {messages.filter(m => m.role === 'user').map((m, i) => (
                    <div
                      key={i}
                      className="text-[11px] text-muted-foreground bg-[#F8F8FF] rounded-ds-8 px-3 py-1.5 border border-border/30"
                    >
                      {i === 0 ? 'Initial: ' : `Refinement ${i}: `}
                      <span className="text-foreground">{m.content}</span>
                    </div>
                  ))}
                </div>
              )}

              <div ref={chatEndRef} />
            </div>
          )}

          {/* Empty state for input phase */}
          {phase === 'input' && (
            <div className="flex-1 flex flex-col items-center justify-center px-5 py-8 text-center">
              <VeeLogo className="w-10 h-10 text-[#594CE8]/20 mb-3" />
              <p className="text-xs text-muted-foreground max-w-[320px] leading-relaxed">
                Describe what this Think node should do in plain English. Vee will generate an
                optimised system brief and instruction, automatically injecting the right data variables.
              </p>
            </div>
          )}

          {/* ── Input area ─────────────────────────────────────────── */}
          <div className="px-5 pb-4 pt-2 border-t border-border/20">
            {/* Overwrite confirmation bar */}
            {showOverwriteConfirm && (
              <div className="flex items-center gap-2 mb-3 px-3 py-2 rounded-ds-8 bg-[#F5F3FF] border border-[#E1DBFF]/60">
                <AlertTriangle className="w-3.5 h-3.5 text-[#594CE8] shrink-0" />
                <span className="text-[11px] text-[#594CE8] flex-1">
                  This will replace existing System Brief and Instruction.
                </span>
                <button
                  onClick={() => setShowOverwriteConfirm(false)}
                  className="text-[11px] font-medium text-[#594CE8] hover:text-[#594CE8] transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleApply}
                  className="text-[11px] font-semibold text-corp-violet-white bg-[#594CE8] hover:bg-[#594CE8] px-2.5 py-1 rounded-md transition-colors"
                >
                  Replace
                </button>
              </div>
            )}

            <div
              className={cn(
                'flex items-end gap-2 rounded-ds-12 border px-3 py-2 transition-all',
                isLoading
                  ? 'border-[#594CE8]/40 ring-2 ring-[#594CE8]/10 animate-pulse'
                  : 'border-border/60 focus-within:border-[#594CE8]/50 focus-within:ring-1 focus-within:ring-[#594CE8]/20',
              )}
            >
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
                placeholder={
                  phase === 'input'
                    ? 'Describe what this Think node should do...'
                    : 'Refine: "Make it more concise", "Add deal stage data"...'
                }
                rows={2}
                className="flex-1 resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none disabled:opacity-50"
              />
              {phase === 'review' && !isLoading && generatedBrief && (
                <Button
                  size="sm"
                  onClick={handleApply}
                  className="shrink-0 h-8 px-3 text-xs font-semibold bg-[#594CE8] hover:bg-[#594CE8] text-corp-violet-white rounded-ds-8"
                >
                  Apply to Node
                </Button>
              )}
              <button
                onClick={handleSubmit}
                disabled={!input.trim() || isLoading}
                className={cn(
                  'shrink-0 w-8 h-8 rounded-ds-8 flex items-center justify-center transition-all',
                  input.trim() && !isLoading
                    ? 'bg-[#594CE8] text-corp-violet-white hover:bg-[#594CE8]'
                    : 'bg-muted text-muted-foreground/40',
                )}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <SendArrowIcon />
                )}
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground/50 mt-1.5 px-1">
              Enter to send &middot; Shift+Enter for new line
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
