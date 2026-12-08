import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { formatDistanceToNow, format } from 'date-fns';
import { XCircle, Clock, AlertCircle, ChevronRight, Filter, Search, RotateCcw, User, MessageSquare, Calendar, Maximize2, X } from "@/components/icons/ds";
import { Edit3, LayoutGrid, Loader2 } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { CustomBoltIcon, SealCheckIcon, AuditLogIcon, MonitorHeartIcon } from '@/components/stars/canvas/icons/FlowIcons';
import ReactMarkdown from 'react-markdown';
import XFlowObservability from './XFlowObservability';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useHITLQueue, type ReviewItem } from '@/hooks/useHITLQueue';

// ── Helpers ───────────────────────────────────────────────────────────────────

const priorityConfig = {
  high:   { label: 'High',   className: 'bg-[#F5F3FF] text-[#c9201d] border-[#E1DBFF]' },
  medium: { label: 'Medium', className: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]' },
  low:    { label: 'Low',    className: 'bg-[#F8F8FF] text-[#676597] border-[#E1DBFF]' },
};

// ── Queue Item ────────────────────────────────────────────────────────────────

interface QueueItemProps {
  item: ReviewItem;
  selected: boolean;
  onClick: () => void;
}

function QueueItem({ item, selected, onClick }: QueueItemProps) {
  const pri = priorityConfig[item.priority];
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'w-full text-left px-4 py-3.5 border-b border-[#F5F3FF] transition-colors flex items-start gap-3',
        selected ? 'bg-[#ECF5FF] border-l-2 border-l-[#0D4BA8]' : 'hover:bg-[#F8F8FF]',
      )}
    >
      <div className={cn(
        'w-2 h-2 rounded-full mt-1.5 shrink-0',
        item.priority === 'high' ? 'bg-[#c9201d]' : item.priority === 'medium' ? 'bg-[#594CE8]' : 'bg-[#918EB1]',
      )} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-semibold text-[#323052] truncate">{item.agentName}</p>
          <span className={cn('text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border shrink-0', pri.className)}>
            {pri.label}
          </span>
        </div>
        <p className="text-[11px] text-[#676597] mt-0.5 truncate">{item.briefSummary}</p>
        <div className="flex items-center gap-1.5 mt-1.5">
          <Clock className="w-2.5 h-2.5 text-[#918EB1]" />
          <span className="text-[10px] text-[#918EB1]">
            {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
          </span>
        </div>
      </div>
      <ChevronRight className="w-3.5 h-3.5 text-[#C7C7DF] shrink-0 mt-1" />
    </button>
  );
}

// ── Metric Pill ──────────────────────────────────────────────────────────────

