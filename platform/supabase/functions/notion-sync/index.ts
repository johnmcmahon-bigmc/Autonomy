import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import "https://deno.land/x/xhr@0.1.0/mod.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface NotionPage {
  id: string;
  object: 'page';
  created_time: string;
  last_edited_time: string;
  properties: any;
  parent: any;
  url: string;
}

interface NotionBlock {
  id: string;
  type: string;
  has_children: boolean;
  [key: string]: any;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { integration_id, product_id, operation = 'ingest', page_id, page_ids, object_type } = await req.json();

    // Handle both integration_id and product_id for backward compatibility
    let actualIntegrationId = integration_id;
    if (!actualIntegrationId && product_id) {
      // Look up integration by product_id
      const { data: integration, error } = await supabase
        .from('integrations')
        .select('id')
        .eq('product_id', product_id)
        .eq('integration_type', 'notion')
        .maybeSingle();
      
      if (error || !integration) {
        throw new Error('Notion integration not found for this product');
      }
      actualIntegrationId = integration.id;
    }

    if (!actualIntegrationId) {
      throw new Error('Integration ID or Product ID is required');
    }

    // Get integration details
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('*')
      .eq('id', actualIntegrationId)
      .eq('integration_type', 'notion')
      .single();

    if (integrationError || !integration) {
      throw new Error('Integration not found');
    }

    // Fetch token from secure store and decrypt
    const { data: secretRow } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token')
      .eq('integration_id', actualIntegrationId)
      .maybeSingle();

