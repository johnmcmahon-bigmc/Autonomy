import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// ── Token crypto helpers (mirrors jira-oauth) ───────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0))
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))

async function getCryptoKey(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY')
  if (!keyB64) return null
  const raw = b64ToBytes(keyB64)
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

async function decryptToken(cipher: string): Promise<string> {
  const key = await getCryptoKey()
  if (!key) return cipher
  const parts = cipher.split(':')
  if (parts.length !== 2) return cipher
  const iv = b64ToBytes(parts[0])
  const cipherBytes = b64ToBytes(parts[1])
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBytes)
  return new TextDecoder().decode(decrypted)
}

async function encryptToken(plain: string): Promise<string> {
  const key = await getCryptoKey()
  if (!key) return plain
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encoded = new TextEncoder().encode(plain)
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded))
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`
}

// ── Get / refresh access token for an integration ───────────
async function getValidAccessToken(supabase: any, integrationId: string): Promise<{ accessToken: string; cloudId: string }> {
  const { data: integration, error: intErr } = await supabase
    .from('integrations')
    .select('connection_data')
    .eq('id', integrationId)
    .single()
  if (intErr || !integration) throw new Error('Integration not found: ' + integrationId)

  const cloudId: string = integration.connection_data?.site_id
  if (!cloudId) throw new Error('No cloud_id stored on integration')

  const { data: secrets, error: secErr } = await supabase
    .from('integration_secrets')
    .select('encrypted_access_token, encrypted_refresh_token')
    .eq('integration_id', integrationId)
    .single()
  if (secErr || !secrets) throw new Error('No tokens found for integration')

  const accessToken = await decryptToken(secrets.encrypted_access_token)

  // Probe token validity with a lightweight call
  const probe = await fetch(`https://api.atlassian.com/ex/jira/${cloudId}/rest/api/3/myself`, {
    headers: { 'Authorization': `Bearer ${accessToken}`, 'Accept': 'application/json' },
  })

  if (probe.status !== 401) return { accessToken, cloudId }

  // ── Token expired — refresh ──────────────────────────────
  console.log('Access token expired, refreshing...')
  const refreshToken = await decryptToken(secrets.encrypted_refresh_token)

  const { data: appSecrets } = await supabase
    .from('app_secrets')
    .select('name, secret')
    .in('name', ['JIRA_CLIENT_ID', 'JIRA_CLIENT_SECRET'])

  const clientId     = (appSecrets as any[])?.find((s: any) => s.name === 'JIRA_CLIENT_ID')?.secret
  const clientSecret = (appSecrets as any[])?.find((s: any) => s.name === 'JIRA_CLIENT_SECRET')?.secret
  if (!clientId || !clientSecret) throw new Error('JIRA_CLIENT_ID / JIRA_CLIENT_SECRET not in app_secrets')

  const tokenRes = await fetch('https://auth.atlassian.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grant_type: 'refresh_token', client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken }),
  })
  if (!tokenRes.ok) throw new Error('Token refresh failed: ' + await tokenRes.text())

  const newTokens = await tokenRes.json()
  await supabase.from('integration_secrets').update({
    encrypted_access_token:  await encryptToken(newTokens.access_token),
    encrypted_refresh_token: await encryptToken(newTokens.refresh_token),
  }).eq('integration_id', integrationId)

  return { accessToken: newTokens.access_token, cloudId }
}