function MetricPill({
  label,
  value,
  highlight,
  highlightColor = 'text-[#c9201d]',
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
  highlightColor?: string;
}) {
  return (
    <div className="text-center">
      <div className={cn('text-sm font-bold', highlight ? highlightColor : 'text-foreground')}>
        {value}
      </div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function XFlow() {
  const { queue, audit, isLoading, approve, reject } = useHITLQueue();
  const [searchParams] = useSearchParams();

  const initialTab = (() => {
    const t = searchParams.get('tab');
    if (t === 'xflow' || t === 'audit' || t === 'queue') return t;
    return 'xflow';
  })();
  const [activeTab, setActiveTab] = useState<'xflow' | 'queue' | 'audit'>(initialTab);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [search, setSearch] = useState('');
  const [expandedOutput, setExpandedOutput] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editedOutput, setEditedOutput] = useState('');

  // Default selection to first item if nothing is explicitly selected
  const effectiveSelectedId = selectedId ?? queue[0]?.id ?? null;
  const selected = queue.find(q => q.id === effectiveSelectedId) ?? null;

  const isMutating = approve.isPending || reject.isPending;

  useEffect(() => {
    setEditedOutput(selected?.generatedOutput ?? '');
    setEditMode(false);
  }, [selected?.id]);

  // Audit metrics
  const auditMetrics = useMemo(() => {
    const total = audit.length;
    const approved = audit.filter(a => a.status === 'approved').length;
    const rejected = audit.filter(a => a.status === 'rejected').length;
    const approvalRate = total ? Math.round((approved / total) * 100) : 0;
    return { total, approved, rejected, approvalRate };
  }, [audit]);

  // Queue metrics
  const queueMetrics = useMemo(() => {
    const total = queue.length;
    const high = queue.filter(q => q.priority === 'high').length;
    const medium = queue.filter(q => q.priority === 'medium').length;
    return { total, high, medium };
  }, [queue]);

  const handleApprove = async () => {
    if (!effectiveSelectedId) return;
    await approve.mutateAsync(effectiveSelectedId);
    const next = queue.find(q => q.id !== effectiveSelectedId);
    setSelectedId(next?.id ?? null);
    setRejectMode(false);
  };

  const handleReject = async () => {
    if (!rejectNote.trim() || !effectiveSelectedId) return;
    await reject.mutateAsync({ id: effectiveSelectedId, reason: rejectNote });
    const next = queue.find(q => q.id !== effectiveSelectedId);
    setSelectedId(next?.id ?? null);
    setRejectMode(false);
    setRejectNote('');
  };

  const filteredAudit = audit.filter(a =>
    a.agentName.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="gatekeeper-scope flex flex-col md:h-full md:min-h-0">
      {/* Page header — matching My Agents layout */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 px-4 sm:px-6 pt-12 sm:pt-2 pb-4">
        <div>
          <h1 className="text-[40px] font-extrabold leading-tight tracking-tight text-foreground">
            XFlow
          </h1>
          <p className="text-sm text-muted-foreground mt-1.5">
            Observe every agent flow and review pending outputs across your Workspace.
          </p>
        </div>

        {/* Standard app pill tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
          <TabsList>
            <TabsTrigger value="xflow" className="gap-1.5 text-xs">
              <MonitorHeartIcon className="hidden sm:inline-block h-3.5 w-3.5" /> XFlow
            </TabsTrigger>
            <TabsTrigger value="queue" className="gap-1.5 text-xs">
              <SealCheckIcon className="hidden sm:inline-block h-3.5 w-3.5" /> Pending Review
              {queue.length > 0 && (
                <span className="hidden sm:inline-block bg-[#594CE8] text-corp-violet-white text-[9px] rounded-full px-1.5 py-0.5 leading-none ml-0.5">{queue.length}</span>
              )}
            </TabsTrigger>
            <TabsTrigger value="audit" className="gap-1.5 text-xs">
              <AuditLogIcon className="hidden sm:inline-block h-3.5 w-3.5" /> Audit Log
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* ── XFlow Tab — full execution observability ─────────────────────
          Renders immediately. HITL data is fetched in the background (so the
          Pending Review count badge still updates) but never blocks XFlow. */}
      {activeTab === 'xflow' && (
        <div className="md:flex-1 md:overflow-hidden flex flex-col md:min-h-0">
          <XFlowObservability />
        </div>
      )}

      {/* Loading state — only blocks the queue/audit tabs */}
      {isLoading && activeTab !== 'xflow' && (
        <div className="flex-1 flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-xs">Loading review queue…</span>
        </div>
      )}

      {/* ── Pending Review Tab ─────────────────────────────────────────────── */}
      {!isLoading && activeTab === 'queue' && (
        <div className="flex flex-col md:flex-1 md:min-h-0">
          {/* Pending Review sub-header with metrics — frosted glass matching XFlow */}
          <div
            className="flex items-center gap-3 px-6 py-4 shrink-0 rounded-ds-12 mx-4 mt-4 mb-0"
            style={{
              backdropFilter: 'blur(28px) saturate(180%)',
              WebkitBackdropFilter: 'blur(28px) saturate(180%)',
              background: 'linear-gradient(135deg, hsla(0,0%,100%,.78), hsla(0,0%,100%,.42))',
              boxShadow: '0 24px 48px -20px rgba(0,0,0,.07), 0 8px 18px -12px rgba(0,0,0,.05), inset 1px 1px rgba(255,255,255,.92), inset -1px -1px rgba(255,255,255,.22)',
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,.6)',
            }}
          >
            <div>
              <h2 className="text-sm font-bold text-foreground">Pending Review</h2>
              <p className="text-[11px] text-muted-foreground">Outputs awaiting human approval</p>
            </div>
            <div className="ml-auto flex items-center gap-6 pr-2">
              <MetricPill label="In Queue" value={queueMetrics.total} highlight={queueMetrics.total > 0} highlightColor="text-[#594CE8]" />
              <MetricPill label="High Priority" value={queueMetrics.high} highlight={queueMetrics.high > 0} />
              <MetricPill label="Medium" value={queueMetrics.medium} />
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:flex-1 md:min-h-0 gap-4 p-4">
            {/* Left Card: Queue */}
            <div className="w-full md:w-80 md:shrink-0 flex flex-col md:min-h-0 rounded-ds-12 border border-border shadow-sm overflow-hidden"
                 style={{ backgroundColor: 'white' }}>
              <div className="px-3 py-2.5 border-b border-[#F5F3FF]">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#918EB1]" />
                  <Input placeholder="Search queue…" className="h-8 pl-8 text-xs bg-[#F8F8FF] border-[#E1DBFF]" />
                </div>
              </div>
              <div className="md:overflow-y-auto md:flex-1">
                {queue.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 gap-2 text-center px-6">
                    <VeeCircleCheck className="w-8 h-8 text-[#52c49d]" />
                    <p className="text-sm font-medium text-[#323052]">All clear!</p>
                    <p className="text-xs text-[#918EB1]">No pending approvals at the moment.</p>
                  </div>
                ) : (
                  queue.map(item => (
                    <QueueItem
                      key={item.id}
                      item={item}
                      selected={selected?.id === item.id}
                      onClick={() => { setSelectedId(item.id); setRejectMode(false); setRejectNote(''); }}
                    />
                  ))
                )}
              </div>
            </div>

            {/* Right Card: Review Panel */}
            <div className="flex flex-col md:flex-1 md:min-h-0 rounded-ds-12 border border-border shadow-sm overflow-hidden relative" style={{ backgroundColor: 'white' }}>
              {selected ? (
                <>
                  {/* Header */}
                  <div className="px-5 py-3 border-b border-[#F5F3FF] shrink-0 flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <CustomBoltIcon className="w-3.5 h-3.5 shrink-0" color="#594CE8" />
                      <span className="text-xs font-semibold text-[#323052] truncate">{selected.agentName}</span>
                      <span className={cn('text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border shrink-0', priorityConfig[selected.priority].className)}>
                        {selected.priority}
                      </span>
                      {selected.model && (
                        <span className="text-[9px] text-[#918EB1] bg-[#F5F3FF] px-1.5 py-0.5 rounded border border-[#E1DBFF] shrink-0">
                          {selected.model.split('/').pop()}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-[#918EB1] flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(new Date(selected.createdAt), { addSuffix: true })}
                      </span>
                      {/* Expand to fullscreen button */}
                      <button
                        type="button"
                        onClick={() => setExpandedOutput(v => !v)}
                        className="p-1.5 rounded-ds-8 hover:bg-[#F5F3FF] text-[#918EB1] hover:text-[#46446C] transition-colors"
                        title={expandedOutput ? 'Collapse' : 'Expand to full screen'}
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Review Criteria — shown only if set */}
                  {selected.reviewCriteria && (
                    <div className="px-5 py-3 border-b border-[#F5F3FF] bg-[#F5F3FF]/70 shrink-0">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <SealCheckIcon className="w-3.5 h-3.5" color="#594CE8" />
                        <span className="text-[10px] font-semibold tracking-[0.12em] text-[#594CE8] uppercase">What to Review</span>
                      </div>
                      <pre className="text-[11px] text-[#594CE8] leading-relaxed whitespace-pre-wrap font-sans">
                        {selected.reviewCriteria}
                      </pre>
                    </div>
                  )}

                  {/* Generated Output — full width, most of the height */}
                  <div className="flex flex-col md:flex-1 md:min-h-0">
                    <div className="px-5 py-2.5 border-b border-[#F5F3FF] bg-[#F8F8FF]/50 flex items-center justify-between shrink-0">
                      <div className="flex items-center gap-1.5">
                        <LayoutGrid className="w-3.5 h-3.5 text-[#594CE8]" />
                        <span className="text-[10px] font-semibold tracking-[0.12em] text-[#594CE8] uppercase">Output to Review</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditMode(v => !v)}
                        className={cn(
                          'flex items-center gap-1 px-2 py-1 rounded-ds-8 text-[10px] font-semibold transition-colors',
                          editMode
                            ? 'bg-[#ECF5FF] text-[#0D4BA8] border border-[#E1DBFF]'
                            : 'bg-[#F5F3FF] text-[#676597] border border-[#E1DBFF] hover:bg-[#E1DBFF]',
                        )}
                      >
                        <Edit3 className="w-3 h-3" />
                        {editMode ? 'Done Editing' : 'Edit'}
                      </button>
                    </div>
                    <div className="p-5 md:overflow-y-auto md:flex-1">
                      {editMode ? (
                        <textarea
                          value={editedOutput}
                          onChange={e => setEditedOutput(e.target.value)}
                          className="w-full h-full min-h-[300px] text-xs text-[#46446C] leading-relaxed font-mono resize-none focus:outline-none bg-transparent"
                        />
                      ) : (
                        <div className="prose prose-sm max-w-none
                          prose-headings:text-[#323052] prose-headings:font-black prose-headings:tracking-tight
                          prose-h1:text-base prose-h1:mt-0 prose-h1:mb-2
                          prose-h2:text-sm prose-h2:mt-4 prose-h2:mb-1.5
                          prose-h3:text-xs prose-h3:mt-3 prose-h3:mb-1
                          prose-p:text-[11px] prose-p:text-[#46446C] prose-p:leading-relaxed prose-p:mb-1
                          prose-strong:text-[#323052] prose-strong:font-bold
                          prose-ul:my-1 prose-ul:pl-4 prose-ol:my-1 prose-ol:pl-4
                          prose-li:text-[11px] prose-li:text-[#46446C] prose-li:mb-0.5 prose-li:marker:text-[#918EB1]
                          prose-hr:my-3 prose-hr:border-[#F5F3FF]
                        ">
                          <ReactMarkdown>{editedOutput || selected.generatedOutput}</ReactMarkdown>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Bar */}
                  <div className="px-5 py-4 border-t border-[#F5F3FF] shrink-0" style={{ backgroundColor: 'white' }}>
                    {rejectMode ? (
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-2">
                          <XCircle className="w-4 h-4 text-[#c9201d] shrink-0" />
                          <span className="text-xs font-semibold text-[#323052]">Reject with Feedback</span>
                        </div>
                        <Textarea
                          value={rejectNote}
                          onChange={e => setRejectNote(e.target.value)}
                          placeholder="Describe what the agent should revise…"
                          rows={3}
                          className="text-xs resize-none"
                          autoFocus
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <Button variant="outline" size="sm"
                            onClick={() => { setRejectMode(false); setRejectNote(''); }}
                            className="text-xs h-8">
                            Cancel
                          </Button>
                          <Button size="sm" onClick={handleReject}
                            disabled={!rejectNote.trim() || isMutating}
                            className="bg-[#c9201d] hover:bg-[#c9201d] text-corp-violet-white h-8 text-xs">
                            {reject.isPending
                              ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                              : <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                            }
                            Reject & Loop Back
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <Button onClick={handleApprove} disabled={isMutating}
                          className="bg-[#52c49d] hover:bg-[#52c49d] text-corp-violet-white h-9 text-xs font-semibold flex-1 sm:flex-none sm:min-w-[120px]">
                          {approve.isPending
                            ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                            : <VeeCircleCheck className="w-4 h-4 mr-1.5" />
                          }
                          Approve
                        </Button>
                        <Button variant="outline" onClick={() => setRejectMode(true)} disabled={isMutating}
                          className="border-[#E1DBFF] text-[#c9201d] hover:bg-[#F5F3FF] h-9 text-xs font-semibold flex-1 sm:flex-none sm:min-w-[160px]">
                          <XCircle className="w-4 h-4 mr-1.5" />
                          Reject with Feedback
                        </Button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-center p-12">
                  <div>
                    <VeeCircleCheck className="w-10 h-10 text-[#52c49d] mx-auto mb-3" />
                    <p className="text-sm font-medium text-[#323052]">All items reviewed</p>
                    <p className="text-xs text-[#918EB1] mt-1">No pending approvals in the queue.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Audit Log Tab ──────────────────────────────────────────────────── */}
      {!isLoading && activeTab === 'audit' && (
        <div className="md:flex-1 md:overflow-hidden flex flex-col md:min-h-0">
          {/* Audit Log sub-header with metrics — frosted glass matching XFlow */}
          <div
            className="flex items-center gap-3 px-6 py-4 shrink-0 rounded-ds-12 mx-4 mt-4 mb-0"
            style={{
              backdropFilter: 'blur(28px) saturate(180%)',
              WebkitBackdropFilter: 'blur(28px) saturate(180%)',
              background: 'linear-gradient(135deg, hsla(0,0%,100%,.78), hsla(0,0%,100%,.42))',
              boxShadow: '0 24px 48px -20px rgba(0,0,0,.07), 0 8px 18px -12px rgba(0,0,0,.05), inset 1px 1px rgba(255,255,255,.92), inset -1px -1px rgba(255,255,255,.22)',
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,.6)',
            }}
          >
            <div>
              <h2 className="text-sm font-bold text-foreground">Audit Log</h2>
              <p className="text-[11px] text-muted-foreground">Historical record of all review decisions</p>
            </div>
            <div className="ml-auto flex items-center gap-6 pr-2">
              <MetricPill label="Total Reviews" value={auditMetrics.total} />
              <MetricPill label="Approval Rate" value={`${auditMetrics.approvalRate}%`} />
              <MetricPill label="Approved" value={auditMetrics.approved} />
              <MetricPill label="Rejected" value={auditMetrics.rejected} highlight={auditMetrics.rejected > 0} />
            </div>
          </div>

          <div className="md:flex-1 md:overflow-hidden flex flex-col md:min-h-0 p-4">
            <div className="flex-1 flex flex-col rounded-ds-12 border border-border shadow-sm overflow-hidden"
                 style={{ backgroundColor: 'white' }}>
              <div className="px-5 py-3 border-b border-[#F5F3FF] flex items-center gap-3 shrink-0">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#918EB1]" />
                  <Input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search audit log…"
                    className="h-8 pl-8 text-xs bg-[#F8F8FF] border-[#E1DBFF]"
                  />
                </div>
                <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5">
                  <Filter className="w-3.5 h-3.5" />
                  Filter
                </Button>
              </div>

              <div className="overflow-auto md:flex-1">
                {filteredAudit.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 gap-2 text-center px-6">
                    <AlertCircle className="w-8 h-8 text-[#C7C7DF]" />
                    <p className="text-sm font-medium text-[#323052]">No audit records yet</p>
                    <p className="text-xs text-[#918EB1]">Approved and rejected items will appear here.</p>
                  </div>
                ) : (
                  <table className="w-full text-xs min-w-[640px]">
                    <thead className="sticky top-0 bg-[#F8F8FF] border-b border-[#E1DBFF]">
                      <tr>
                        <th className="text-left px-5 py-2.5 text-[10px] font-semibold tracking-[0.12em] text-[#918EB1] uppercase">Agent</th>
                        <th className="text-left px-4 py-2.5 text-[10px] font-semibold tracking-[0.12em] text-[#918EB1] uppercase">Decision</th>
                        <th className="text-left px-4 py-2.5 text-[10px] font-semibold tracking-[0.12em] text-[#918EB1] uppercase">Reviewer</th>
                        <th className="text-left px-4 py-2.5 text-[10px] font-semibold tracking-[0.12em] text-[#918EB1] uppercase">Time</th>
                        <th className="text-left px-4 py-2.5 text-[10px] font-semibold tracking-[0.12em] text-[#918EB1] uppercase">Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5F3FF]">
                      {filteredAudit.map(item => (
                        <tr key={item.id} className="hover:bg-[#F8F8FF] transition-colors">
                          <td className="px-5 py-3">
                            <div>
                              <p className="font-semibold text-[#323052]">{item.agentName}</p>
                              <p className="text-[10px] text-[#918EB1] mt-0.5">{item.briefSummary}</p>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className={cn(
                              'inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-semibold border',
                              item.status === 'approved'
                                ? 'bg-[#F5F3FF] text-[#52c49d] border-[#E1DBFF]'
                                : 'bg-[#F5F3FF] text-[#c9201d] border-[#E1DBFF]',
                            )}>
                              {item.status === 'approved'
                                ? <VeeCircleCheck className="w-3 h-3" />
                                : <XCircle className="w-3 h-3" />
                              }
                              {item.status === 'approved' ? 'Approved' : 'Rejected'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <User className="w-3 h-3 text-[#918EB1]" />
                              <span className="text-[#676597] font-mono text-[10px]">
                                {item.approvedBy ? `…${item.approvedBy.slice(-8)}` : '—'}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-3 h-3 text-[#918EB1]" />
                              <span className="text-[#676597]">
                                {item.approvedAt ? format(new Date(item.approvedAt), 'dd MMM, HH:mm') : '—'}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 max-w-[200px]">
                            {item.rejectionNote ? (
                              <div className="flex items-start gap-1.5">
                                <MessageSquare className="w-3 h-3 text-[#918EB1] mt-0.5 shrink-0" />
                                <span className="text-[#676597] truncate text-[11px]">{item.rejectionNote}</span>
                              </div>
                            ) : (
                              <span className="text-[#C7C7DF] italic">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen output dialog */}
      {expandedOutput && selected && (
        <div className="fixed inset-0 z-50 bg-white flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#F5F3FF]">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#323052]">{selected.agentName}</span>
              <span className={cn('text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border', priorityConfig[selected.priority].className)}>
                {selected.priority}
              </span>
            </div>
            <button onClick={() => setExpandedOutput(false)} className="p-2 rounded-ds-8 hover:bg-[#F5F3FF]">
              <X className="w-4 h-4 text-[#676597]" />
            </button>
          </div>
          {selected.reviewCriteria && (
            <div className="px-6 py-3 border-b border-[#F5F3FF] bg-[#F5F3FF]/70 shrink-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#594CE8] mb-1">What to Review</p>
              <pre className="text-xs text-[#594CE8] whitespace-pre-wrap font-sans">{selected.reviewCriteria}</pre>
            </div>
          )}
          <div className="flex-1 overflow-y-auto px-8 py-6">
            <div className="max-w-4xl mx-auto prose prose-sm
              prose-headings:text-[#323052] prose-headings:font-black prose-headings:tracking-tight
              prose-h1:text-lg prose-h1:mt-0 prose-h1:mb-3
              prose-h2:text-base prose-h2:mt-5 prose-h2:mb-2
              prose-h3:text-sm prose-h3:mt-4 prose-h3:mb-2
              prose-p:text-sm prose-p:text-[#46446C] prose-p:leading-relaxed prose-p:mb-1.5
              prose-strong:text-[#323052] prose-strong:font-bold
              prose-ul:my-1.5 prose-ul:pl-5 prose-ol:my-1.5 prose-ol:pl-5
              prose-li:text-sm prose-li:text-[#46446C] prose-li:mb-1 prose-li:marker:text-[#918EB1]
              prose-hr:my-4 prose-hr:border-[#E1DBFF]
            ">
              <ReactMarkdown>{editedOutput || selected.generatedOutput}</ReactMarkdown>
            </div>
          </div>
          <div className="px-6 py-4 border-t border-[#F5F3FF] flex gap-3">
            <Button onClick={handleApprove} disabled={isMutating}
              className="bg-[#52c49d] hover:bg-[#52c49d] text-corp-violet-white h-9 text-xs font-semibold min-w-[120px]">
              {approve.isPending ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <VeeCircleCheck className="w-4 h-4 mr-1.5" />}
              Approve
            </Button>
            <Button variant="outline" onClick={() => { setExpandedOutput(false); setRejectMode(true); }}
              className="border-[#E1DBFF] text-[#c9201d] hover:bg-[#F5F3FF] h-9 text-xs font-semibold">
              <XCircle className="w-4 h-4 mr-1.5" />
              Reject with Feedback
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
