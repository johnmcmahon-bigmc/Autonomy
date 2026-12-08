import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MessageSquare } from "@/components/icons/ds";
import { ArrowDownLeft, ArrowUpRight, Loader2 } from "lucide-react";

interface TwilioMessage {
  id: string;
  message_sid: string;
  from_number: string;
  to_number: string;
  channel: 'sms' | 'whatsapp';
  direction: 'inbound' | 'outbound';
  body: string | null;
  status: string;
  error_code: string | null;
  created_at: string;
}

interface TwilioMessageLogProps {
  integrationId: string;
}

const STATUS_STYLES: Record<string, { label: string; className: string }> = {
  received:    { label: 'Received',    className: 'bg-[#594CE8] text-[#F8F8FF]' },
  queued:      { label: 'Queued',      className: 'bg-[#F8F8FF] text-[#676597] border-[#E1DBFF]' },
  sent:        { label: 'Sent',        className: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]' },
  delivered:   { label: 'Delivered',   className: 'bg-[#52c49d] text-[#F8F8FF]' },
  undelivered: { label: 'Undelivered', className: 'bg-[#F5F3FF] text-[#c9201d] border-[#E1DBFF]' },
  failed:      { label: 'Failed',      className: 'bg-[#F5F3FF] text-[#c9201d] border-[#E1DBFF]' },
};

type FilterTab = 'all' | 'inbound' | 'outbound';

export function TwilioMessageLog({ integrationId }: TwilioMessageLogProps) {
  const [messages, setMessages] = useState<TwilioMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('all');
  const PAGE_SIZE = 25;

  const loadMessages = async (offset = 0, append = false) => {
    try {
      if (offset === 0) setLoading(true);
      else setLoadingMore(true);

      let query = supabase
        .from('twilio_messages' as any)
        .select('*')
        .eq('integration_id', integrationId)
        .order('created_at', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);

      if (filter !== 'all') {
        query = query.eq('direction', filter);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error loading messages:', error);
        return;
      }

      const rows = (data ?? []) as unknown as TwilioMessage[];
      setMessages(prev => append ? [...prev, ...rows] : rows);
      setHasMore(rows.length === PAGE_SIZE);
    } catch (err) {
      console.error('Error loading Twilio messages:', err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (integrationId) loadMessages(0, false);
  }, [integrationId, filter]);

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
            Message Log
          </CardTitle>
          <div className="flex gap-1">
            {(['all', 'inbound', 'outbound'] as FilterTab[]).map(tab => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-colors ${
                  filter === tab
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-8">
            <MessageSquare className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No messages yet</p>
            <p className="text-xs text-muted-foreground/60 mt-1">
              Messages will appear here once SMS or WhatsApp messages are sent or received.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {messages.map(msg => {
              const statusStyle = STATUS_STYLES[msg.status] ?? { label: msg.status, className: 'bg-[#F8F8FF] text-[#676597] border-[#E1DBFF]' };
              return (
                <div
                  key={msg.id}
                  className="flex items-start gap-3 p-3 rounded-ds-8 border border-border/50 bg-[#F8F8FF]/30 hover:bg-[#F8F8FF]/60 transition-colors"
                >
                  {/* Direction icon */}
                  <div className={`mt-0.5 p-1 rounded-md ${msg.direction === 'inbound' ? 'bg-[#ECF5FF] text-[#0D4BA8]' : 'bg-[#F5F3FF] text-[#52c49d]'}`}>
                    {msg.direction === 'inbound' ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-medium text-foreground">
                        {msg.direction === 'inbound' ? msg.from_number : msg.to_number}
                      </span>
                      <Badge variant="outline" className={`text-[9px] h-4 ${msg.channel === 'whatsapp' ? 'border-[#E1DBFF] text-[#52c49d]' : 'border-[#E1DBFF] text-[#676597]'}`}>
                        {msg.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}
                      </Badge>
                      <Badge variant="outline" className={`text-[9px] h-4 ${statusStyle.className}`}>
                        {statusStyle.label}
                      </Badge>
                    </div>
                    {msg.body && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{msg.body}</p>
                    )}
                  </div>

                  {/* Timestamp */}
                  <span className="text-[10px] text-muted-foreground shrink-0 mt-0.5">
                    {formatTime(msg.created_at)}
                  </span>
                </div>
              );
            })}

            {hasMore && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-xs text-muted-foreground"
                onClick={() => loadMessages(messages.length, true)}
                disabled={loadingMore}
              >
                {loadingMore ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
                {loadingMore ? 'Loading...' : 'Load more'}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
