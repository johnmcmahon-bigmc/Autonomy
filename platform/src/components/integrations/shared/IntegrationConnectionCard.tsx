import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Loader2, Power } from 'lucide-react';

interface IntegrationConnectionCardProps {
  isConnected: boolean;
  accountName?: string;
  connectedAt?: string | null;
  onDisconnect?: () => void;
  isDisconnecting?: boolean;
  connectContent?: React.ReactNode;
  additionalInfo?: React.ReactNode;
  logo?: React.ReactNode;
}

export function IntegrationConnectionCard({
  isConnected,
  accountName,
  connectedAt,
  onDisconnect,
  isDisconnecting,
  connectContent,
  additionalInfo,
  logo,
}: IntegrationConnectionCardProps) {
  return (
    <div
      className="rounded-ds-16 px-6 py-5"
      style={{
        backdropFilter: 'blur(28px) saturate(180%)',
        WebkitBackdropFilter: 'blur(28px) saturate(180%)',
        background: 'linear-gradient(135deg, hsla(0,0%,100%,.78), hsla(0,0%,100%,.42))',
        boxShadow: '0 24px 48px -20px rgba(0,0,0,.07), 0 8px 18px -12px rgba(0,0,0,.05), inset 1px 1px rgba(255,255,255,.92), inset -1px -1px rgba(255,255,255,.22)',
        border: '1px solid rgba(255,255,255,.6)',
      }}
    >
      {isConnected ? (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            {logo && (
              <div className="w-10 h-10 rounded-ds-12 bg-white/60 border border-border/30 flex items-center justify-center shrink-0">
                {logo}
              </div>
            )}
            <div className="flex-1 min-w-0">
              {accountName && <p className="text-sm font-semibold text-foreground truncate">{accountName}</p>}
              {connectedAt && (
                <p className="text-xs text-muted-foreground">
                  Connected {new Date(connectedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#52c49d]" />
                <span className="text-[10px] font-black tracking-[0.15em] uppercase text-foreground/70">Connected</span>
              </div>
              {onDisconnect && (
                // QA r12 — Disconnect button now matches the Connected
                // label's exact typography (10px / 900 / 0.15em tracking /
                // uppercase). `!text-[10px]` forces the override past the
                // button primitive's base `text-sm`, and the icon shrinks
                // to `w-3 h-3` so it pairs visually with 10px text.
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onDisconnect}
                  disabled={isDisconnecting}
                  className="gap-1.5 h-7 px-3 !text-[10px] font-black uppercase tracking-[0.15em] leading-none border-border/50 text-muted-foreground hover:text-[#C81E1C] hover:border-[#C81E1C]/30 hover:bg-[#C81E1C]/5 transition-colors [&_svg]:size-3"
                >
                  {isDisconnecting ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Power />
                  )}
                  Disconnect
                </Button>
              )}
            </div>
          </div>
          {additionalInfo && (
            <>
              <Separator className="opacity-40" />
              {additionalInfo}
            </>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-4">
          {logo && (
            <div className="w-10 h-10 rounded-ds-12 bg-white/60 border border-border/30 flex items-center justify-center shrink-0 opacity-50">
              {logo}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-muted-foreground italic">Integration inactive</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#918EB1]" />
              <span className="text-[10px] font-black tracking-[0.15em] uppercase text-muted-foreground">Offline</span>
            </div>
          </div>
        </div>
      )}
      {!isConnected && connectContent && (
        <div className="mt-4 pt-4 border-t border-border/30">
          {connectContent}
        </div>
      )}
    </div>
  );
}
