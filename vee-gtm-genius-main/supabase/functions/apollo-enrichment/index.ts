// ─────────────────────────────────────────────────────────────────────────
// Apollo Enrichment — POST /api/v1/people/match
// Resolves a single email/domain/name into a normalised person+org payload.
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

interface EnrichmentInput {
  product_id: string
  email?: string
  domain?: string
  first_name?: string
  last_name?: string
  company_name?: string
  linkedin_url?: string
}

function normalisePerson(raw: any) {
  if (!raw) return null
  const org = raw.organization ?? raw.account ?? null
  return {
    person: {
      id: raw.id,
      first_name: raw.first_name,
      last_name: raw.last_name,
      name: raw.name,
      title: raw.title,
      seniority: raw.seniority,
      headline: raw.headline,
      linkedin_url: raw.linkedin_url,
      email: raw.email,
      email_status: raw.email_status,
      photo_url: raw.photo_url,
      city: raw.city,
      state: raw.state,
      country: raw.country,
    },
    organization: org ? {
      id: org.id,
      name: org.name,
      domain: org.primary_domain ?? org.website_url,
      industry: org.industry,
      employee_count: org.estimated_num_employees,
      annual_revenue: org.annual_revenue,
      city: org.city,
      country: org.country,
      linkedin_url: org.linkedin_url,
      logo_url: org.logo_url,
    } : null,
    employment: Array.isArray(raw.employment_history) ? raw.employment_history.map((e: any) => ({
      title: e.title,
      organization_name: e.organization_name,
      start_date: e.start_date,
      end_date: e.end_date,
      current: e.current,
    })) : [],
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
    const input = (await req.json()) as EnrichmentInput
    if (!input.product_id) return jsonResponse({ error: 'product_id is required' }, 400)
    if (!input.email && !input.domain && !input.linkedin_url && !(input.first_name && input.last_name)) {
      return jsonResponse({
        error: 'Provide at least one of: email, domain, linkedin_url, or first_name + last_name',
      }, 400)
    }

    const integration = await getApolloIntegration(supabase, input.product_id)
    if (!integration) return jsonResponse({ error: 'Apollo not connected' }, 401)

    const limited = await enforceRateLimit(supabase, {
      subject: integration.product_id,
      key: 'apollo.enrichment',
      cost: 1,
    })
    if (limited) return limited

    const accessToken = await getApolloAccessToken(supabase, integration)

    const body: Record<string, unknown> = {
      reveal_personal_emails: false,
      reveal_phone_number: false,
    }
    if (input.email) body.email = input.email
    if (input.domain) body.domain = input.domain
    if (input.first_name) body.first_name = input.first_name
    if (input.last_name) body.last_name = input.last_name
    if (input.company_name) body.organization_name = input.company_name
    if (input.linkedin_url) body.linkedin_url = input.linkedin_url

    const result = await apolloRequest('POST', '/api/v1/people/match', accessToken, body)

    if (result.status === 401) {
      await markRequiresReconnect(supabase, integration.id)
      await auditApollo(supabase, 'apollo.enrichment.unauthorized', { integration_id: integration.id })
      return jsonResponse({ error: 'Apollo authorisation expired — reconnect Apollo' }, 401)
    }

    if (result.status === 404 || (result.ok && !result.data?.person)) {
      await auditApollo(supabase, 'apollo.enrichment.no_match', {
        integration_id: integration.id,
        has_email: !!input.email,
        has_domain: !!input.domain,
      })
      return jsonResponse({ ok: true, data: null })
    }

    if (!result.ok) {
      console.error('[apollo-enrichment] non-ok response', {
        status: result.status,
        body: result.data,
      })
      await auditApollo(supabase, 'apollo.enrichment.failed', {
        integration_id: integration.id,
        status: result.status,
        apollo_error: result.data?.error ?? result.data?.message ?? null,
      })
      const apolloMsg = result.data?.error
        ?? result.data?.message
        ?? (Array.isArray(result.data?.errors) ? result.data.errors.join('; ') : null)
        ?? 'Unknown Apollo error'
      return jsonResponse({
        ok: false,
        error: `Apollo API ${result.status}: ${apolloMsg}`,
        apollo_status: result.status,
      })
    }

    const normalised = normalisePerson(result.data?.person ?? result.data)

    await auditApollo(supabase, 'apollo.enrichment.match', {
      integration_id: integration.id,
      has_email: !!input.email,
      has_domain: !!input.domain,
      person_id: normalised?.person?.id ?? null,
    })

    // Subscription credit consumption (PRD §28 pricing v2 — Apollo per-record = 50 credits).
    // Resolve the org via product → organization_id; one record per call.
    try {
      const { data: product } = await supabase
        .from('products')
        .select('organization_id')
        .eq('id', input.product_id)
        .maybeSingle()
      const orgId = product?.organization_id ?? null
      if (orgId) {
        await supabase.rpc('consume_credits', {
          p_organization_id: orgId,
          p_team_id: null,
          p_user_id: null,
          p_action_type: 'apollo_enrichment',
          p_credits_consumed: 50,
          p_provider: 'apollo',
          p_model: null,
          p_agent_id: null,
          p_workflow_id: null,
          p_metadata: { product_id: input.product_id, person_id: normalised?.person?.id ?? null },
        })
      }
    } catch (err) {
      console.warn('[apollo-enrichment] consume_credits failed (non-fatal):', err)
    }

    return jsonResponse({
      ok: true,
      data: normalised,
      credits_consumed_apollo: result.data?.credits_consumed ?? null,
    })
  } catch (err: any) {
    console.error('apollo-enrichment error:', err)
    return jsonResponse({ error: err.message ?? 'Internal error' }, 500)
  }
})
