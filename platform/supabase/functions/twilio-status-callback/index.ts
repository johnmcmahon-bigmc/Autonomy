/**
 * Twilio Status Callback — receives delivery status updates for outbound messages.
 *
 * POST /functions/v1/twilio-status-callback
 * Twilio sends: application/x-www-form-urlencoded
 *   MessageSid, MessageStatus (queued/sent/delivered/undelivered/failed), ErrorCode, ErrorMessage
 *
 * Updates the twilio_messages table with the latest status.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  try {
    // Parse form-encoded body
    const bodyText = await req.text();
    const params = new URLSearchParams(bodyText);

    const messageSid = params.get('MessageSid') ?? '';
    const messageStatus = params.get('MessageStatus') ?? '';
    const errorCode = params.get('ErrorCode') ?? null;

    if (!messageSid || !messageStatus) {
      return new Response('OK', { status: 200, headers: corsHeaders });
    }

    console.log(`[twilio-status-callback] ${messageSid}: ${messageStatus}${errorCode ? ` (error: ${errorCode})` : ''}`);

    // Update message status
    const updateData: Record<string, unknown> = { status: messageStatus };
    if (errorCode) {
      updateData.error_code = errorCode;
    }

    const { error } = await supabase
      .from('twilio_messages')
      .update(updateData)
      .eq('message_sid', messageSid);

    if (error) {
      console.warn(`[twilio-status-callback] Failed to update ${messageSid}:`, error.message);
    }

    return new Response('OK', { status: 200, headers: corsHeaders });
  } catch (err: any) {
    console.error('[twilio-status-callback] error:', err);
    return new Response('OK', { status: 200, headers: corsHeaders });
  }
});
