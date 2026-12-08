import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { IntegrationSettingsCard } from './shared';
import { AlertCircle, RefreshCw, Save } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

// PipedrivePipelineSettings reads pipelines + stages from the DB via the
// SECURITY DEFINER RPCs `get_pipedrive_pipelines` / `get_pipedrive_stages`.
// Direct `.from('pipedrive_pipelines')` queries will not work under this
// project's Clerk + publishable-key setup: the table RLS policies match on
// bare `auth.uid()::text` which is always null for Clerk sessions, so the
// SELECT silently returns zero rows. The RPC pattern (which already powers
// get_pipedrive_sync_logs) accepts the Clerk user.id as an explicit parameter
// and uses SECURITY DEFINER to bypass RLS after verifying team membership.
//
// Selection is still persisted via the `save_selected_pipelines` action on
// the pipedrive-sync function, which updates
// integrations.connection_data.selected_pipelines.
//
// Always-rendered card shell: if pipelines cannot be loaded or none exist yet,
// we show an empty/error state with a Retry button instead of returning null
// (which was the HubSpot regression fixed in PR #0D4BA8).

interface PipedrivePipeline {
  id: string;
  label: string;
  stages: { id: string; label: string }[];
}

interface PipedrivePipelineSettingsProps {
  integrationId: string;
  initialSelectedPipelines?: string[];
}

export function PipedrivePipelineSettings({
  integrationId,
  initialSelectedPipelines = [],
}: PipedrivePipelineSettingsProps) {
  const [pipelines, setPipelines] = useState<PipedrivePipeline[]>([]);
  const [selected, setSelected] = useState<string[]>(initialSelectedPipelines);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    fetchPipelines();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [integrationId, user?.id]);

  const fetchPipelines = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      if (!user?.id) {
        setPipelines([]);
        return;
      }
      // Read pipelines + stages via SECURITY DEFINER RPCs. See file-level
      // comment — direct `.from()` queries against pipedrive_pipelines /
      // pipedrive_stages silently return zero rows under Clerk auth.
      const { data: pipelineRows, error: pipelineErr } = await supabase
        .rpc('get_pipedrive_pipelines' as any, {
          p_user_id: user.id,
          p_integration_id: integrationId,
        });
      if (pipelineErr) throw pipelineErr;

      const { data: stageRows, error: stageErr } = await supabase
        .rpc('get_pipedrive_stages' as any, {
          p_user_id: user.id,
          p_integration_id: integrationId,
        });
      if (stageErr) throw stageErr;

      // Group stages under their pipeline
      const stagesByPipeline: Record<string, { id: string; label: string }[]> = {};
      for (const s of (stageRows ?? []) as any[]) {
        const pid = String(s.pipedrive_pipeline_id);
        if (!stagesByPipeline[pid]) stagesByPipeline[pid] = [];
        stagesByPipeline[pid].push({ id: String(s.pipedrive_stage_id), label: s.name ?? 'Unnamed' });
      }

      const built: PipedrivePipeline[] = ((pipelineRows ?? []) as any[]).map((p) => ({
        id: String(p.pipedrive_pipeline_id),
        label: p.name ?? 'Unnamed Pipeline',
        stages: stagesByPipeline[String(p.pipedrive_pipeline_id)] ?? [],
      }));
      setPipelines(built);
    } catch (err: any) {
      console.warn('Could not load Pipedrive pipelines:', err);
      setFetchError(err?.message || 'Could not load pipelines from Pipedrive.');
    } finally {
      setLoading(false);
    }
  };

  const togglePipeline = (id: string) =>
    setSelected(prev => (prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]));

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase.functions.invoke('pipedrive-sync', {
        body: {
          integration_id: integrationId,
          action: 'save_selected_pipelines',
          selected_pipelines: selected,
        },
      });
      if (error) throw error;
      toast({ title: 'Saved', description: 'Pipeline preferences updated.' });
    } catch (err) {
      console.error('Failed to save Pipedrive pipelines:', err);
      toast({
        title: 'Error',
        description: 'Could not save pipeline preferences',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const allSelected = selected.length === 0;

  return (
    <IntegrationSettingsCard title="Pipeline Settings">
      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading pipelines from Pipedrive…
        </div>
      ) : fetchError ? (
        <div className="flex flex-col items-start gap-3 py-4">
          <div className="flex items-start gap-2 text-sm text-muted-foreground">
            <AlertCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-foreground">Could not load pipelines</p>
              <p className="text-xs text-muted-foreground mt-0.5">{fetchError}</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={fetchPipelines} className="gap-2">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      ) : pipelines.length === 0 ? (
        <div className="flex flex-col items-start gap-3 py-4">
          <div className="flex items-start gap-2 text-sm text-muted-foreground">
            <AlertCircle className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-foreground">No pipelines found yet</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Pipelines will appear here after the first sync completes, or the connected
                Pipedrive account has no pipelines defined.
              </p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={fetchPipelines} className="gap-2">
            <RefreshCw className="h-3.5 w-3.5" />
            Reload
          </Button>
        </div>
      ) : (
        <>
          <section>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
              Pipedrive Deal Pipelines
            </p>
            <p className="text-sm text-muted-foreground mb-4">
              Choose which deal pipelines to sync. If none are selected, all pipelines will be included.
            </p>
            <div className="space-y-3">
              {pipelines.map((pipeline) => {
                const isChecked = selected.includes(pipeline.id);
                return (
                  <label key={pipeline.id} className="flex items-start gap-3 cursor-pointer group">
                    <Checkbox
                      checked={isChecked}
                      onCheckedChange={() => togglePipeline(pipeline.id)}
                      className="mt-0.5"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-medium">{pipeline.label}</span>
                      {pipeline.stages.length > 0 && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {pipeline.stages.map((s) => s.label).join(' → ')}
                        </p>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
            {allSelected && (
              <p className="text-xs text-muted-foreground mt-3 italic">
                No pipelines selected — syncing all.
              </p>
            )}
          </section>

          <div className="mt-6 flex justify-end">
            <Button size="sm" onClick={handleSave} disabled={saving} className="gap-2">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save Preferences
            </Button>
          </div>
        </>
      )}
    </IntegrationSettingsCard>
  );
}
