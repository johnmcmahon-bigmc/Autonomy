import { useState } from 'react';
import SEO from '@/components/SEO';
import { useAppBootstrap, type MemberPersona, type WorkspacePreferences } from '@/contexts/AppBootstrapContext';
import { LiquidGlassSection, SettingRow } from '@/components/ui/liquid-glass-card';
import { BrandSelect, type BrandSelectOption } from '@/components/ui/brand-select';
import { SettingsPageHeader } from '@/components/ui/settings-page-header';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getIntegrationIcon } from '@/lib/integrationIcons';

/**
 * Settings → Workspace defaults.
 *
 * Three sections per the Workspace Defaults PRD (§4):
 *   1. Regional & Financial — base currency, fiscal year start month.
 *   2. Default Applications — CRM / dev tracker / knowledge base / support
 *      tool, each with the brand logo rendered next to the label.
 *   3. My persona — mutually exclusive selectable list (not a dropdown)
 *      with a custom check SVG on the active row.
 *
 * Each section is a `LiquidGlassSection` (PRD §3.1) — a frosted glass
 * surface with a soft inset highlight. Rows are `SettingRow`s (PRD §3.2):
 * left column ≤60% with title + description, right column with the
 * control. Subtle dividers between rows; gentle white-tint hover.
 *
 * Backed by:
 *   • get_workspace_extras (loaded at bootstrap)
 *   • update_workspace_preferences (owner/admin enforced server-side)
 *   • update_member_persona (self-only)
 */

// ── Currency symbols rendered as the leading glyph next to the label.
//    PRD §4 Note: "currency dropdown should prepend the currency symbol
//    (e.g., £) before the text value". Non-Latin glyphs (¥, ₹) render
//    via inline span — see BrandSelect's renderLeading branch.
const CURRENCY_OPTIONS: BrandSelectOption[] = [
  { value: 'GBP', label: 'GBP — Pound Sterling', leading: <span className="font-semibold">£</span> },
  { value: 'USD', label: 'USD — US Dollar',      leading: <span className="font-semibold">$</span> },
  { value: 'EUR', label: 'EUR — Euro',           leading: <span className="font-semibold">€</span> },
  { value: 'AUD', label: 'AUD — Australian Dollar', leading: <span className="font-semibold text-[12px]">A$</span> },
  { value: 'CAD', label: 'CAD — Canadian Dollar',   leading: <span className="font-semibold text-[12px]">C$</span> },
  { value: 'JPY', label: 'JPY — Japanese Yen',   leading: <span className="font-semibold">¥</span> },
  { value: 'CNY', label: 'CNY — Chinese Yuan',   leading: <span className="font-semibold">¥</span> },
  { value: 'INR', label: 'INR — Indian Rupee',   leading: <span className="font-semibold">₹</span> },
];

