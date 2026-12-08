import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface SlackChannel {
  id: string;
  name: string;
  is_channel: boolean;
  is_private: boolean;
  is_member: boolean;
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

    const { integration_id, operation = 'list_channels', channel_id, message, message_type, user_id, message_content } = await req.json();

    if (!integration_id) {
      throw new Error('Integration ID is required');
    }

    // Get integration details
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('*')
      .eq('id', integration_id)
      .eq('integration_type', 'slack')
      .single();

    if (integrationError || !integration) {
      throw new Error('Integration not found');
    }

    // Fetch token from secure store and decrypt
    const { data: secretRow } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token')
      .eq('integration_id', integration_id)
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

    // Add has_token operation to check if integration has valid tokens
    if (operation === 'has_token') {
      return new Response(
        JSON.stringify({ 
          has_token: !!accessToken,
          integration_id
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate access token for operations that require it
    if (!accessToken) {
      return new Response(
        JSON.stringify({ 
          error: 'invalid_auth',
          message: 'Slack integration is not properly configured. Please reconnect your Slack workspace.',
          needs_reauth: true
        }),
        { 
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    if (operation === 'sync_users') {
      // Sync Slack users directory
      const response = await fetch('https://slack.com/api/users.list', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();
      
      if (!data.ok) {
        throw new Error(data.error || 'Failed to fetch Slack users');
      }

      // Filter out bots and deleted users
      const validUsers = data.members?.filter((user: any) => 
        !user.is_bot && !user.deleted && user.profile
      ) || [];

      // Upsert users to slack_users table
      for (const user of validUsers) {
        await supabase
          .from('slack_users')
          .upsert({
            integration_id,
            slack_user_id: user.id,
            display_name: user.profile.display_name || user.profile.real_name || user.name,
            email: user.profile.email,
            avatar_url: user.profile.image_192 || user.profile.image_72,
            is_bot: user.is_bot || false,
            is_deleted: user.deleted || false,
            timezone: user.tz,
            profile: user.profile
          }, {
            onConflict: 'integration_id,slack_user_id'
          });
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          synced_users: validUsers.length 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (operation === 'send_dm') {
      // Send direct message to a user
      const formattedMessage = formatMessage(message, message_type);
      
      const response = await fetch('https://slack.com/api/chat.postMessage', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          channel: user_id,
          blocks: formattedMessage.blocks,
          text: formattedMessage.text, // Fallback text
        })
      });

      const data = await response.json();
      
      if (!data.ok) {
        throw new Error(data.error || 'Failed to send DM');
      }

      return new Response(
        JSON.stringify({ success: true, message_ts: data.ts }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (operation === 'list_channels') {
      // Get list of channels the bot can access
      const response = await fetch('https://slack.com/api/conversations.list', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch channels: ${await response.text()}`);
      }

      const data = await response.json();
      
      if (!data.ok) {
        throw new Error(`Slack API error: ${data.error}`);
      }

      // Filter for channels the bot is a member of or public channels
      const availableChannels = data.channels.filter((channel: SlackChannel) => 
        channel.is_member || !channel.is_private
      );

      return new Response(JSON.stringify({ channels: availableChannels }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (operation === 'send_message' && channel_id && message) {
      // Format message based on message type
      const formattedMessage = formatMessage(message, message_type);

      // Send message to Slack channel
      const response = await fetch('https://slack.com/api/chat.postMessage', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          channel: channel_id,
          blocks: formattedMessage.blocks,
          text: formattedMessage.text, // Fallback text
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to send message: ${await response.text()}`);
      }

      const data = await response.json();
      
      if (!data.ok) {
        throw new Error(`Slack API error: ${data.error}`);
      }

      // Log the sent message
      await supabase
        .from('documents')
        .insert({
          product_id: integration.product_id,
          name: `Slack Message - ${message_type}`,
          file_type: 'slack_message',
          file_path: `https://slack.com/archives/${channel_id}/p${data.ts.replace('.', '')}`,
          category: message_type || 'general',
          source_type: 'slack',
          source_id: data.ts,
          processing_status: 'completed',
          metadata: {
            slack_channel_id: channel_id,
            slack_message_ts: data.ts,
            message_type: message_type,
            sent_at: new Date().toISOString(),
          }
        });

      return new Response(JSON.stringify({ 
        success: true, 
        message_ts: data.ts,
        channel: channel_id 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (operation === 'test_connection') {
      // Test the Slack connection
      const response = await fetch('https://slack.com/api/auth.test', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      const data = await response.json();
      
      return new Response(JSON.stringify({ 
        success: data.ok,
        team: data.team,
        user: data.user,
        error: data.error 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response('Invalid operation', { 
      status: 400, 
      headers: corsHeaders 
    });

  } catch (error) {
    console.error('Slack messaging error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

function formatMessage(content: any, messageType: string): { blocks: any[], text: string } {
  const timestamp = new Date().toLocaleString();
  
  switch (messageType) {
    case 'task_due_soon':
      return {
        text: `⏰ Task "${content.task_name}" for launch "${content.launch_name}" is due in 2 days (${content.due_date})`,
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `⏰ *Task Due Soon*\n\nYour task *"${content.task_name}"* for launch *${content.launch_name}* is due in 2 days.\n\n📅 *Due Date:* ${content.due_date}${content.stage_name ? `\n🎯 *Stage:* ${content.stage_name}` : ''}${content.launch_owner_name ? `\n👤 *Launch Owner:* ${content.launch_owner_name}` : ''}${content.stage_owner_name ? `\n👤 *Stage Owner:* ${content.stage_owner_name}` : ''}`
            }
          },
          {
            type: 'actions',
            elements: [
              {
                type: 'button',
                text: { type: 'plain_text', text: 'View Launch' },
                url: content.launch_url,
                style: 'primary'
              }
            ]
          }
        ]
      };

    case 'task_due_today':
      return {
        text: `🚨 Task "${content.task_name}" for launch "${content.launch_name}" is due TODAY (${content.due_date})`,
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `🚨 *Task Due Today*\n\nYour task *"${content.task_name}"* for launch *${content.launch_name}* is due TODAY!\n\n📅 *Due Date:* ${content.due_date}${content.stage_name ? `\n🎯 *Stage:* ${content.stage_name}` : ''}${content.launch_owner_name ? `\n👤 *Launch Owner:* ${content.launch_owner_name}` : ''}${content.stage_owner_name ? `\n👤 *Stage Owner:* ${content.stage_owner_name}` : ''}`
            }
          },
          {
            type: 'actions',
            elements: [
              {
                type: 'button',
                text: { type: 'plain_text', text: 'Complete Task' },
                url: content.launch_url,
                style: 'primary'
              }
            ]
          }
        ]
      };

    case 'task_overdue':
      return {
        text: `❌ Task "${content.task_name}" for launch "${content.launch_name}" is OVERDUE (was due ${content.due_date})`,
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `❌ *Task Overdue*\n\nYour task *"${content.task_name}"* for launch *${content.launch_name}* is overdue.\n\n📅 *Was Due:* ${content.due_date}${content.stage_name ? `\n🎯 *Stage:* ${content.stage_name}` : ''}${content.launch_owner_name ? `\n👤 *Launch Owner:* ${content.launch_owner_name}` : ''}${content.stage_owner_name ? `\n👤 *Stage Owner:* ${content.stage_owner_name}` : ''}`
            }
          },
          {
            type: 'actions',
            elements: [
              {
                type: 'button',
                text: { type: 'plain_text', text: 'Complete Now' },
                url: content.launch_url,
                style: 'danger'
              }
            ]
          }
        ]
      };

    case 'launch_started':
      return {
        text: `🚀 Launch Plan Started: ${content.launch_name}`,
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `🚀 *Launch Plan Started: ${content.launch_name}*\n\n` +
                    `📅 *Launch Date:* ${content.launch_date}\n` +
                    `📋 *Tasks Created:* ${content.task_count} tasks\n` +
                    `✅ *Status:* Draft → Locked & Active`
            }
          },
          {
            type: "actions",
            elements: [
              {
                type: "button",
                text: {
                  type: "plain_text",
                  text: "View Launch Plan"
                },
                url: `https://vee.lovable.app/launch/${content.launch_id}`,
                style: "primary"
              }
            ]
          }
        ]
      };
    
    case 'battlecard':
    case 'battlecard':
      return {
        text: `🎯 New Battlecard: ${content.competitor_name || 'Competitor Update'}`,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: `🎯 Battlecard: ${content.competitor_name || 'Competitor Update'}`
            }
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*Generated by Vee AI* • ${timestamp}`
            }
          },
          {
            type: "divider"
          },
          {
            type: "section",
            fields: [
              {
                type: "mrkdwn",
                text: `*Strengths:*\n${content.strengths?.join('\n• ') || 'N/A'}`
              },
              {
                type: "mrkdwn",
                text: `*Weaknesses:*\n${content.weaknesses?.join('\n• ') || 'N/A'}`
              }
            ]
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*How to Win:*\n${content.how_to_win || 'Strategy pending...'}`
            }
          }
        ]
      };

    case 'gtm_update':
      return {
        text: `📈 GTM Update: ${content.title || 'Plan Update'}`,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: `📈 GTM Update: ${content.title || 'Plan Update'}`
            }
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*Generated by Vee AI* • ${timestamp}`
            }
          },
          {
            type: "divider"
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: content.description || content.summary || 'GTM plan has been updated with new insights.'
            }
          }
        ]
      };

    case 'messaging_update':
      return {
        text: `💬 Messaging Update: ${content.proposition_name || 'New Messaging'}`,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: `💬 Messaging Framework Updated`
            }
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*Generated by Vee AI* • ${timestamp}`
            }
          },
          {
            type: "divider"
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*Core Message:*\n${content.core_message || content.positioning_statement || 'Updated messaging framework ready for review.'}`
            }
          }
        ]
      };

    case 'mission_assignment':
      return {
        text: `🎯 You've been assigned: ${content.item_name}`,
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `🎯 *You've been assigned a new ${content.item_type}*\n\n*${content.item_name}*\n\n📅 *Due Date:* ${content.due_date}\n👤 *Assigned by:* ${content.assigned_by}`
            }
          },
          {
            type: 'actions',
            elements: [
              {
                type: 'button',
                text: { type: 'plain_text', text: 'View Details' },
                url: content.deep_link,
                style: 'primary'
              }
            ]
          }
        ]
      };

    case 'ai_insight':
      return {
        text: `🤖 AI Insight: ${content.title || 'New Insight'}`,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: `🤖 AI Insight: ${content.title || 'New Discovery'}`
            }
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*Generated by Vee AI* • ${timestamp}`
            }
          },
          {
            type: "divider"
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: content.insight || content.description || content.content || 'New AI-generated insight available.'
            }
          }
        ]
      };
    
    case 'task_assignment':
      return {
        text: `📋 You've been assigned: ${content.task_name}`,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: `📋 Task Assignment`
            }
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `You've been assigned to: *${content.task_name}*\n` +
                    `🚀 Launch: ${content.launch_name}\n` +
                    (content.due_date ? `📅 Due Date: ${content.due_date}\n` : '') +
                    (content.launch_owner_name ? `👤 Launch Owner: ${content.launch_owner_name}\n` : '') +
                    (content.stage_owner_name ? `🎯 Stage Owner: ${content.stage_owner_name}\n` : '')
            }
          },
          {
            type: "actions",
            elements: [
              {
                type: "button",
                text: {
                  type: "plain_text",
                  text: "View Launch"
                },
                url: content.launch_url,
                style: "primary"
              }
            ]
          }
        ]
      };
      
    case 'launch_owner_assignment':
      return {
        text: `🚀 You're the owner of launch: ${content.launch_name}`,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: `🚀 Launch Owner Assignment`
            }
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `You've been assigned as the owner of: *${content.launch_name}*`
            }
          },
          {
            type: "actions",
            elements: [
              {
                type: "button",
                text: {
                  type: "plain_text",
                  text: "View Launch Plan"
                },
                url: content.launch_url,
                style: "primary"
              }
            ]
          }
        ]
      };
      
    case 'stage_owner_assignment':
      return {
        text: `🎯 You're the owner of stage: ${content.stage_name}`,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: `🎯 Stage Owner Assignment`
            }
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `You've been assigned as the owner of stage: *${content.stage_name}*\n` +
                    `🚀 Launch: ${content.launch_name}`
            }
          },
          {
            type: "actions",
            elements: [
              {
                type: "button",
                text: {
                  type: "plain_text",
                  text: "View Launch Plan"
                },
                url: content.launch_url,
                style: "primary"
              }
            ]
          }
        ]
      };

    default:
      // Handle different content types properly
      let messageText = 'Vee AI Update';
      let contentText = '';
      
      if (typeof content === 'string') {
        contentText = content;
        messageText = content;
      } else if (content && typeof content === 'object') {
        // Extract meaningful content from object
        messageText = content.title || content.name || content.content || 'Vee AI Update';
        contentText = content.content || content.description || content.message || content.title || 'Update from Vee AI';
      }
      
      return {
        text: messageText,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: `🤖 ${messageText}`
            }
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*Generated by Vee AI* • ${timestamp}`
            }
          },
          {
            type: "divider"
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: contentText
            }
          }
        ]
      };
  }
}