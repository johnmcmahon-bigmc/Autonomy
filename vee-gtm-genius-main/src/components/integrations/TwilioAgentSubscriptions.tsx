import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Plus, Trash2 } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

interface Subscription {
  id: string;
  phone_number_id: string;
  star_id: string;
  channel_filter: string;
  is_active: boolean;
  star_name?: string;
  star_enabled?: boolean;
}

interface StarOption {
  id: string;
  name: string;
  enabled: boolean;
}

interface TwilioAgentSubscriptionsProps {
  phoneNumberId: string;
}

export function TwilioAgentSubscriptions({ phoneNumberId }: TwilioAgentSubscriptionsProps) {
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [stars, setStars] = useState<StarOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [selectedStarId, setSelectedStarId] = useState('');
  const [selectedChannel, setSelectedChannel] = useState('*');
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const loadData = async () => {
    try {
      setLoading(true);

      // Load subscriptions
      const { data: subData } = await supabase
        .from('twilio_number_subscriptions' as any)
        .select('*')
        .eq('phone_number_id', phoneNumberId)
        .order('created_at', { ascending: true });

      const rawSubs = (subData ?? []) as unknown as Subscription[];

      // Load all available stars for the dropdown
      const { data: starData } = await supabase
        .from('star_definitions' as any)
        .select('id, name, enabled')
        .eq('enabled', true)
        .order('name', { ascending: true });

      const rawStars = (starData ?? []) as unknown as StarOption[];
      setStars(rawStars);

      // Enrich subs with star names
      const starMap = new Map(rawStars.map(s => [s.id, s]));
      const enriched = rawSubs.map(sub => ({
        ...sub,
        star_name: starMap.get(sub.star_id)?.name ?? 'Unknown Agent',
        star_enabled: starMap.get(sub.star_id)?.enabled ?? false,
      }));
      setSubs(enriched);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (phoneNumberId) loadData();
  }, [phoneNumberId]);

  const subscribedStarIds = new Set(subs.map(s => s.star_id));
  const availableStars = stars.filter(s => !subscribedStarIds.has(s.id));

  const handleAdd = async () => {
    if (!selectedStarId) return;

    try {
      setSaving(true);
      const { error } = await supabase.from('twilio_number_subscriptions' as any).insert({
        phone_number_id: phoneNumberId,
        star_id: selectedStarId,
        channel_filter: selectedChannel,
        is_active: true,
      });

      if (error) throw error;

      toast({ title: 'Agent subscribed' });
      setSelectedStarId('');
      setSelectedChannel('*');
      setShowAdd(false);
      loadData();
    } catch (err: any) {
      toast({ title: 'Failed to subscribe', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id: string, active: boolean) => {
    await supabase.from('twilio_number_subscriptions' as any).update({ is_active: active }).eq('id', id);
    loadData();
  };

  const handleChangeChannel = async (id: string, channel: string) => {
    await supabase.from('twilio_number_subscriptions' as any).update({ channel_filter: channel }).eq('id', id);
    loadData();
  };

  const handleRemove = async (id: string) => {
    await supabase.from('twilio_number_subscriptions' as any).delete().eq('id', id);
    toast({ title: 'Subscription removed' });
    loadData();
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-3 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" />
        Loading subscriptions...
      </div>
    );
  }

  return (
    <div className="border border-border/40 rounded-ds-8 p-3 bg-background space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <CustomBoltIcon className="h-3 w-3" color="currentColor" />
          Subscribed Agents
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 text-[10px] px-2 gap-1"
          onClick={() => setShowAdd(!showAdd)}
          disabled={availableStars.length === 0 && !showAdd}
        >
          <Plus className="h-2.5 w-2.5" />
          Subscribe
        </Button>
      </div>

      {/* Add subscription form */}
      {showAdd && (
        <div className="flex items-center gap-2 p-2 rounded border border-dashed border-border bg-muted/20">
          <Select value={selectedStarId} onValueChange={setSelectedStarId}>
            <SelectTrigger className="h-7 text-[10px] flex-1">
              <SelectValue placeholder="Select an agent..." />
            </SelectTrigger>
            <SelectContent>
              {availableStars.map(star => (
                <SelectItem key={star.id} value={star.id} className="text-xs">
                  {star.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={selectedChannel} onValueChange={setSelectedChannel}>
            <SelectTrigger className="h-7 text-[10px] w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="*" className="text-xs">All</SelectItem>
              <SelectItem value="sms" className="text-xs">SMS</SelectItem>
              <SelectItem value="whatsapp" className="text-xs">WhatsApp</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" className="h-7 text-[10px] px-2" onClick={handleAdd} disabled={saving || !selectedStarId}>
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Add'}
          </Button>
        </div>
      )}

      {/* Subscriptions list */}
      {subs.length === 0 ? (
        <p className="text-[10px] text-muted-foreground/60 py-2 text-center">
          No agents subscribed. Inbound messages will use default trigger matching.
        </p>
      ) : (
        <div className="space-y-1">
          {subs.map(sub => (
            <div key={sub.id} className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/30 transition-colors">
              <div className="flex-1 min-w-0">
                <span className="text-[11px] font-medium truncate">{sub.star_name}</span>
              </div>
              <Select
                value={sub.channel_filter}
                onValueChange={(v) => handleChangeChannel(sub.id, v)}
              >
                <SelectTrigger className="h-6 text-[9px] w-20 border-none bg-muted/30">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="*" className="text-xs">All</SelectItem>
                  <SelectItem value="sms" className="text-xs">SMS</SelectItem>
                  <SelectItem value="whatsapp" className="text-xs">WhatsApp</SelectItem>
                </SelectContent>
              </Select>
              <Badge variant="outline" className={`text-[8px] h-4 ${sub.channel_filter === 'whatsapp' ? 'border-[#E1DBFF] text-[#52c49d]' : sub.channel_filter === 'sms' ? 'border-[#E1DBFF] text-[#676597]' : 'border-[#E1DBFF] text-[#0D4BA8]'}`}>
                {sub.channel_filter === '*' ? 'ALL' : sub.channel_filter.toUpperCase()}
              </Badge>
              <Switch
                checked={sub.is_active}
                onCheckedChange={(v) => handleToggle(sub.id, v)}
                className="scale-[0.6]"
              />
              <button
                className="text-muted-foreground hover:text-[#c9201d] transition-colors"
                onClick={() => handleRemove(sub.id)}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
