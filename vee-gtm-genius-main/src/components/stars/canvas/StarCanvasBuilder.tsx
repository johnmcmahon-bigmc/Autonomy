import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  useReactFlow,
  ReactFlowProvider,
  MarkerType,
  type Connection,
  type Node,
  type NodeChange,
  type EdgeChange,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CanvasHealthBanner } from './CanvasHealthBanner';

import { ArrowLeft, Save, Globe, RotateCcw, Play, Info, ChevronRight } from "@/components/icons/ds";
import { HelpCircleViolet } from "@/components/icons/HelpCircleViolet";
import { Settings2, Loader2, Undo2, Redo2, History as HistoryIcon } from "lucide-react";
import { MonitorHeartIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { useNavigate } from 'react-router-dom';
import { Switch } from '@/components/ui/switch';
import { formatDistanceToNow } from 'date-fns';
import type { StarExecution } from '@/types/stars';
import { useToast } from '@/hooks/use-toast';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { Button } from '@/components/ui/button';
import { LightTooltipContent, Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';

import { CanvasHelpPanel } from './CanvasHelpPanel';
import { CanvasFirstVisitHint } from './CanvasFirstVisitHint';
import { CanvasHeroOverlay } from './CanvasHeroOverlay';
import { CostSummaryPanel } from './CostSummaryPanel';

import { TriggerNode } from './nodes/TriggerNode';
import { ServiceSubmissionNode } from './nodes/ServiceSubmissionNode';
import { DataSourceNode } from './nodes/DataSourceNode';
import { IntelligenceNode } from './nodes/IntelligenceNode';
import { ThinkNode } from './nodes/ThinkNode';
import { GatekeeperNode } from './nodes/GatekeeperNode';
import { DeliveryNode } from './nodes/DeliveryNode';
import { AssetNode } from './nodes/AssetNode';
import { RouterNode } from './nodes/RouterNode';
import { ConditionsNode } from './nodes/ConditionsNode';
import { AggregatorNode } from './nodes/AggregatorNode';
import { LoopNode } from './nodes/LoopNode';
import { DelayNode } from './nodes/DelayNode';
import { DataFormatterNode } from './nodes/DataFormatterNode';
import { EndNode } from './nodes/EndNode';
import { SystemUpdateNode } from './nodes/SystemUpdateNode';
import { RoutineNode } from './nodes/RoutineNode';
import { ReporterNode } from './nodes/ReporterNode';
import { RoutineSubCanvas, type BreadcrumbItem } from './RoutineSubCanvas';
import type { RoutineData } from './routineUtils';
import { SemanticNodeModal } from './SemanticNodeModal';
import { ThinkNodeModal } from './ThinkNodeModal';
import { SystemUpdateNodeModal } from './SystemUpdateNodeModal';
import { AutonomyCaseSystemUpdateModal } from './AutonomyCaseSystemUpdateModal';
import { DeliveryNodeModal } from './DeliveryNodeModal';
import { GovUkNotifyDeliveryModal } from './GovUkNotifyDeliveryModal';
import { PaymentNodeModal } from './PaymentNodeModal';
import { PolicyGateNodeModal } from './PolicyGateNodeModal';
import { AssetNodeModal } from './AssetNodeModal';
import { RouterNodeModal } from './RouterNodeModal';
import { DataSourceNodeModal } from './DataSourceNodeModal';
import { PublicServiceDataSourceModal } from './PublicServiceDataSourceModal';
import { AutonomyCaseDataSourceModal } from './AutonomyCaseDataSourceModal';
import { TriggerConfigModal } from './TriggerConfigModal';
import { ServiceSubmissionNodeModal } from './ServiceSubmissionNodeModal';
import { HubSpotDataSourceModal } from './HubSpotDataSourceModal';
import { AggregatorModal } from './AggregatorModal';
import { GatekeeperNodeModal } from './GatekeeperNodeModal';
import { LoopNodeModal } from './LoopNodeModal';
import { ConditionsNodeModal } from './ConditionsNodeModal';
import { DelayNodeModal } from './DelayNodeModal';
import { DataFormatterNodeModal } from './DataFormatterNodeModal';
import { ReporterNodeModal } from './ReporterNodeModal';
import { AddNodeModal } from './AddNodeModal';
import { CanvasToolbar } from './CanvasToolbar';
import { QuickAddMenu } from './QuickAddMenu';
import { CanvasContextMenu, type ContextMenuVariant } from './CanvasContextMenu';
import { PublishRoutineDialog } from './PublishRoutineDialog';
import { VersionHistoryDialog } from './VersionHistoryDialog';
import { useStarVersions } from '@/hooks/useStarVersions';
import { groupIntoRoutine, ungroupRoutine } from './routineUtils';
import { autoWire } from './autoWireUtils';
import { starToFlow, flowToStar } from './canvasUtils';
import { CloneContext } from './CloneContext';
import { withCloneButton } from './withCloneButton';
import type { StarDefinition } from '@/types/stars';
import type { AggregatorNodeData, CanvasVariable } from './aggregatorTypes';
import { normaliseServiceSubmissionCanvas, serviceSubmissionVariables, type ServiceSubmissionContext } from './serviceSubmissionNode';

import { PolicyGateNode } from './nodes/PolicyGateNode';
import { PaymentNode } from './nodes/PaymentNode';
import {
  ConversationTriggerNode,
  IntentRouterNode,
  CaptureClarifyNode,
  ProcedureInvocationNode,
  ConversationHandbackNode,
  ConversationResponseNode,
  ConversationEscalationNode,
} from './nodes/ConversationNodes';
import { IntentRouterNodeModal } from './IntentRouterNodeModal';
import { CaptureClarifyNodeModal } from './CaptureClarifyNodeModal';
import { ProcedureInvocationNodeModal } from './ProcedureInvocationNodeModal';
import { ConversationEscalationNodeModal } from './ConversationEscalationNodeModal';
import { ConversationHandbackNodeModal } from './ConversationHandbackNodeModal';
import { OutcomeAgentNodeModal } from './OutcomeAgentNodeModal';
import { outcomeAgentNodeTypes } from './outcomeAgentCanvasExtension';

const nodeTypes = {
  ...outcomeAgentNodeTypes,
  triggerNode: withCloneButton(TriggerNode),
  serviceSubmissionNode: ServiceSubmissionNode,
  dataSourceNode: withCloneButton(DataSourceNode),
  intelligenceNode: withCloneButton(IntelligenceNode),
  thinkNode: withCloneButton(ThinkNode),
  gatekeeperNode: withCloneButton(GatekeeperNode),
  deliveryNode: withCloneButton(DeliveryNode),
  assetNode: withCloneButton(AssetNode),
  conditionsNode: withCloneButton(ConditionsNode),
  routerNode: withCloneButton(RouterNode),
  aggregatorNode: withCloneButton(AggregatorNode),
  loopNode: withCloneButton(LoopNode),
  delayNode: withCloneButton(DelayNode),
  dataFormatterNode: withCloneButton(DataFormatterNode),
  endNode: withCloneButton(EndNode),
  systemUpdateNode: withCloneButton(SystemUpdateNode),
  routineNode: withCloneButton(RoutineNode),
  reporterNode: withCloneButton(ReporterNode),
  // Public Sector demo — visual/serialisation only. Execution engine treats
  // it as pass-through (see plan: nodes are additive, non-breaking).
  policyGateNode: withCloneButton(PolicyGateNode),
  // GOV.UK Pay integration (Autonomy platform Phase 10) — genuinely async
  // execution (see star-executor's paymentNode handler), unlike
  // policyGateNode above which is visual/serialisation only.
  paymentNode: withCloneButton(PaymentNode),
  // Conversation node family (PRD 5) — the citizen-facing synchronous front
  // door that hands off to the governed DAG. Visual/serialisation only.
  conversationTriggerNode: withCloneButton(ConversationTriggerNode),
  intentRouterNode: withCloneButton(IntentRouterNode),
  captureClarifyNode: withCloneButton(CaptureClarifyNode),
  procedureInvocationNode: withCloneButton(ProcedureInvocationNode),
  conversationHandbackNode: withCloneButton(ConversationHandbackNode),
  conversationResponseNode: withCloneButton(ConversationResponseNode),
  conversationEscalationNode: withCloneButton(ConversationEscalationNode),
};

interface StarCanvasBuilderProps {
  star: StarDefinition;
  templateStar?: StarDefinition | null;
  lastExecution?: StarExecution | null;
  onRun?: () => Promise<void>;
  isRunning?: boolean;
  onBack: () => void;
  onSave?: (fields: Partial<StarDefinition>) => Promise<void>;
  onToggle?: (enabled: boolean) => void;
  /** Service-area scope for Public Services procedure nodes. */
  serviceAreaId?: string;
  /** Authoritative linked Service and published resident contract for Service-invoked Procedures. */
  serviceSubmission?: ServiceSubmissionContext | null;
  /** When true, uses the embedded workspace presentation. */
  embedded?: boolean;
  /** Allow a host workspace to expose the standard save-then-run control while embedded. */
  showRunInEmbedded?: boolean;
  /** When true, canvas is fully read-only: no dragging, connecting, or editing */
  readOnly?: boolean;
}

type Snapshot = { nodes: Node[]; edges: ReturnType<typeof useEdgesState>[0] };

// localStorage helpers for canvas layout persistence (bypasses DB column dependency)
const CANVAS_LS_KEY = (starId: string) => `vee_canvas_${starId}`;

function loadCanvasFromLocalStorage(starId: string): { nodes: Node[]; edges: any[] } | null {
  try {
    const raw = localStorage.getItem(CANVAS_LS_KEY(starId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.nodes?.length) return parsed;
  } catch {}
  return null;
}

function saveCanvasToLocalStorage(starId: string, nodes: Node[], edges: any[]) {
  try {
    localStorage.setItem(CANVAS_LS_KEY(starId), JSON.stringify({ nodes, edges }));
  } catch {}
}

export function StarCanvasBuilder(props: StarCanvasBuilderProps) {
  return (
    <ReactFlowProvider>
      <StarCanvasBuilderInner {...props} />
    </ReactFlowProvider>
  );
}

function StarCanvasBuilderInner({ star, templateStar, lastExecution, onRun, isRunning, onBack, onSave, onToggle, serviceAreaId, serviceSubmission, embedded, showRunInEmbedded, readOnly }: StarCanvasBuilderProps) {
  const reactFlowInstance = useReactFlow();
  const navigate = useNavigate();
  const { workspace } = useAppBootstrap();
  // star.product_id may be null on template/unsaved stars — fall back to workspace product
  const resolvedProductId = star.product_id || workspace?.current_product_id || '';

  // Inline-editable name + description
  const [localName, setLocalName] = useState(star.name);
  const [editingName, setEditingName] = useState(false);
  const [localDesc, setLocalDesc] = useState(star.description ?? '');
  const [editingDesc, setEditingDesc] = useState(false);

  // Discoverability: help panel + first-visit hero overlay
  const [helpOpen, setHelpOpen] = useState(false);
  const [heroReplay, setHeroReplay] = useState(false);

  const handleNameSave = useCallback(async () => {
    setEditingName(false);
    const trimmed = localName.trim();
    if (!trimmed || trimmed === star.name || !onSave) return;
    try { await onSave({ name: trimmed }); } catch { setLocalName(star.name); }
  }, [localName, star.name, onSave]);

  const handleDescSave = useCallback(async () => {
    setEditingDesc(false);
    const trimmed = localDesc.trim();
    if (trimmed === (star.description ?? '') || !onSave) return;
    try { await onSave({ description: trimmed }); } catch { setLocalDesc(star.description ?? ''); }
  }, [localDesc, star.description, onSave]);

  // Priority: localStorage → star.canvas_data (DB) → auto-generated from star fields
  const initial = useMemo(() => {
    const fromLS = loadCanvasFromLocalStorage(star.id);
    const base = fromLS
      ?? (star.canvas_data?.nodes?.length ? { nodes: star.canvas_data.nodes as Node[], edges: star.canvas_data.edges as ReturnType<typeof useEdgesState>[0] } : starToFlow(star));
    return normaliseServiceSubmissionCanvas(base.nodes, base.edges, serviceSubmission);
  }, [star, serviceSubmission]);
  const [nodes, setNodes, onNodesChange] = useNodesState(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initial.edges);

  useEffect(() => {
    if (!serviceSubmission?.enabled) return;
    const normalised = normaliseServiceSubmissionCanvas(nodes, edges, serviceSubmission);
    const current = nodes.find((node) => node.type === 'serviceSubmissionNode');
    const next = normalised.nodes.find((node) => node.type === 'serviceSubmissionNode');
    if (!current || JSON.stringify(current.data) !== JSON.stringify(next?.data)) {
      setNodes(normalised.nodes);
      setEdges(normalised.edges);
    }
  }, [serviceSubmission]);

  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [semanticModalNode, setSemanticModalNode] = useState<Node | null>(null);
  const [thinkModalNode, setThinkModalNode] = useState<Node | null>(null);
  const [routerModalNode, setRouterModalNode] = useState<Node | null>(null);
  const [dataSourceModalNode, setDataSourceModalNode] = useState<Node | null>(null);
  const [triggerModalNode, setTriggerModalNode] = useState<Node | null>(null);
  const [serviceSubmissionModalNode, setServiceSubmissionModalNode] = useState<Node | null>(null);
  const [hubspotModalNode, setHubspotModalNode] = useState<Node | null>(null);
  const [aggregatorModalNode, setAggregatorModalNode] = useState<Node | null>(null);
  const [gatekeeperModalNode, setGatekeeperModalNode] = useState<Node | null>(null);
  const [systemUpdateModalNode, setSystemUpdateModalNode] = useState<Node | null>(null);
  const [deliveryModalNode, setDeliveryModalNode] = useState<Node | null>(null);
  const [govukNotifyModalNode, setGovukNotifyModalNode] = useState<Node | null>(null);
  const [paymentModalNode, setPaymentModalNode] = useState<Node | null>(null);
  const [policyGateModalNode, setPolicyGateModalNode] = useState<Node | null>(null);
  const [assetModalNode, setAssetModalNode] = useState<Node | null>(null);
  const [loopModalNode, setLoopModalNode] = useState<Node | null>(null);
  const [conditionsModalNode, setConditionsModalNode] = useState<Node | null>(null);
  const [delayModalNode, setDelayModalNode] = useState<Node | null>(null);
  const [dataFormatterModalNode, setDataFormatterModalNode] = useState<Node | null>(null);
  const [reporterModalNode, setReporterModalNode] = useState<Node | null>(null);
  // Conversation node family modals (PRD 6/7/8/10)
  const [intentRouterModalNode, setIntentRouterModalNode] = useState<Node | null>(null);
  const [captureClarifyModalNode, setCaptureClarifyModalNode] = useState<Node | null>(null);
  const [procedureInvocationModalNode, setProcedureInvocationModalNode] = useState<Node | null>(null);
  const [conversationEscalationModalNode, setConversationEscalationModalNode] = useState<Node | null>(null);
  const [conversationHandbackModalNode, setConversationHandbackModalNode] = useState<Node | null>(null);
  const [outcomeAgentModalNode, setOutcomeAgentModalNode] = useState<Node | null>(null);
  const [addNodeModalOpen, setAddNodeModalOpen] = useState(false);
  const [quickAddPosition, setQuickAddPosition] = useState<{ x: number; y: number } | null>(null);
  const lastPaneClickTime = useRef(0);
  const [contextMenu, setContextMenu] = useState<{ position: { x: number; y: number }; variant: ContextMenuVariant } | null>(null);
  // ── Publish routine dialog ──────────────────────────────────────────────
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [publishRoutineNodeId, setPublishRoutineNodeId] = useState<string | null>(null);
  const [contextMenuNodeId, setContextMenuNodeId] = useState<string | null>(null);
  // ── Version history dialog ──────────────────────────────────────────────
  const [versionsDialogOpen, setVersionsDialogOpen] = useState<{ kind: 'star' | 'routine'; targetId: string | null } | null>(null);
  const starVersions = useStarVersions(star.id.startsWith('template-') ? null : star.id);

  // ── Sub-canvas navigation for routines ──────────────────────────────────
  const [canvasStack, setCanvasStack] = useState<BreadcrumbItem[]>([{ id: 'root', label: star.name }]);
  const [activeRoutineNodeId, setActiveRoutineNodeId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [brandVoice, setBrandVoice] = useState<boolean>(star.brand_voice_uk ?? false);
  // Cover image — null means "use the procedural gradient + constellation".
  // The empty string is reserved for explicit clears (sent to the RPC to NULL the column).
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(star.cover_image_url ?? null);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const { toast } = useToast();

  // ── History for undo/redo ──────────────────────────────────────────────────
  const history = useRef<Snapshot[]>([{ nodes: initial.nodes, edges: initial.edges }]);
  const historyIndex = useRef(0);
  const isRestoring = useRef(false);
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  useEffect(() => { nodesRef.current = nodes; }, [nodes]);
  useEffect(() => { edgesRef.current = edges; }, [edges]);

  const pushHistory = useCallback((n: Node[], e: typeof edges) => {
    if (isRestoring.current) return;
    // Trim redo stack
    history.current = history.current.slice(0, historyIndex.current + 1);
    history.current.push({ nodes: n, edges: e });
    // Cap at 50
    if (history.current.length > 50) history.current.shift();
    else historyIndex.current++;
  }, []);

  // ── Clone a node (offset position slightly) ─────────────────────────────
  const cloneNode = useCallback((nodeId: string) => {
    const source = nodesRef.current.find((n) => n.id === nodeId);
    if (!source) return;
    const newId = `${source.type}-${Date.now()}`;
    const cloned: Node = {
      ...source,
      id: newId,
      position: { x: source.position.x + 40, y: source.position.y + 60 },
      selected: false,
      data: { ...source.data },
    };
    setNodes((nds) => {
      const updated = [...nds, cloned];
      pushHistory(updated, edgesRef.current);
      return updated;
    });
  }, [setNodes, pushHistory]);

  // ── Clipboard for Ctrl+C / Ctrl+V ─────────────────────────────────────
  const clipboard = useRef<Node | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Don't intercept keyboard shortcuts when the user is typing in an
      // input, textarea, select, or contenteditable element — let native
      // text editing (Ctrl+C, Ctrl+V, Ctrl+A, Ctrl+Z) work normally.
      const tag = (e.target as HTMLElement)?.tagName;
      const isEditable =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' ||
        (e.target as HTMLElement)?.isContentEditable;

      const mod = e.metaKey || e.ctrlKey;

      // Single-key discoverability shortcuts (no modifier)
      if (!mod && !isEditable) {
        if (e.key === '?') {
          e.preventDefault();
          setHelpOpen((prev) => !prev);
          return;
        }
        if (e.key === 'f' || e.key === 'F') {
          e.preventDefault();
          reactFlowInstance.fitView({ padding: 0.3, duration: 300 });
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          reactFlowInstance.zoomTo(1, { duration: 300 });
          return;
        }
      }

      if (!mod) return;

      if (isEditable) {
        return;
      }

      // Undo
      if (e.key === 'z' && !e.shiftKey) {
        if (historyIndex.current <= 0) return;
        e.preventDefault();
        historyIndex.current--;
        isRestoring.current = true;
        const snap = history.current[historyIndex.current];
        setNodes(snap.nodes);
        setEdges(snap.edges);
        isRestoring.current = false;
      // Redo
      } else if (e.key === 'y' || (e.key === 'z' && e.shiftKey)) {
        if (historyIndex.current >= history.current.length - 1) return;
        e.preventDefault();
        historyIndex.current++;
        isRestoring.current = true;
        const snap = history.current[historyIndex.current];
        setNodes(snap.nodes);
        setEdges(snap.edges);
        isRestoring.current = false;
      // Copy
      } else if (e.key === 'c') {
        const selected = nodesRef.current.find((n) => n.selected);
        if (selected) {
          clipboard.current = { ...selected, data: { ...selected.data } };
        }
      // Paste at viewport center
      } else if (e.key === 'v') {
        if (!clipboard.current) return;
        e.preventDefault();
        const rfWrapper = document.querySelector('.react-flow');
        if (!rfWrapper) return;
        const rect = rfWrapper.getBoundingClientRect();
        const viewportCenter = reactFlowInstance.screenToFlowPosition({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        });
        const newId = `${clipboard.current.type}-${Date.now()}`;
        const pasted: Node = {
          ...clipboard.current,
          id: newId,
          position: viewportCenter,
          selected: false,
        };
        setNodes((nds) => {
          const updated = [...nds, pasted];
          pushHistory(updated, edgesRef.current);
          return updated;
        });
      // Group into Routine (Cmd+G)
      } else if (e.key === 'g') {
        e.preventDefault();
        handleGroupIntoRoutine();
      // Duplicate selected (Cmd/Ctrl+D)
      } else if (e.key === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
      // Select All (Cmd+A)
      } else if (e.key === 'a') {
        e.preventDefault();
        setNodes((nds) => nds.map(n => ({ ...n, selected: true })));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setNodes, setEdges, reactFlowInstance, pushHistory]);

  // ── Quick-add via `/` key ────────────────────────────────────────────────
  useEffect(() => {
    if (readOnly) return;
    const onSlashKey = (e: KeyboardEvent) => {
      if (e.key !== '/') return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement)?.isContentEditable) return;
      e.preventDefault();
      // Open quick-add at viewport center
      const rfWrapper = document.querySelector('.react-flow') as HTMLElement | null;
      if (rfWrapper) {
        const rect = rfWrapper.getBoundingClientRect();
        setQuickAddPosition({ x: rect.left + rect.width / 2 - 140, y: rect.top + rect.height / 2 - 180 });
      }
    };
    window.addEventListener('keydown', onSlashKey);
    return () => window.removeEventListener('keydown', onSlashKey);
  }, [readOnly]);

  // addNode at a specific screen position (for quick-add + double-click)
  const addNodeAtPosition = useCallback(
    (type: string, data: Record<string, unknown>, screenPos?: { x: number; y: number }) => {
      const id = `${type}-${Date.now()}`;
      let position = { x: 200 + Math.random() * 200, y: 100 + Math.random() * 200 };
      if (screenPos) {
        position = reactFlowInstance.screenToFlowPosition(screenPos);
      } else {
        const rfWrapper = document.querySelector('.react-flow') as HTMLElement | null;
        if (rfWrapper) {
          const rect = rfWrapper.getBoundingClientRect();
          const center = reactFlowInstance.screenToFlowPosition({
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          });
          position = { x: center.x - 80 + Math.random() * 40, y: center.y - 40 + Math.random() * 40 };
        }
      }
      const newNode: Node = { id, type, position, data };
      // Auto-wire: check for nearby compatible nodes and create edges
      const newEdges = autoWire(newNode, nodesRef.current, edgesRef.current);
      setNodes((nds) => {
        const updated = [...nds, newNode];
        pushHistory(updated, edgesRef.current);
        return updated;
      });
      if (newEdges.length > 0) {
        setEdges((eds) => [...eds, ...newEdges]);
      }
    },
    [setNodes, setEdges, pushHistory, reactFlowInstance]
  );

  // ── Group selected nodes into a routine (Cmd+G) ───────────────────────
  const handleGroupIntoRoutine = useCallback(() => {
    const selectedIds = new Set(nodesRef.current.filter(n => n.selected).map(n => n.id));
    if (selectedIds.size < 2) {
      toast({ title: 'Select at least 2 nodes', description: 'Select multiple nodes to group into a routine.', variant: 'destructive' });
      return;
    }
    try {
      const result = groupIntoRoutine(selectedIds, nodesRef.current, edgesRef.current);
      setNodes(nds => {
        const filtered = nds.filter(n => !result.removedNodeIds.includes(n.id));
        return [...filtered, result.routineNode];
      });
      setEdges(eds => {
        const filtered = eds.filter(e => !result.removedEdgeIds.includes(e.id));
        return [...filtered, ...result.rewiredEdges];
      });
      pushHistory(nodesRef.current, edgesRef.current);
      toast({ title: 'Routine created', description: `Grouped ${selectedIds.size} nodes into a routine.` });
    } catch (err: any) {
      toast({ title: 'Could not create routine', description: err.message, variant: 'destructive' });
    }
  }, [setNodes, setEdges, pushHistory, toast]);

  // ── Ungroup a routine — restore its internal nodes/edges to the canvas ──
  const handleUngroupRoutine = useCallback((routineNodeId: string) => {
    const routineNode = nodesRef.current.find(n => n.id === routineNodeId && n.type === 'routineNode');
    if (!routineNode) {
      toast({ title: 'Could not ungroup', description: 'Routine node not found.', variant: 'destructive' });
      return;
    }
    try {
      const { restoredNodes, restoredEdges, removedEdgeIds } = ungroupRoutine(routineNode, edgesRef.current);
      setNodes(nds => {
        const filtered = nds.filter(n => n.id !== routineNodeId);
        return [...filtered, ...restoredNodes];
      });
      setEdges(eds => {
        const filtered = eds.filter(e => !removedEdgeIds.includes(e.id));
        return [...filtered, ...restoredEdges];
      });
      // Defer pushHistory so the state has updated
      setTimeout(() => pushHistory(nodesRef.current, edgesRef.current), 0);
      toast({ title: 'Routine ungrouped', description: `Restored ${restoredNodes.length} nodes to the canvas.` });
    } catch (err: any) {
      toast({ title: 'Could not ungroup', description: err.message, variant: 'destructive' });
    }
  }, [setNodes, setEdges, pushHistory, toast]);

  // ── Context menu handlers ────────────────────────────────────────────────
  const handleNodeContextMenu = useCallback((event: React.MouseEvent, node: Node) => {
    event.preventDefault();
    const selectedNodes = nodesRef.current.filter(n => n.selected);
    const variant: ContextMenuVariant = selectedNodes.length > 1 ? 'multi' : 'node';
    // Ensure clicked node is selected
    if (!node.selected) {
      setNodes(nds => nds.map(n => ({ ...n, selected: n.id === node.id })));
    }
    setContextMenuNodeId(node.id);
    setContextMenu({ position: { x: event.clientX, y: event.clientY }, variant });
  }, [setNodes]);

  const handlePaneContextMenu = useCallback((event: React.MouseEvent) => {
    event.preventDefault();
    // If multiple nodes are selected, show the multi-select context menu
    // (e.g. after box-select, right-clicking on the canvas)
    const selectedNodes = nodesRef.current.filter(n => n.selected);
    const variant: ContextMenuVariant = selectedNodes.length > 1 ? 'multi' : 'pane';
    setContextMenu({ position: { x: event.clientX, y: event.clientY }, variant });
  }, []);

  const handleDuplicateSelected = useCallback(() => {
    const selected = nodesRef.current.filter(n => n.selected);
    if (selected.length === 0) return;
    const newNodes = selected.map(n => ({
      ...n,
      id: `${n.type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      position: { x: n.position.x + 40, y: n.position.y + 60 },
      selected: false,
      data: { ...n.data },
    }));
    setNodes(nds => {
      const updated = [...nds, ...newNodes];
      pushHistory(updated, edgesRef.current);
      return updated;
    });
  }, [setNodes, pushHistory]);

  const handleDeleteSelected = useCallback(() => {
    setNodes(nds => {
      const updated = nds.filter(n => !n.selected);
      pushHistory(updated, edgesRef.current);
      return updated;
    });
    // Also remove edges connected to deleted nodes
    const selectedIds = new Set(nodesRef.current.filter(n => n.selected).map(n => n.id));
    setEdges(eds => eds.filter(e => !selectedIds.has(e.source) && !selectedIds.has(e.target)));
  }, [setNodes, setEdges, pushHistory]);

  const handleCopySelected = useCallback(() => {
    const selected = nodesRef.current.find(n => n.selected);
    if (selected) {
      clipboard.current = { ...selected, data: { ...selected.data } };
    }
  }, []);

  const handlePasteFromClipboard = useCallback(() => {
    if (!clipboard.current) return;
    const rfWrapper = document.querySelector('.react-flow');
    if (!rfWrapper) return;
    const rect = rfWrapper.getBoundingClientRect();
    const viewportCenter = reactFlowInstance.screenToFlowPosition({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
    const newId = `${clipboard.current.type}-${Date.now()}`;
    const pasted: Node = {
      ...clipboard.current,
      id: newId,
      position: viewportCenter,
      selected: false,
    };
    setNodes(nds => {
      const updated = [...nds, pasted];
      pushHistory(updated, edgesRef.current);
      return updated;
    });
  }, [setNodes, pushHistory, reactFlowInstance]);

  const handleSelectAll = useCallback(() => {
    setNodes(nds => nds.map(n => ({ ...n, selected: true })));
  }, [setNodes]);

  // Push history when nodes/edges are removed via the canvas Delete key
  const wrappedOnNodesChange = useCallback((changes: NodeChange[]) => {
    const hasRemoval = changes.some(c => c.type === 'remove');
    onNodesChange(changes);
    if (hasRemoval) {
      setTimeout(() => pushHistory(nodesRef.current, edgesRef.current), 0);
    }
  }, [onNodesChange, pushHistory]);

  const wrappedOnEdgesChange = useCallback((changes: EdgeChange[]) => {
    const hasRemoval = changes.some(c => c.type === 'remove');
    onEdgesChange(changes);
    if (hasRemoval) {
      setTimeout(() => pushHistory(nodesRef.current, edgesRef.current), 0);
    }
  }, [onEdgesChange, pushHistory]);

  // ── Connections ───────────────────────────────────────────────────────────
  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => {
        const updated = addEdge({
          ...connection,
          animated: true,
          style: { strokeWidth: 2, stroke: 'hsl(var(--primary))' },
          markerEnd: { type: MarkerType.ArrowClosed, color: 'hsl(var(--primary))' },
        }, eds);
        pushHistory(nodesRef.current, updated);
        return updated;
      });
    },
    [setEdges, pushHistory]
  );

  const getUpstreamVariables = useCallback((nodeId: string): CanvasVariable[] => {
    // BFS walk in reverse (target → source) to find all ancestor node IDs
    const visited = new Set<string>();
    const queue = [nodeId];
    const ancestorIds: string[] = [];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const edge of edges) {
        if (edge.target === current && !visited.has(edge.source)) {
          visited.add(edge.source);
          ancestorIds.push(edge.source);
          queue.push(edge.source);
        }
      }
    }

    const variables: CanvasVariable[] = [];
    for (const id of ancestorIds) {
      const node = nodes.find((n) => n.id === id);
      if (!node) continue;
      const d = node.data as Record<string, unknown>;

      if (node.type === 'serviceSubmissionNode') {
        variables.push(...serviceSubmissionVariables(node));
      }

      if (node.type === 'triggerNode') {
        variables.push({ id: `${id}.payload`, label: 'Trigger Payload', sourceGroup: 'Trigger' });
        variables.push({ id: `${id}.timestamp`, label: 'Trigger Time', sourceGroup: 'Trigger', sampleValue: new Date().toISOString().slice(0, 10) });
      }

      if (node.type === 'dataSourceNode') {
        if (d.source === 'HubSpot' || d.label === 'HubSpot') {
          const fields = ['Deal Name', 'Amount', 'Stage', 'Close Date', 'Owner', 'Pipeline'];
          const samples: Record<string, string> = { Amount: '£14,200', Stage: 'Qualified', 'Close Date': '2026-03-28' };
          fields.forEach((field) => {
            variables.push({
              id: `${id}.${field.toLowerCase().replace(/ /g, '_')}`,
              label: field,
              sourceGroup: 'HubSpot',
              sampleValue: samples[field],
            });
          });
        } else {
          variables.push({
            id: `${id}.data`,
            label: `${d.label ?? d.source ?? 'Data'} Output`,
            sourceGroup: (d.source as string) ?? 'Data',
          });
        }
      }

      if (node.type === 'intelligenceNode' || node.type === 'thinkNode') {
        variables.push({
          id: `${id}.output`,
          label: `${(d.label as string) ?? 'AI'} Output`,
          sourceGroup: 'Intelligence',
        });
      }

      if (node.type === 'assetNode') {
        variables.push({
          id: `asset.${id}.url`,
          label: `${(d.label as string) ?? 'Asset'} URL`,
          sourceGroup: 'Assets',
        });
      }

      if (node.type === 'systemUpdateNode') {
        const ch = (d.channel as string) ?? (d.tool as string) ?? '';
        const dn = ch.charAt(0).toUpperCase() + ch.slice(1);
        variables.push({
          id: `systemUpdate.${id}.pageUrl`,
          label: `${(d.label as string) ?? `${dn} Update`} — Page URL`,
          sourceGroup: dn || 'System Update',
        });
      }
    }
    return variables;
  }, [nodes, edges]);

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    if (node.type === 'serviceSubmissionNode') {
      setServiceSubmissionModalNode(node);
    } else if (node.type === 'triggerNode') {
      setTriggerModalNode(node);
    } else if (node.type === 'dataSourceNode' && (node.data as Record<string, any>).source === 'HubSpot') {
      setHubspotModalNode(node);
    } else if (node.type === 'dataSourceNode') {
      setDataSourceModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'thinkNode') {
      setThinkModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'routerNode') {
      setRouterModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'aggregatorNode') {
      setAggregatorModalNode(node);
    } else if (node.type === 'gatekeeperNode') {
      setGatekeeperModalNode(node);
    } else if (node.type === 'loopNode') {
      setLoopModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'conditionsNode') {
      setConditionsModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'delayNode') {
      setDelayModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'dataFormatterNode') {
      setDataFormatterModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'reporterNode') {
      setReporterModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'systemUpdateNode') {
      setSystemUpdateModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'deliveryNode' && (node.data as Record<string, unknown>).channel === 'govuk_notify') {
      setGovukNotifyModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'deliveryNode') {
      setDeliveryModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'paymentNode') {
      setPaymentModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'policyGateNode') {
      setPolicyGateModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'assetNode') {
      setAssetModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'intentRouterNode') {
      setIntentRouterModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'captureClarifyNode') {
      setCaptureClarifyModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'outcomeAgentNode') {
      setOutcomeAgentModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'procedureInvocationNode') {
      setProcedureInvocationModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'conversationEscalationNode') {
      setConversationEscalationModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'conversationHandbackNode') {
      setConversationHandbackModalNode(node);
      setSelectedNode(null);
    } else if (node.type === 'routineNode') {
      // Step into routine sub-canvas
      const rd = node.data as unknown as RoutineData;
      setActiveRoutineNodeId(node.id);
      setCanvasStack(prev => [...prev, { id: node.id, label: rd.label || 'Routine' }]);
      setSelectedNode(null);
    } else {
      setSemanticModalNode(node);
      setSelectedNode(null);
    }
  }, []);

  const onPaneClick = useCallback((event: React.MouseEvent) => {
    setSelectedNode(null);
    // Double-click detection for quick-add
    const now = Date.now();
    if (now - lastPaneClickTime.current < 350) {
      setQuickAddPosition({ x: event.clientX, y: event.clientY });
      lastPaneClickTime.current = 0; // reset
    } else {
      lastPaneClickTime.current = now;
    }
  }, []);

  const handleNodeUpdate = useCallback(
    (id: string, data: Record<string, unknown>) => {
      setNodes((nds) => {
        const updated = nds.map((n) => (n.id === id ? { ...n, data } : n));
        pushHistory(updated, edgesRef.current);
        return updated;
      });
      setSelectedNode((prev) => (prev?.id === id ? { ...prev, data } : prev));
    },
    [setNodes, pushHistory]
  );

  /**
   * Merge a patch into one node's data. Used when a modal has to change a
   * *different* node than the one it is editing — marking an upstream step
   * readable by an Outcome Agent, for example.
   */
  const handleNodeDataPatch = useCallback(
    (id: string, patch: Record<string, unknown>) => {
      setNodes((nds) => {
        const updated = nds.map((n) => (n.id === id ? { ...n, data: { ...(n.data ?? {}), ...patch } } : n));
        pushHistory(updated, edgesRef.current);
        return updated;
      });
      setSelectedNode((prev) => (prev?.id === id ? { ...prev, data: { ...(prev.data ?? {}), ...patch } } : prev));
    },
    [setNodes, pushHistory]
  );

  const addNode = useCallback(
    (type: string, data: Record<string, unknown>) => {
      const id = `${type}-${Date.now()}`;
      // Place new node at the center of the current viewport
      const rfWrapper = document.querySelector('.react-flow') as HTMLElement | null;
      let position = { x: 200 + Math.random() * 200, y: 100 + Math.random() * 200 };
      if (rfWrapper) {
        const rect = rfWrapper.getBoundingClientRect();
        const center = reactFlowInstance.screenToFlowPosition({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        });
        // Add small random offset so stacked adds don't overlap perfectly
        position = { x: center.x - 80 + Math.random() * 40, y: center.y - 40 + Math.random() * 40 };
      }
      const newNode: Node = { id, type, position, data };
      // Auto-wire: check for nearby compatible nodes and create edges
      const newEdges = autoWire(newNode, nodesRef.current, edgesRef.current);
      setNodes((nds) => {
        const updated = [...nds, newNode];
        pushHistory(updated, edgesRef.current);
        return updated;
      });
      if (newEdges.length > 0) {
        setEdges((eds) => [...eds, ...newEdges]);
      }
    },
    [setNodes, setEdges, pushHistory, reactFlowInstance]
  );

  // ── Revert to template ────────────────────────────────────────────────────
  const handleRevertToTemplate = useCallback(() => {
    if (!templateStar) return;
    const fresh = starToFlow(templateStar);
    isRestoring.current = true;
    setNodes(fresh.nodes);
    setEdges(fresh.edges);
    isRestoring.current = false;
    // Clear localStorage so reverted layout takes effect on next open
    try { localStorage.removeItem(CANVAS_LS_KEY(star.id)); } catch {}
    // Push revert as a history entry so undo can recover from it
    pushHistory(fresh.nodes, fresh.edges);
    toast({ title: 'Reverted to template', description: 'Canvas reset to original template layout. Save to persist.' });
  }, [templateStar, star.id, setNodes, setEdges, pushHistory, toast]);

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    if (!onSave || isSaving) return;
    setIsSaving(true);
    try {
      const currentNodes = nodesRef.current;
      const currentEdges = edgesRef.current;

      // Always persist canvas layout to localStorage immediately — works regardless of DB column availability
      saveCanvasToLocalStorage(star.id, currentNodes, currentEdges);

      // Persist core fields + canvas_data to DB (canvas_data will succeed once migration is applied)
      await onSave({
        ...flowToStar(currentNodes, currentEdges),
        canvas_data: { nodes: currentNodes, edges: currentEdges },
        brand_voice_uk: brandVoice,
        cover_image_url: coverImageUrl,
      });
      setSavedAt(new Date());

      // Autosave snapshot — server-side dedup means unchanged saves are no-ops
      if (!star.id.startsWith('template-')) {
        try {
          await starVersions.publishVersion.mutateAsync({
            starId: star.id,
            canvasData: { nodes: currentNodes, edges: currentEdges },
            name: localName,
            description: localDesc,
            isAutosave: true,
          });
        } catch (versionErr) {
          // Non-fatal: the canvas save itself succeeded
          console.warn('Autosave version snapshot failed:', versionErr);
        }
      }
    } catch (err: any) {
      // Log the full Supabase error for debugging
      console.error('Canvas save failed:', err?.message, err?.details, err?.hint, err);
      // Canvas layout is already in localStorage, so the user won't lose their work
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Could not save to database. Your canvas layout has been preserved locally.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  }, [onSave, isSaving, star.id]);

  // ── Cover image upload ─────────────────────────────────────────────────
  const handleCoverFile = useCallback(async (file: File) => {
    setIsUploadingCover(true);
    try {
      const { uploadAgentCover } = await import('@/services/agentCoverService');
      const result = await uploadAgentCover(file, star.name);
      if (result.error || !result.url) {
        toast({
          title: 'Upload failed',
          description: result.error?.message ?? 'Could not upload cover image.',
          variant: 'destructive',
        });
        return;
      }
      setCoverImageUrl(result.url);
      toast({ title: 'Cover uploaded', description: 'Press Save to attach it to this agent.' });
    } finally {
      setIsUploadingCover(false);
    }
  }, [star.name, toast]);

  const cloneContextValue = useMemo(() => ({ onCloneNode: cloneNode }), [cloneNode]);

  return (
    <CloneContext.Provider value={cloneContextValue}>
    <div className="flex flex-col h-full">
      {/* Top bar — hidden in readOnly mode */}
      {!readOnly && <div className="vee-liquid-surface mx-4 mt-4 flex items-center justify-between px-4 border border-border/40 bg-card/45 shrink-0 rounded-[28px]" style={{ minHeight: '52px' }}>
        {/* Left: back + divider + editable name/desc + info icon */}
        <div className="flex items-center gap-3 min-w-0 flex-1 py-2">
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5 text-muted-foreground shrink-0">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div className="h-8 w-px bg-border shrink-0" />
          {/* Editable name + description stacked */}
          <div className="flex flex-col min-w-0 gap-0.5">
            {editingName ? (
              <input
                value={localName}
                onChange={(e) => setLocalName(e.target.value)}
                onBlur={handleNameSave}
                onKeyDown={(e) => { if (e.key === 'Enter') handleNameSave(); if (e.key === 'Escape') { setLocalName(star.name); setEditingName(false); } }}
                className="text-sm font-semibold text-foreground bg-transparent border-b border-primary outline-none w-72 leading-tight"
                autoFocus
              />
            ) : (
              <button
                className="text-sm font-semibold text-foreground text-left hover:text-primary transition-colors leading-tight truncate max-w-xs"
                onClick={() => setEditingName(true)}
                title="Click to rename"
              >
                {localName}
              </button>
            )}
            {editingDesc ? (
              <input
                value={localDesc}
                onChange={(e) => setLocalDesc(e.target.value)}
                onBlur={handleDescSave}
                onKeyDown={(e) => { if (e.key === 'Enter') handleDescSave(); if (e.key === 'Escape') { setLocalDesc(star.description ?? ''); setEditingDesc(false); } }}
                className="text-[11px] text-muted-foreground bg-transparent border-b border-primary outline-none w-80 leading-snug"
                autoFocus
              />
            ) : (
              <button
                className="text-[11px] text-muted-foreground text-left hover:text-foreground transition-colors leading-snug truncate max-w-sm"
                onClick={() => setEditingDesc(true)}
                title="Click to edit description"
              >
                {localDesc || <span className="italic opacity-50">Add a description…</span>}
              </button>
            )}
          </div>
          {/* Info icon — autonomy level + last run */}
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  aria-label="Agent details"
                  className="h-6 w-6 flex items-center justify-center transition-opacity hover:opacity-80 shrink-0 rounded-full"
                >
                  <HelpCircleViolet width={22} height={22} circleFill="#b1b0ca" />
                </button>
              </TooltipTrigger>
              {/* Light-glass dwell tooltip (matches CanvasHelpPanel +
                  the chat ContextDial). Heading + body pattern = the
                  exact case the LightTooltipContent variant is for. */}
              <LightTooltipContent
                side="bottom"
                align="end"
                sideOffset={8}
                avoidCollisions
                collisionPadding={12}
              >
                <p className="text-sm font-semibold text-[#1a1825] capitalize">{star.autonomy_level}</p>
                {lastExecution ? (
                  <p className="text-[12px] text-[#676597] mt-1 leading-snug">
                    Last run {formatDistanceToNow(new Date(lastExecution.created_at), { addSuffix: true })}
                  </p>
                ) : (
                  <p className="text-[12px] text-[#676597] mt-1 leading-snug">Never run</p>
                )}
              </LightTooltipContent>
            </Tooltip>
          </TooltipProvider>
          {/* Versions — opens the version history dialog. Hidden for templates. */}
          {!star.id.startsWith('template-') && (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground px-2"
              onClick={() => setVersionsDialogOpen({ kind: 'star', targetId: star.id })}
              title="Version history"
            >
              <HistoryIcon className="h-3.5 w-3.5" />
              Versions
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* Enable / disable toggle — only for real DB stars, hidden in embedded mode */}
          {!embedded && onToggle && !star.id.startsWith('template-') && (
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-border/60 bg-muted/30">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {star.enabled ? 'Active' : 'Inactive'}
                    </span>
                    <Switch
                      checked={star.enabled}
                      onCheckedChange={onToggle}
                      className="scale-75"
                    />
                  </div>
                </TooltipTrigger>
                {/* Single-line status hint — still gets the light variant
                    so it sits in the same visual family as the agent-
                    details tooltip directly above it. */}
                <LightTooltipContent
                  side="bottom"
                  sideOffset={8}
                  avoidCollisions
                  collisionPadding={12}
                >
                  <p className="text-[12px] text-[#46446C] leading-snug">
                    {star.enabled
                      ? 'Agent is active — click to deactivate'
                      : 'Agent is inactive — click to activate'}
                  </p>
                </LightTooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          {/* Persistent canvas-level credit estimate (PRD §26.2). Sits next
              to Run so the cost is visible at the moment the user is about
              to spend. */}
          {(!embedded || showRunInEmbedded) && !star.id.startsWith('template-') && (
            <CostSummaryPanel nodes={nodes as Array<{ id?: string; type?: string; data?: Record<string, unknown> }>} />
          )}
          {/* Run button — auto-saves canvas before executing so node config (e.g. Teams channel IDs) is persisted */}
          {(!embedded || showRunInEmbedded) && onRun && !star.id.startsWith('template-') && (
            <Button
              size="sm"
              variant="default"
              className="gap-1.5 text-xs"
              onClick={async () => {
                if (onSave) await handleSave();
                await onRun();
              }}
              disabled={isRunning || isSaving}
            >
              {isRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              {isRunning ? 'Running…' : isSaving ? 'Saving…' : 'Run'}
            </Button>
          )}
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-muted-foreground px-2" onClick={() => {
            if (historyIndex.current <= 0) return;
            historyIndex.current--;
            isRestoring.current = true;
            const snap = history.current[historyIndex.current];
            setNodes(snap.nodes);
            setEdges(snap.edges);
            isRestoring.current = false;
          }}>
            <Undo2 className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-muted-foreground px-2" onClick={() => {
            if (historyIndex.current >= history.current.length - 1) return;
            historyIndex.current++;
            isRestoring.current = true;
            const snap = history.current[historyIndex.current];
            setNodes(snap.nodes);
            setEdges(snap.edges);
            isRestoring.current = false;
          }}>
            <Redo2 className="h-3.5 w-3.5" />
          </Button>
          <div className="h-4 w-px bg-border" />
          {!embedded && templateStar && (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={handleRevertToTemplate}
              title="Reset canvas to original template"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Revert
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1.5 text-xs px-2 text-muted-foreground">
                <Settings2 className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel className="text-[11px]">Canvas Settings</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="px-2 py-2">
                <label className="flex items-start gap-2.5 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={brandVoice}
                    onChange={(e) => setBrandVoice(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 accent-primary shrink-0"
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Globe className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs font-medium text-foreground">UK English Brand Voice</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">
                      Prepends a UK English style instruction to all AI system prompts at runtime.
                    </p>
                  </div>
                </label>
              </div>
              <DropdownMenuSeparator />
              {/* Cover image — falls back to a procedural gradient + integration
                  constellation when null. Press Save after uploading to persist. */}
              <div className="px-2 py-2 space-y-2" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-foreground">Cover image</span>
                </div>
                {coverImageUrl ? (
                  <div className="flex items-center gap-2">
                    <div className="h-12 w-16 rounded-ds-4 overflow-hidden bg-muted shrink-0 border border-border/40">
                      <img src={coverImageUrl} alt="Cover preview" className="h-full w-full object-cover" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setCoverImageUrl(null)}
                      className="text-[11px] text-destructive hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <p className="text-[10px] text-muted-foreground leading-snug">
                    Using gradient + integration constellation. Upload an image to override.
                  </p>
                )}
                <label className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-ds-4 border border-dashed border-border/60 hover:border-primary/40 hover:bg-accent/40 cursor-pointer text-[11px] font-medium text-muted-foreground transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={isUploadingCover}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleCoverFile(file);
                      // Reset so the same filename can be re-selected after a clear
                      e.target.value = '';
                    }}
                  />
                  {isUploadingCover ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Uploading…
                    </>
                  ) : (
                    <>
                      {coverImageUrl ? 'Replace image' : 'Upload image'}
                    </>
                  )}
                </label>
              </div>
              {!star.id.startsWith('template-') && (
                <>
                  <DropdownMenuSeparator />
                  <button
                    onClick={() => navigate(`/xflow?search=${encodeURIComponent(star.name)}`)}
                    className="flex items-center justify-between w-full px-2 py-2 text-xs font-medium text-[#46446C] hover:bg-accent rounded-ds-4 transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      <MonitorHeartIcon className="h-3.5 w-3.5" color="#594CE8" />
                      <span>XFlow</span>
                    </div>
                    <ChevronRight className="h-3 w-3 text-[#918EB1]" />
                  </button>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          {onSave && (
            <Button size="sm" className="gap-1.5 text-xs" onClick={handleSave} disabled={isSaving}>
              <Save className="h-3.5 w-3.5" />
              {isSaving ? 'Saving…' : savedAt ? 'Saved' : 'Save'}
            </Button>
          )}
        </div>
      </div>}

      {/* Canvas — main or sub-canvas for routines */}
      {activeRoutineNodeId ? (
        <div className="flex-1 overflow-hidden">
          {(() => {
            const routineNode = nodes.find(n => n.id === activeRoutineNodeId);
            if (!routineNode) return null;
            const rd = routineNode.data as unknown as RoutineData;
            return (
              <RoutineSubCanvas
                routineData={rd}
                breadcrumbs={canvasStack}
                nodeTypes={nodeTypes}
                onStepOut={() => {
                  setCanvasStack(prev => prev.slice(0, -1));
                  setActiveRoutineNodeId(null);
                }}
                onNavigateTo={(index) => {
                  if (index === 0) {
                    setCanvasStack([{ id: 'root', label: star.name }]);
                    setActiveRoutineNodeId(null);
                  } else {
                    setCanvasStack(prev => prev.slice(0, index + 1));
                    setActiveRoutineNodeId(canvasStack[index]?.id ?? null);
                  }
                }}
                onChange={(updatedNodes, updatedEdges) => {
                  // Persist sub-canvas changes back to the routine node's data
                  setNodes(nds => nds.map(n =>
                    n.id === activeRoutineNodeId
                      ? { ...n, data: { ...n.data, routineNodes: updatedNodes, routineEdges: updatedEdges } }
                      : n
                  ));
                }}
                onRename={(label) => {
                  setNodes(nds => nds.map(n =>
                    n.id === activeRoutineNodeId
                      ? { ...n, data: { ...n.data, label } }
                      : n
                  ));
                  // Update the breadcrumb label too
                  setCanvasStack(prev => prev.map((c, i) =>
                    i === prev.length - 1 ? { ...c, label } : c
                  ));
                  setTimeout(() => pushHistory(nodesRef.current, edgesRef.current), 0);
                }}
                onPublish={() => {
                  if (activeRoutineNodeId) {
                    setPublishRoutineNodeId(activeRoutineNodeId);
                    setPublishDialogOpen(true);
                  }
                }}
                onUngroup={() => {
                  if (!activeRoutineNodeId) return;
                  const targetId = activeRoutineNodeId;
                  setCanvasStack(prev => prev.slice(0, -1));
                  setActiveRoutineNodeId(null);
                  // Defer ungroup so the sub-canvas unmounts first
                  setTimeout(() => handleUngroupRoutine(targetId), 0);
                }}
                onOpenVersions={() => {
                  // Wired below once VersionHistoryDialog lands
                  setVersionsDialogOpen({ kind: 'routine', targetId: rd.routineLibraryId ?? null });
                }}
              />
            );
          })()}
        </div>
      ) : (
        <div className="flex-1 overflow-hidden relative">
          {/* Miro-style left-edge toolbar */}
          {!readOnly && (
            <CanvasToolbar
              onAddNode={addNode}
              onOpenFullModal={() => setAddNodeModalOpen(true)}
            />
          )}
          {/* Canvas-health analyser — surfaces phantom Vee tokens and orphan
              node references at design time. */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[640px] w-[calc(100%-160px)] pointer-events-auto">
            <CanvasHealthBanner canvasData={{ nodes, edges }} />
          </div>
          <div className="h-full">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={readOnly ? undefined : wrappedOnNodesChange}
              onEdgesChange={readOnly ? undefined : wrappedOnEdgesChange}
              onConnect={readOnly ? undefined : onConnect}
              onNodeClick={readOnly ? undefined : onNodeClick}
              onPaneClick={readOnly ? undefined : onPaneClick}
              onNodeContextMenu={readOnly ? undefined : handleNodeContextMenu}
              onPaneContextMenu={readOnly ? undefined : handlePaneContextMenu}
              nodeTypes={nodeTypes}
              nodesDraggable={!readOnly}
              nodesConnectable={!readOnly}
              elementsSelectable={!readOnly}
              multiSelectionKeyCode="Shift"
              selectionOnDrag
              panOnDrag={[1, 2]}
              selectionMode={1 as any /* SelectionMode.Partial */}
              fitView
              fitViewOptions={{ padding: 0.3 }}
              className="bg-background"
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
              <Controls />
              <MiniMap
                className=""
                nodeColor={(n) => {
                  if (n.type === 'serviceSubmissionNode') return '#00866A';
                  if (n.type === 'triggerNode') return '#594CE8';
                  if (n.type === 'dataSourceNode') return '#0D4BA8';
                  if (n.type === 'intelligenceNode') return '#594CE8';
                  if (n.type === 'thinkNode') return '#594CE8';
                  if (n.type === 'gatekeeperNode') return '#594CE8';
                  if (n.type === 'assetNode') return '#0D4BA8';
                  if (n.type === 'deliveryNode') return '#594CE8';
                  if (n.type === 'routerNode') return '#52c49d';
                  if (n.type === 'aggregatorNode') return '#594CE8';
                  if (n.type === 'loopNode') return '#52c49d';
                  if (n.type === 'delayNode') return '#676597';
                  if (n.type === 'dataFormatterNode') return '#52c49d';
                  if (n.type === 'endNode') return '#c9201d';
                  if (n.type === 'systemUpdateNode') return '#594CE8';
                  if (n.type === 'routineNode') return '#594CE8';
                  if (n.type === 'reporterNode') return '#594CE8';
                  if (n.type === 'policyGateNode') return '#0F766E';
                  if (n.type === 'paymentNode') return '#0F766E';
                  if (n.type === 'conversationEscalationNode') return '#B45309';
                  if (
                    n.type === 'conversationTriggerNode' ||
                    n.type === 'intentRouterNode' ||
                    n.type === 'captureClarifyNode' ||
                    n.type === 'procedureInvocationNode' ||
                    n.type === 'conversationHandbackNode' ||
                    n.type === 'conversationResponseNode'
                  ) return '#0E7490';
                  return '#918EB1';
                }}
              />
            </ReactFlow>
          </div>

          {/* Discoverability layer — help panel, first-visit coachmark, hero overlay */}
          {!readOnly && (
            <>
              <CanvasHelpPanel open={helpOpen} onOpenChange={setHelpOpen} />
              <CanvasFirstVisitHint onShowHelp={() => setHelpOpen(true)} />
              <CanvasHeroOverlay
                forceVisible={heroReplay}
                onShowHelp={() => setHelpOpen(true)}
                onDismiss={() => setHeroReplay(false)}
              />
            </>
          )}
        </div>
      )}

      {/* Right-click context menu */}
      {contextMenu && (
        <CanvasContextMenu
          position={contextMenu.position}
          variant={contextMenu.variant}
          selectedCount={nodes.filter(n => n.selected).length}
          isRoutineNode={contextMenuNodeId ? nodes.find(n => n.id === contextMenuNodeId)?.type === 'routineNode' : false}
          onClose={() => { setContextMenu(null); setContextMenuNodeId(null); }}
          onDuplicate={handleDuplicateSelected}
          onDelete={handleDeleteSelected}
          onCopy={handleCopySelected}
          onPaste={handlePasteFromClipboard}
          onSelectAll={handleSelectAll}
          onGroupIntoRoutine={handleGroupIntoRoutine}
          onAddNode={() => {
            setContextMenu(null);
            setQuickAddPosition(contextMenu.position);
          }}
          onPublishRoutine={() => {
            if (contextMenuNodeId) {
              setPublishRoutineNodeId(contextMenuNodeId);
              setPublishDialogOpen(true);
            }
          }}
          onUngroupRoutine={() => {
            if (contextMenuNodeId) handleUngroupRoutine(contextMenuNodeId);
          }}
          onShowKeyboardHelp={() => setHelpOpen(true)}
        />
      )}

      <SemanticNodeModal
        node={semanticModalNode}
        nodes={nodes}
        open={!!semanticModalNode}
        onClose={() => setSemanticModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setSemanticModalNode(null);
        }}
      />

      <ThinkNodeModal
        node={thinkModalNode}
        nodes={nodes}
        edges={edges}
        open={!!thinkModalNode}
        onClose={() => setThinkModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setThinkModalNode(null);
        }}
      />

      <RouterNodeModal
        node={routerModalNode}
        nodes={nodes}
        edges={edges}
        open={!!routerModalNode}
        onClose={() => setRouterModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setRouterModalNode(null);
        }}
      />

      {dataSourceModalNode && (dataSourceModalNode.data as Record<string, unknown>)?.connectorId === 'autonomy_cases' ? (
        <AutonomyCaseDataSourceModal
          node={dataSourceModalNode}
          nodes={nodes}
          edges={edges}
          serviceAreaId={serviceAreaId}
          open
          onClose={() => setDataSourceModalNode(null)}
          onSave={(id, data) => {
            handleNodeUpdate(id, data);
            setDataSourceModalNode(null);
          }}
        />
      ) : dataSourceModalNode && (dataSourceModalNode.data as Record<string, unknown>)?.connectorId ? (
        <PublicServiceDataSourceModal
          node={dataSourceModalNode}
          nodes={nodes}
          edges={edges}
          open
          onClose={() => setDataSourceModalNode(null)}
          onSave={(id, data) => {
            handleNodeUpdate(id, data);
            setDataSourceModalNode(null);
          }}
        />
      ) : (
        <DataSourceNodeModal
          node={dataSourceModalNode}
          open={!!dataSourceModalNode}
          onClose={() => setDataSourceModalNode(null)}
          onSave={(id, data) => {
            handleNodeUpdate(id, data);
            setDataSourceModalNode(null);
          }}
        />
      )}

      <ServiceSubmissionNodeModal node={serviceSubmissionModalNode} onClose={() => setServiceSubmissionModalNode(null)} />

      <TriggerConfigModal
        open={!!triggerModalNode}
        initialData={triggerModalNode?.data as Record<string, any> | undefined}
        productId={resolvedProductId}
        onClose={() => setTriggerModalNode(null)}
        onSave={(data) => {
          if (triggerModalNode) handleNodeUpdate(triggerModalNode.id, data);
          setTriggerModalNode(null);
        }}
      />

      <HubSpotDataSourceModal
        open={!!hubspotModalNode}
        onOpenChange={(open) => { if (!open) setHubspotModalNode(null); }}
        productId={resolvedProductId}
        initialConfig={(hubspotModalNode?.data as Record<string, any>)?.queryConfig ?? null}
        initialTaskLabel={(hubspotModalNode?.data as Record<string, any>)?.taskLabel ?? ''}
        // Persist the original NL prompt on node data so reopening the modal
        // and clicking "Edit Request" restores the user's original wording
        // instead of an empty textarea. Without this the lay-person's context
        // is lost on re-entry, which is a painful regression.
        initialPrompt={(hubspotModalNode?.data as Record<string, any>)?.prompt ?? ''}
        onSave={(config, taskLabel, prompt) => {
          if (hubspotModalNode) {
            handleNodeUpdate(hubspotModalNode.id, {
              ...(hubspotModalNode.data as Record<string, any>),
              queryConfig: config,
              taskLabel,
              prompt,
              label: taskLabel || 'HubSpot Data Source',
            });
          }
          setHubspotModalNode(null);
        }}
      />

      {/* Gatekeeper / Governance Modal */}
      <GatekeeperNodeModal
        node={gatekeeperModalNode}
        open={!!gatekeeperModalNode}
        onClose={() => setGatekeeperModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setGatekeeperModalNode(null);
        }}
      />

      {/* Aggregator / Content Assembler Modal */}
      <AggregatorModal
        open={!!aggregatorModalNode}
        onClose={() => setAggregatorModalNode(null)}
        initialRows={aggregatorModalNode ? (aggregatorModalNode.data as unknown as AggregatorNodeData).rows : undefined}
        upstreamVariables={aggregatorModalNode ? getUpstreamVariables(aggregatorModalNode.id) : []}
        nodeId={aggregatorModalNode?.id}
        nodes={nodes}
        edges={edges}
        onSave={(rows) => {
          if (aggregatorModalNode) {
            handleNodeUpdate(aggregatorModalNode.id, {
              ...(aggregatorModalNode.data as Record<string, unknown>),
              rows,
              outputKey: 'aggregated_content',
            });
          }
          setAggregatorModalNode(null);
        }}
      />

      {((systemUpdateModalNode?.data as Record<string, unknown> | undefined)?.channel === 'autonomy_cases') ? (
        <AutonomyCaseSystemUpdateModal
          node={systemUpdateModalNode}
          nodes={nodes}
          edges={edges}
          serviceAreaId={serviceAreaId}
          open={!!systemUpdateModalNode}
          onClose={() => setSystemUpdateModalNode(null)}
          onSave={(id, data) => {
            handleNodeUpdate(id, data);
            setSystemUpdateModalNode(null);
          }}
        />
      ) : (
        <SystemUpdateNodeModal
          node={systemUpdateModalNode}
          nodes={nodes}
          edges={edges}
          open={!!systemUpdateModalNode}
          onClose={() => setSystemUpdateModalNode(null)}
          onSave={(id, data) => {
            handleNodeUpdate(id, data);
            setSystemUpdateModalNode(null);
          }}
        />
      )}

      <DeliveryNodeModal
        node={deliveryModalNode}
        nodes={nodes}
        edges={edges}
        open={!!deliveryModalNode}
        onClose={() => setDeliveryModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setDeliveryModalNode(null);
        }}
      />

      <GovUkNotifyDeliveryModal
        node={govukNotifyModalNode}
        nodes={nodes}
        edges={edges}
        open={!!govukNotifyModalNode}
        onClose={() => setGovukNotifyModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setGovukNotifyModalNode(null);
        }}
      />

      <PaymentNodeModal
        node={paymentModalNode}
        nodes={nodes}
        edges={edges}
        open={!!paymentModalNode}
        onClose={() => setPaymentModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setPaymentModalNode(null);
        }}
      />

      <PolicyGateNodeModal
        node={policyGateModalNode}
        open={!!policyGateModalNode}
        onClose={() => setPolicyGateModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setPolicyGateModalNode(null);
        }}
      />

      <AssetNodeModal
        node={assetModalNode}
        nodes={nodes}
        edges={edges}
        open={!!assetModalNode}
        onClose={() => setAssetModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setAssetModalNode(null);
        }}
      />

      <LoopNodeModal
        node={loopModalNode}
        nodes={nodes}
        edges={edges}
        open={!!loopModalNode}
        onClose={() => setLoopModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setLoopModalNode(null);
        }}
      />

      <ConditionsNodeModal
        node={conditionsModalNode}
        nodes={nodes}
        edges={edges}
        open={!!conditionsModalNode}
        onClose={() => setConditionsModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setConditionsModalNode(null);
        }}
      />

      <DelayNodeModal
        node={delayModalNode}
        open={!!delayModalNode}
        onClose={() => setDelayModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setDelayModalNode(null);
        }}
      />

      <DataFormatterNodeModal
        node={dataFormatterModalNode}
        nodes={nodes}
        edges={edges}
        open={!!dataFormatterModalNode}
        onClose={() => setDataFormatterModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setDataFormatterModalNode(null);
        }}
      />

      <ReporterNodeModal
        node={reporterModalNode}
        nodes={nodes}
        edges={edges}
        open={!!reporterModalNode}
        onClose={() => setReporterModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setReporterModalNode(null);
        }}
      />

      <OutcomeAgentNodeModal
        node={outcomeAgentModalNode}
        open={!!outcomeAgentModalNode}
        organizationId={star.organization_id}
        serviceAreaId={serviceAreaId}
        procedureReleaseId={star.id}
        nodes={nodes}
        edges={edges}
        onClose={() => setOutcomeAgentModalNode(null)}
        onUpdateNodeData={handleNodeDataPatch}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setOutcomeAgentModalNode(null);
        }}
      />

      {/* ── Conversation node family modals (PRD 6/7/8/10) ─────────────────── */}
      <IntentRouterNodeModal
        node={intentRouterModalNode}
        open={!!intentRouterModalNode}
        onClose={() => setIntentRouterModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setIntentRouterModalNode(null);
        }}
      />

      <CaptureClarifyNodeModal
        node={captureClarifyModalNode}
        open={!!captureClarifyModalNode}
        onClose={() => setCaptureClarifyModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setCaptureClarifyModalNode(null);
        }}
      />

      <ProcedureInvocationNodeModal
        node={procedureInvocationModalNode}
        open={!!procedureInvocationModalNode}
        onClose={() => setProcedureInvocationModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setProcedureInvocationModalNode(null);
        }}
      />

      <ConversationEscalationNodeModal
        node={conversationEscalationModalNode}
        nodes={nodes}
        edges={edges}
        open={!!conversationEscalationModalNode}
        onClose={() => setConversationEscalationModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setConversationEscalationModalNode(null);
        }}
      />

      <ConversationHandbackNodeModal
        node={conversationHandbackModalNode}
        nodes={nodes}
        edges={edges}
        open={!!conversationHandbackModalNode}
        onClose={() => setConversationHandbackModalNode(null)}
        onSave={(id, data) => {
          handleNodeUpdate(id, data);
          setConversationHandbackModalNode(null);
        }}
      />

      <AddNodeModal
        open={addNodeModalOpen}
        onClose={() => setAddNodeModalOpen(false)}
        onAddNode={addNode}
        existingNodeTypes={nodes.map((n) => n.type ?? '')}
      />

      {/* Quick-add command palette (/ key or double-click) */}
      {quickAddPosition && (
        <QuickAddMenu
          position={quickAddPosition}
          onSelect={(type, data) => {
            addNodeAtPosition(type, data, quickAddPosition);
            setQuickAddPosition(null);
          }}
          onClose={() => setQuickAddPosition(null)}
        />
      )}

      {/* Publish Routine to Library dialog */}
      {publishRoutineNodeId && (() => {
        const rn = nodes.find(n => n.id === publishRoutineNodeId);
        if (!rn) return null;
        const rd = rn.data as unknown as RoutineData;
        return (
          <PublishRoutineDialog
            open={publishDialogOpen}
            onClose={() => { setPublishDialogOpen(false); setPublishRoutineNodeId(null); }}
            routineData={rd}
            existingRoutineId={rd.routineLibraryId}
            existingVersion={rd.pinnedVersion}
          />
        );
      })()}

      {/* Version history dialog — covers both star and routine versioning */}
      {versionsDialogOpen && versionsDialogOpen.targetId && (
        <VersionHistoryDialog
          target={{ kind: versionsDialogOpen.kind, targetId: versionsDialogOpen.targetId }}
          open={!!versionsDialogOpen}
          onClose={() => setVersionsDialogOpen(null)}
          onRestore={(snapshot) => {
            // Star: snapshot.canvas_data has { nodes, edges }
            if (versionsDialogOpen.kind === 'star' && snapshot.canvas_data) {
              const cd = snapshot.canvas_data as { nodes?: Node[]; edges?: typeof edges };
              if (cd.nodes && cd.edges) {
                isRestoring.current = true;
                setNodes(cd.nodes);
                setEdges(cd.edges);
                isRestoring.current = false;
                pushHistory(cd.nodes, cd.edges);
                toast({ title: 'Version restored', description: 'Save to persist this version as the current canvas.' });
              }
              return;
            }
            // Routine: snapshot.routine_data has { routineNodes, routineEdges, ... }
            if (versionsDialogOpen.kind === 'routine' && snapshot.routine_data && activeRoutineNodeId) {
              const rd = snapshot.routine_data as RoutineData;
              setNodes(nds => nds.map(n =>
                n.id === activeRoutineNodeId
                  ? { ...n, data: { ...n.data, ...rd } }
                  : n,
              ));
              setTimeout(() => pushHistory(nodesRef.current, edgesRef.current), 0);
              toast({ title: 'Routine version restored', description: 'Save to persist.' });
            }
          }}
        />
      )}
    </div>
    </CloneContext.Provider>
  );
}