    const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
      const keyB64 = Deno.env.get('ENCRYPTION_KEY');
      if (!keyB64) return null;
      const raw = b64ToBytes(keyB64);
      return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    }
    async function decryptToken(data?: string | null): Promise<string | null> {
      if (!data) return null;
      if (!data.includes(':')) return data;
      const key = await getCryptoKeyOptional();
      if (!key) throw new Error('ENCRYPTION_KEY not configured');
      const [ivB64, ctB64] = data.split(':');
      const iv = b64ToBytes(ivB64);
      const ct = Uint8Array.from(atob(ctB64), c => c.charCodeAt(0));
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
      return new TextDecoder().decode(plain);
    }

    const accessToken = await decryptToken(secretRow?.encrypted_access_token);

    if (operation === 'list_pages') {
      // List all accessible pages
      const response = await fetch('https://api.notion.com/v1/search', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'Notion-Version': '2022-06-28',
        },
        body: JSON.stringify({
          filter: {
            property: 'object',
            value: 'page'
          },
          sort: {
            direction: 'descending',
            timestamp: 'last_edited_time'
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch pages: ${await response.text()}`);
      }

      const data = await response.json();
      return new Response(JSON.stringify({ pages: data.results }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (operation === 'ingest' && (page_id || page_ids)) {
      // Handle both single page and batch page ingestion
      const pagesToIngest = page_ids || (page_id ? [page_id] : []);
      const results = [];

      for (const pageId of pagesToIngest) {
        // Ingest specific page content
        const pageResponse = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Notion-Version': '2022-06-28',
          },
        });

        if (!pageResponse.ok) {
          console.error(`Failed to fetch page ${pageId}: ${await pageResponse.text()}`);
          results.push({ page_id: pageId, success: false, error: 'Failed to fetch page' });
          continue;
        }

        const pageData = await pageResponse.json();

        // Get page content blocks
        const blocksResponse = await fetch(`https://api.notion.com/v1/blocks/${pageId}/children`, {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Notion-Version': '2022-06-28',
          },
        });

        if (!blocksResponse.ok) {
          console.error(`Failed to fetch blocks for ${pageId}: ${await blocksResponse.text()}`);
          results.push({ page_id: pageId, success: false, error: 'Failed to fetch blocks' });
          continue;
        }

        const blocksData = await blocksResponse.json();

        // Convert blocks to text content
        const extractedText = await extractTextFromBlocks(blocksData.results, accessToken || '')

        // AI-powered analysis and ontology mapping
        const { mappedData, entities, relationships } = await analyzeContentWithAI(
          pageData, 
          extractedText, 
          object_type, 
          integration.product_id
        );

        // Store in documents table for processing
        const { data: document, error: docError } = await supabase
          .from('documents')
          .insert({
            product_id: integration.product_id,
            name: getPageTitle(pageData),
            file_type: 'notion_page',
            file_path: pageData.url,
            extracted_text: extractedText,
            category: object_type || 'general',
            source_type: 'notion',
            source_id: pageId,
            processing_status: 'completed',
            metadata: {
              notion_page_id: pageId,
              notion_workspace_id: integration.connection_data?.workspace_id,
              object_type: object_type,
              mapped_data: mappedData,
              ingested_at: new Date().toISOString(),
            }
          })
          .select()
          .single();

        if (docError) {
          console.error(`Failed to store document for ${pageId}: ${docError.message}`);
          results.push({ page_id: pageId, success: false, error: docError.message });
          continue;
        }

        // Store entities and relationships in knowledge graph
        const entityIds = await storeKnowledgeEntities(supabase, entities, integration.product_id, document.id);
        await storeKnowledgeRelationships(supabase, relationships, entityIds);

        results.push({ 
          page_id: pageId,
          success: true, 
          document_id: document.id,
          mapped_data: mappedData,
          entities_created: entityIds.length,
          relationships_created: relationships.length
        });
      }

      return new Response(JSON.stringify({ 
        success: true,
        results: results,
        total_processed: results.length,
        successful: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (operation === 'push' && object_type) {
      // Push Vee data to Notion as a new page
      const { content, parent_page_id, title } = await req.json();

      if (!content || !title) {
        throw new Error('Content and title are required for push operation');
      }

      // Convert content to Notion blocks
      const blocks = await convertToNotionBlocks(content, object_type);

      // Create new page
      const createPageResponse = await fetch('https://api.notion.com/v1/pages', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'Notion-Version': '2022-06-28',
        },
        body: JSON.stringify({
          parent: parent_page_id ? 
            { type: 'page_id', page_id: parent_page_id } : 
            { type: 'workspace', workspace: true },
          properties: {
            title: {
              title: [{ type: 'text', text: { content: title } }]
            }
          },
          children: blocks
        }),
      });

      if (!createPageResponse.ok) {
        throw new Error(`Failed to create page: ${await createPageResponse.text()}`);
      }

      const newPage = await createPageResponse.json();

      // Update product record with Notion page reference
      await supabase
        .from('documents')
        .insert({
          product_id: integration.product_id,
          name: title,
          file_type: 'notion_page',
          file_path: newPage.url,
          category: object_type,
          source_type: 'notion',
          source_id: newPage.id,
          processing_status: 'completed',
          metadata: {
            notion_page_id: newPage.id,
            notion_workspace_id: integration.connection_data?.workspace_id,
            object_type: object_type,
            pushed_at: new Date().toISOString(),
            generated_from_vee: true,
          }
        });

      return new Response(JSON.stringify({ 
        success: true, 
        page_id: newPage.id,
        page_url: newPage.url 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response('Invalid operation', { 
      status: 400, 
      headers: corsHeaders 
    });

  } catch (error) {
    console.error('Notion sync error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

async function extractTextFromBlocks(blocks: NotionBlock[], accessToken: string): Promise<string> {
  let text = '';
  
  for (const block of blocks) {
    switch (block.type) {
      case 'paragraph':
        if (block.paragraph?.rich_text) {
          text += block.paragraph.rich_text.map((t: any) => t.plain_text).join('') + '\n\n';
        }
        break;
      case 'heading_1':
        if (block.heading_1?.rich_text) {
          text += '# ' + block.heading_1.rich_text.map((t: any) => t.plain_text).join('') + '\n\n';
        }
        break;
      case 'heading_2':
        if (block.heading_2?.rich_text) {
          text += '## ' + block.heading_2.rich_text.map((t: any) => t.plain_text).join('') + '\n\n';
        }
        break;
      case 'heading_3':
        if (block.heading_3?.rich_text) {
          text += '### ' + block.heading_3.rich_text.map((t: any) => t.plain_text).join('') + '\n\n';
        }
        break;
      case 'bulleted_list_item':
        if (block.bulleted_list_item?.rich_text) {
          text += '- ' + block.bulleted_list_item.rich_text.map((t: any) => t.plain_text).join('') + '\n';
        }
        break;
      case 'numbered_list_item':
        if (block.numbered_list_item?.rich_text) {
          text += '1. ' + block.numbered_list_item.rich_text.map((t: any) => t.plain_text).join('') + '\n';
        }
        break;
      case 'to_do':
        if (block.to_do?.rich_text) {
          const checked = block.to_do.checked ? '[x]' : '[ ]';
          text += `${checked} ` + block.to_do.rich_text.map((t: any) => t.plain_text).join('') + '\n';
        }
        break;
      case 'quote':
        if (block.quote?.rich_text) {
          text += '> ' + block.quote.rich_text.map((t: any) => t.plain_text).join('') + '\n\n';
        }
        break;
      case 'code':
        if (block.code?.rich_text) {
          text += '```\n' + block.code.rich_text.map((t: any) => t.plain_text).join('') + '\n```\n\n';
        }
        break;
    }

    // Handle nested blocks
    if (block.has_children) {
      const childResponse = await fetch(`https://api.notion.com/v1/blocks/${block.id}/children`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Notion-Version': '2022-06-28',
        },
      });
      
      if (childResponse.ok) {
        const childData = await childResponse.json();
        text += await extractTextFromBlocks(childData.results, accessToken);
      }
    }
  }
  
  return text;
}

function getPageTitle(pageData: any): string {
  const properties = pageData.properties;
  
  // Look for title property
  for (const [key, prop] of Object.entries(properties as any)) {
    if ((prop as any).type === 'title' && (prop as any).title?.length > 0) {
      return (prop as any).title.map((t: any) => t.plain_text).join('');
    }
  }
  
  return 'Untitled Page';
}

// AI-powered content analysis and ontology mapping
async function analyzeContentWithAI(pageData: any, content: string, objectType: string, productId: string) {
  const openAIApiKey = Deno.env.get('OPENAI_API_KEY');
  if (!openAIApiKey) {
    console.warn('OpenAI API key not found, falling back to basic mapping');
    return { mappedData: await mapToOntologyBasic(pageData, content, objectType), entities: [], relationships: [] };
  }

  const title = getPageTitle(pageData);
  
  try {
    console.log(`Analyzing content with AI for page: ${title}`);
    
    // Analyze content with GPT-5 for intelligent entity extraction
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openAIApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-5-2025-08-07',
        messages: [
          {
            role: 'system',
            content: `You are an expert business analyst. Extract structured business knowledge from content and map it to the Vee ontology.

Entity Types: Organization, Contact, Product, Feature, Release, Initiative, Epic, Activity, Event, Buyer_Persona, Messaging_Framework, Competitor_Battlecard, GTM_Plan, Value_Proposition, Business_Case.

For each entity found, provide:
1. entity_type (from list above)
2. entity_id (unique slug: e.g., "acme-corp", "john-doe", "feature-auth")
3. name (display name)
4. description
5. properties (JSON object with relevant fields)
6. confidence_score (0.0-1.0)

For relationships, provide:
1. relationship_type (e.g., "works_for", "competes_with", "part_of", "targets")
2. source_entity_id and target_entity_id
3. strength (0.0-1.0)

Return JSON only.`
          },
          {
            role: 'user',
            content: `Title: ${title}
Object Type: ${objectType}
Content: ${content}

Extract all business entities and their relationships from this content.`
          }
        ],
        max_completion_tokens: 2000,
        response_format: { type: "json_object" }
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const aiResult = await response.json();
    const analysis = JSON.parse(aiResult.choices[0].message.content);
    
    console.log(`AI analysis completed. Found ${analysis.entities?.length || 0} entities and ${analysis.relationships?.length || 0} relationships`);

    // Enhanced mapping combining AI analysis with structured data
    const mappedData = {
      page_title: title,
      content: content,
      object_type: objectType,
      ingested_from: 'notion',
      ai_analysis: analysis,
      confidence_score: analysis.confidence_score || 0.8,
      extracted_entities: analysis.entities || [],
      extracted_relationships: analysis.relationships || []
    };

    return {
      mappedData,
      entities: analysis.entities || [],
      relationships: analysis.relationships || []
    };

  } catch (error) {
    console.error('AI analysis failed, falling back to basic mapping:', error);
    return { 
      mappedData: await mapToOntologyBasic(pageData, content, objectType), 
      entities: [], 
      relationships: [] 
    };
  }
}

// Fallback basic mapping function
async function mapToOntologyBasic(pageData: any, content: string, objectType: string): Promise<any> {
  const title = getPageTitle(pageData);
  
  const baseMapping = {
    page_title: title,
    content: content,
    object_type: objectType,
    ingested_from: 'notion',
  };

  switch (objectType) {
    case 'buyer_persona':
      return {
        ...baseMapping,
        name: title,
        description: extractSection(content, ['description', 'overview', 'about']),
        pain_points: extractListItems(content, ['pain', 'challenge', 'problem']),
        goals: extractListItems(content, ['goal', 'objective', 'want', 'need']),
        responsibilities: extractListItems(content, ['responsibility', 'role', 'duty']),
      };
    
    case 'messaging_framework':
      return {
        ...baseMapping,
        proposition_name: title,
        core_message: extractSection(content, ['core', 'main', 'primary']),
        value_pillars: extractListItems(content, ['pillar', 'benefit', 'value']),
        positioning_statement: extractSection(content, ['position', 'statement']),
      };
    
    case 'competitor_battlecard':
      return {
        ...baseMapping,
        name: title,
        strengths: extractListItems(content, ['strength', 'advantage', 'pro']),
        weaknesses: extractListItems(content, ['weakness', 'disadvantage', 'con']),
        how_to_win: extractSection(content, ['win', 'compete', 'strategy']),
      };
    
    case 'gtm_plan':
      return {
        ...baseMapping,
        title: title,
        target_market: extractSection(content, ['market', 'target', 'audience']),
        channels: extractListItems(content, ['channel', 'distribution', 'route']),
        timeline: extractSection(content, ['timeline', 'schedule', 'roadmap']),
      };
    
    default:
      return baseMapping;
  }
}

// Store extracted entities in knowledge graph
async function storeKnowledgeEntities(supabase: any, entities: any[], productId: string, sourceId: string): Promise<string[]> {
  const entityIds: string[] = [];
  
  for (const entity of entities) {
    try {
      const { data, error } = await supabase
        .from('knowledge_entities')
        .upsert({
          entity_type: entity.entity_type,
          entity_id: entity.entity_id,
          name: entity.name,
          description: entity.description,
          properties: entity.properties || {},
          product_id: productId,
          source_type: 'notion',
          source_id: sourceId,
          confidence_score: entity.confidence_score || 0.8,
          created_by: 'ai_analysis'
        }, {
          onConflict: 'entity_id,product_id'
        })
        .select('id')
        .single();

      if (!error && data) {
        entityIds.push(data.id);
        console.log(`Stored entity: ${entity.name} (${entity.entity_type})`);
      } else {
        console.error(`Failed to store entity ${entity.name}:`, error);
      }
    } catch (error) {
      console.error(`Error storing entity ${entity.name}:`, error);
    }
  }
  
  return entityIds;
}

// Store relationships in knowledge graph
async function storeKnowledgeRelationships(supabase: any, relationships: any[], entityIdMap: string[]): Promise<void> {
  for (const rel of relationships) {
    try {
      // Find source and target entity UUIDs
      const { data: sourceEntity } = await supabase
        .from('knowledge_entities')
        .select('id')
        .eq('entity_id', rel.source_entity_id)
        .single();

      const { data: targetEntity } = await supabase
        .from('knowledge_entities')
        .select('id')
        .eq('entity_id', rel.target_entity_id)
        .single();

      if (sourceEntity && targetEntity) {
        const { error } = await supabase
          .from('knowledge_relationships')
          .upsert({
            source_entity_id: sourceEntity.id,
            target_entity_id: targetEntity.id,
            relationship_type: rel.relationship_type,
            strength: rel.strength || 1.0,
            properties: rel.properties || {},
            source_type: 'notion'
          }, {
            onConflict: 'source_entity_id,target_entity_id,relationship_type'
          });

        if (!error) {
          console.log(`Stored relationship: ${rel.source_entity_id} -> ${rel.target_entity_id} (${rel.relationship_type})`);
        } else {
          console.error(`Failed to store relationship:`, error);
        }
      }
    } catch (error) {
      console.error(`Error storing relationship:`, error);
    }
  }
}

function extractSection(content: string, keywords: string[]): string {
  const lines = content.split('\n');
  let section = '';
  let inSection = false;
  
  for (const line of lines) {
    const lowerLine = line.toLowerCase();
    
    if (keywords.some(keyword => lowerLine.includes(keyword))) {
      inSection = true;
      section = line;
      continue;
    }
    
    if (inSection) {
      if (line.startsWith('#') || line.trim() === '') {
        if (line.startsWith('#')) break;
        continue;
      }
      section += '\n' + line;
    }
  }
  
  return section.trim();
}

function extractListItems(content: string, keywords: string[]): string[] {
  const lines = content.split('\n');
  const items: string[] = [];
  
  for (const line of lines) {
    const lowerLine = line.toLowerCase();
    
    if ((line.startsWith('- ') || line.startsWith('* ') || /^\d+\./.test(line)) &&
        keywords.some(keyword => lowerLine.includes(keyword))) {
      items.push(line.replace(/^[-*\d.]\s*/, '').trim());
    }
  }
  
  return items;
}

async function convertToNotionBlocks(content: any, objectType: string): Promise<any[]> {
  const blocks: any[] = [];
  
  // Add metadata header
  blocks.push({
    object: 'block',
    type: 'paragraph',
    paragraph: {
      rich_text: [{
        type: 'text',
        text: { content: `Generated by Vee AI • ${new Date().toLocaleDateString()} • Type: ${objectType}` },
        annotations: { italic: true, color: 'gray' }
      }]
    }
  });
  
  blocks.push({
    object: 'block',
    type: 'divider',
    divider: {}
  });

  // Convert based on object type
  switch (objectType) {
    case 'buyer_persona':
      if (content.description) {
        blocks.push({
          object: 'block',
          type: 'heading_2',
          heading_2: { rich_text: [{ type: 'text', text: { content: 'Overview' } }] }
        });
        blocks.push({
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: content.description } }] }
        });
      }
      
      if (content.pain_points?.length) {
        blocks.push({
          object: 'block',
          type: 'heading_2',
          heading_2: { rich_text: [{ type: 'text', text: { content: 'Pain Points' } }] }
        });
        content.pain_points.forEach((point: string) => {
          blocks.push({
            object: 'block',
            type: 'bulleted_list_item',
            bulleted_list_item: { rich_text: [{ type: 'text', text: { content: point } }] }
          });
        });
      }
      break;
      
    case 'messaging_framework':
      if (content.core_message) {
        blocks.push({
          object: 'block',
          type: 'heading_2',
          heading_2: { rich_text: [{ type: 'text', text: { content: 'Core Message' } }] }
        });
        blocks.push({
          object: 'block',
          type: 'quote',
          quote: { rich_text: [{ type: 'text', text: { content: content.core_message } }] }
        });
      }
      break;
      
    default:
      // Default content handling
      if (typeof content === 'string') {
        blocks.push({
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: content } }] }
        });
      } else {
        blocks.push({
          object: 'block',
          type: 'code',
          code: { 
            rich_text: [{ type: 'text', text: { content: JSON.stringify(content, null, 2) } }],
            language: 'json'
          }
        });
      }
  }
  
  return blocks;
}