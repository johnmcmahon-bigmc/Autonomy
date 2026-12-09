import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// Token decryption (mirrors hubspot-oauth)
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0))
async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY')
  if (!keyB64) return null
  const raw = b64ToBytes(keyB64)
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
async function decryptToken(data?: string | null): Promise<string | null> {
  if (!data) return null
  if (!data.includes(':')) return data // plaintext fallback
  const key = await getCryptoKeyOptional()
  if (!key) throw new Error('ENCRYPTION_KEY missing; cannot decrypt')
  const [ivB64, ctB64] = data.split(':')
  const iv = b64ToBytes(ivB64)
  const ct = b64ToBytes(ctB64)
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct)
  return new TextDecoder().decode(plain)
}

// HubSpot object type → API path segment
const HS_OBJECT_MAP: Record<string, string> = {
  deal: 'deals',
  contact: 'contacts',
  company: 'companies',
  ticket: 'tickets',
  product: 'products',
  issue: 'tickets',
  feature: 'products',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  try {
    const body = await req.json().catch(() => ({}))
    const { product_id, object_type, integration_type = 'hubspot' } = body

    if (!product_id || !object_type) {
      return json({ error: 'product_id and object_type are required' }, 400)
    }

    // Resolve integration
    const { data: integration, error: intErr } = await supabase
      .from('integrations')
      .select('id')
      .eq('product_id', product_id)
      .eq('integration_type', integration_type)
      .maybeSingle()

    if (intErr || !integration) {
      return json({ error: 'Integration not found', properties: [] }, 404)
    }

    // Fetch encrypted access token
    const { data: secrets, error: secErr } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token')
      .eq('integration_id', integration.id)
      .maybeSingle()

    if (secErr || !secrets?.encrypted_access_token) {
      return json({ error: 'Integration secrets not found', properties: [] }, 404)
    }

    const accessToken = await decryptToken(secrets.encrypted_access_token)
    if (!accessToken) return json({ error: 'Token decryption failed', properties: [] }, 500)

    // Map to HubSpot API object path
    const hsObject = HS_OBJECT_MAP[object_type.toLowerCase()] ?? object_type.toLowerCase()

    const propsRes = await fetch(
      `https://api.hubapi.com/crm/v3/properties/${hsObject}?archived=false`,
      { headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' } }
    )

    if (!propsRes.ok) {
      const errText = await propsRes.text()
      console.error('HubSpot properties fetch failed:', errText)
      return json({ error: 'HubSpot API error', properties: [] }, 502)
    }

    const propsData = await propsRes.json()

    // Map to a clean schema shape — skip hidden/calculated/internal fields
    const properties = (propsData.results ?? [])
      .filter((p: any) => !p.hidden && !p.calculated && !p.name.startsWith('hs_'))
      .map((p: any) => ({
        name: p.name,
        label: p.label,
        type: p.type,            // string | number | enumeration | date | datetime | bool | phone_number
        fieldType: p.fieldType,  // text | number | select | checkbox | date | textarea | etc.
        options: Array.isArray(p.options) && p.options.length > 0
          ? p.options
              .filter((o: any) => !o.hidden)
              .map((o: any) => ({ label: o.label, value: o.value }))
          : undefined,
      }))

    return json({ properties })
  } catch (err: any) {
    console.error('crm-properties error:', err)
    return json({ error: err.message || 'Unexpected error', properties: [] }, 500)
  }
})
