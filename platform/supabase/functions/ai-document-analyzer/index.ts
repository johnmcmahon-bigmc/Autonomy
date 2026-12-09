import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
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
    const { documents, companyName, role } = await req.json()
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')
    
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured')
    }

    console.log('Analyzing documents for company:', companyName)
    
    // Prepare document context for analysis
    const documentContext = documents.map((doc: any) => ({
      name: doc.name,
      content: doc.extractedText || 'No text extracted',
      type: doc.file_type
    }))

    const analysisPrompt = `
You are an AI assistant that analyzes business documents to automatically set up a product portfolio structure. Based on the provided documents and company information, extract and organize the following:

Company: ${companyName}
User Role: ${role}
Documents provided: ${documentContext.map((d: any) => `${d.name} (${d.type})`).join(', ')}

Document content:
${documentContext.map((d: any) => `=== ${d.name} ===\n${d.content}`).join('\n\n')}

Please analyze these documents and return a JSON response with the following structure:

{
  "portfolio": {
    "name": "Portfolio name based on the business function/domain",
    "description": "Brief description of what this portfolio covers"
  },
  "products": [
    {
      "name": "Product name extracted from documents",
      "description": "Product description and value proposition"
    }
  ],
  "insights": {
    "industry": "Industry/sector identified",
    "targetMarket": "Target market or customer segment",
    "keyFeatures": ["List of key product features or capabilities"],
    "competitiveAdvantages": ["List of competitive advantages mentioned"],
    "painPoints": ["Customer pain points the products address"]
  },
  "confidence": "high|medium|low - your confidence in the extracted information"
}

Rules:
1. Extract 1-3 products maximum from the documents
2. Portfolio name should be functional (e.g., "Customer Engagement Platform" not "John's Products")
3. Focus on extracting factual information from the documents
4. If documents are unclear, set confidence to "low" and provide best-guess extraction
5. Return valid JSON only, no additional text
`

    console.log('Sending request to OpenAI...')
    
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are an expert business analyst that extracts product and portfolio information from business documents. Return only valid JSON responses.'
          },
          {
            role: 'user',
            content: analysisPrompt
          }
        ],
        temperature: 0.3,
        max_tokens: 2000,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('OpenAI API error:', errorText)
      throw new Error(`OpenAI API error: ${response.status}`)
    }

    const data = await response.json()
    const analysisResult = data.choices[0].message.content

    console.log('Raw OpenAI response:', analysisResult)

    try {
      const parsedResult = JSON.parse(analysisResult)
      console.log('Parsed analysis result:', parsedResult)
      
      return new Response(JSON.stringify({
        success: true,
        analysis: parsedResult
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    } catch (parseError) {
      console.error('Failed to parse OpenAI response as JSON:', parseError)
      console.error('Raw response was:', analysisResult)
      
      // Return a fallback response
      return new Response(JSON.stringify({
        success: true,
        analysis: {
          portfolio: {
            name: `${companyName} Portfolio`,
            description: `Portfolio for ${companyName} products and services`
          },
          products: [{
            name: `${companyName} Core Product`,
            description: "Primary product offering"
          }],
          insights: {
            industry: "Technology",
            targetMarket: "Business customers",
            keyFeatures: ["Core functionality"],
            competitiveAdvantages: ["Innovative approach"],
            painPoints: ["Business efficiency"]
          },
          confidence: "low"
        }
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

  } catch (error) {
    console.error('Error in document analysis:', error)
    return new Response(JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})