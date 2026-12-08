import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { StarCanvasBuilder } from '@/components/stars/canvas/StarCanvasBuilder';
import { useStarDefinitions } from '@/hooks/useStarDefinitions';
import type { StarDefinition } from '@/types/stars';
import type { Node, Edge } from '@xyflow/react';

interface WorkspaceCanvasProps {
  externalNodes: Node[];
  externalEdges: Edge[];
  agentName?: string;
  agentDescription?: string;
  onBack: () => void;
  onCanvasChange?: (nodes: Node[], edges: Edge[]) => void;
  onNodeClick?: (nodeLabel: string, nodeType: string, nodeData: Record<string, unknown>) => void;
}

export function WorkspaceCanvas({
  externalNodes,
  externalEdges,
  agentName,
  agentDescription,
  onBack,
  onCanvasChange,
  onNodeClick,
}: WorkspaceCanvasProps) {
  const { createStar, updateStar } = useStarDefinitions();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [savedStarId, setSavedStarId] = useState<string | null>(null);

  const ephemeralStar = useMemo<StarDefinition>(() => ({
    id: savedStarId ?? `ephemeral-${Date.now()}`,
    organization_id: '',
    product_id: null,
    name: agentName || 'New Agent',
    description: agentDescription || 'Created via workspace chat',
    direction: 'product_to_sales',
    trigger_type: 'schedule',
    trigger_config: {},
    context_scope: [],
    action_chain: [],
    autonomy_level: 'auto',
    delivery_channels: [],
    enabled: false,
    canvas_data: { nodes: externalNodes, edges: externalEdges },
    brand_voice_uk: false,
    created_by: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }), [savedStarId, externalNodes, externalEdges, agentName, agentDescription]);

  const handleSave = useCallback(async (fields: Partial<StarDefinition>) => {
    try {
      if (savedStarId) {
        updateStar.mutate({ id: savedStarId, ...fields });
        toast({ title: 'Agent updated' });
      } else {
        // IMPORTANT: forward `canvas_data` (and `brand_voice_uk`) into the
        // create payload. Without this, every chat-generated agent loses
        // any node type that `flowToStar` doesn't know about — loopNode,
        // systemUpdateNode, etc. — and the per-source metadata of data
        // sources (e.g. Linear collapses to the bare object name
        // "projects" because only `objects[]` survives the round-trip).
        // The full React Flow graph in `canvas_data` is what
        // `StarCanvasBuilder` reads first on reload, so passing it
        // through is what makes the saved canvas match the chat preview.
        const newStar = await createStar.mutateAsync({
          name: fields.name ?? agentName ?? 'New Agent',
          description: fields.description ?? agentDescription ?? 'Created via workspace chat',
          direction: 'product_to_sales',
          trigger_type: fields.trigger_type ?? 'schedule',
          trigger_config: fields.trigger_config ?? {},
          context_scope: fields.context_scope ?? [],
          action_chain: fields.action_chain ?? [],
          autonomy_level: fields.autonomy_level ?? 'auto',
          delivery_channels: fields.delivery_channels ?? [],
          ...(fields.canvas_data !== undefined && { canvas_data: fields.canvas_data }),
        });
        if (newStar?.id) {
          setSavedStarId(newStar.id);
          toast({ title: 'Agent saved', description: 'Redirecting to agent management…' });
          setTimeout(() => navigate(`/star-registry?open=${newStar.id}`), 600);
        }
      }
    } catch (err: any) {
      toast({ title: 'Save failed', description: err?.message ?? 'Could not save agent.', variant: 'destructive' });
    }
  }, [savedStarId, createStar, updateStar, toast, navigate, agentName, agentDescription]);

  return (
    <div className="h-full flex flex-col">
      <StarCanvasBuilder
        star={ephemeralStar}
        onBack={onBack}
        onSave={handleSave}
        embedded
      />
    </div>
  );
}
