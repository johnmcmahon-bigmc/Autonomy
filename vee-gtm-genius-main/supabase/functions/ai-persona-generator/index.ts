import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PersonaGenerationRequest {
  productId: string;
  icpData?: any;
  valuePropData?: any;
  count?: number;
}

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
    const { productId, icpData, valuePropData, count = 3 }: PersonaGenerationRequest = await req.json();
    console.log('Generating personas for product:', productId);

    // Log ICP context for persona generation
    console.log('ICP Data received:', JSON.stringify(icpData, null, 2));

    // Personas are built from templates + ICP data. We no longer call an
    // external research API here — the template + ICP context already
    // produces high-quality personas, and live research (if required) is
    // now handled via the workspace-chat / star-executor Lovable gateway.
    const researchResults = '';

    console.log('Generating personas from templates + ICP context...');

    // Generate structured personas based on research
    const personas = [];
    const roleTemplates = [
      { role: 'Chief Revenue Officer', buyerType: 'Economic', seniority: 'C-Level' },
      { role: 'VP of Marketing', buyerType: 'User', seniority: 'VP' },
      { role: 'Head of Sales Operations', buyerType: 'Technical', seniority: 'Director' },
      { role: 'Director of Product Marketing', buyerType: 'User', seniority: 'Director' },
      { role: 'Chief Operations Officer', buyerType: 'Economic', seniority: 'C-Level' },
    ];

    for (let i = 0; i < Math.min(count, roleTemplates.length); i++) {
      const template = roleTemplates[i];
      const persona = {
        name: generatePersonaName(),
        role_title: template.role,
        buyer_type: template.buyerType,
        industry: icpData?.firmographics?.industries?.[0] || 'Technology',
        company_size: icpData?.firmographics?.company_sizes?.[0] || '500-1000 employees',
        experience_years: template.seniority === 'C-Level' ? 15 : template.seniority === 'VP' ? 12 : 8,
        description: generatePersonaDescription(template.role, researchResults),
        goals: extractGoalsFromResearch(researchResults, template.role),
        pain_points: icpData?.psychographics?.pain_points || [
          'Manual processes',
          'Lack of data visibility',
          'Poor cross-team alignment'
        ],
        responsibilities: generateResponsibilities(template.role),
        preferred_channels: ['Email', 'LinkedIn', 'Professional conferences', 'Industry publications']
      };

      personas.push(persona);
    }

    return new Response(JSON.stringify({ 
      personas,
      researchInsights: researchResults 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in ai-persona-generator function:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

function generatePersonaName(): string {
  const firstNames = ['Sarah', 'Marcus', 'Jennifer', 'David', 'Lisa', 'Michael', 'Rachel', 'James', 'Emma', 'Daniel'];
  const lastNames = ['Chen', 'Rodriguez', 'Thompson', 'Johnson', 'Williams', 'Brown', 'Davis', 'Miller', 'Wilson', 'Moore'];
  
  const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
  const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
  
  return `${firstName} ${lastName}`;
}

function generatePersonaDescription(role: string, researchResults: string): string {
  const descriptions: Record<string, string> = {
    'Chief Revenue Officer': 'Responsible for driving revenue growth, aligning sales and marketing teams, and optimizing go-to-market strategies for sustainable business expansion.',
    'VP of Marketing': 'Leads marketing strategy and execution, focusing on demand generation, brand positioning, and customer acquisition across multiple channels.',
    'Head of Sales Operations': 'Optimizes sales processes, implements technology solutions, and provides data-driven insights to improve sales team performance and efficiency.',
    'Director of Product Marketing': 'Develops product positioning, messaging, and go-to-market strategies while bridging the gap between product development and sales teams.',
    'Chief Operations Officer': 'Oversees day-to-day operations, ensures cross-functional alignment, and drives operational efficiency to support business growth.'
  };
  
  return descriptions[role] || 'Senior business leader focused on driving growth and operational excellence.';
}

function extractGoalsFromResearch(research: string, role: string): string[] {
  // Default goals based on role
  const roleGoals: Record<string, string[]> = {
    'Chief Revenue Officer': [
      'Increase quarterly revenue by 25%',
      'Improve sales-marketing alignment',
      'Reduce customer acquisition cost'
    ],
    'VP of Marketing': [
      'Generate 40% more qualified leads',
      'Improve marketing ROI',
      'Enhance brand awareness'
    ],
    'Head of Sales Operations': [
      'Increase sales team productivity',
      'Improve forecast accuracy',
      'Streamline sales processes'
    ],
    'Director of Product Marketing': [
      'Launch successful product campaigns',
      'Improve product adoption rates',
      'Enhance competitive positioning'
    ],
    'Chief Operations Officer': [
      'Optimize operational efficiency',
      'Scale business operations',
      'Improve cross-team collaboration'
    ]
  };
  
  return roleGoals[role] || [
    'Drive business growth',
    'Improve operational efficiency',
    'Enhance team performance'
  ];
}

function generateResponsibilities(role: string): string[] {
  const responsibilities: Record<string, string[]> = {
    'Chief Revenue Officer': [
      'Revenue strategy development',
      'Sales and marketing alignment',
      'Customer retention initiatives',
      'Partnership development'
    ],
    'VP of Marketing': [
      'Marketing strategy and planning',
      'Campaign management',
      'Lead generation',
      'Brand management'
    ],
    'Head of Sales Operations': [
      'Sales process optimization',
      'CRM management',
      'Sales analytics and reporting',
      'Sales team training'
    ],
    'Director of Product Marketing': [
      'Product positioning and messaging',
      'Go-to-market strategy',
      'Competitive analysis',
      'Sales enablement'
    ],
    'Chief Operations Officer': [
      'Operational strategy execution',
      'Process improvement',
      'Cross-functional coordination',
      'Performance management'
    ]
  };
  
  return responsibilities[role] || [
    'Strategic planning',
    'Team leadership',
    'Process improvement',
    'Performance optimization'
  ];
}