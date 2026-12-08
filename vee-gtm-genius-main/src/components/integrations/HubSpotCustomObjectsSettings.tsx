import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { IntegrationSettingsCard } from './shared';
import { Save, Database } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { useToast } from '@/hooks/use-toast';

interface CustomObjectType {
  objectTypeId: string;
  name: string;
  labels: { singular: string; plural: string };
  properties: string[];
}

interface HubSpotCustomObjectsSettingsProps {
  integrationId: string;
  initialSelected?: Array<{ objectTypeId: string; name: string }>;
}

export function HubSpotCustomObjectsSettings({
  integrationId,
  initialSelected = [],
}: HubSpotCustomObjectsSettingsProps) {
  const [objectTypes, setObjectTypes] = useState<CustomObjectType[]>([]);
  const [selected, setSelected] = useState<Set<string>>(
    new Set(initialSelected.map(o => o.objectTypeId)),
  );
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchCustomObjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [integrationId]);

  const fetchCustomObjects = async () => {
    setLoading(true);
    setFetchError(false);
    try {
      const { data, error } = await supabase.functions.invoke('hubspot-sync', {
        body: { integration_id: integrationId, action: 'list_custom_objects' },
      });
      if (error) throw error;
      setObjectTypes(data?.objectTypes || []);
    } catch (err) {
      console.warn('Could not load HubSpot custom objects (non-critical):', err);
      setFetchError(true);
    } finally {
      setLoading(false);
    }
  };

  const toggle = (objectTypeId: string) =>
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(objectTypeId)) next.delete(objectTypeId);
      else next.add(objectTypeId);
      return next;
    });

  const handleSave = async () => {
    setSaving(true);
    try {
      const chosen = objectTypes
        .filter(o => selected.has(o.objectTypeId))
        .map(o => ({ objectTypeId: o.objectTypeId, name: o.labels.plural || o.name }));

      const { error } = await supabase.functions.invoke('hubspot-sync', {
        body: {
          integration_id: integrationId,
          action: 'save_selected_custom_objects',
          selected_custom_objects: chosen,
        },
      });
      if (error) throw error;
      toast({ title: 'Saved', description: 'Custom object preferences updated.' });
    } catch (err) {
      console.error('Failed to save custom objects:', err);
      toast({
        title: 'Error',
        description: 'Could not save custom object preferences',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <IntegrationSettingsCard title="Custom Objects">
        <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
          <Loader2 className="h-4 w-4 animate-spin" />
          Discovering custom object schemas in HubSpot…
        </div>
      </IntegrationSettingsCard>
    );
  }

  if (fetchError || objectTypes.length === 0) {
    return (
      <IntegrationSettingsCard title="Custom Objects">
        <div className="flex items-start gap-3 text-sm text-muted-foreground py-2">
          <Database className="h-4 w-4 mt-0.5 shrink-0" />
          <p>
            No custom objects discovered in this HubSpot portal. Standard objects (contacts,
            companies, deals, tickets) are already synced automatically.
          </p>
        </div>
      </IntegrationSettingsCard>
    );
  }

  return (
    <IntegrationSettingsCard title="Custom Objects">
      <p className="text-sm text-muted-foreground mb-4">
        Select which HubSpot custom objects to pull into Vee. Records are stored in
        <code className="mx-1 text-[11px] px-1 py-0.5 bg-muted rounded">
          hubspot_custom_object_records
        </code>
        and sync nightly alongside standard objects.
      </p>
      <div className="space-y-3">
        {objectTypes.map(o => {
          const isChecked = selected.has(o.objectTypeId);
          return (
            <label key={o.objectTypeId} className="flex items-start gap-3 cursor-pointer group">
              <Checkbox
                checked={isChecked}
                onCheckedChange={() => toggle(o.objectTypeId)}
                className="mt-0.5"
              />
              <div className="flex-1 min-w-0">
                <span className="text-sm font-medium">{o.labels.plural || o.name}</span>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  {o.properties.length} properties · id {o.objectTypeId}
                </p>
              </div>
            </label>
          );
        })}
      </div>
      <div className="mt-4 flex justify-end">
        <Button size="sm" onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Save Preferences
        </Button>
      </div>
    </IntegrationSettingsCard>
  );
}