// ── Convenience fetch wrapper ────────────────────────────────
async function jiraGet(cloudId: string, accessToken: string, path: string) {
  const res = await fetch(`https://api.atlassian.com/ex/jira/${cloudId}${path}`, {
    headers: { 'Authorization': `Bearer ${accessToken}`, 'Accept': 'application/json' },
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Jira API ${res.status} ${path}: ${text}`)
  }
  return res.json()
}

// ── Main handler ─────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  )

  try {
    const body = await req.json()
    const { integration_id, board_id, operation = 'list_boards', sync_source = 'manual' } = body

    if (!integration_id) {
      return new Response(JSON.stringify({ error: 'integration_id is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { accessToken, cloudId } = await getValidAccessToken(supabase, integration_id)

    // Helper: wrap a sync phase with a jira_sync_logs row
    async function runSyncPhase(
      syncType: string,
      fn: () => Promise<{ processed: number; created: number; updated: number }>,
    ) {
      const id = crypto.randomUUID()
      await supabase.from('jira_sync_logs').insert({
        id,
        integration_id,
        sync_type: syncType,
        status: 'running',
        started_at: new Date().toISOString(),
        sync_source,
      })

      try {
        const result = await fn()
        await supabase.from('jira_sync_logs').update({
          status: 'completed',
          records_processed: result.processed,
          records_created: result.created,
          records_updated: result.updated,
          completed_at: new Date().toISOString(),
        }).eq('id', id)
        return result
      } catch (err: any) {
        await supabase.from('jira_sync_logs').update({
          status: 'failed',
          error_message: err?.message ?? String(err),
          completed_at: new Date().toISOString(),
        }).eq('id', id)
        throw err
      }
    }

    // Inline helpers that perform the actual fetch + upsert for a single board
    async function syncBoardReleases(bid: string | number) {
      let processed = 0, created = 0
      try {
        const versionsData = await jiraGet(cloudId, accessToken, `/rest/agile/1.0/board/${bid}/version?maxResults=100`)
        for (const v of versionsData.values ?? []) {
          const { error } = await supabase.from('jira_releases').upsert({
            integration_id,
            board_id:        String(bid),
            jira_release_id: String(v.id),
            name:            v.name,
            status:          v.released ? 'released' : v.archived ? 'archived' : 'unreleased',
            release_date:    v.releaseDate ?? null,
            description:     v.description ?? null,
            synced_at:       new Date().toISOString(),
          }, { onConflict: 'integration_id,jira_release_id' })
          if (!error) created++
          processed++
        }
      } catch (e) {
        console.warn('Releases fetch failed (non-fatal):', (e as Error).message)
      }
      return { processed, created, updated: 0 }
    }

    async function syncBoardEpics(bid: string | number, epicKeyToId: Record<string, string>) {
      let processed = 0, created = 0
      try {
        const epicsData = await jiraGet(cloudId, accessToken, `/rest/agile/1.0/board/${bid}/epic?maxResults=100`)
        for (const e of epicsData.values ?? []) {
          const { error } = await supabase.from('jira_epics').upsert({
            integration_id,
            board_id:      String(bid),
            jira_epic_id:  String(e.id),
            jira_epic_key: e.key ?? null,
            name:          e.name || e.summary || 'Untitled Epic',
            summary:       e.summary ?? null,
            status:        e.done ? 'done' : 'in_progress',
            synced_at:     new Date().toISOString(),
          }, { onConflict: 'integration_id,jira_epic_id' })
          if (!error) created++
          if (e.key) epicKeyToId[e.key] = String(e.id)
          processed++
        }
      } catch (e) {
        console.warn('Epics fetch failed (non-fatal):', (e as Error).message)
      }
      return { processed, created, updated: 0 }
    }

    async function syncBoardStories(bid: string | number, epicKeyToId: Record<string, string>) {
      let processed = 0, created = 0
      try {
        const jql   = encodeURIComponent('issuetype=Story')
        const fields = 'summary,status,priority,description,parent'
        let startAt = 0
        let total   = Infinity

        while (startAt < Math.min(total, 500)) {
          const storiesData = await jiraGet(
            cloudId, accessToken,
            `/rest/agile/1.0/board/${bid}/issue?jql=${jql}&startAt=${startAt}&maxResults=50&fields=${fields}`,
          )
          const issues: any[] = storiesData.issues ?? []
          total = storiesData.total ?? issues.length

          for (const issue of issues) {
            const parentKey = issue.fields?.parent?.key ?? null
            const epicId    = parentKey ? (epicKeyToId[parentKey] ?? null) : null

            let description: string | null = null
            try {
              const content = issue.fields?.description?.content ?? []
              description = content
                .flatMap((block: any) => block.content ?? [])
                .filter((n: any) => n.type === 'text')
                .map((n: any) => n.text)
                .join(' ')
                .trim() || null
            } catch { /* ignore */ }

            const { error } = await supabase.from('jira_stories').upsert({
              integration_id,
              board_id:       String(bid),
              epic_id:        epicId,
              jira_story_id:  String(issue.id),
              jira_story_key: issue.key,
              summary:        issue.fields?.summary ?? 'Untitled',
              status:         issue.fields?.status?.name ?? null,
              priority:       issue.fields?.priority?.name ?? null,
              description,
              synced_at:      new Date().toISOString(),
            }, { onConflict: 'integration_id,jira_story_id' })
            if (!error) created++
            processed++
          }

          if (issues.length < 50) break
          startAt += 50
        }
      } catch (e) {
        console.warn('Stories fetch failed (non-fatal):', (e as Error).message)
      }
      return { processed, created, updated: 0 }
    }

    // Shared helper: fetch + upsert boards, returns the board list for reuse
    async function fetchAndUpsertBoards(): Promise<{ boards: any[]; processed: number; created: number }> {
      const data = await jiraGet(cloudId, accessToken, '/rest/agile/1.0/board?maxResults=50')
      const boards = (data.values ?? []).map((b: any) => ({
        id:          String(b.id),
        name:        b.name,
        type:        b.type,
        project_key: b.location?.projectKey ?? null,
      }))
      let processed = 0, created = 0
      for (const board of boards) {
        const { error } = await supabase.from('jira_boards').upsert({
          integration_id,
          jira_board_id: board.id,
          name:          board.name,
          type:          board.type,
          project_key:   board.project_key,
          synced_at:     new Date().toISOString(),
        }, { onConflict: 'integration_id,jira_board_id' })
        if (!error) created++
        processed++
      }
      return { boards, processed, created }
    }

    // ── list_boards ─────────────────────────────────────────
    if (operation === 'list_boards') {
      let capturedBoards: any[] = []
      await runSyncPhase('boards', async () => {
        const r = await fetchAndUpsertBoards()
        capturedBoards = r.boards
        return { processed: r.processed, created: r.created, updated: 0 }
      })
      return new Response(JSON.stringify({ boards: capturedBoards }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // ── sync_all ────────────────────────────────────────────
    // Nightly + manual full sync: list boards then walk every board
    if (operation === 'sync_all') {
      let capturedBoards: any[] = []
      await runSyncPhase('boards', async () => {
        const r = await fetchAndUpsertBoards()
        capturedBoards = r.boards
        return { processed: r.processed, created: r.created, updated: 0 }
      })

      for (const board of capturedBoards) {
        await runSyncPhase(`releases:${board.id}`, () => syncBoardReleases(board.id))
        const epicKeyToId: Record<string, string> = {}
        await runSyncPhase(`epics:${board.id}`, () => syncBoardEpics(board.id, epicKeyToId))
        await runSyncPhase(`stories:${board.id}`, () => syncBoardStories(board.id, epicKeyToId))
      }

      await supabase.from('integrations')
        .update({ last_synced_at: new Date().toISOString() })
        .eq('id', integration_id)

      return new Response(JSON.stringify({ success: true, boards_synced: capturedBoards.length }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // ── sync_board ──────────────────────────────────────────
    if (operation === 'sync_board') {
      if (!board_id) {
        return new Response(JSON.stringify({ error: 'board_id required for sync_board' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      const results = { releases: 0, epics: 0, stories: 0 }
      const epicKeyToId: Record<string, string> = {}

      const relRes = await runSyncPhase(`releases:${board_id}`, () => syncBoardReleases(board_id))
      results.releases = relRes.created

      const epicRes = await runSyncPhase(`epics:${board_id}`, () => syncBoardEpics(board_id, epicKeyToId))
      results.epics = epicRes.created

      const storyRes = await runSyncPhase(`stories:${board_id}`, () => syncBoardStories(board_id, epicKeyToId))
      results.stories = storyRes.created

      // Update integration last_synced_at
      await supabase.from('integrations')
        .update({ last_synced_at: new Date().toISOString() })
        .eq('id', integration_id)

      return new Response(JSON.stringify({ success: true, results }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // ── get_hierarchy ───────────────────────────────────────
    if (operation === 'get_hierarchy') {
      if (!board_id) {
        return new Response(JSON.stringify({ error: 'board_id required for get_hierarchy' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      const [relRes, epicRes, storyRes] = await Promise.all([
        supabase.from('jira_releases').select('*')
          .eq('integration_id', integration_id).eq('board_id', String(board_id)).order('name'),
        supabase.from('jira_epics').select('*')
          .eq('integration_id', integration_id).eq('board_id', String(board_id)).order('name'),
        supabase.from('jira_stories').select('*')
          .eq('integration_id', integration_id).eq('board_id', String(board_id)).order('summary'),
      ])

      return new Response(JSON.stringify({
        releases: relRes.data  ?? [],
        epics:    epicRes.data ?? [],
        stories:  storyRes.data ?? [],
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    return new Response(JSON.stringify({ error: `Unknown operation: ${operation}` }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error: any) {
    console.error('jira-sync error:', error)
    return new Response(JSON.stringify({ error: error.message ?? 'Internal server error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
