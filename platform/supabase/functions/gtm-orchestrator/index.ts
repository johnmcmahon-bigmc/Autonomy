import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

interface GTMResults {
  workflow: string;
  productId: string;
  startTime: string;
  endTime?: string;
  success?: boolean;
  completedSteps: string[];
  errors: Array<{
    step: string;
    error: any;
    timestamp: string;
  }>;
  outputs: Record<string, any>;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify JWT authentication
    const _authHeader = req.headers.get('Authorization');
    if (!_authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const _authClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: _authHeader! } } });
    const { data: { user: _user }, error: _authErr } = await _authClient.auth.getUser();
    if (_authErr || !_user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const { 
      productId, 
      workflow = 'full', 
      productData,
      skipSteps = []
    } = await req.json();

    console.log(`Starting GTM orchestrator for product ${productId} with workflow: ${workflow}`);

    const results: GTMResults = {
      workflow,
      productId,
      startTime: new Date().toISOString(),
      completedSteps: [],
      errors: [],
      outputs: {}
    };

    // Define the optimal execution order based on dependencies
    const executionOrder = [
      'icp',           // Foundation - needed by all others
      'competitor',    // Market analysis - can run parallel with ICP
      'positioning',   // Requires ICP and competitor data
      'persona',       // Requires ICP data
      'value-prop',    // Requires ICP, personas, positioning
      'messaging'      // Requires all previous outputs
    ];

    // Filter steps based on workflow type and skip list
    let stepsToRun = executionOrder;
    
    if (workflow === 'quick') {
      stepsToRun = ['icp', 'persona', 'value-prop'];
    } else if (workflow === 'competitive') {
      stepsToRun = ['icp', 'competitor', 'positioning'];
    } else if (workflow === 'messaging-focused') {
      stepsToRun = ['icp', 'persona', 'positioning', 'messaging'];
    }

    stepsToRun = stepsToRun.filter(step => !skipSteps.includes(step));

    // Execute steps in order, passing previous results as context
    for (const step of stepsToRun) {
      try {
        console.log(`Executing step: ${step}`);
        
        let stepResult;
        switch (step) {
          case 'icp':
            stepResult = await executeICPGeneration(productId, productData);
            break;
          case 'competitor':
            stepResult = await executeCompetitorAnalysis(productId, productData, results.outputs['icp']);
            break;
          case 'positioning':
            stepResult = await executePositioningStrategy(productId, productData, results.outputs['icp'], results.outputs['competitor']);
            break;
          case 'persona':
            stepResult = await executePersonaGeneration(productId, productData, results.outputs['icp']);
            break;
          case 'value-prop':
            stepResult = await executeValueProposition(productId, productData, results.outputs['icp'], results.outputs['persona'], results.outputs['positioning']);
            break;
          case 'messaging':
            stepResult = await executeMessagingHouse(productId, productData, results.outputs);
            break;
        }

        results.outputs[step] = stepResult;
        results.completedSteps.push(step);
        console.log(`Completed step: ${step}`);

      } catch (error) {
        console.error(`Error in step ${step}:`, error);
        results.errors.push({
          step,
          error: (error as Error).message,
          timestamp: new Date().toISOString()
        });
        
        // Continue with other steps even if one fails
        continue;
      }
    }

    // Create relationships between generated entities
    await createKnowledgeRelationships(productId, results.outputs);

    results.endTime = new Date().toISOString();
    results.success = results.errors.length === 0;

    console.log(`GTM orchestration completed. Success: ${results.success}, Completed steps: ${results.completedSteps.length}`);

    return new Response(
      JSON.stringify(results),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in gtm-orchestrator:', error);
    return new Response(
      JSON.stringify({ 
        error: (error as Error).message,
        success: false,
        timestamp: new Date().toISOString()
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});

async function executeICPGeneration(productId: string, productData: any) {
  const { data, error } = await supabase.functions.invoke('gtm-icp-generator', {
    body: {
      productId,
      productName: productData.name,
      productDescription: productData.description,
      targetAudience: productData.targetAudience,
      keyFeatures: productData.keyFeatures,
      gtmStrategy: productData.gtmStrategy,
      businessStage: productData.businessStage,
      geographicFocus: productData.geographicFocus
    }
  });

  if (error) throw error;
  return data;
}

async function executeCompetitorAnalysis(productId: string, productData: any, icpData?: any) {
  const { data, error } = await supabase.functions.invoke('gtm-competitor-analysis', {
    body: {
      productId,
      productName: productData.name,
      productDescription: productData.description,
      targetAudience: productData.targetAudience,
      keyFeatures: productData.keyFeatures,
      businessStage: productData.businessStage,
      geographicFocus: productData.geographicFocus,
      knownCompetitors: productData.knownCompetitors,
      icpData: icpData?.icpContent
    }
  });

  if (error) throw error;
  return data;
}

async function executePositioningStrategy(productId: string, productData: any, icpData?: any, competitorData?: any) {
  const { data, error } = await supabase.functions.invoke('gtm-positioning-strategy', {
    body: {
      productId,
      productContent: `${productData.name}\n${productData.description}`,
      icpData: icpData?.icpContent,
      competitorAnalysis: competitorData?.competitorContent
    }
  });

  if (error) throw error;
  return data;
}

async function executePersonaGeneration(productId: string, productData: any, icpData?: any) {
  const { data, error } = await supabase.functions.invoke('gtm-persona-generator', {
    body: {
      productId,
      productName: productData.name,
      productOverview: productData.description,
      useCases: productData.useCases,
      differentiators: productData.keyFeatures,
      primaryUserRoles: productData.primaryUserRoles,
      icpData: icpData?.icpContent
    }
  });

  if (error) throw error;
  return data;
}

async function executeValueProposition(productId: string, productData: any, icpData?: any, personaData?: any, positioningData?: any) {
  const { data, error } = await supabase.functions.invoke('gtm-value-proposition', {
    body: {
      productId,
      productName: productData.name,
      productSummary: productData.description,
      productCategory: productData.category,
      icpData: icpData?.icpContent,
      personaData: personaData?.personaContent,
      positioningData: positioningData?.positioningContent
    }
  });

  if (error) throw error;
  return data;
}

async function executeMessagingHouse(productId: string, productData: any, allOutputs: any) {
  const { data, error } = await supabase.functions.invoke('gtm-messaging-house', {
    body: {
      productId,
      productName: productData.name,
      productFunction: productData.description,
      launchContext: productData.launchContext,
      personaData: allOutputs.persona?.personaContent,
      icpData: allOutputs.icp?.icpContent,
      competitiveLandscape: productData.knownCompetitors,
      coreDifferentiators: productData.keyFeatures,
      brandVoice: productData.brandVoice || 'Professional, insightful, results-driven',
      positioningData: allOutputs.positioning?.positioningContent,
      primaryFeatures: productData.keyFeatures,
      painPointsSolved: productData.painPoints,
      currentUseCases: productData.useCases,
      visionMission: productData.vision,
      shortTermGoals: productData.shortTermGoals,
      longTermGoals: productData.longTermGoals,
      valuePropositionData: allOutputs['value-prop']?.valuePropositionContent
    }
  });

  if (error) throw error;
  return data;
}

async function createKnowledgeRelationships(productId: string, outputs: any) {
  console.log('Creating knowledge relationships between generated entities...');
  
  const relationships = [];
  
  // Create relationships between different GTM components
  if (outputs.icp && outputs.persona) {
    relationships.push({
      source_entity_id: outputs.icp.entityId,
      target_entity_id: outputs.persona.entityId,
      relationship_type: 'INFORMS',
      properties: { description: 'ICP analysis informs buyer persona development' }
    });
  }
  
  if (outputs.competitor && outputs.positioning) {
    relationships.push({
      source_entity_id: outputs.competitor.entityId,
      target_entity_id: outputs.positioning.entityId,
      relationship_type: 'INFORMS',
      properties: { description: 'Competitive analysis informs positioning strategy' }
    });
  }
  
  if (outputs.positioning && outputs.messaging) {
    relationships.push({
      source_entity_id: outputs.positioning.entityId,
      target_entity_id: outputs.messaging.entityId,
      relationship_type: 'INFORMS',
      properties: { description: 'Positioning strategy drives messaging framework' }
    });
  }

  // Store relationships in batch
  if (relationships.length > 0) {
    const { error } = await supabase
      .from('knowledge_relationships')
      .insert(relationships);
    
    if (error) {
      console.error('Error creating knowledge relationships:', error);
    } else {
      console.log(`Created ${relationships.length} knowledge relationships`);
    }
  }
}