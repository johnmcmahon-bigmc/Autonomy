import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MODEL = 'google/gemini-2.5-flash';

interface ReleaseItem {
  title: string;
  description: string;
  status: string;
  priority?: string;
}

interface GenerateRequest {
  launch_id: string;
  user_id?: string;
  tone?: string;
  target_audience?: string;
}

interface PreviewRequest {
  content_html: string;
  format: 'linkedin' | 'twitter' | 'markdown' | 'gamma' | 'ppt';
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const debugId = crypto.randomUUID();
  console.log(`[${debugId}] Starting release notes generation`);

  try {
    // Verify JWT authentication (mandatory)
    const _authHeader = req.headers.get('Authorization');
    if (!_authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const _authClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: _authHeader! } } });
    const { data: { user: _user }, error: _authErr } = await _authClient.auth.getUser();
    if (_authErr || !_user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const verifiedUserId = _user!.id;

    const { action = 'generate', ...payload } = await req.json();
    // Override any client-supplied user_id with the verified identity
    payload.user_id = verifiedUserId;
    console.log(`[${debugId}] Action: ${action}`);

    switch (action) {
      case 'generate':
        return await handleGenerate(payload, debugId);
      case 'preview':
        return await handlePreview(payload, debugId);
      case 'export':
        return await handleExport(payload, debugId);
      default:
        console.error(`[${debugId}] Unknown action: ${action}`);
        return new Response(
          JSON.stringify({ 
            error: `Unknown action: ${action}`,
            errorCode: 'UNKNOWN_ACTION',
            debugId 
          }),
          { 
            status: 200, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        );
    }
  } catch (error) {
    console.error(`[${debugId}] Error in release-notes function:`, error);
    return new Response(
      JSON.stringify({ 
        error: 'Failed to process release notes request. Please try again or contact support if the issue persists.',
        errorCode: 'PROCESSING_FAILED',
        message: (error as Error).message,
        debugId
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});

// Main handler for generating release notes
const handleGenerate = async (payload: GenerateRequest, debugId: string) => {
  const { launch_id, user_id, tone = 'professional', target_audience = 'users' } = payload;
  console.log(`[${debugId}] Processing launch: ${launch_id}, user: ${user_id}, tone: ${tone}`);

  if (!launch_id) {
    console.error(`[${debugId}] Missing launch_id`);
    return new Response(
      JSON.stringify({ 
        error: 'Launch ID is required',
        errorCode: 'MISSING_LAUNCH_ID',
        debugId
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
    if (!lovableApiKey) {
      throw new Error('Lovable AI key not configured');
    }

    // Set RLS context only if user_id is provided
    if (user_id) {
      console.log(`[${debugId}] Setting RLS context for user: ${user_id}`);
      await supabaseClient.rpc('set_current_clerk_user_id', { user_id });
    }

    // Fetch launch data
    console.log(`[${debugId}] Fetching launch details`);
    const { data: launch, error: launchError } = await supabaseClient
      .from('launches')
      .select('*')
      .eq('id', launch_id)
      .single();

    if (launchError || !launch) {
      console.error(`[${debugId}] Launch not found:`, launchError);
      return new Response(
        JSON.stringify({ 
          error: 'Launch not found. Please ensure the launch exists and try again.',
          errorCode: 'LAUNCH_NOT_FOUND',
          debugId
        }),
        { 
          status: 200, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }


    // Fetch release items from launch_release_items table
    console.log(`[${debugId}] Fetching release items for launch`);
    const { data: releaseItems, error: itemsError } = await supabaseClient
      .from('launch_release_items')
      .select('*')
      .eq('launch_id', launch_id);

    if (itemsError) {
      console.error(`[${debugId}] Failed to fetch release items:`, itemsError);
      return new Response(
        JSON.stringify({ 
          error: `Failed to fetch release items: ${itemsError.message}`,
          errorCode: 'ITEMS_FETCH_ERROR',
          debugId
        }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    if (!releaseItems || releaseItems.length === 0) {
      console.log(`[${debugId}] No release items found for this launch`);
      return new Response(
        JSON.stringify({ 
          error: 'No release items found for this launch. Please add items in Release Specifics first.',
          errorCode: 'NO_RELEASE_ITEMS',
          debugId
        }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Convert release items to the format expected by the AI
    const features: ReleaseItem[] = releaseItems.map(item => ({
      title: item.title,
      description: item.description,
      status: item.status,
      priority: item.priority
    }));

    console.log(`[${debugId}] Found ${features.length} release items`);

    // Generate input hash for caching
    const inputHash = await generateInputHash(JSON.stringify({ launch_id, features, tone, target_audience }));
    console.log(`[${debugId}] Input hash: ${inputHash}`);

    // Check for existing cached notes
    const { data: existingNotes } = await supabaseClient
      .from('release_notes_documents')
      .select(`
        id,
        status,
        current_version,
        versions:release_notes_versions!inner(
          id,
          version,
          content_html,
          content_md,
          sections,
          ai_model,
          input_hash,
          created_at,
          created_by
        )
      `)
      .eq('launch_id', launch_id)
      .eq('versions.input_hash', inputHash)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingNotes?.versions?.[0]) {
      console.log(`[${debugId}] Returning cached release notes`);
      return new Response(
        JSON.stringify({
          document: existingNotes,
          version: existingNotes.versions[0],
          cached: true,
          generated_at: existingNotes.versions[0].created_at,
          debugId,
          modelUsed: MODEL
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Generate AI content
    console.log(`[${debugId}] Generating new release notes with Lovable AI`);
    const prompt = buildPrompt(features, tone, target_audience, launch.name || 'Product');
    
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: 'system',
            content: `You are an expert product marketing writer.  
Your task is to transform structured product development inputs (titles and descriptions of epics, ideas, or features) into professional, customer-facing release notes.

### Instructions
1. **Audience**: Write for end-users and customers, not internal teams. Avoid jargon, ticket numbers, or overly technical detail unless necessary.
2. **Clarity & Brevity**: Be concise, use plain language, and keep each note 2–4 sentences. Explain value and impact.
3. **Tone**: ${tone === 'professional' ? 'Friendly, professional, and confident' : tone}. Match the style of leading SaaS companies' release notes (e.g. Slack, Notion).
4. **Structure**:
   - Begin with a short, engaging **release summary** (1 paragraph, plain English).
   - Group items under clear categories (e.g. *New Features*, *Improvements*, *Fixes*). If no category fits, use *Other Updates*.
   - For each item, include:
     - **Title** (refined into a user-friendly headline).
     - **Description** rewritten to highlight benefits and outcomes, not just functionality.
5. **Formatting**: Output in clean Markdown with headings and bullet points.
6. **Optional Enhancements**: If multiple related items exist, combine them into a single coherent update.
7. **Do not invent features**. Only use the information provided.
8. **Target audience**: ${target_audience}

### Output Example
# Release Notes – September 2025

**Summary**  
This release makes it easier to collaborate and improves performance across the platform. From new integrations to faster dashboards, everything is designed to help you work more effectively.

## New Features
- **Integration with X** – Connect seamlessly with X so you can [describe benefit].
- **Custom Notifications** – Control when and how you receive alerts, keeping you focused.

## Improvements
- **Dashboard Speed** – Loading times are now 40% faster for large datasets.
- **UI Enhancements** – Updated navigation for easier access to your most used tools.

## Fixes
- Resolved an issue where reports occasionally failed to export in CSV.
- Fixed a bug causing search filters to reset unexpectedly.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please wait and try again.');
      }
      if (response.status === 402) {
        throw new Error('AI credits required. Please add credits to continue.');
      }
      const errorData = await response.text();
      console.error('Lovable AI error:', errorData);
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.choices[0]?.message?.content;
    if (!aiResponse) {
      console.error(`[${debugId}] No response from OpenAI`);
      return new Response(
        JSON.stringify({ 
          error: 'Failed to generate content from AI. Please try again.',
          errorCode: 'AI_NO_RESPONSE',
          debugId
        }),
        { 
          status: 200, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    console.log(`[${debugId}] Processing AI response`);
    // Parse the AI response
    const parsedContent = parseAIResponse(aiResponse);
    
    // Generate HTML and Markdown versions
    const contentHtml = generateHTML(parsedContent);
    const contentMd = generateMarkdown(parsedContent);

    // Create or find document
    let document;
    const { data: existingDoc } = await supabaseClient
      .from('release_notes_documents')
      .select('*')
      .eq('launch_id', launch_id)
      .single();

    if (existingDoc) {
      document = existingDoc;
    } else {
      const { data: newDoc, error: docError } = await supabaseClient
        .from('release_notes_documents')
        .insert({
          launch_id,
          status: 'draft',
          created_by: user_id || null
        })
        .select()
        .single();

      if (docError) throw docError;
      document = newDoc;
    }

    // Create new version
    const newVersion = {
      document_id: document.id,
      version: 1,
      title: parsedContent.title || launch.name,
      content_html: contentHtml,
      content_md: contentMd,
      sections: parsedContent.sections || {},
      ai_model: MODEL,
      input_hash: inputHash,
      is_autosave: false,
      created_by: user_id || null
    };

    const { data: savedVersion, error: versionError } = await supabaseClient
      .from('release_notes_versions')
      .insert(newVersion)
      .select()
      .single();

    if (versionError) throw versionError;

    // Log the generation
    await supabaseClient
      .from('release_notes_audits')
      .insert({
        document_id: document.id,
        version: savedVersion.version,
        action: 'generated',
        actor_user_id: user_id || null,
        metadata: {
          ai_model: MODEL,
          tone,
          target_audience,
          feature_count: releaseItems.length,
          debugId
        }
      });

    console.log(`[${debugId}] Successfully generated and stored release notes`);
    return new Response(
      JSON.stringify({
        document,
        version: savedVersion,
        cached: false,
        generated_at: new Date().toISOString(),
        debugId,
        modelUsed: MODEL
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error(`[${debugId}] Error generating release notes:`, error);
    
    // Map specific errors to appropriate status codes
    if ((error as Error).message?.includes('Launch not found') || (error as Error).message?.includes('LAUNCH_NOT_FOUND')) {
      return new Response(
        JSON.stringify({ error: 'LAUNCH_NOT_FOUND: Launch not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    
    if ((error as Error).message?.includes('OpenAI') || (error as Error).message?.includes('API')) {
      return new Response(
        JSON.stringify({ error: 'OPENAI_ERROR: AI service temporarily unavailable' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    
    if ((error as Error).message?.includes('rate limit') || (error as any).status === 429) {
      return new Response(
        JSON.stringify({ error: 'RATE_LIMITED: Too many requests' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    
    return new Response(
      JSON.stringify({ 
        error: 'Failed to generate release notes. Please try again or contact support if the issue persists.',
        errorCode: 'GENERATION_FAILED',
        message: (error as Error).message,
        debugId
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
};

const handlePreview = async (payload: PreviewRequest, debugId: string) => {
  const { content_html, format } = payload;

  try {
    let previewContent = '';

    switch (format) {
      case 'linkedin':
        previewContent = formatForLinkedIn(content_html);
        break;
      case 'twitter':
        previewContent = formatForTwitter(content_html);
        break;
      case 'markdown':
        previewContent = htmlToMarkdown(content_html);
        break;
      case 'gamma':
        previewContent = formatForPresentation(content_html);
        break;
      case 'ppt':
        previewContent = formatForPresentation(content_html);
        break;
      default:
        previewContent = content_html;
    }

    return new Response(
      JSON.stringify({ content: previewContent }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in preview:', error);
    return new Response(
      JSON.stringify({ error: 'Preview generation failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
};

const handleExport = async (payload: { version_id: string, format: 'html' | 'markdown' | 'pdf', user_id?: string }, debugId: string) => {
  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    if (payload.user_id) {
      await supabaseClient.rpc('set_current_clerk_user_id', { user_id: payload.user_id });
    }

    const { data: version, error } = await supabaseClient
      .from('release_notes_versions')
      .select(`
        *,
        document:release_notes_documents(*)
      `)
      .eq('id', payload.version_id)
      .single();

    if (error || !version) {
      throw new Error('Version not found');
    }

    let exportContent = '';
    let contentType = 'text/plain';
    let filename = `release-notes-v${version.version}`;

    switch (payload.format) {
      case 'html':
        exportContent = version.content_html;
        contentType = 'text/html';
        filename += '.html';
        break;
      case 'markdown':
        exportContent = version.content_md || htmlToMarkdown(version.content_html);
        contentType = 'text/markdown';
        filename += '.md';
        break;
      case 'pdf':
        // For PDF, return HTML that can be converted to PDF by the client
        exportContent = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <title>Release Notes - Version ${version.version}</title>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; max-width: 800px; margin: 0 auto; padding: 20px; }
              h1, h2, h3 { color: #333; }
              ul, ol { padding-left: 20px; }
            </style>
          </head>
          <body>
            ${version.content_html}
          </body>
          </html>
        `;
        contentType = 'text/html';
        filename += '.html';
        break;
    }

    // Log export
    await supabaseClient
      .from('release_notes_audits')
      .insert({
        document_id: version.document_id,
        version: version.version,
        action: 'exported',
        actor_user_id: payload.user_id || null,
        metadata: { format: payload.format }
      });

    return new Response(
      JSON.stringify({
        content: exportContent,
        contentType,
        filename
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in export:', error);
    return new Response(
      JSON.stringify({ error: 'Export failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
};

// Utility functions
const buildPrompt = (features: ReleaseItem[], tone: string, target_audience: string, productName: string) => {
  const featureList = features.map(f => `- **${f.title}**: ${f.description}`).join('\n');
  
  return `You are an expert product marketing writer.  
Your task is to transform structured product development inputs (titles and descriptions of epics, ideas, or features) into professional, customer-facing release notes.  

### Input
You will receive a list of items, each with a title and description. These represent the work completed in a release.

### Instructions
1. **Audience**: Write for ${target_audience}. Avoid jargon, ticket numbers, or overly technical detail unless necessary.
2. **Clarity & Brevity**: Be concise, use plain language, and keep each note 2–4 sentences. Explain value and impact.
3. **Tone**: ${tone}, friendly, and confident. Match the style of leading SaaS companies' release notes (e.g. Slack, Notion).
4. **Structure**:
   - Begin with a short, engaging **release summary** (1 paragraph, plain English).
   - Group items under clear categories (e.g. *New Features*, *Improvements*, *Fixes*). If no category fits, use *Other Updates*.
   - For each item, include:
     - **Title** (refined into a user-friendly headline).
     - **Description** rewritten to highlight benefits and outcomes, not just functionality.
5. **Formatting**: Output in clean Markdown with headings and bullet points.
6. **Optional Enhancements**: If multiple related items exist, combine them into a single coherent update.
7. **Do not invent features**. Only use the information provided.

**Additional Context:**
- Product: ${productName}

**Features to transform into release notes:**
${featureList}

Please generate professional release notes following the structure and guidelines above.`;
};

const parseAIResponse = (response: string) => {
  // Simple parsing - in practice, you might want more sophisticated parsing
  const lines = response.split('\n');
  const title = lines.find(line => line.startsWith('#'))?.replace('#', '').trim() || 'Release Notes';
  
  return {
    title,
    content: response,
    sections: {
      whats_new: extractSection(response, "What's New"),
      improvements: extractSection(response, "Improvements"),
      fixes: extractSection(response, "Fixes"),
      why_it_matters: extractSection(response, "Why it matters")
    }
  };
};

const extractSection = (content: string, sectionName: string) => {
  const regex = new RegExp(`## ${sectionName}[\\s\\S]*?(?=## |$)`, 'i');
  const match = content.match(regex);
  return match ? match[0] : '';
};

const generateHTML = (parsedContent: any) => {
  return parsedContent.content || '';
};

const generateMarkdown = (parsedContent: any) => {
  return parsedContent.content || '';
};

const generateInputHash = async (input: string) => {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

// Format functions
const formatForLinkedIn = (html: string) => {
  return html.replace(/<[^>]*>/g, '')
    .replace(/\n\n+/g, '\n\n')
    .substring(0, 3000);
};

const formatForTwitter = (html: string) => {
  return html.replace(/<[^>]*>/g, '')
    .replace(/\n\n+/g, '\n\n')
    .substring(0, 280);
};

const formatForPresentation = (html: string) => {
  return html.replace(/<h[1-6][^>]*>/g, '<h2>')
    .replace(/<\/h[1-6]>/g, '</h2>');
};

const htmlToMarkdown = (html: string) => {
  return html
    .replace(/<h1[^>]*>/g, '# ')
    .replace(/<h2[^>]*>/g, '## ')
    .replace(/<h3[^>]*>/g, '### ')
    .replace(/<\/h[1-6]>/g, '\n\n')
    .replace(/<p[^>]*>/g, '')
    .replace(/<\/p>/g, '\n\n')
    .replace(/<ul[^>]*>/g, '\n')
    .replace(/<\/ul>/g, '\n')
    .replace(/<li[^>]*>/g, '- ')
    .replace(/<\/li>/g, '\n')
    .replace(/<strong[^>]*>/g, '**')
    .replace(/<\/strong>/g, '**')
    .replace(/<em[^>]*>/g, '*')
    .replace(/<\/em>/g, '*')
    .replace(/<[^>]*>/g, '')
    .replace(/\n\n\n+/g, '\n\n')
    .trim();
};