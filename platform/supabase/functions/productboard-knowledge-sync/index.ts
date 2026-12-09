import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  console.log('ProductBoard Knowledge Sync function called');

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { integration_id } = await req.json();

    if (!integration_id) {
      throw new Error('integration_id is required');
    }

    console.log(`Starting knowledge sync for ProductBoard integration: ${integration_id}`);

    // Get integration details to find the product_id
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('product_id')
      .eq('id', integration_id)
      .single();

    if (integrationError || !integration) {
      throw new Error(`Integration not found: ${integrationError?.message}`);
    }

    const productId = integration.product_id;
    let entitiesCreated = 0;
    let relationshipsCreated = 0;

    // ── Helper: upsert a knowledge entity and bump counter ───────────────────
    async function upsertEntity(
      entityId: string,
      entityType: string,
      name: string,
      description: string | null,
      sourceId: string,
      properties: Record<string, unknown>,
    ) {
      const { error } = await supabase
        .from('knowledge_entities')
        .upsert({
          entity_id: entityId,
          entity_type: entityType,
          name,
          description: description ?? '',
          product_id: productId,
          source_type: 'productboard',
          source_id: sourceId,
          properties,
        }, { onConflict: 'entity_id' });
      if (!error) entitiesCreated++;
    }

    // ── Helper: upsert a knowledge relationship and bump counter ─────────────
    async function upsertRelationship(
      sourceEntityId: string,
      targetEntityId: string,
      relationshipType: string,
    ) {
      const { data: src } = await supabase
        .from('knowledge_entities').select('id').eq('entity_id', sourceEntityId).single();
      const { data: tgt } = await supabase
        .from('knowledge_entities').select('id').eq('entity_id', targetEntityId).single();
      if (src && tgt) {
        const { error } = await supabase
          .from('knowledge_relationships')
          .upsert({
            source_entity_id: src.id,
            target_entity_id: tgt.id,
            relationship_type: relationshipType,
            source_type: 'productboard',
          }, { onConflict: 'source_entity_id,target_entity_id,relationship_type' });
        if (!error) relationshipsCreated++;
      }
    }

    // ── Sync Features → FEATURE ──────────────────────────────────────────────
    const { data: features } = await supabase
      .from('productboard_features')
      .select('*')
      .eq('integration_id', integration_id);

    if (features) {
      for (const feature of features) {
        await upsertEntity(
          `productboard-feature-${feature.productboard_id}`,
          'FEATURE',
          feature.name,
          feature.description,
          feature.productboard_id,
          {
            status: feature.status,
            priority: feature.priority,
            score: feature.score,
            effort: feature.effort,
            impact: feature.impact,
            reach: feature.reach,
            confidence: feature.confidence,
            release_id: feature.release_id,
            feature_type: feature.feature_type,
            parent_feature_id: feature.parent_feature_id,
            tags: feature.tags,
            created_date: feature.created_date,
            modified_date: feature.modified_date,
          },
        );
      }
    }

    // ── Sync Releases → RELEASE ──────────────────────────────────────────────
    const { data: releases } = await supabase
      .from('productboard_releases')
      .select('*')
      .eq('integration_id', integration_id);

    if (releases) {
      for (const release of releases) {
        await upsertEntity(
          `productboard-release-${release.productboard_id}`,
          'RELEASE',
          release.name,
          release.description,
          release.productboard_id,
          {
            status: release.status,
            start_date: release.start_date,
            end_date: release.end_date,
            created_date: release.created_date,
            modified_date: release.modified_date,
          },
        );

        // release → feature CONTAINS relationships
        if (features) {
          for (const feature of features.filter(f => f.release_id === release.productboard_id)) {
            await upsertRelationship(
              `productboard-release-${release.productboard_id}`,
              `productboard-feature-${feature.productboard_id}`,
              'CONTAINS',
            );
          }
        }
      }
    }

    // ── Sync Notes → INSIGHT ─────────────────────────────────────────────────
    const { data: notes } = await supabase
      .from('productboard_notes')
      .select('*')
      .eq('integration_id', integration_id);

    if (notes) {
      for (const note of notes) {
        await upsertEntity(
          `productboard-note-${note.productboard_id}`,
          'INSIGHT',
          note.title ?? 'Untitled Insight',
          note.content,
          note.productboard_id,
          {
            source: note.source,
            tags: note.tags,
            sentiment: note.sentiment,
            user_email: note.user_email,
            company_id: note.company_id,
            feature_id: note.feature_id,
            created_date: note.productboard_created_at,
            modified_date: note.productboard_updated_at,
          },
        );

        // note → feature relationship (if the note is linked to a feature)
        if (note.feature_id) {
          await upsertRelationship(
            `productboard-feature-${note.feature_id}`,
            `productboard-note-${note.productboard_id}`,
            'HAS_INSIGHT',
          );
        }
      }
    }

    // ── Sync Objectives → OBJECTIVE ──────────────────────────────────────────
    const { data: objectives } = await supabase
      .from('productboard_objectives')
      .select('*')
      .eq('integration_id', integration_id);

    if (objectives) {
      for (const obj of objectives) {
        await upsertEntity(
          `productboard-objective-${obj.productboard_id}`,
          'OBJECTIVE',
          obj.name,
          obj.description,
          obj.productboard_id,
          {
            status: obj.status,
            owner_email: obj.owner_email,
            owner_name: obj.owner_name,
            progress: obj.progress,
            timeframe_start: obj.timeframe_start,
            timeframe_end: obj.timeframe_end,
            parent_objective_id: obj.parent_objective_id,
            created_date: obj.productboard_created_at,
            modified_date: obj.productboard_updated_at,
          },
        );

        // parent → child objective hierarchy
        if (obj.parent_objective_id) {
          await upsertRelationship(
            `productboard-objective-${obj.parent_objective_id}`,
            `productboard-objective-${obj.productboard_id}`,
            'CONTAINS',
          );
        }
      }
    }

    // ── Sync Initiatives → INITIATIVE ────────────────────────────────────────
    const { data: initiatives } = await supabase
      .from('productboard_initiatives')
      .select('*')
      .eq('integration_id', integration_id);

    if (initiatives) {
      for (const init of initiatives) {
        await upsertEntity(
          `productboard-initiative-${init.productboard_id}`,
          'INITIATIVE',
          init.name,
          init.description,
          init.productboard_id,
          {
            status: init.status,
            owner_email: init.owner_email,
            timeframe_start: init.timeframe_start,
            timeframe_end: init.timeframe_end,
            timeframe_granularity: init.timeframe_granularity,
            objective_ids: init.objective_ids,
            created_date: init.productboard_created_at,
            modified_date: init.productboard_updated_at,
          },
        );

        // objective → initiative relationships
        const objectiveIds = Array.isArray(init.objective_ids) ? init.objective_ids : [];
        for (const objId of objectiveIds) {
          await upsertRelationship(
            `productboard-objective-${objId}`,
            `productboard-initiative-${init.productboard_id}`,
            'DRIVES',
          );
        }
      }

      // initiative → feature relationships (features that belong to an initiative via release or direct link)
      // These are inferred: if a feature has a release_id and that release maps to an initiative timeframe,
      // the relationship is created at the data-source query level. For now, we skip speculative links.
    }

    console.log(`ProductBoard knowledge sync completed. Entities: ${entitiesCreated}, Relationships: ${relationshipsCreated}`);

    return new Response(JSON.stringify({
      success: true,
      entities_created: entitiesCreated,
      relationships_created: relationshipsCreated
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('ProductBoard knowledge sync error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});