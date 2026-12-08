import { X, Copy, Check, Clock, Cpu, ExternalLink } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getNodeLogo } from '@/lib/integrationIcons';
import type { XFlowNode } from '@/hooks/useXFlow';

interface NodeDebugDrawerProps {
  node: XFlowNode | null;
  open: boolean;
  onClose: () => void;
}

export function NodeDebugDrawer({ node, open, onClose }: NodeDebugDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!open || !node) return null;

  // ── Derived values ────────────────────────────────────────────────────────

  const systemPrompt =
    (node.inputSnapshot?.systemBrief as string) ??
    (node.inputSnapshot?.systemPrompt as string) ??
    null;

  const resolvedPrompt = (node.inputSnapshot?.resolvedPrompt as string) ?? null;

  // Variable resolution: reconstruct template from instructionSegments
  const segments = node.inputSnapshot?.instructionSegments as Array<{
    type: string;
    value?: string;
    resolvedPath?: string;
    resolvedValue?: string;
  }> | undefined;

  const templateText = segments?.length
    ? segments.map((s) => (s.type === 'text' ? (s.value ?? '') : `{{${s.resolvedPath ?? '?'}}}`)).join('')
    : null;
  const resolvedText = segments?.length
    ? segments.map((s) => (s.type === 'text' ? (s.value ?? '') : (s.resolvedValue ?? s.resolvedPath ?? `{{${s.resolvedPath}}}`))).join('')
    : null;

  // Technical metadata
  const model =
    (node.outputSnapshot?.model as string) ??
    (node.inputSnapshot?.model as string) ??
    null;

  const usage = node.outputSnapshot?.usage as Record<string, number> | undefined;
  const promptTokens = usage?.prompt_tokens ?? (node.outputSnapshot?.promptTokens as number) ?? null;
  const completionTokens = usage?.completion_tokens ?? (node.outputSnapshot?.completionTokens as number) ?? null;

  const latencyMs = (() => {
    if (!node.startedAt || !node.completedAt) return null;
    return new Date(node.completedAt).getTime() - new Date(node.startedAt).getTime();
  })();

  // ── Copy for Vee ─────────────────────────────────────────────────────────

  const handleCopy = () => {
    const payload = {
      nodeId: node.nodeId,
      nodeType: node.nodeType,
      label: node.label,
      status: node.status,
      latencyMs,
      model,
      tokens: promptTokens != null ? { prompt: promptTokens, completion: completionTokens } : undefined,
      inputSnapshot: node.inputSnapshot,
      outputSnapshot: node.outputSnapshot,
      errorMessage: node.errorMessage,
      startedAt: node.startedAt,
      completedAt: node.completedAt,
    };
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      {/* Drawer */}
      <div className="relative w-full max-w-xl bg-background border-l border-border shadow-card-lg flex flex-col animate-in slide-in-from-right-full duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-foreground truncate">{node.label}</h3>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {node.nodeType}
              {node.status && (
                <span
                  className={cn(
                    'ml-2 px-1.5 py-0.5 rounded-full text-[9px]',
                    node.status === 'completed' && 'bg-[#52c49d]/15 text-[#52c49d]',
                    node.status === 'failed' && 'bg-[#c9201d]/15 text-[#c9201d]',
                    node.status === 'running' && 'bg-[#0D4BA8]/15 text-[#0D4BA8]',
                    ((node.status as string) === 'awaiting_async' || (node.status as string) === 'awaiting_approval') &&
                      'bg-[#594CE8]/15 text-[#594CE8]',
                    node.status === 'pending' && 'bg-muted text-muted-foreground',
                  )}
                >
                  {node.status.replace('_', ' ')}
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              size="sm"
              onClick={handleCopy}
              className="h-7 gap-1.5 rounded-full px-3 text-[10px]"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copied!' : 'Copy'}
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose} className="h-7 w-7">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto divide-y divide-border/40">

          {/* ── Technical Metadata ── */}
          {(latencyMs !== null || model || promptTokens !== null) && (
            <Section title="Technical Metadata">
              <div className="grid grid-cols-3 gap-3">
                {latencyMs !== null && (
                  <MetaChip
                    icon={<Clock className="w-3 h-3" />}
                    label="Latency"
                    value={latencyMs < 1000 ? `${latencyMs}ms` : `${(latencyMs / 1000).toFixed(2)}s`}
                  />
                )}
                {model && (
                  <MetaChip
                    icon={<Cpu className="w-3 h-3" />}
                    label="Model"
                    value={model.split('/').pop() ?? model}
                  />
                )}
                {promptTokens !== null && (
                  <MetaChip
                    icon={<CustomBoltIcon className="w-3 h-3" color="currentColor" />}
                    label="Tokens"
                    value={`${promptTokens}+${completionTokens ?? 0}`}
                    sub="prompt + completion"
                  />
                )}
              </div>
            </Section>
          )}

          {/* ── Variable Resolution ── */}
          {templateText && resolvedText && templateText !== resolvedText && (
            <Section title="Variable Resolution">
              <div className="space-y-2">
                <div>
                  <p className="text-[9px] uppercase tracking-widest text-muted-foreground/50 mb-1">
                    Before (template)
                  </p>
                  <pre className="text-[11px] font-mono text-[#594CE8]/80 bg-[#594CE8]/5 border border-[#594CE8]/10 rounded-ds-8 p-3 whitespace-pre-wrap leading-relaxed max-h-28 overflow-y-auto">
                    {templateText}
                  </pre>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-widest text-muted-foreground/50 mb-1">
                    After (resolved)
                  </p>
                  <pre className="text-[11px] font-mono text-[#52c49d]/80 bg-[#52c49d]/5 border border-[#52c49d]/10 rounded-ds-8 p-3 whitespace-pre-wrap leading-relaxed max-h-28 overflow-y-auto">
                    {resolvedText}
                  </pre>
                </div>
              </div>
            </Section>
          )}

          {/* ── Node Logic ── */}
          {systemPrompt && (
            <Section title="Node Logic (System Prompt)">
              <pre className="text-[11px] text-muted-foreground whitespace-pre-wrap font-mono leading-relaxed max-h-40 overflow-y-auto">
                {systemPrompt}
              </pre>
            </Section>
          )}

          {/* ── Resolved Prompt ── */}
          {resolvedPrompt && (
            <Section title="Resolved Prompt">
              <CopyablePrompt text={resolvedPrompt} />
            </Section>
          )}

          {/* ── Output / Error ── */}
          <Section
            title={node.status === 'failed' ? 'Error' : 'Output'}
            titleClass={node.status === 'failed' ? 'text-[#c9201d]' : undefined}
          >
            {node.outputSnapshot?.pageUrl && (
              <a href={String(node.outputSnapshot.pageUrl)} target="_blank" rel="noopener noreferrer"
                 className="inline-flex items-center gap-1.5 px-3 py-1.5 mb-3 text-xs font-medium text-[#46446C] rounded-ds-8 transition-colors"
                 style={{
                   backdropFilter: 'blur(28px) saturate(180%)',
                   background: 'linear-gradient(135deg, rgba(255,255,255,0.78), rgba(255,255,255,0.42))',
                   boxShadow: '0 24px 48px -20px rgba(0,0,0,.07), 0 8px 18px -12px rgba(0,0,0,.05), inset 1px 1px rgba(255,255,255,.92), inset -1px -1px rgba(255,255,255,.22)',
                   border: '1px solid rgb(255,255,255)',
                 }}>
                {(() => {
                  const channel = (node.outputSnapshot?.channel as string) ?? '';
                  const logo = getNodeLogo(channel || node.label);
                  return logo ? (
                    <img src={logo} alt="" className="w-3.5 h-3.5 object-contain" />
                  ) : (
                    <ExternalLink className="w-3 h-3" />
                  );
                })()}
                Open in {(node.outputSnapshot.channel === 'notion') ? 'Notion' : 'App'}
              </a>
            )}
            {node.errorMessage ? (
              <pre className="text-[11px] text-[#c9201d] whitespace-pre-wrap font-mono leading-relaxed bg-[#c9201d]/5 border border-[#c9201d]/10 rounded-ds-8 p-3 max-h-48 overflow-y-auto">
                {node.errorMessage}
              </pre>
            ) : node.outputSnapshot ? (
              <JsonBlock data={node.outputSnapshot} />
            ) : (
              <EmptyState text="No output recorded" />
            )}
          </Section>

          {/* ── Raw Input Context ── */}
          <Section title="Input Context">
            {node.inputSnapshot ? (
              <JsonBlock data={node.inputSnapshot} />
            ) : (
              <EmptyState text="No input data recorded" />
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function Section({
  title,
  titleClass,
  children,
}: {
  title: string;
  titleClass?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="px-5 py-4">
      <h4
        className={cn(
          'text-[10px] font-black tracking-[0.15em] uppercase mb-3',
          titleClass ?? 'text-muted-foreground',
        )}
      >
        {title}
      </h4>
      {children}
    </div>
  );
}

function MetaChip({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="bg-muted/30 border border-border/50 rounded-ds-8 px-3 py-2">
      <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
        {icon}
        <span className="text-[9px] uppercase tracking-wider">{label}</span>
      </div>
      <p className="text-xs font-mono font-semibold text-foreground">{value}</p>
      {sub && <p className="text-[9px] text-muted-foreground/50 mt-0.5">{sub}</p>}
    </div>
  );
}

function JsonBlock({ data }: { data: Record<string, unknown> }) {
  return (
    <pre className="text-[11px] text-foreground/80 whitespace-pre-wrap font-mono leading-relaxed bg-muted/20 border border-border/40 rounded-ds-8 p-3 max-h-[280px] overflow-y-auto">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

function EmptyState({ text }: { text: string }) {
  return <p className="text-xs text-muted-foreground/40 italic">{text}</p>;
}

function CopyablePrompt({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group">
      <pre className="text-[11px] text-foreground/80 whitespace-pre-wrap font-mono leading-relaxed bg-muted/30 rounded-ds-8 p-3 max-h-[300px] overflow-y-auto pr-8">
        {text}
      </pre>
      <Button
        variant="ghost"
        size="icon"
        onClick={handleCopy}
        className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
        title="Copy prompt"
      >
        {copied ? <Check className="w-3 h-3 text-[#52c49d]" /> : <Copy className="w-3 h-3" />}
      </Button>
    </div>
  );
}
