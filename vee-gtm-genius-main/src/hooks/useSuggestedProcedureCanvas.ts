import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import type { CanvasData } from '@/lib/procedureCanvas';
import type { SuggestedProcedureGap, SuggestedProcedureSummary } from '@/lib/suggestedProcedureCanvas';

interface ApplySuggestedProcedureInput {
  procedureId: string;
  canvas: CanvasData;
  inputManifest: Record<string, unknown>;
  summary: SuggestedProcedureSummary;
  gaps: SuggestedProcedureGap[];
  sourceManifestHash?: string | null;
}

export function useApplySuggestedProcedureCanvas(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: ApplySuggestedProcedureInput): Promise<string> => {
      if (!userId) throw new Error('You must be signed in.');
      await ensureRLSContext(userId);
      const { data, error } = await (supabase as any).rpc('apply_suggested_procedure_canvas', {
        p_procedure_id: input.procedureId,
        p_canvas: input.canvas,
        p_input_manifest: input.inputManifest,
        p_generation_summary: input.summary,
        p_readiness_gaps: input.gaps,
        p_source_manifest_hash: input.sourceManifestHash ?? null,
        p_user_id: userId,
      });
      if (error) {
        const message = [error.message, error.details, error.hint]
          .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
          .join(' · ');
        throw new Error(message || 'The suggested procedure could not be applied.');
      }
      return String(data);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] });
    },
  });
}
