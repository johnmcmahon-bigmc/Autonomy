import { KeyRound } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { SettingsPageHeader } from '@/components/ui/settings-page-header';
import { cn } from '@/lib/utils';

// ── Shared row + pill primitives ─────────────────────────────────────────────
function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/40 last:border-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Pill({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span className={cn('text-xs font-medium rounded-full px-2.5 py-0.5 border', on ? 'border-mt-accent/30 text-mt-accent bg-mt-accent/5' : 'border-border text-muted-foreground')}>
      {children}
    </span>
  );
}

/**
 * Org-wide Identity & SSO settings — moved here from each service area's own
 * nav (ServiceAreaShell). Staff sign-in (SAML, MFA, IP allowlist) and resident
 * authentication policy are organisation-wide concerns, not something that
 * varies service area by service area, so a single admin surface here is the
 * correct home rather than duplicating identical settings under every area.
 */
export default function IdentitySettings() {
  return (
    <div className="space-y-6">
      <SettingsPageHeader
        title="Identity & SSO"
        subtitle="Sign-in, MFA and identity checks for your organisation."
      />
      <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60 max-w-2xl">
        <div className="flex items-center gap-2 mb-2">
          <KeyRound className="h-4 w-4 text-mt-accent" />
          <h2 className="text-sm font-semibold text-foreground">Staff sign-in</h2>
        </div>
        <Row label="SAML single sign-on" hint="Azure AD (Entra ID)"><Pill on>Enabled</Pill></Row>
        <Row label="Two-factor authentication" hint="Required for all staff roles"><Pill on>Required</Pill></Row>
        <Row label="IP allowlist" hint="Corporate network + VPN ranges"><Pill on>3 ranges</Pill></Row>
        <div className="flex items-center gap-2 mb-2 mt-5">
          <KeyRound className="h-4 w-4 text-mt-accent" />
          <h2 className="text-sm font-semibold text-foreground">Resident authentication</h2>
        </div>
        <Row label="Verify identity before a transaction" hint="GOV.UK One Login"><Pill on>On</Pill></Row>
        <Row label="Allow anonymous questions" hint="Answer-only, no case creation"><Pill on={false}>Off</Pill></Row>
      </Card>
    </div>
  );
}
