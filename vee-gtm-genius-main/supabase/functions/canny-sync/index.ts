/**
 * Canny Sync — Pulls boards + posts from Canny and writes to canny_posts / canny_boards.
 *
 * POST  { integration_id }
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ── Decryption helpers ──────────────────────────────────────────────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function decryptToken(stored: string): Promise<string> {
  const key = await getCryptoKeyOptional();
  if (!key || !stored.includes(':')) return stored; // plaintext fallback
  const [ivB64, cipherB64] = stored.split(':');
  const iv = b64ToBytes(ivB64);
  const cipher = b64ToBytes(cipherB64);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plain);
}

async function cannyPost(endpoint: string, apiKey: string, body: Record<string, unknown> = {}) {
  const res = await fetch(`https://canny.io/api/v1/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey, ...body }),
  });
  if (!res.ok) throw new Error(`Canny ${endpoint} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  try {
    const { integration_id, sync_source = 'manual' } = await req.json();
    if (!integration_id) throw new Error('integration_id required');

    // ── Load secret ──────────────────────────────────────────────────
    const { data: secret } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token')
      .eq('integration_id', integration_id)
      .single();

    if (!secret?.encrypted_access_token) throw new Error('No API key found for this integration');
    const apiKey = await decryptToken(secret.encrypted_access_token);

    // Helper: create + finalise a typed sync log
    async function runSyncPhase(
      syncType: string,
      fn: () => Promise<{ processed: number; created: number; updated: number }>,
    ) {
      const id = crypto.randomUUID();
      await supabase.from('canny_sync_logs').insert({
        id,
        integration_id,
        sync_type: syncType,
        status: 'running',
        started_at: new Date().toISOString(),
        sync_source,
      });

      try {
        const result = await fn();
        await supabase.from('canny_sync_logs').update({
          status: 'completed',
          records_processed: result.processed,
          records_created: result.created,
          records_updated: result.updated,
          completed_at: new Date().toISOString(),
        }).eq('id', id);
        return result;
      } catch (err: any) {
        await supabase.from('canny_sync_logs').update({
          status: 'failed',
          error_message: err.message,
          completed_at: new Date().toISOString(),
        }).eq('id', id);
        throw err;
      }
    }

    try {
      let boards: any[] = [];

      // ── Sync boards ─────────────────────────────────────────────────
      const boardsResult = await runSyncPhase('boards', async () => {
        const boardsData = await cannyPost('boards/list', apiKey);
        boards = boardsData.boards ?? [];
        let processed = 0;
        let created = 0;

        for (const board of boards) {
          const { error } = await supabase.from('canny_boards').upsert(
            {
              integration_id,
              canny_id: board.id,
              name: board.name,
              post_count: board.postCount ?? 0,
              url: board.url ?? null,
            },
            { onConflict: 'canny_id' },
          );
          if (!error) created++;
          processed++;
        }

        return { processed, created, updated: 0 };
      });

      // ── Sync posts per board ──────────────────────────────────────
      const postsResult = await runSyncPhase('posts', async () => {
        let processed = 0;
        let created = 0;

        for (const board of boards) {
          let skip = 0;
          const limit = 100;
          let hasMore = true;

          while (hasMore) {
            const postsData = await cannyPost('posts/list', apiKey, {
              boardID: board.id,
              limit,
              skip,
            });
            const posts = postsData.posts ?? [];

            for (const post of posts) {
              const row = {
                integration_id,
                canny_id: post.id,
                board_id: board.id,
                title: post.title,
                details: post.details ?? null,
                status: post.status ?? 'open',
                score: post.score ?? 0,
                comment_count: post.commentCount ?? 0,
                author_name: post.author?.name ?? null,
                url: post.url ?? null,
                canny_created_at: post.created ?? null,
              };

              const { error } = await supabase.from('canny_posts').upsert(row, { onConflict: 'canny_id' });
              if (!error) created++;
              processed++;
            }

            hasMore = posts.length === limit;
            skip += limit;
          }
        }

        return { processed, created, updated: 0 };
      });

      // ── Finalise ────────────────────────────────────────────────────
      await supabase.from('integrations').update({ last_synced_at: new Date().toISOString() }).eq('id', integration_id);

      const totalProcessed = boardsResult.processed + postsResult.processed;
      return new Response(JSON.stringify({ success: true, records_processed: totalProcessed }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (syncErr: any) {
      throw syncErr;
    }
  } catch (err: any) {
    console.error('canny-sync error:', err);
    return new Response(JSON.stringify({ error: err.message ?? 'Sync failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
