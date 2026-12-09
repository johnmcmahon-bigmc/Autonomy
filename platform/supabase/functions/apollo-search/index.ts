// ─────────────────────────────────────────────────────────────────────────
// Apollo Discovery Search — POST /api/v1/mixed_people/api_search
//
// IMPORTANT path detail: this is the OAuth-accessible variant of People
// Search. The legacy `/mixed_people/search` endpoint requires a master
// API key (non-OAuth) and 403s with "not accessible with this access
// token" when called with a Bearer token. The `_api_search` suffix maps
// 1:1 to the `mixed_people_api_search` OAuth scope and does NOT consume
// the workspace's Apollo credit pool.
//
// Server-side caps: per_page ≤ 25, page ≤ 4 (max 100 results synchronously).
// Long-running discovery (background pagination) is V1.1 — see plan file.
// ─────────────────────────────────────────────────────────────────────────
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { enforceRateLimit } from '../_shared/rate_limit.ts'
import {
  apolloRequest,
  auditApollo,
  corsHeaders,
  getApolloAccessToken,
  getApolloIntegration,
  jsonResponse,
  markRequiresReconnect,
} from '../_shared/apollo.ts'

const MAX_PER_PAGE = 25
const MAX_PAGE = 4   // 4 × 25 = 100 contact cap per run

interface SearchInput {
  product_id: string
  query: {
    person_titles?: string[]
    person_seniorities?: string[]
    organization_locations?: string[]
    organization_num_employees_ranges?: string[]
    organization_industry_tag_ids?: string[]
    q_keywords?: string
    person_department_or_subdepartments?: string[]
  }
  page?: number
  per_page?: number
}

function normalisePerson(raw: any) {
  const org = raw.organization ?? null
  return {
    id: raw.id,
    first_name: raw.first_name,
    last_name: raw.last_name,
    name: raw.name,
    title: raw.title,
    seniority: raw.seniority,
    linkedin_url: raw.linkedin_url,
    email: raw.email,
    email_status: raw.email_status,
    city: raw.city,
    state: raw.state,
    country: raw.country,
    photo_url: raw.photo_url,
    organization: org ? {
      id: org.id,
      name: org.name,
      domain: org.primary_domain ?? org.website_url,
      industry: org.industry,
      employee_count: org.estimated_num_employees,
      city: org.city,
      country: org.country,
    } : null,
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  )

  try {
    const input = (await req.json()) as SearchInput
    if (!input.product_id) return jsonResponse({ error: 'product_id is required' }, 400)
    if (!input.query) return jsonResponse({ error: 'query is required' }, 400)

    const page = Math.max(1, Math.min(input.page ?? 1, MAX_PAGE))
    const perPage = Math.max(1, Math.min(input.per_page ?? MAX_PER_PAGE, MAX_PER_PAGE))

    const integration = await getApolloIntegration(supabase, input.product_id)
    if (!integration) return jsonResponse({ error: 'Apollo not connected' }, 401)

    const limited = await enforceRateLimit(supabase, {
      subject: integration.product_id,
      key: 'apollo.search',
      cost: 1,
    })
    if (limited) return limited

    const accessToken = await getApolloAccessToken(supabase, integration)

    const body: Record<string, unknown> = {
      page,
      per_page: perPage,
    }
    // Only forward keys that are non-empty arrays/strings
    for (const [k, v] of Object.entries(input.query)) {
      if (Array.isArray(v) && v.length > 0) body[k] = v
      else if (typeof v === 'string' && v.trim()) body[k] = v
    }

    const result = await apolloRequest('POST', '/api/v1/mixed_people/api_search', accessToken, body)

    if (result.status === 401) {
      await markRequiresReconnect(supabase, integration.id)
      return jsonResponse({ error: 'Apollo authorisation expired — reconnect Apollo' }, 401)
    }

    if (!result.ok) {
      // Surface Apollo's full response body in function logs so the user
      // (or future maintainer) can see exactly what Apollo rejected. The
      // shape is unstable: free plans return { error: "...", code: "..." },
      // some endpoints return { errors: [...] }, others { message: "..." }.
      console.error('[apollo-search] non-ok response', {
        status: result.status,
        body: result.data,
        request_query_keys: Object.keys(input.query),
      })
      await auditApollo(supabase, 'apollo.search.failed', {
        integration_id: integration.id,
        status: result.status,
        apollo_error: result.data?.error ?? result.data?.message ?? null,
      })
      const apolloMsg = result.data?.error
        ?? result.data?.message
        ?? (Array.isArray(result.data?.errors) ? result.data.errors.join('; ') : null)
        ?? 'Unknown Apollo error'
      // Return 200 with { ok: false, error } so supabase-js doesn't wrap
      // the response in its generic FunctionsHttpError. The frontend hook
      // already checks data?.error and surfaces it verbatim.
      return jsonResponse({
        ok: false,
        error: `Apollo API ${result.status}: ${apolloMsg}`,
        apollo_status: result.status,
      })
    }

    const peopleRaw = Array.isArray(result.data?.people) ? result.data.people : []
    const people = peopleRaw.map(normalisePerson)
    const totalEntries = Number(result.data?.pagination?.total_entries ?? result.data?.total_entries ?? people.length)
    const capped = totalEntries > MAX_PAGE * MAX_PER_PAGE

    await auditApollo(supabase, 'apollo.search.executed', {
      integration_id: integration.id,
      result_count: people.length,
      query_keys: Object.keys(input.query),
      page,
      per_page: perPage,
    })

    return jsonResponse({
      ok: true,
      people,
      total_entries: totalEntries,
      page,
      per_page: perPage,
      max_page: MAX_PAGE,
      capped,
    })
  } catch (err: any) {
    console.error('apollo-search error:', err)
    return jsonResponse({ error: err.message ?? 'Internal error' }, 500)
  }
})
