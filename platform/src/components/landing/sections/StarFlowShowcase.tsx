import { ReactFlow, Background, BackgroundVariant, type Node, type Edge, MarkerType } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { TriggerNode } from '@/components/stars/canvas/nodes/TriggerNode';
import { IntelligenceNode } from '@/components/stars/canvas/nodes/IntelligenceNode';
import { AssetNode } from '@/components/stars/canvas/nodes/AssetNode';
import { AggregatorNode } from '@/components/stars/canvas/nodes/AggregatorNode';
import { GatekeeperNode } from '@/components/stars/canvas/nodes/GatekeeperNode';
import { DeliveryNode } from '@/components/stars/canvas/nodes/DeliveryNode';

const nodeTypes = {
  triggerNode: TriggerNode,
  intelligenceNode: IntelligenceNode,
  assetNode: AssetNode,
  aggregatorNode: AggregatorNode,
  gatekeeperNode: GatekeeperNode,
  deliveryNode: DeliveryNode,
};

const ARROW = { type: MarkerType.ArrowClosed };

// Release → Sales Enablement workflow
const demoNodes: Node[] = [
  // Trigger
  {
    id: 'trigger',
    type: 'triggerNode',
    position: { x: 0, y: 220 },
    data: { triggerType: 'webhook', label: 'Trigger', sublabel: 'Linear' },
  },
  // Three parallel AI tool nodes
  {
    id: 'ai1',
    type: 'intelligenceNode',
    position: { x: 260, y: 30 },
    data: { label: 'Prepare Sales Deck Content', tool: 'openai' },
  },
  {
    id: 'ai2',
    type: 'intelligenceNode',
    position: { x: 260, y: 220 },
    data: { label: 'Prepare 60s video script', tool: 'openai' },
  },
  {
    id: 'ai3',
    type: 'intelligenceNode',
    position: { x: 260, y: 410 },
    data: { label: 'Generate sales talking points', tool: 'openai' },
  },
  // Three asset nodes
  {
    id: 'asset1',
    type: 'assetNode',
    position: { x: 550, y: 30 },
    data: { label: 'Slides (Gamma)', tool: 'gamma', assetType: 'slides' },
  },
  {
    id: 'asset2',
    type: 'assetNode',
    position: { x: 550, y: 220 },
    data: { label: 'Video (HeyGen)', tool: 'heygen', assetType: 'video' },
  },
  {
    id: 'asset3',
    type: 'assetNode',
    position: { x: 550, y: 410 },
    data: { label: 'Document (OpenAI)', tool: 'openai', assetType: 'document' },
  },
  // Aggregator
  {
    id: 'agg',
    type: 'aggregatorNode',
    position: { x: 840, y: 220 },
    data: { label: 'Merge Inputs', inputCount: 3 },
  },
  // Gatekeeper
  {
    id: 'gk',
    type: 'gatekeeperNode',
    position: { x: 1090, y: 220 },
    data: { autonomyLevel: 'approve' },
  },
  // Two delivery nodes
  {
    id: 'del1',
    type: 'deliveryNode',
    position: { x: 1350, y: 100 },
    data: { label: 'Sales Enablement General', channel: 'teams' },
  },
  {
    id: 'del2',
    type: 'deliveryNode',
    position: { x: 1350, y: 340 },
    data: { label: 'Deliver to Notion', channel: 'notion' },
  },
];

