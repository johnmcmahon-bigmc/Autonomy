import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0'
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Initialize Supabase client
const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const supabase = createClient(supabaseUrl, supabaseServiceRoleKey)

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  // Security check - only allow requests from allowed origins
  const origin = req.headers.get('origin')
  const allowedOrigins = [
    'https://lovable.dev', 
    'http://localhost:5173', 
    'http://localhost:3000',
    // Allow preview domains
    'https://gpt-pilot-main.lovableproject.com',
    'https://gpt-pilot-main-delta.lovableproject.com'
  ]
  
  // Allow any .lovableproject.com subdomain for previews
  const isLovablePreview = origin && origin.includes('.lovableproject.com')
  
  if (origin && !allowedOrigins.includes(origin) && !isLovablePreview) {
    return new Response(JSON.stringify({ error: 'Unauthorized origin' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  try {
    console.log('Starting knowledge graph migration...')

    // Migrate Products
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('*')
    
    if (productsError) throw productsError

    for (const product of products || []) {
      await supabase.from('knowledge_entities').upsert({
        entity_type: 'Product',
        entity_id: product.id,
        name: product.name,
        description: product.description,
        properties: {
          created_at: product.created_at,
          updated_at: product.updated_at,
          portfolio_id: product.portfolio_id
        },
        source_type: 'migration',
        source_id: product.id,
        product_id: product.id,
        created_by: 'system'
      })
    }

    // Migrate Personas
    const { data: personas, error: personasError } = await supabase
      .from('personas')
      .select('*')

    if (personasError) throw personasError

    for (const persona of personas || []) {
      await supabase.from('knowledge_entities').upsert({
        entity_type: 'Persona',
        entity_id: persona.id,
        name: persona.name,
        description: persona.description,
        properties: {
          role_title: persona.role_title,
          industry: persona.industry,
          company_size: persona.company_size,
          experience_years: persona.experience_years,
          goals: persona.goals,
          pain_points: persona.pain_points,
          responsibilities: persona.responsibilities,
          preferred_channels: persona.preferred_channels,
          buyer_type: persona.buyer_type,
          image_url: persona.image_url
        },
        source_type: 'migration',
        source_id: persona.id,
        product_id: persona.product_id,
        created_by: 'system'
      })
    }

    // Migrate Competitors
    const { data: competitors, error: competitorsError } = await supabase
      .from('competitors')
      .select('*')

    if (competitorsError) throw competitorsError

    for (const competitor of competitors || []) {
      await supabase.from('knowledge_entities').upsert({
        entity_type: 'Competitor',
        entity_id: competitor.id,
        name: competitor.name,
        description: competitor.description,
        properties: {
          website_url: competitor.website_url,
          logo_url: competitor.logo_url,
          tags: competitor.tags,
          threat_score: competitor.threat_score,
          category: competitor.category,
          market_penetration: competitor.market_penetration,
          functional_breadth: competitor.functional_breadth,
          ability_to_execute: competitor.ability_to_execute,
          brand_strength: competitor.brand_strength,
          innovation_pace: competitor.innovation_pace
        },
        source_type: 'migration',
        source_id: competitor.id,
        product_id: competitor.product_id,
        created_by: 'system'
      })
    }

    // Migrate Linear Projects (as Features/Releases)
    const { data: linearProjects, error: linearError } = await supabase
      .from('linear_projects')
      .select(`
        *,
        integrations!inner(product_id)
      `)

    if (linearError) throw linearError

    for (const project of linearProjects || []) {
      await supabase.from('knowledge_entities').upsert({
        entity_type: 'Release',
        entity_id: project.linear_id,
        name: project.name,
        description: project.description,
        properties: {
          status: project.status,
          start_date: project.start_date,
          target_date: project.target_date,
          completed_at: project.completed_at,
          team_id: project.team_id,
          linear_id: project.linear_id
        },
        source_type: 'integration',
        source_id: project.linear_id,
        product_id: project.integrations.product_id,
        created_by: 'system'
      })
    }

    // Create basic relationships for migrated data
    // Product -> Persona relationships
    for (const persona of personas || []) {
      const productEntity = await supabase
        .from('knowledge_entities')
        .select('id')
        .eq('entity_type', 'Product')
        .eq('source_id', persona.product_id)
        .single()

      const personaEntity = await supabase
        .from('knowledge_entities')
        .select('id')
        .eq('entity_type', 'Persona')
        .eq('source_id', persona.id)
        .single()

      if (productEntity.data && personaEntity.data) {
        await supabase.from('knowledge_relationships').upsert({
          relationship_type: 'PRODUCT_HAS_PERSONA',
          source_entity_id: productEntity.data.id,
          target_entity_id: personaEntity.data.id,
          source_type: 'migration'
        })
      }
    }

    // Refresh materialized view
    await supabase.rpc('refresh_product_context_view')

    console.log('Knowledge graph migration completed successfully')

    return new Response(JSON.stringify({ 
      success: true, 
      migrated: {
        products: products?.length || 0,
        personas: personas?.length || 0,
        competitors: competitors?.length || 0,
        linear_projects: linearProjects?.length || 0
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('Migration error:', error)
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})