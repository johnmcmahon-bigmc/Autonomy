import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface RequestBody {
  launchId: string
}

Deno.serve(async (req) => {
  console.log('sync-release-specifics function called')

  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    // Verify JWT authentication
    const _authHeader = req.headers.get('Authorization');
    if (!_authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const _authClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: _authHeader! } } });
    const { data: { user: _user }, error: _authErr } = await _authClient.auth.getUser();
    if (_authErr || !_user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const { launchId } = await req.json() as RequestBody
    
    if (!launchId) {
      throw new Error('Launch ID is required')
    }

    console.log('Syncing release specifics for launch:', launchId)

    // Get launch details
    const { data: launch, error: launchError } = await supabase
      .from('launches')
      .select('id, product_id, source_system, source_id, metadata')
      .eq('id', launchId)
      .single()

    if (launchError || !launch) {
      throw new Error(`Launch not found: ${launchError?.message}`)
    }

    console.log('Launch details:', launch)

    // Clear existing items for this launch
    const { error: deleteError } = await supabase
      .from('launch_release_items')
      .delete()
      .eq('launch_id', launchId)

    if (deleteError) {
      console.error('Error clearing existing items:', deleteError)
    }

    let itemsToInsert: any[] = []

    // Handle different source systems
    if (launch.source_system === 'linear' && launch.source_id) {
      itemsToInsert = await fetchLinearIssues(supabase, launch.product_id, launch.source_id, launchId)
    } else if (launch.source_system === 'productboard') {
      itemsToInsert = await fetchProductboardFeatures(supabase, launch.product_id, launch.source_id, launchId)
    } else if (launch.source_system === 'prodpad') {
      itemsToInsert = await fetchProdPadItems(supabase, launch.product_id, launch.source_id, launchId)
    }

    // Insert normalized items
    if (itemsToInsert.length > 0) {
      const { error: insertError } = await supabase
        .from('launch_release_items')
        .insert(itemsToInsert)

      if (insertError) {
        console.error('Error inserting items:', insertError)
        throw insertError
      }

      console.log(`Successfully synced ${itemsToInsert.length} items`)
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        itemsCount: itemsToInsert.length,
        source: launch.source_system 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    )

  } catch (error) {
    console.error('Error syncing release specifics:', error)
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    )
  }
})

async function fetchLinearIssues(supabase: any, productId: string, projectId: string, launchId: string): Promise<any[]> {
  console.log('Fetching Linear issues for project:', projectId)

  // Get Linear integration
  const { data: integration } = await supabase
    .from('integrations')
    .select('id')
    .eq('product_id', productId)
    .eq('integration_type', 'linear')
    .single()

  if (!integration) {
    console.log('No Linear integration found')
    return []
  }

  // Get decrypted access token using the same method as linear-sync
  const { data: secretRow } = await supabase
    .from('integration_secrets')
    .select('encrypted_access_token')
    .eq('integration_id', integration.id)
    .maybeSingle()

  if (!secretRow?.encrypted_access_token) {
    console.log('No Linear access token found')
    return []
  }

  // Use the same decryption logic as linear-sync
  const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0))
  
  async function getCryptoKey(): Promise<CryptoKey> {
    const keyB64 = Deno.env.get('ENCRYPTION_KEY')
    if (!keyB64) throw new Error('ENCRYPTION_KEY not configured')
    const raw = b64ToBytes(keyB64)
    return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
  }
  
  async function decryptToken(data: string): Promise<string> {
    if (!data.includes(':')) return data // Legacy unencrypted token
    const key = await getCryptoKey()
    const [ivB64, ctB64] = data.split(':')
    const iv = b64ToBytes(ivB64)
    const ciphertext = b64ToBytes(ctB64)
    const decryptedBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext)
    return new TextDecoder().decode(decryptedBuffer)
  }

  let accessToken: string
  try {
    accessToken = await decryptToken(secretRow.encrypted_access_token)
  } catch (error) {
    console.error('Failed to decrypt Linear token:', error)
    return []
  }

  // Resolve to actual Linear project ID robustly (handle legacy local IDs)
  let linearProjectId = projectId
  try {
    // Try by local row id first
    const { data: byLocalId, error: byLocalErr } = await supabase
      .from('linear_projects')
      .select('id, linear_id')
      .eq('integration_id', integration.id)
      .eq('id', projectId)
      .maybeSingle()
    if (byLocalErr) {
      console.warn('Lookup by local id failed (non-fatal):', byLocalErr)
    }
    if (byLocalId?.linear_id) {
      linearProjectId = byLocalId.linear_id
      console.log('Mapped local project id to Linear project id:', { local: projectId, linear: linearProjectId })
    } else {
      // If not found by local id, validate if provided id is already a Linear id
      const { data: byLinearId, error: byLinearErr } = await supabase
        .from('linear_projects')
        .select('linear_id')
        .eq('integration_id', integration.id)
        .eq('linear_id', projectId)
        .maybeSingle()
      if (byLinearErr) {
        console.warn('Lookup by linear_id failed (non-fatal):', byLinearErr)
      }
      if (byLinearId?.linear_id) {
        linearProjectId = projectId
        console.log('Provided project id is already a valid Linear project id:', linearProjectId)
      } else {
        console.warn('Could not resolve Linear project id from provided value; proceeding with provided id (may fail).', projectId)
      }
    }
  } catch (e) {
    console.warn('Project id resolution encountered an error (continuing):', e)
  }


  // Fetch project issues using Linear GraphQL API
  const query = `
    query ProjectIssues($projectId: String!, $after: String) {
      project(id: $projectId) {
        id
        name
        issues(first: 100, after: $after, includeArchived: false) {
          nodes {
            id
            identifier
            title
            description
            url
            createdAt
            updatedAt
            dueDate
            priority
            estimate
            state { id name type }
            assignee { id name email }
            team { id name key }
            labels { nodes { id name } }
            project { id name }
            cycle { id name }
          }
          pageInfo { hasNextPage endCursor }
        }
      }
    }
  `

  const items: any[] = []
  let hasNextPage = true
  let cursor = null

  while (hasNextPage) {
    const response: any = await fetch('https://api.linear.app/graphql', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        variables: { projectId: linearProjectId, after: cursor }
      })
    })

    const result: any = await response.json()
    
    if (result.errors) {
      console.error('Linear GraphQL errors:', result.errors)
      break
    }

    const project: any = result.data?.project
    if (!project) {
      console.log('Project not found in Linear')
      break
    }

    const issues = project.issues.nodes || []
    console.log(`Fetched ${issues.length} issues from Linear (cursor: ${cursor})`)

    for (const issue of issues) {
      items.push({
        launch_id: launchId,
        source_type: 'linear',
        source_id: issue.id,
        source_identifier: issue.identifier,
        title: issue.title,
        description: issue.description,
        status: issue.state?.name,
        priority: issue.priority ? String(issue.priority) : null,
        assignee_name: issue.assignee?.name,
        assignee_email: issue.assignee?.email,
        due_date: issue.dueDate ? new Date(issue.dueDate).toISOString().split('T')[0] : null,
        estimate: issue.estimate,
        url: issue.url,
        team_name: issue.team?.name,
        labels: issue.labels?.nodes?.map((label: any) => label.name) || [],
        raw_data: issue,
        synced_at: new Date().toISOString()
      })
    }

    hasNextPage = project.issues.pageInfo.hasNextPage
    cursor = project.issues.pageInfo.endCursor
  }

  return items
}

