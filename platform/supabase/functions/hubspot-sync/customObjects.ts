// Helpers for discovering and syncing HubSpot custom object schemas.
//
// HubSpot customers can define arbitrary custom object types beyond the standard
// contacts / deals / companies / tickets — e.g. "Customer Insight Report" or
// "Onboarding Project". These are exposed via /crm/v3/schemas and each returned
// schema has an objectTypeId (like "2-1234567") that can be plugged into
// /crm/v3/objects/<objectTypeId> to paginate over records the same way as
// standard objects.
//
// This module keeps the main hubspot-sync/index.ts focused — it provides just
// the two helpers it needs: list the schemas (for the Custom Objects picker UI)
// and sync all records of a given custom object type into
// hubspot_custom_object_records.

export interface HubSpotCustomObjectSchema {
  objectTypeId: string;
  name: string;
  labels: { singular: string; plural: string };
  properties: string[];
}

export async function listCustomObjectTypes(
  accessToken: string,
): Promise<HubSpotCustomObjectSchema[]> {
  const res = await fetch('https://api.hubapi.com/crm/v3/schemas', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    console.warn(`listCustomObjectTypes: /crm/v3/schemas failed ${res.status}`);
    return [];
  }
  const json = await res.json();
  return (json.results ?? []).map((s: any) => ({
    objectTypeId: s.objectTypeId as string,
    name: s.name as string,
    labels: {
      singular: s.labels?.singular ?? s.name,
      plural: s.labels?.plural ?? s.name,
    },
    properties: (s.properties ?? []).map((p: any) => p.name as string),
  }));
}

export async function syncCustomObjectRecords(
  supabase: any,
  integrationId: string,
  accessToken: string,
  objectTypeId: string,
  objectName: string,
  syncSource: string = 'manual',
): Promise<{ type: string; objectTypeId: string; processed: number }> {
  const { data: syncLog } = await supabase
    .from('hubspot_sync_logs')
    .insert({
      integration_id: integrationId,
      sync_type: `custom:${objectName}`,
      status: 'running',
      sync_source: syncSource,
      started_at: new Date().toISOString(),
    })
    .select()
    .single();

  try {
    let after: string | undefined;
    let totalProcessed = 0;
    let totalCreated = 0;
    let totalUpdated = 0;
    let batchCount = 0;
    const maxBatches = 200;

    do {
      const url =
        `https://api.hubapi.com/crm/v3/objects/${encodeURIComponent(objectTypeId)}` +
        `?limit=100${after ? `&after=${encodeURIComponent(after)}` : ''}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        throw new Error(
          `HubSpot custom object ${objectTypeId} API error: ${res.status} ${await res.text()}`,
        );
      }
      const data = await res.json();
      const records = data.results ?? [];

      if (records.length) {
        const rows = records.map((r: any) => ({
          integration_id: integrationId,
          object_type_id: objectTypeId,
          object_name: objectName,
          hubspot_id: r.id,
          properties: r.properties ?? {},
          hubspot_created_at: r.createdAt ?? null,
          hubspot_updated_at: r.updatedAt ?? null,
          updated_at: new Date().toISOString(),
        }));
        const { error: upsertError, count } = await supabase
          .from('hubspot_custom_object_records')
          .upsert(rows, { onConflict: 'integration_id,object_type_id,hubspot_id', count: 'exact' });
        if (upsertError) throw upsertError;
        totalProcessed += rows.length;
        // Best-effort split — HubSpot doesn't tell us which rows were new
        totalCreated += count ?? rows.length;
      }

      after = data.paging?.next?.after;
      batchCount++;
    } while (after && batchCount < maxBatches);

    await supabase
      .from('hubspot_sync_logs')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        records_processed: totalProcessed,
        records_created: totalCreated,
        records_updated: totalUpdated,
      })
      .eq('id', syncLog.id);

    return { type: `custom:${objectName}`, objectTypeId, processed: totalProcessed };
  } catch (error) {
    await supabase
      .from('hubspot_sync_logs')
      .update({
        status: 'failed',
        error_message: (error as Error).message,
        completed_at: new Date().toISOString(),
      })
      .eq('id', syncLog.id);
    throw error;
  }
}
