import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, RefreshCw, Star } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { IntegrationSettingsCard } from './shared';

interface SendGridTemplatesCardProps {
  integrationId: string;
  defaultTemplateId: string | null;
  onSetDefault?: () => void;
}

interface TemplateRow {
  id: string;
  sendgrid_template_id: string;
  name: string | null;
  active_version_subject: string | null;
  variables: string[] | null;
  updated_at_remote: string | null;
}

// Read-only list of synced SendGrid dynamic templates. Always-render pattern
// (card shell + empty/error + Retry), matching PipedrivePipelineSettings.
export function SendGridTemplatesCard({
  integrationId,
  defaultTemplateId,
  onSetDefault,
}: SendGridTemplatesCardProps) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [settingDefault, setSettingDefault] = useState<string | null>(null);

  const loadTemplates = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      if (!user?.id) {
        setFetchError('Not signed in.');
        return;
      }
      const { data, error } = await supabase.rpc('get_sendgrid_templates' as any, {
        p_user_id: user.id,
        p_integration_id: integrationId,
      });
      if (error) throw error;
      setTemplates(((data as any[]) ?? []) as TemplateRow[]);
    } catch (err: any) {
      console.warn('SendGrid templates load failed:', err);
      setFetchError(err?.message || 'Could not load SendGrid templates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [integrationId, user?.id]);

  const handleSetDefault = async (templateId: string) => {
    setSettingDefault(templateId);
    try {
      // Read current connection_data, merge default_template_id, write back
      const { data: row, error: readErr } = await supabase
        .from('integrations' as any)
        .select('connection_data')
        .eq('id', integrationId)
        .single();
      if (readErr) throw readErr;

      const nextConnectionData = {
        ...((row as any)?.connection_data ?? {}),
        default_template_id: templateId,
      };

      const { error: writeErr } = await supabase
        .from('integrations' as any)
        .update({ connection_data: nextConnectionData })
        .eq('id', integrationId);
      if (writeErr) throw writeErr;

      toast({ title: 'Default template set' });
      onSetDefault?.();
    } catch (err: any) {
      console.error('Failed to set default template:', err);
      toast({
        title: 'Error',
        description: err?.message || 'Could not set default template.',
        variant: 'destructive',
      });
    } finally {
      setSettingDefault(null);
    }
  };

  return (
    <IntegrationSettingsCard title="Dynamic Templates">
      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading SendGrid templates…
        </div>
      ) : fetchError ? (
        <div className="flex flex-col items-start gap-3 py-4">
          <div className="flex items-start gap-2 text-sm text-muted-foreground">
            <AlertCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-foreground">Could not load templates</p>
              <p className="text-xs text-muted-foreground mt-0.5">{fetchError}</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={loadTemplates} className="gap-2">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      ) : templates.length === 0 ? (
        <div className="flex flex-col items-start gap-3 py-4">
          <div className="flex items-start gap-2 text-sm text-muted-foreground">
            <AlertCircle className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-foreground">No templates synced yet</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Dynamic templates appear here after the first sync completes, or the connected
                SendGrid account has no dynamic templates defined.
              </p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={loadTemplates} className="gap-2">
            <RefreshCw className="h-3.5 w-3.5" />
            Reload
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {templates.map((t) => {
            const isDefault = t.sendgrid_template_id === defaultTemplateId;
            const vars = Array.isArray(t.variables) ? t.variables : [];
            return (
              <div
                key={t.id}
                className="flex items-start justify-between gap-3 rounded-md border border-border/60 p-3"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">
                      {t.name || t.sendgrid_template_id}
                    </span>
                    {isDefault && (
                      <Badge variant="secondary" className="gap-1 text-[10px]">
                        <VeeCircleCheck className="h-3 w-3" />
                        Default
                      </Badge>
                    )}
                  </div>
                  {t.active_version_subject && (
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      Subject: {t.active_version_subject}
                    </p>
                  )}
                  {vars.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {vars.slice(0, 6).map((v) => (
                        <Badge key={v} variant="outline" className="text-[10px] font-mono">
                          {`{{${v}}}`}
                        </Badge>
                      ))}
                      {vars.length > 6 && (
                        <span className="text-[10px] text-muted-foreground">
                          +{vars.length - 6} more
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {!isDefault && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleSetDefault(t.sendgrid_template_id)}
                    disabled={settingDefault === t.sendgrid_template_id}
                    className="gap-1.5 shrink-0"
                  >
                    {settingDefault === t.sendgrid_template_id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Star className="h-3 w-3" />
                    )}
                    Set default
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </IntegrationSettingsCard>
  );
}