async function fetchProductboardFeatures(supabase: any, productId: string, releaseId: string | null, launchId: string): Promise<any[]> {
  console.log('Fetching Productboard features for release:', releaseId)

  // Get Productboard integration
  const { data: integration } = await supabase
    .from('integrations')
    .select('id')
    .eq('product_id', productId)
    .eq('integration_type', 'productboard')
    .single()

  if (!integration) {
    console.log('No Productboard integration found')
    return []
  }

  // Get features from database
  const { data: features } = await supabase
    .from('productboard_features')
    .select('*')
    .eq('integration_id', integration.id)
    .eq('release_id', releaseId || '')

  if (!features || features.length === 0) {
    console.log('No Productboard features found')
    return []
  }

  return features.map((feature: any) => ({
    launch_id: launchId,
    source_type: 'productboard',
    source_id: feature.productboard_id,
    source_identifier: null, // Hide Productboard GUIDs
    title: feature.name,
    description: feature.description,
    status: feature.status,
    priority: null,
    assignee_name: null,
    assignee_email: null,
    due_date: null,
    estimate: null,
    url: feature.url,
    team_name: null,
    labels: feature.tags || [],
    raw_data: feature,
    synced_at: new Date().toISOString()
  }))
}

async function fetchProdPadItems(supabase: any, productId: string, initiativeId: string | null, launchId: string): Promise<any[]> {
  console.log('Fetching ProdPad items for initiative:', initiativeId)

  // Get ProdPad integration
  const { data: integration } = await supabase
    .from('integrations')
    .select('id')
    .eq('product_id', productId)
    .eq('integration_type', 'prodpad')
    .single()

  if (!integration) {
    console.log('No ProdPad integration found')
    return []
  }

  // Get ideas from database
  const { data: ideas } = await supabase
    .from('prodpad_ideas')
    .select('*')
    .eq('integration_id', integration.id)
    .eq('initiative_id', initiativeId || '')

  if (!ideas || ideas.length === 0) {
    console.log('No ProdPad ideas found')
    return []
  }

  return ideas.map((idea: any) => ({
    launch_id: launchId,
    source_type: 'prodpad',
    source_id: idea.prodpad_id,
    source_identifier: null, // Hide ProdPad GUIDs
    title: idea.title,
    description: idea.description,
    status: idea.status,
    priority: null,
    assignee_name: null,
    assignee_email: null,
    due_date: null,
    estimate: null,
    url: idea.url,
    team_name: null,
    labels: [],
    raw_data: idea,
    synced_at: new Date().toISOString()
  }))
}