/**
 * Canny Webhook Ingestion — receives POST events from Canny and
 * (a) updates local records, (b) resumes STAR flows if a matching trigger exists.
 *
 * Supported event types: post.created, post.status_changed, vote.created, comment.created
 *
 * URL pattern: POST /functions/v1/canny-webhook
 * Canny sends: { object, objectType, type, created }
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabase = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  try {
    const payload = await req.json();
    const eventType: string = payload.type ?? '';
    const objectType: string = payload.objectType ?? '';
    const object = payload.object ?? {};

    console.log(`[canny-webhook] event=${eventType} objectType=${objectType} id=${object.id}`);

    // ── A. Upsert post data for post events ──────────────────────────
    if (objectType === 'post' && object.id) {
      // Find the integration by checking if we have a board with this board_id
      const boardId = object.board?.id ?? object.boardID;
      if (boardId) {
        const { data: board } = await supabase
          .from('canny_boards')
          .select('integration_id')
          .eq('canny_id', boardId)
          .maybeSingle();

        if (board) {
          await supabase.from('canny_posts').upsert(
            {
              integration_id: board.integration_id,
              canny_id: object.id,
              board_id: boardId,
              title: object.title ?? '',
              details: object.details ?? null,
              status: object.status ?? 'open',
              score: object.score ?? 0,
              comment_count: object.commentCount ?? 0,
              author_name: object.author?.name ?? null,
              url: object.url ?? null,
              canny_created_at: object.created ?? null,
            },
            { onConflict: 'canny_id' },
          );
        }
      }
    }

    // ── B. Trigger active STAR flows with Canny Event triggers ──────
    // Find star_definitions where trigger_type='event' and trigger_config
    // references canny events. Match the event type.
    const { data: candidates } = await supabase
      .from('star_definitions')
      .select('id, trigger_config')
      .eq('trigger_type', 'event')
      .eq('enabled', true);

    if (candidates && candidates.length > 0) {
      for (const star of candidates) {
        const trigConf = star.trigger_config as any;
        if (trigConf?.source === 'canny' && (trigConf?.event === eventType || trigConf?.event === '*')) {
          // Fire star-executor for this STAR
          await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
            },
            body: JSON.stringify({
              star_id: star.id,
              trigger_payload: { event: eventType, object, objectType },
            }),
          });
          console.log(`[canny-webhook] Triggered STAR ${star.id} for event ${eventType}`);
        }
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('[canny-webhook] error:', err);
    // Always return 200 to avoid Canny retries on transient errors
    return new Response(JSON.stringify({ success: false, error: err.message }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
