import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Phone, Plus, Star, Trash2, ChevronDown, ChevronRight } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { TwilioAgentSubscriptions } from './TwilioAgentSubscriptions';

interface PhoneNumber {
  id: string;
  integration_id: string;
  phone_number: string;
  friendly_name: string | null;
  capabilities: string[];
  purpose: string | null;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

interface TwilioPhoneNumbersProps {
  integrationId: string;
}

const PURPOSES = ['general', 'marketing', 'support', 'alerts', 'transactional'];

export function TwilioPhoneNumbers({ integrationId }: TwilioPhoneNumbersProps) {
  const [numbers, setNumbers] = useState<PhoneNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  // Add form state
  const [newNumber, setNewNumber] = useState('');
  const [newName, setNewName] = useState('');
  const [newPurpose, setNewPurpose] = useState('general');
  const [newCapSms, setNewCapSms] = useState(true);
  const [newCapWhatsapp, setNewCapWhatsapp] = useState(false);

  const loadNumbers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('twilio_phone_numbers' as any)
        .select('*')
        .eq('integration_id', integrationId)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error loading phone numbers:', error);
        return;
      }
      setNumbers((data ?? []) as unknown as PhoneNumber[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (integrationId) loadNumbers();
  }, [integrationId]);

  const handleAdd = async () => {
    if (!newNumber.trim()) return;

    const capabilities: string[] = [];
    if (newCapSms) capabilities.push('sms');
    if (newCapWhatsapp) capabilities.push('whatsapp');
    if (capabilities.length === 0) capabilities.push('sms');

    try {
      setSaving(true);
      const { error } = await supabase.from('twilio_phone_numbers' as any).insert({
        integration_id: integrationId,
        phone_number: newNumber.trim(),
        friendly_name: newName.trim() || null,
        capabilities,
        purpose: newPurpose,
        is_default: numbers.length === 0,
        is_active: true,
      });

      if (error) throw error;

      toast({ title: 'Phone number added' });
      setNewNumber('');
      setNewName('');
      setNewPurpose('general');
      setNewCapSms(true);
      setNewCapWhatsapp(false);
      setShowAdd(false);
      loadNumbers();
    } catch (err: any) {
      toast({ title: 'Failed to add number', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    // Unset all defaults first, then set the selected one
    await supabase.from('twilio_phone_numbers' as any).update({ is_default: false }).eq('integration_id', integrationId);
    await supabase.from('twilio_phone_numbers' as any).update({ is_default: true }).eq('id', id);
    loadNumbers();
  };

  const handleToggleActive = async (id: string, active: boolean) => {
    await supabase.from('twilio_phone_numbers' as any).update({ is_active: active }).eq('id', id);
    loadNumbers();
  };

  const handleRemove = async (id: string) => {
    const { error } = await supabase.from('twilio_phone_numbers' as any).delete().eq('id', id);
    if (error) {
      toast({ title: 'Failed to remove', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Phone number removed' });
    if (expandedId === id) setExpandedId(null);
    loadNumbers();
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Phone className="h-4 w-4 text-muted-foreground" />
            Phone Numbers
          </CardTitle>
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5" onClick={() => setShowAdd(!showAdd)}>
            <Plus className="h-3 w-3" />
            Add Number
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Add form */}
        {showAdd && (
          <div className="border border-dashed border-border rounded-ds-8 p-3 space-y-3 bg-muted/20">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[10px] font-medium text-muted-foreground mb-1">Phone Number</p>
                <Input
                  value={newNumber}
                  onChange={(e) => setNewNumber(e.target.value)}
                  placeholder="+14155551234"
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div>
                <p className="text-[10px] font-medium text-muted-foreground mb-1">Friendly Name</p>
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Marketing Line"
                  className="h-8 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[10px] font-medium text-muted-foreground mb-1">Purpose</p>
                <Select value={newPurpose} onValueChange={setNewPurpose}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PURPOSES.map(p => (
                      <SelectItem key={p} value={p} className="text-xs">
                        {p.charAt(0).toUpperCase() + p.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="text-[10px] font-medium text-muted-foreground mb-1">Capabilities</p>
                <div className="flex items-center gap-3 h-8">
                  <label className="flex items-center gap-1.5 text-xs">
                    <input type="checkbox" checked={newCapSms} onChange={() => setNewCapSms(!newCapSms)} className="rounded" />
                    SMS
                  </label>
                  <label className="flex items-center gap-1.5 text-xs">
                    <input type="checkbox" checked={newCapWhatsapp} onChange={() => setNewCapWhatsapp(!newCapWhatsapp)} className="rounded" />
                    WhatsApp
                  </label>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button size="sm" className="h-7 text-xs" onClick={handleAdd} disabled={saving || !newNumber.trim()}>
                {saving && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
                Add
              </Button>
            </div>
          </div>
        )}

        {/* Numbers list */}
        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : numbers.length === 0 ? (
          <div className="text-center py-6">
            <Phone className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No phone numbers configured</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Add a Twilio phone number to get started.</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {numbers.map(num => (
              <div key={num.id}>
                <div
                  className={`flex items-center gap-3 p-2.5 rounded-ds-8 border transition-colors ${
                    num.is_active ? 'border-border/50 bg-[#F8F8FF]/30 hover:bg-[#F8F8FF]/60' : 'border-border/30 bg-muted/20 opacity-60'
                  }`}
                >
                  {/* Expand toggle */}
                  <button
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => setExpandedId(expandedId === num.id ? null : num.id)}
                  >
                    {expandedId === num.id ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                  </button>

                  {/* Number */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-medium">{num.phone_number}</span>
                      {num.friendly_name && (
                        <span className="text-[10px] text-muted-foreground">({num.friendly_name})</span>
                      )}
                      {num.is_default && (
                        <Star className="h-3 w-3 text-[#594CE8] fill-[#594CE8]" />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {num.capabilities.map(cap => (
                        <Badge key={cap} variant="outline" className={`text-[8px] h-3.5 ${cap === 'whatsapp' ? 'border-[#E1DBFF] text-[#52c49d]' : 'border-[#E1DBFF] text-[#676597]'}`}>
                          {cap.toUpperCase()}
                        </Badge>
                      ))}
                      {num.purpose && (
                        <Badge variant="outline" className="text-[8px] h-3.5 border-[#E1DBFF] text-[#594CE8]">
                          {num.purpose}
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    {!num.is_default && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-[10px] px-2"
                        onClick={() => handleSetDefault(num.id)}
                        title="Set as default"
                      >
                        <Star className="h-3 w-3" />
                      </Button>
                    )}
                    <Switch
                      checked={num.is_active}
                      onCheckedChange={(v) => handleToggleActive(num.id, v)}
                      className="scale-75"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 text-muted-foreground hover:text-[#c9201d]"
                      onClick={() => handleRemove(num.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>

                {/* Expanded: Agent subscriptions */}
                {expandedId === num.id && (
                  <div className="ml-6 mt-1.5">
                    <TwilioAgentSubscriptions phoneNumberId={num.id} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