const demoEdges: Edge[] = [
  // Trigger → 3 AI nodes
  { id: 'e1a', source: 'trigger', target: 'ai1', animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeDasharray: '6 3', strokeWidth: 2 } },
  { id: 'e1b', source: 'trigger', target: 'ai2', animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeDasharray: '6 3', strokeWidth: 2 } },
  { id: 'e1c', source: 'trigger', target: 'ai3', animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeDasharray: '6 3', strokeWidth: 2 } },
  // AI nodes → Asset nodes
  { id: 'e2a', source: 'ai1', target: 'asset1', animated: true, markerEnd: { ...ARROW, color: '#0D4BA8' }, style: { stroke: '#0D4BA8', strokeDasharray: '6 3', strokeWidth: 2 } },
  { id: 'e2b', source: 'ai2', target: 'asset2', animated: true, markerEnd: { ...ARROW, color: '#0D4BA8' }, style: { stroke: '#0D4BA8', strokeDasharray: '6 3', strokeWidth: 2 } },
  { id: 'e2c', source: 'ai3', target: 'asset3', animated: true, markerEnd: { ...ARROW, color: '#0D4BA8' }, style: { stroke: '#0D4BA8', strokeDasharray: '6 3', strokeWidth: 2 } },
  // Asset nodes → Aggregator
  { id: 'e3a', source: 'asset1', target: 'agg', targetHandle: 'input-0', animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeDasharray: '6 3', strokeWidth: 2 } },
  { id: 'e3b', source: 'asset2', target: 'agg', targetHandle: 'input-1', animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeDasharray: '6 3', strokeWidth: 2 } },
  { id: 'e3c', source: 'asset3', target: 'agg', targetHandle: 'input-2', animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeDasharray: '6 3', strokeWidth: 2 } },
  // Aggregator → Gatekeeper
  { id: 'e4', source: 'agg', target: 'gk', animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeDasharray: '6 3', strokeWidth: 2 } },
  // Gatekeeper → Delivery
  { id: 'e5a', source: 'gk', target: 'del1', animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeDasharray: '6 3', strokeWidth: 2 } },
  { id: 'e5b', source: 'gk', target: 'del2', animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeDasharray: '6 3', strokeWidth: 2 } },
];

export function StarFlowShowcase() {
  return (
    <section id="how-it-works" className="py-24 px-4" style={{ backgroundColor: '#0C0C1D' }}>
      <div className="container mx-auto max-w-6xl">
        {/* Heading */}
        <div className="text-center mb-14">
          <p className="text-corp-violet-white/40 text-xs font-semibold tracking-widest uppercase mb-4">See It In Action</p>
          <h2 className="text-4xl sm:text-5xl font-bold text-corp-violet-white mb-6 leading-tight">
            Release ships.{' '}
            <span
              style={{
                WebkitTextFillColor: 'transparent',
                backgroundImage: 'linear-gradient(90deg, #594CE8 0%, #594CE8 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
              }}
            >
              Sales is ready.
            </span>
          </h2>
          <p className="text-lg text-corp-violet-white/50 max-w-2xl mx-auto leading-relaxed">
            A Linear webhook fires → three AI agents draft a deck, a video script, and talking points → a human approves → output lands in Teams and Notion. Built in minutes. Runs forever.
          </p>
        </div>

        {/* Flow canvas */}
        <div
          className="rounded-ds-16 overflow-hidden"
          style={{
            height: 520,
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 0 80px rgba(124,58,237,0.12), 0 0 40px rgba(99,102,241,0.08)',
          }}
        >
          <ReactFlow
            nodes={demoNodes}
            edges={demoEdges}
            nodeTypes={nodeTypes}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            panOnDrag={false}
            zoomOnScroll={false}
            zoomOnPinch={false}
            zoomOnDoubleClick={false}
            preventScrolling={false}
            fitView
            fitViewOptions={{ padding: 0.18 }}
            proOptions={{ hideAttribution: true }}
            style={{ background: 'transparent' }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1}
              color="rgba(255,255,255,0.06)"
            />
          </ReactFlow>
        </div>

        {/* Step labels */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mt-8">
          {[
            { label: 'Signal', desc: 'A trigger fires', color: '#594CE8' },
            { label: 'Think', desc: 'AI synthesises data', color: '#0D4BA8' },
            { label: 'Create', desc: 'Assets are generated', color: '#594CE8' },
            { label: 'Gate', desc: 'Human approves', color: '#c9201d' },
            { label: 'Deliver', desc: 'Output lands in tools', color: '#594CE8' },
          ].map((step) => (
            <div key={step.label} className="text-center">
              <div
                className="inline-block w-1.5 h-1.5 rounded-full mb-2"
                style={{ backgroundColor: step.color }}
              />
              <p className="text-corp-violet-white/80 text-sm font-semibold">{step.label}</p>
              <p className="text-corp-violet-white/35 text-xs mt-0.5">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
