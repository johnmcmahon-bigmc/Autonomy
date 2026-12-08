import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Send } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";

interface PhoneNumber {
  id: string;
  phone_number: string;
  friendly_name: string | null;
  is_default: boolean;
}

interface TwilioSendMessageProps {
  integrationId: string;
  onMessageSent?: () => void;
}

export function TwilioSendMessage({ integrationId, onMessageSent }: TwilioSendMessageProps) {
  const [open, setOpen] = useState(false);
  const [phones, setPhones] = useState<PhoneNumber[]>([]);
  const [fromNumberId, setFromNumberId] = useState('');
  const [to, setTo] = useState('');
  const [channel, setChannel] = useState<'sms' | 'whatsapp'>('sms');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    (async () => {
      const { data } = await supabase
        .from('twilio_phone_numbers' as any)
        .select('id, phone_number, friendly_name, is_default')
        .eq('integration_id', integrationId)
        .eq('is_active', true)
        .order('is_default', { ascending: false });

      const rows = (data ?? []) as unknown as PhoneNumber[];
      setPhones(rows);
      const def = rows.find(r => r.is_default);
      if (def) setFromNumberId(def.id);
    })();
  }, [open, integrationId]);

  const handleSend = async () => {
    if (!to.trim() || !body.trim()) return;

    try {
      setSending(true);
      const { data, error } = await supabase.functions.invoke('twilio-messaging', {
        body: {
          integration_id: integrationId,
          to: to.trim(),
          channel,
          body: body.trim(),
          from_number_id: fromNumberId || undefined,
        },
      });

      if (error) {
        // Extract actual error from response body (supabase-js wraps non-2xx as FunctionsHttpError)
        const context = (error as any)?.context;
        if (context && typeof context.json === 'function') {
          try {
            const errBody = await context.json();
            if (errBody?.error) throw new Error(errBody.error);
          } catch (e) { if (e instanceof Error && e.message !== error.message) throw e; }
        }
        throw error;
      }
      if (data?.error) throw new Error(data.error);

      toast({ title: 'Message sent', description: `SID: ${data.message_sid}` });
      setTo('');
      setBody('');
      setOpen(false);
      onMessageSent?.();
    } catch (err: any) {
      toast({ title: 'Send failed', description: err.message, variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5">
          <Send className="h-3 w-3" />
          Send Message
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm">Send Message</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          {/* From number */}
          {phones.length > 0 && (
            <div>
              <p className="text-xs font-medium mb-1">From</p>
              <Select value={fromNumberId} onValueChange={setFromNumberId}>
                <SelectTrigger className="h-8 text-xs font-mono">
                  <SelectValue placeholder="Select number..." />
                </SelectTrigger>
                <SelectContent>
                  {phones.map(p => (
                    <SelectItem key={p.id} value={p.id} className="text-xs font-mono">
                      {p.phone_number}{p.friendly_name ? ` (${p.friendly_name})` : ''}{p.is_default ? ' ★' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* To number */}
          <div>
            <p className="text-xs font-medium mb-1">To</p>
            <Input
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="+14155551234"
              className="h-8 text-xs font-mono"
            />
          </div>

          {/* Channel */}
          <div>
            <p className="text-xs font-medium mb-1">Channel</p>
            <div className="flex gap-2">
              {(['sms', 'whatsapp'] as const).map(ch => (
                <button
                  key={ch}
                  onClick={() => setChannel(ch)}
                  className={`flex-1 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                    channel === ch
                      ? ch === 'whatsapp'
                        ? 'bg-[#F5F3FF] border-[#52c49d] text-[#52c49d]'
                        : 'bg-[#ECF5FF] border-[#0D4BA8] text-[#0D4BA8]'
                      : 'border-border text-muted-foreground hover:bg-muted/30'
                  }`}
                >
                  {ch === 'whatsapp' ? 'WhatsApp' : 'SMS'}
                </button>
              ))}
            </div>
          </div>

          {/* Body */}
          <div>
            <p className="text-xs font-medium mb-1">Message</p>
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Type your message..."
              className="text-xs min-h-[80px] resize-none"
            />
            <p className="text-[10px] text-muted-foreground mt-1 text-right">
              {body.length} / {channel === 'whatsapp' ? '4096' : '1600'}
            </p>
          </div>

          {/* Send */}
          <Button onClick={handleSend} disabled={sending || !to.trim() || !body.trim()} className="w-full gap-1.5">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {sending ? 'Sending...' : 'Send'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
