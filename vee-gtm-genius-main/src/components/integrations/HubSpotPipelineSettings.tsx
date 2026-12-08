import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { IntegrationSettingsCard } from './shared';
import { AlertCircle, RefreshCw, Save } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { useToast } from '@/hooks/use-toast';

interface Pipeline {
  id: string;
  label: string;
  stages: { id: string; label: string }[];
}

interface HubSpotPipelineSettingsProps {
  integrationId: string;
  initialSelectedPipelines?: string[];
  initialSelectedTicketPipelines?: string[];
}

export function HubSpotPipelineSettings({
  integrationId,
  initialSelectedPipelines = [],
  initialSelectedTicketPipelines = [],
}: HubSpotPipelineSettingsProps) {
  const [dealPipelines, setDealPipelines] = useState<Pipeline[]>([]);
  const [ticketPipelines, setTicketPipelines] = useState<Pipeline[]>([]);
  const [selectedDeals, setSelectedDeals] = useState<string[]>(initialSelectedPipelines);
  const [selectedTickets, setSelectedTickets] = useState<string[]>(initialSelectedTicketPipelines);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchPipelines();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [integrationId]);

  const fetchPipelines = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const [dealsRes, ticketsRes] = await Promise.all([
        supabase.functions.invoke('hubspot-sync', {
          body: { integration_id: integrationId, action: 'list_pipelines' },
        }),
        supabase.functions.invoke('hubspot-sync', {
          body: { integration_id: integrationId, action: 'list_ticket_pipelines' },
        }),
      ]);
      if (dealsRes.error) throw dealsRes.error;
      setDealPipelines(dealsRes.data?.pipelines || []);
      // Ticket pipelines are optional — failing to load them shouldn't break the whole card
      if (!ticketsRes.error) {
        setTicketPipelines(ticketsRes.data?.pipelines || []);
      } else {
        console.warn('Could not load HubSpot ticket pipelines:', ticketsRes.error);
        setTicketPipelines([]);
      }
    } catch (err: any) {
      console.warn('Could not load HubSpot pipelines:', err);
      setFetchError(err?.message || 'Could not load pipelines from HubSpot.');
    } finally {
      setLoading(false);
    }
  };

  const toggleDeal = (id: string) =>
    setSelectedDeals(prev => (prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]));
  const toggleTicket = (id: string) =>
    setSelectedTickets(prev => (prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]));

  const handleSave = async () => {
    setSaving(true);
    try {
      const [dealSave, ticketSave] = await Promise.all([
        supabase.functions.invoke('hubspot-sync', {
          body: {
            integration_id: integrationId,
            action: 'save_selected_pipelines',
            selected_pipelines: selectedDeals,
          },
        }),
        supabase.functions.invoke('hubspot-sync', {
          body: {
            integration_id: integrationId,
            action: 'save_selected_ticket_pipelines',
            selected_ticket_pipelines: selectedTickets,
          },
        }),
      ]);
      if (dealSave.error) throw dealSave.error;
      if (ticketSave.error) throw ticketSave.error;
      toast({ title: 'Saved', description: 'Pipeline preferences updated.' });
    } catch (err) {
      console.error('Failed to save pipelines:', err);
      toast({
        title: 'Error',
        description: 'Could not save pipeline preferences',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const allDealsSelected = selectedDeals.length === 0;
  const allTicketsSelected = selectedTickets.length === 0;
  const hasAnyPipelines = dealPipelines.length > 0 || ticketPipelines.length > 0;

  const renderPipelineList = (
    pipelines: Pipeline[],
    selected: string[],
    onToggle: (id: string) => void,
  ) => (
    <div className="space-y-3">
      {pipelines.map(pipeline => {
        const isChecked = selected.includes(pipeline.id);
        return (
          <label key={pipeline.id} className="flex items-start gap-3 cursor-pointer group">
            <Checkbox
              checked={isChecked}
              onCheckedChange={() => onToggle(pipeline.id)}
              className="mt-0.5"
            />
            <div className="flex-1 min-w-0">
              <span className="text-sm font-medium">{pipeline.label}</span>
              {pipeline.stages.length > 0 && (
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  {pipeline.stages.map(s => s.label).join(' → ')}
                </p>
              )}
            </div>
          </label>
        );
      })}
    </div>
  );

  // Always-rendered card shell — previously this component returned `null` on
  // error or empty pipelines, which caused the entire Pipeline Settings card
  // to vanish during and after sync runs. The card now remains mounted with a
  // clear empty/error state + Reload button instead of disappearing silently.
  return (
    <IntegrationSettingsCard title="Pipeline Settings">
      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading pipelines from HubSpot…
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
      ) : !hasAnyPipelines ? (
        <div className="flex flex-col items-start gap-3 py-4">
          <div className="flex items-start gap-2 text-sm text-muted-foreground">
            <AlertCircle className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-foreground">No pipelines found</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Your HubSpot portal has no deal or ticket pipelines yet, or this account lacks
                the required scopes.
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
          {dealPipelines.length > 0 && (
            <section>
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
                HubSpot Sales · Deal Pipelines
              </p>
              <p className="text-sm text-muted-foreground mb-4">
                Choose which deal pipelines to sync. If none are selected, all pipelines will be included.
              </p>
              {renderPipelineList(dealPipelines, selectedDeals, toggleDeal)}
              {allDealsSelected && (
                <p className="text-xs text-muted-foreground mt-3 italic">
                  No deal pipelines selected — syncing all.
                </p>
              )}
            </section>
          )}

          {dealPipelines.length > 0 && ticketPipelines.length > 0 && (
            <Separator className="my-6" />
          )}

          {ticketPipelines.length > 0 && (
            <section>
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
                HubSpot Service · Ticket Pipelines
              </p>
              <p className="text-sm text-muted-foreground mb-4">
                Choose which service / support ticket pipelines to sync. If none are selected, all
                ticket pipelines will be included.
              </p>
              {renderPipelineList(ticketPipelines, selectedTickets, toggleTicket)}
              {allTicketsSelected && (
                <p className="text-xs text-muted-foreground mt-3 italic">
                  No ticket pipelines selected — syncing all.
                </p>
              )}
            </section>
          )}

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
