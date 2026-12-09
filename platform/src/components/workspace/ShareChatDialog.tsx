import { useMemo, useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { Copy, Check, Link as LinkIcon } from '@/components/icons/ds';
import { useToast } from '@/hooks/use-toast';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { cn } from '@/lib/utils';

/**
 * Share-chat modal. Mirrors the ChatGPT share-link UI:
 *   • Card showing the chat title + a strip of integration logos for any
 *     systems that the chat actually queried.
 *   • Four channels — Copy link / Email / Slack / Teams — each launching
 *     the right transport (mailto / slack:// / msteams:// / clipboard).
 *
 * For Slack and Teams we don't have an installed-app integration to post
 * directly into a channel yet, so the buttons fall back to copying the
 * link with a contextual toast ("Paste this in Slack…"). Once we ship the
 * outbound channel integrations the same dialog can call them.
 */
interface ShareChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The chat session to share. */
  sessionId: string | null;
  /** Display title — used in the email subject and dialog headline. */
  title?: string;
  /** Integration target keys (`hubspot`, `linear`, …) the chat used.
   *  Surfaced as a logo strip on the dialog card. */
  toolsUsed?: string[];
}

const TOOL_LABELS: Record<string, string> = {
  hubspot:         'HubSpot',
  hubspot_service: 'HubSpot Service',
  hubspot_sales:   'HubSpot Sales',
  hubspot_marketing: 'HubSpot Marketing',
  linear:          'Linear',
  productboard:    'Productboard',
  jira:            'Jira',
  canny:           'Canny',
  zendesk:         'Zendesk',
  intercom:        'Intercom',
  notion:          'Notion',
  slack:           'Slack',
  pipedrive:       'Pipedrive',
  salesforce:      'Salesforce',
};

function toolDisplay(t: string): string {
  return TOOL_LABELS[t.toLowerCase()] ?? t;
}

export function ShareChatDialog({ open, onOpenChange, sessionId, title, toolsUsed }: ShareChatDialogProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const url = useMemo(() => {
    if (!sessionId || typeof window === 'undefined') return '';
    return `${window.location.origin}/chats/${sessionId}`;
  }, [sessionId]);

  const safeTitle = title?.trim() || 'Vee chat';

  const handleCopy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast({ title: 'Link copied' });
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast({ title: 'Copy failed', variant: 'destructive' });
    }
  };

  const handleEmail = () => {
    if (!url) return;
    const subject = encodeURIComponent(safeTitle);
    const body = encodeURIComponent(`Take a look at this Vee chat:\n\n${url}\n`);
    window.open(`mailto:?subject=${subject}&body=${body}`, '_self');
    toast({ title: 'Opening your email client…' });
  };

  const handleSlack = async () => {
    if (!url) return;
    // No installed Slack app → copy the link with a contextual toast.
    // When the outbound channel integration ships this becomes a real
    // POST to chat.postMessage with the active workspace's bot token.
    try {
      await navigator.clipboard.writeText(`${safeTitle}\n${url}`);
      toast({
        title: 'Link copied',
        description: 'Paste it into the Slack channel of your choice.',
      });
    } catch {
      toast({ title: 'Copy failed', variant: 'destructive' });
    }
  };

  const handleTeams = async () => {
    if (!url) return;
    // Same fallback as Slack until we wire the Microsoft Graph chat send.
    // The Teams deep-link only opens a 1:1 chat, not a channel post, so
    // copying the link is more useful for the sharing case.
    try {
      await navigator.clipboard.writeText(`${safeTitle}\n${url}`);
      toast({
        title: 'Link copied',
        description: 'Paste it into the Teams chat of your choice.',
      });
    } catch {
      toast({ title: 'Copy failed', variant: 'destructive' });
    }
  };

  const channels: Array<{
    key: string;
    label: string;
    icon: React.ReactNode;
    onClick: () => void | Promise<void>;
  }> = [
    {
      key: 'copy',
      label: copied ? 'Copied' : 'Copy link',
      icon: copied
        ? <Check className="h-5 w-5 text-[#52c49d]" />
        : <LinkIcon className="h-5 w-5" />,
      onClick: handleCopy,
    },
    {
      key: 'email',
      label: 'Email',
      icon: <img src={getIntegrationIcon('Outlook')} alt="" className="h-5 w-5 object-contain" />,
      onClick: handleEmail,
    },
    {
      key: 'slack',
      label: 'Slack',
      icon: <img src={getIntegrationIcon('Slack')} alt="" className="h-5 w-5 object-contain" />,
      onClick: handleSlack,
    },
    {
      key: 'teams',
      label: 'Teams',
      icon: <img src={getIntegrationIcon('Microsoft Teams')} alt="" className="h-5 w-5 object-contain" />,
      onClick: handleTeams,
    },
  ];

  const tools = toolsUsed ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share chat</DialogTitle>
          <DialogDescription>
            Anyone with the link who's signed in to this workspace can open this chat.
          </DialogDescription>
        </DialogHeader>

        {/* Chat preview card — title + tools-used strip */}
        <div className="rounded-ds-12 border border-border/60 bg-card/60 p-4 space-y-3">
          <p className="text-sm font-medium text-foreground line-clamp-2">{safeTitle}</p>
          {tools.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              {tools.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1.5 rounded-full bg-muted/40 border border-border/60 px-2 py-0.5 text-[11px] text-muted-foreground"
                >
                  <img
                    src={getIntegrationIcon(toolDisplay(t))}
                    alt=""
                    className="h-3.5 w-3.5 object-contain rounded-ds-4"
                  />
                  {toolDisplay(t)}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Read-only URL row + Copy */}
        {url && (
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={url}
              onClick={(e) => (e.currentTarget as HTMLInputElement).select()}
              className="flex-1 h-9 rounded-ds-8 border border-border/60 bg-muted/30 px-3 text-[12px] text-muted-foreground outline-none focus:border-primary/60"
            />
            <button
              type="button"
              onClick={handleCopy}
              className={cn(
                'inline-flex items-center gap-1 px-3 h-9 rounded-ds-8 text-[12px] font-medium transition-colors',
                copied ? 'text-[#52c49d] bg-[#52c49d]/10' : 'text-foreground hover:bg-muted/50',
              )}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        )}

        {/* Channel grid — 4 columns × 1 row, ChatGPT-style icon buttons */}
        <div className="grid grid-cols-4 gap-2 pt-1">
          {channels.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={c.onClick}
              className="flex flex-col items-center gap-1.5 py-3 rounded-ds-12 border border-border/60 hover:bg-corp-violet-white2/60 transition-colors"
            >
              <span className="flex items-center justify-center h-10 w-10 rounded-full bg-muted/30">
                {c.icon}
              </span>
              <span className="text-[11px] font-medium text-foreground">{c.label}</span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
