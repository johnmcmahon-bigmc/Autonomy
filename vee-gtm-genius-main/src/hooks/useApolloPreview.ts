/**
 * useApolloPreview — TanStack Query mutations that wrap the Apollo data
 * source edge functions. Two modes:
 *   - useApolloEnrichmentPreview: POST /api/v1/people/match wrapper
 *   - useApolloDiscoveryPreview:  POST /api/v1/mixed_people/search wrapper
 *
 * Both return a normalised payload — the canvas modal can stash the result
 * on the node's data.previewResult to avoid re-burning Apollo credits when
 * the modal is reopened.
 */
import { useMutation } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import { useToast } from '@/hooks/use-toast'

export interface ApolloEnrichmentInput {
  product_id: string
  email?: string
  domain?: string
  first_name?: string
  last_name?: string
  company_name?: string
  linkedin_url?: string
}

export interface ApolloPerson {
  id?: string
  first_name?: string
  last_name?: string
  name?: string
  title?: string
  seniority?: string
  headline?: string
  linkedin_url?: string
  email?: string
  email_status?: string
  photo_url?: string
  city?: string
  state?: string
  country?: string
}

export interface ApolloOrganization {
  id?: string
  name?: string
  domain?: string
  industry?: string
  employee_count?: number
  annual_revenue?: number
  city?: string
  country?: string
  linkedin_url?: string
  logo_url?: string
}

export interface ApolloEnrichmentResult {
  ok: true
  data: {
    person: ApolloPerson
    organization: ApolloOrganization | null
    employment: Array<{ title: string; organization_name: string; start_date?: string; end_date?: string; current?: boolean }>
  } | null
  credits_consumed_apollo?: number | null
}

export interface ApolloDiscoveryInput {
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

export interface ApolloDiscoveryResult {
  ok: true
  people: Array<ApolloPerson & { organization: ApolloOrganization | null }>
  total_entries: number
  page: number
  per_page: number
  max_page: number
  capped: boolean
}

export function useApolloEnrichmentPreview() {
  const { toast } = useToast()
  return useMutation<ApolloEnrichmentResult, Error, ApolloEnrichmentInput>({
    mutationFn: async (input) => {
      const { data, error } = await supabase.functions.invoke('apollo-enrichment', { body: input })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      return data as ApolloEnrichmentResult
    },
    onError: (err) => {
      toast({
        title: 'Apollo enrichment failed',
        description: err.message || 'Could not run enrichment. Check the connection and try again.',
        variant: 'destructive',
      })
    },
  })
}

export function useApolloDiscoveryPreview() {
  const { toast } = useToast()
  return useMutation<ApolloDiscoveryResult, Error, ApolloDiscoveryInput>({
    mutationFn: async (input) => {
      const { data, error } = await supabase.functions.invoke('apollo-search', { body: input })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      return data as ApolloDiscoveryResult
    },
    onError: (err) => {
      toast({
        title: 'Apollo discovery failed',
        description: err.message || 'Could not run discovery search. Check the connection and try again.',
        variant: 'destructive',
      })
    },
  })
}
