import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AlertCircle, RefreshCw, Save } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { IntegrationSettingsCard } from './shared';

interface SendGridSettingsCardProps {
  integrationId: string;
  connectionData: any;
  onSaved?: () => void;
}

interface SenderRow {
  id: string;
  from_email: string;
  from_name: string | null;
  verified: boolean;
  sender_type: string;
}

interface TemplateRow {
  id: string;
  sendgrid_template_id: string;
  name: string | null;
}

// Always-render settings card (shell + empty/error + Retry pattern), mirroring
// PipedrivePipelineSettings.tsx. Lets the user change the default sender and
// default template without reconnecting.
export function SendGridSettingsCard({
  integrationId,
  connectionData,
  onSaved,
}: SendGridSettingsCardProps) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [senders, setSenders] = useState<SenderRow[]>([]);
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [defaultSender, setDefaultSender] = useState<string>(
    connectionData?.default_sender_email ?? '',
  );
  const [defaultTemplate, setDefaultTemplate] = useState<string>(
    connectionData?.default_template_id ?? '',
  );

  const loadLists = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      if (!user?.id) {
        setFetchError('Not signed in.');
        return;
      }

      const [sendersRes, templatesRes] = await Promise.all([
        supabase.rpc('get_sendgrid_senders' as any, {
          p_user_id: user.id,
          p_integration_id: integrationId,
        }),
        supabase.rpc('get_sendgrid_templates' as any, {
          p_user_id: user.id,
          p_integration_id: integrationId,
        }),
      ]);

      if (sendersRes.error) throw sendersRes.error;
      if (templatesRes.error) throw templatesRes.error;

      setSenders(((sendersRes.data as any[]) ?? []) as SenderRow[]);
      setTemplates(((templatesRes.data as any[]) ?? []) as TemplateRow[]);
    } catch (err: any) {
      console.warn('SendGrid settings load failed:', err);
      setFetchError(err?.message || 'Could not load SendGrid settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLists();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [integrationId, user?.id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const nextConnectionData = {
        ...connectionData,
        default_sender_email: defaultSender || null,
        default_template_id: defaultTemplate || null,
      };
      const { error } = await supabase
        .from('integrations' as any)
        .update({ connection_data: nextConnectionData })
        .eq('id', integrationId);
      if (error) throw error;
      toast({ title: 'Saved', description: 'SendGrid settings updated.' });
      onSaved?.();
    } catch (err: any) {
      console.error('SendGrid settings save failed:', err);
      toast({
        title: 'Error',
        description: err?.message || 'Could not save settings.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const verifiedSenders = senders.filter((s) => s.verified);

  return (
    <IntegrationSettingsCard title="SendGrid Settings">
      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading SendGrid settings…
        </div>
      ) : fetchError ? (
        <div className="flex flex-col items-start gap-3 py-4">
          <div className="flex items-start gap-2 text-sm text-muted-foreground">
            <AlertCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-foreground">Could not load settings</p>
              <p className="text-xs text-muted-foreground mt-0.5">{fetchError}</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={loadLists} className="gap-2">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <section>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
              Default Sender Address
            </p>
            <p className="text-sm text-muted-foreground mb-3">
              The "from" address used when a Delivery node doesn't specify a sender override.
              Only verified senders are listed.
            </p>
            {verifiedSenders.length === 0 ? (
              <div className="flex items-start gap-2 text-sm text-muted-foreground">
                <AlertCircle className="h-4 w-4 text-[#594CE8] shrink-0 mt-0.5" />
                <span>
                  No verified senders have been synced yet. Click Sync Now below, or verify a
                  sender at app.sendgrid.com/settings/sender_auth.
                </span>
              </div>
            ) : (
              <Select value={defaultSender} onValueChange={setDefaultSender}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pick a sender" />
                </SelectTrigger>
                <SelectContent>
                  {verifiedSenders.map((s) => (
                    <SelectItem key={s.id} value={s.from_email}>
                      {s.from_name ? `${s.from_name} — ${s.from_email}` : s.from_email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </section>

          <section>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
              Default Dynamic Template
            </p>
            <p className="text-sm text-muted-foreground mb-3">
              Optional. When a Delivery node is in Dynamic Template mode without a
              template_id, this template is used as the fallback.
            </p>
            {templates.length === 0 ? (
              <p className="text-xs italic text-muted-foreground">
                No templates synced yet. Click Sync Now on the Sync Activity card below.
              </p>
            ) : (
              <Select
                value={defaultTemplate || '__none__'}
                onValueChange={(v) => setDefaultTemplate(v === '__none__' ? '' : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="No default" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No default</SelectItem>
                  {templates.map((t) => (
                    <SelectItem key={t.id} value={t.sendgrid_template_id}>
                      {t.name || t.sendgrid_template_id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </section>

          <div className="flex justify-end">
            <Button size="sm" onClick={handleSave} disabled={saving} className="gap-2">
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Settings
            </Button>
          </div>
        </div>
      )}
    </IntegrationSettingsCard>
  );
}