const MONTH_OPTIONS: BrandSelectOption[] = [
  { value: '1',  label: 'January' },
  { value: '2',  label: 'February' },
  { value: '3',  label: 'March' },
  { value: '4',  label: 'April' },
  { value: '5',  label: 'May' },
  { value: '6',  label: 'June' },
  { value: '7',  label: 'July' },
  { value: '8',  label: 'August' },
  { value: '9',  label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

// Brand-logo URLs come from `getIntegrationIcon`. The function ships
// labels keyed by display name; we look them up at module scope so the
// dropdown options carry the resolved URLs (cheap — one map lookup).
const CRM_OPTIONS: BrandSelectOption[] = [
  { value: 'hubspot',    label: 'HubSpot',    leading: getIntegrationIcon('HubSpot') },
  { value: 'pipedrive',  label: 'Pipedrive',  leading: getIntegrationIcon('Pipedrive') },
  { value: 'salesforce', label: 'Salesforce', leading: getIntegrationIcon('Salesforce') },
];

const DEV_OPTIONS: BrandSelectOption[] = [
  { value: 'linear',       label: 'Linear',       leading: getIntegrationIcon('Linear') },
  { value: 'jira',         label: 'Jira',         leading: getIntegrationIcon('Jira') },
  { value: 'azure_devops', label: 'Azure DevOps', leading: getIntegrationIcon('Azure DevOps') },
];

const KB_OPTIONS: BrandSelectOption[] = [
  { value: 'notion',       label: 'Notion',       leading: getIntegrationIcon('Notion') },
  { value: 'google_drive', label: 'Google Drive', leading: getIntegrationIcon('Google Drive') },
  { value: 'confluence',   label: 'Confluence',   leading: getIntegrationIcon('Confluence') },
];

const SUPPORT_OPTIONS: BrandSelectOption[] = [
  { value: 'zendesk',         label: 'Zendesk',         leading: getIntegrationIcon('Zendesk') },
  { value: 'intercom',        label: 'Intercom',        leading: getIntegrationIcon('Intercom') },
  { value: 'hubspot_service', label: 'HubSpot Service', leading: getIntegrationIcon('HubSpot') },
];

export const PERSONA_OPTIONS: Array<{ value: MemberPersona; label: string; hint: string }> = [
  { value: 'sales_exec',         label: 'Sales Executive',          hint: 'Pipeline, forecast, deals, account health.' },
  { value: 'sdr',                label: 'SDR / BDR',                hint: 'Prospects, sequences, meetings booked.' },
  { value: 'customer_success',   label: 'Customer Success',         hint: 'Renewals, expansion, account health.' },
  { value: 'customer_support',   label: 'Customer Support',         hint: 'Tickets, SLAs, escalations.' },
  { value: 'product_manager',    label: 'Product Manager',          hint: 'Roadmap, feature requests, velocity.' },
  { value: 'product_marketing',  label: 'Product Marketing',        hint: 'Launches, messaging, competitive intel.' },
  { value: 'marketing',          label: 'Marketing',                hint: 'Campaigns, attribution, demand gen.' },
  { value: 'generalist',         label: 'Generalist / Founder',     hint: 'No persona-specific defaults applied.' },
];

const ACTIVE_BG = '#F8F8FF'; // PRD §4 — subtle tint on the selected persona row
const ACTIVE_TEXT = '#594CE8'; // Vee primary accent (PRD calls #4F46E5 — kept in brand-system codebase color)

export default function WorkspaceDefaults() {
  // Settings UI Standardisation PRD §1: every settings page leads with a
  // unified inline header (matches the Products & Services reference
  // style). The page-bg gradient is applied once on SettingsLayout's
  // <main> so individual pages don't need to redeclare it.
  const { toast } = useToast();
  const {
    workspaceRole,
    workspacePreferences,
    memberPersona,
    updateWorkspacePreferences,
    updateMemberPersona,
  } = useAppBootstrap();

  const canEditWorkspace = workspaceRole === 'owner' || workspaceRole === 'admin';

  const [saving, setSaving] = useState<Set<string>>(new Set());
  const markSaving = (key: string, on: boolean) =>
    setSaving((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const updatePref = async (key: keyof WorkspacePreferences, value: string | number) => {
    if (!canEditWorkspace) {
      toast({
        title: 'Read-only',
        description: 'Only workspace owner/admin can change defaults.',
        variant: 'destructive',
      });
      return;
    }
    markSaving(key, true);
    try {
      await updateWorkspacePreferences({ [key]: value } as Partial<WorkspacePreferences>);
      toast({ title: 'Saved', description: 'Workspace default updated.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      toast({ title: 'Failed to save', description: msg, variant: 'destructive' });
    } finally {
      markSaving(key, false);
    }
  };

  const setPersona = async (persona: MemberPersona) => {
    markSaving('persona', true);
    try {
      await updateMemberPersona(persona);
      toast({ title: 'Persona updated', description: 'Vee will tailor answers to your role.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      toast({ title: 'Failed to save', description: msg, variant: 'destructive' });
    } finally {
      markSaving('persona', false);
    }
  };

  return (
    <>
      <SEO
        title="Workspace defaults • Vee"
        description="Configure the workspace defaults and your persona for the chat agent."
      />

      <div className="space-y-6">
        <SettingsPageHeader
          title="Workspace defaults"
          subtitle="Tell Vee how to interpret ambiguous questions across this workspace — currency, fiscal year, default tools, and your own persona."
        />

        {!canEditWorkspace && (
          <div
            className="rounded-ds-12 px-4 py-2.5 text-[12px]"
            style={{
              // Per DS §2 the colour palette is hex-token-only; amber is
              // not in the canonical palette so we use #D97706 (warm
              // accent used elsewhere for warnings) at low alpha.
              border: '1px solid rgba(217,119,6,0.25)',
              background: 'rgba(217,119,6,0.06)',
              color: '#86510A',
            }}
          >
            Your role can view these settings but not edit them. Ask a workspace owner or admin to make changes.
          </div>
        )}

        {/* ── Section 1: Regional & Financial ─────────────────────────────
            PRD §5 drops H2 section subtitles — the page-level subtitle
            does the heavy lifting; field-level helper text on each row
            still provides explicit instructions per the exception. */}
        <LiquidGlassSection title="Regional & Financial">
          <SettingRow
            title="Base currency"
            description="ISO 4217 code used to format all monetary answers."
            control={
              <BrandSelect
                value={workspacePreferences.base_currency}
                options={CURRENCY_OPTIONS}
                disabled={!canEditWorkspace}
                saving={saving.has('base_currency')}
                onChange={(v) => updatePref('base_currency', v)}
                ariaLabel="Base currency"
              />
            }
          />
          <SettingRow
            title="Fiscal year starts in"
            description='Drives all "this FY" / "Q1–Q4" calculations.'
            isLast
            control={
              <BrandSelect
                value={workspacePreferences.fiscal_year_start_month?.toString()}
                options={MONTH_OPTIONS}
                disabled={!canEditWorkspace}
                saving={saving.has('fiscal_year_start_month')}
                onChange={(v) => updatePref('fiscal_year_start_month', Number(v))}
                ariaLabel="Fiscal year start month"
              />
            }
          />
        </LiquidGlassSection>

        {/* ── Section 2: Default Applications ───────────────────────────── */}
        <LiquidGlassSection title="Default Applications">
          <SettingRow
            title="Default CRM"
            description='Used when the question says "CRM" or "deal" without naming the system.'
            control={
              <BrandSelect
                value={workspacePreferences.default_crm}
                options={CRM_OPTIONS}
                disabled={!canEditWorkspace}
                saving={saving.has('default_crm')}
                onChange={(v) => updatePref('default_crm', v)}
                ariaLabel="Default CRM"
              />
            }
          />
          <SettingRow
            title="Default dev tracker"
            description='Used when the question says "ticket" or "issue" in an engineering context.'
            control={
              <BrandSelect
                value={workspacePreferences.default_dev_tracker}
                options={DEV_OPTIONS}
                disabled={!canEditWorkspace}
                saving={saving.has('default_dev_tracker')}
                onChange={(v) => updatePref('default_dev_tracker', v)}
                ariaLabel="Default dev tracker"
              />
            }
          />
          <SettingRow
            title="Default knowledge base"
            description='Used for "find the doc on …" without naming the source.'
            control={
              <BrandSelect
                value={workspacePreferences.default_knowledge_base}
                options={KB_OPTIONS}
                disabled={!canEditWorkspace}
                saving={saving.has('default_knowledge_base')}
                onChange={(v) => updatePref('default_knowledge_base', v)}
                ariaLabel="Default knowledge base"
              />
            }
          />
          <SettingRow
            title="Default support tool"
            description='Used when the question says "ticket" in a customer-success context.'
            isLast
            control={
              <BrandSelect
                value={workspacePreferences.default_support_tool}
                options={SUPPORT_OPTIONS}
                disabled={!canEditWorkspace}
                saving={saving.has('default_support_tool')}
                onChange={(v) => updatePref('default_support_tool', v)}
                ariaLabel="Default support tool"
              />
            }
          />
        </LiquidGlassSection>

        {/* ── Section 3: My persona ───────────────────────────────────────
            Subtitle dropped per PRD §5; the persona row labels + hints
            are explicit enough on their own. */}
        <LiquidGlassSection title="My persona">
          {PERSONA_OPTIONS.map((opt, i) => {
            const active = memberPersona === opt.value;
            const personaSaving = saving.has('persona');
            const isLast = i === PERSONA_OPTIONS.length - 1;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={personaSaving}
                onClick={() => setPersona(opt.value)}
                className={cn(
                  'w-full text-left flex items-center gap-6 px-5 py-4 transition-colors',
                  !isLast && 'border-b border-white/40',
                  active ? 'cursor-default' : 'hover:bg-white/40 cursor-pointer',
                  personaSaving && 'opacity-70 cursor-wait',
                )}
                style={active ? { background: ACTIVE_BG } : undefined}
              >
                <div className="flex-1 min-w-0">
                  <p
                    className="text-sm font-medium leading-tight"
                    style={{ color: active ? ACTIVE_TEXT : undefined }}
                  >
                    {opt.label}
                  </p>
                  <p className="text-[12px] text-muted-foreground mt-1 leading-relaxed">
                    {opt.hint}
                  </p>
                </div>
                <div className="shrink-0 w-5 h-5 flex items-center justify-center">
                  {active && personaSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" style={{ color: ACTIVE_TEXT }} />
                  ) : active ? (
                    <CheckMark color={ACTIVE_TEXT} />
                  ) : null}
                </div>
              </button>
            );
          })}
        </LiquidGlassSection>
      </div>
    </>
  );
}

/**
 * Custom check-mark glyph for the active persona row, per PRD §3.3.
 * Kept inline (rather than dropped into the icon barrel) so the SVG
 * lives next to its only consumer; if a second consumer appears,
 * promote it to `src/components/icons/`.
 */
function CheckMark({ color }: { color: string }) {
  return (
    <svg
      viewBox="0 0 104 104"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-3 h-3"
      style={{ color }}
      aria-hidden="true"
    >
      <path
        d="M53.9746 2.5L57.957 2.81934L61.9189 3.46289L65.8418 4.43066L69.666 5.71387L73.3994 7.31836L77.0195 9.24512L80.5049 11.4951L83.8301 14.0625L86.9873 16.9609L89.874 20.1055L92.4512 23.4424L94.7021 26.9307L96.626 30.5479L98.2324 34.2852L99.5176 38.1191L100.479 42.0146L101.123 45.9785L101.444 49.9736V53.9697L101.123 57.9648L100.479 61.9287L99.5176 65.8242L98.2324 69.6582L96.626 73.3955L94.7021 77.0127L92.4512 80.501L89.874 83.8379L86.9873 86.9824L83.8301 89.8809L80.5049 92.4482L77.0195 94.6982L73.4082 96.6201L69.665 98.2295L65.8418 99.5127L61.9307 100.479L57.957 101.124L53.9746 101.444H49.9775L45.9941 101.124L42.0186 100.479L38.1123 99.5137L34.2891 98.2314L30.543 96.6201L26.9268 94.6943L23.4453 92.4482L20.1152 89.876L16.9639 86.9814L14.0645 83.8252L11.4961 80.501L9.24902 77.0195L7.31934 73.3955L5.7168 69.668L4.42773 65.8271L3.46289 61.918L2.81934 57.9531L2.5 53.9697V49.9736L2.81934 45.9902L3.46289 42.0254L4.42773 38.1162L5.7168 34.2754L7.31934 30.5479L9.24902 26.9238L11.4961 23.4424L14.0645 20.1182L16.9639 16.9619L20.1152 14.0674L23.4453 11.4951L26.9268 9.24902L30.5518 7.31836L34.2891 5.71191L38.1123 4.42969L42.0293 3.46289L45.9941 2.81934L49.9775 2.5H53.9746Z"
        fill="white"
        stroke="currentColor"
        strokeWidth="5"
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M44.449 69.2002C43.393 69.2002 42.415 68.6883 41.872 67.85C39.118 63.5892 35.575 59.7572 31.3481 56.4619C30.0821 55.4742 29.9261 53.7283 30.9941 52.5608C32.0651 51.3904 33.9551 51.2465 35.221 52.2343C38.653 54.9098 41.686 57.9062 44.272 61.1765C49.1829 53.8528 58.8368 42.2407 73.9777 35.4759C75.4687 34.8147 77.2626 35.3818 77.9856 36.7597C78.7056 38.1348 78.0846 39.7893 76.5937 40.4561C59.8658 47.9292 50.3918 62.0204 47.098 67.7338C46.588 68.6136 45.604 69.1753 44.521 69.2002H44.449Z"
        fill="currentColor"
      />
    </svg>
  );
}
