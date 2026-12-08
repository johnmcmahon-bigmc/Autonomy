# PRD 0 — ICP Fit Engine: Wizard UX & CRM consolidation

**Status**: Approved, ready to ship
**Author**: John McMahon (drafted with Claude)
**Date**: 2026-05-16
**Phase**: 0 of 9 in the [ICP Fit Engine roadmap](../../README.md)

---

## Context

[PR #591](https://github.com/john-veehq/vee-gtm-genius/pull/591) shipped the ICP Fit Engine as 9 UI screens with seeded mock data. The Create wizard at [`/icp-fit-engine/create`](../../src/pages/ICPFitEngineCreate.tsx) Step 1 currently asks the user to connect two CRMs separately — one card for HubSpot Closed-Won, another for Salesforce Closed-Lost. This duplicates a choice the workspace has already made elsewhere: every workspace already picks a default CRM in [`/settings/workspace`](../../src/pages/settings/WorkspaceDefaults.tsx), stored at `organizations.preferences.default_crm` (one of `'hubspot' | 'pipedrive' | 'salesforce'`).

The screenshot review also surfaced a visual bug: the wizard's six source cards don't share their active state. The Website, Upload, and CRM cards pass an `active` prop to `EvidenceSourceCard` and switch to the accent border when selected; the Sample Template and Manual Setup cards don't pass it at all, so they never light up. And the two card families ("real evidence sources" vs "alternative starts without evidence") get the same visual weight even though they're conceptually different.

This PRD fixes both issues in one PR so the wizard feels coherent before we layer on persistence (PRD 1) and real generation (PRD 3).

---

## Goals

- **One CRM card, not two.** The wizard renders a single "CRM Analysis" card that auto-discovers the workspace's default CRM and analyses both won and lost from that single connection.
- **Workspace defaults drive the wizard.** Switching `default_crm` in `/settings/workspace` changes the wizard immediately. No code change. No new selector.
- **Every source card looks the same.** Identical wrapper className, identical active border, identical hover, identical badge position. The visual rhythm of Step 1 reads as one coherent grid, not five custom cards.
- **Evidence sources vs alternative starts are visually distinct.** A subtle but unmistakable hierarchy — primary "Evidence sources" row (Website, Upload, CRM) sits above a smaller "Or start without evidence" row (Template, Manual Setup).

## Non-goals

- Connecting CRMs from within the wizard. The CRM card still routes the user to `/integrations/{crm}` for the OAuth flow — that flow is untouched.
- Storing wizard form state to a database. That's PRD 2.
- Replacing the workspace defaults UI. We read from it; we don't change it.
- Adding a "pick a non-default CRM" escape hatch. If the user wants closed-won analysis from Salesforce but their default is HubSpot, they switch the default. Keeps the contract simple.

---

## Product decisions

| Decision | Choice | Rationale |
|---|---|---|
| Where the CRM brand comes from | `useAppBootstrap().workspacePreferences.default_crm` | Already the system of record. Avoids two sources of truth. |
| What "Connect" does | Route to `/integrations/{default_crm}` | Re-uses the existing integration page + OAuth flow. No new connect UI inside the wizard. |
| Empty-state when no default set | Inline notice + `"Set default CRM →"` button to `/settings/workspace` | Forces the user through workspace settings once. Keeps the wizard simple. |
| Evidence-summary weighting | CRM connected = +2 weight (replaces +1 from each of the two old cards) | Net behaviour unchanged: a connected CRM still tips you over the High-confidence threshold. |
| Layout split | Two labelled sub-sections in one Card grid, not two separate Cards | Less chrome. The section heading is a small uppercase eyebrow per DS §16. |
| Alt-start card visual weight | Compact: half-height, no icon background, secondary text-only CTA | Signals "this is the path without evidence" without burying the option. |

---

## User flow

**Actor**: any user who can edit ICPs in the current workspace.

### Happy path — default CRM is set and connected

1. User clicks **Create variant** on `/icp-fit-engine` or **Create ICP** anywhere else. Lands on Step 1 of the wizard.
2. The wizard shows three primary cards under **Evidence sources**: Website & Product URL, Upload Documents, CRM Analysis.
3. The CRM Analysis card shows the workspace's CRM brand icon and reads:
   > **CRM Analysis** — Analyse both won and lost deals from your HubSpot pipeline.
   > [✓ Connected] [Manage →]
4. The Evidence Summary side panel counts CRM as one connected source contributing strong confidence.
5. User clicks Continue.

### Off-path — default CRM is set but not yet connected

1. CRM Analysis card shows the brand icon + a primary **Connect HubSpot** button.
2. Button click navigates to `/integrations/hubspot`. User connects there.
3. Returning to the wizard (via browser back or breadcrumb) shows the Connected state automatically (TanStack Query refetches integrations).

### Off-path — workspace has no default CRM

1. CRM Analysis card shows a muted inline notice:
   > No default CRM set for this workspace.
2. Secondary button: **Set default CRM →** routes to `/settings/workspace#crm`.
3. Evidence Summary still computes correctly (CRM contributes 0 weight).

### Off-path — user wants to start without evidence

1. Below the Evidence sources row, a smaller **Or start without evidence** section shows two compact cards: **Sample Template** and **Manual Setup**.
2. Clicking either switches its border to the active accent and its CTA acts as the source selection (still no persistence in PRD 0 — that's PRD 2).
3. Continue advances to Step 2 with that path noted in local state.

---

## Detailed requirements

### 1. New component: `CRMSourceCard`

**File**: `src/components/icp-fit-engine/CRMSourceCard.tsx` (new)

Self-contained — reads everything it needs from hooks. Props are limited to display callbacks for the parent wizard.

```tsx
interface CRMSourceCardProps {
  /** Whether the parent considers this card "selected". For PRD 0,
   *  this is true whenever the default CRM is connected. */
  active: boolean;
}
```

Internal data:
- `const { workspacePreferences } = useAppBootstrap();`
- `const defaultCrm = workspacePreferences?.default_crm ?? null;`
- `const { productId } = useCurrentProduct();`
- `const { connectedTypes } = useIntegrations(productId);`
- `const isConnected = defaultCrm ? connectedTypes.has(defaultCrm) : false;`

Brand label + icon: `const brand = CRM_BRANDS[defaultCrm]` where `CRM_BRANDS` is a small constant in the component file:

```tsx
const CRM_BRANDS = {
  hubspot:    { label: 'HubSpot',    iconName: 'HubSpot' },
  pipedrive:  { label: 'Pipedrive',  iconName: 'Pipedrive' },
  salesforce: { label: 'Salesforce', iconName: 'Salesforce' },
} as const;
```

Icon retrieval: `import { getIntegrationIcon } from '@/components/integrations/integrationIcons';` (the same helper used by `WorkspaceDefaults.tsx:66`).

### 2. New component: `AltStartCard`

**File**: `src/components/icp-fit-engine/AltStartCard.tsx` (new)

Smaller secondary card used by Sample Template and Manual Setup. Same active/inactive border pattern as `EvidenceSourceCard`, but:
- Half the vertical padding (`p-3` vs `p-4`).
- No 9×9 icon tile — uses a smaller 7×7 inline icon at the start of the title row.
- CTA renders as a text button row inside the card, not a full-width button.

```tsx
interface AltStartCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  ctaLabel: string;
  active: boolean;
  onClick: () => void;
}
```

### 3. Refactor `EvidenceSourceCard` to be the single source-card primitive

**File**: `src/pages/ICPFitEngineCreate.tsx` (existing component, extract to its own file)

Move the inline `EvidenceSourceCard` definition out of the page file into `src/components/icp-fit-engine/EvidenceSourceCard.tsx`. Tighten the API:

```tsx
interface EvidenceSourceCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Active when the card has contributed evidence (URL filled,
   *  docs uploaded, CRM connected, template/manual chosen). */
  active: boolean;
  /** Optional badge in the top-right (e.g. "HubSpot", "Connected"). */
  badge?: ReactNode;
  /** Card-body content slot (input, file list, CTA). */
  children: ReactNode;
}
```

Wrapper className becomes the single canonical pattern:

```tsx
<Card
  className={cn(
    'bg-card/60 backdrop-blur-sm border transition-colors',
    active ? 'border-corp-accent/60' : 'border-border/50',
  )}
>
```

No other consumer should set a wrapper border on a source card — this is the only spot it lives.

### 4. Rebuild Step 1 layout in `ICPFitEngineCreate.tsx`

Replace `EvidenceStep`'s body with two clearly delineated sub-sections:

```tsx
<div className="space-y-5">
  {/* Evidence sources */}
  <section className="space-y-2">
    <SectionHeading>Evidence sources</SectionHeading>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      <EvidenceSourceCard icon={Globe} title="Website & Product URL" .../>
      <EvidenceSourceCard icon={Upload} title="Upload Documents" .../>
      <CRMSourceCard active={isCRMConnected} />
    </div>
  </section>

  {/* Alternative starts */}
  <section className="space-y-2">
    <SectionHeading>Or start without evidence</SectionHeading>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <AltStartCard icon={FileText} title="Sample Template" .../>
      <AltStartCard icon={Plus} title="Manual Setup" .../>
    </div>
  </section>
</div>
```

`SectionHeading` is an inline helper at the bottom of the file:

```tsx
function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3">
      {children}
    </p>
  );
}
```

### 5. Update `expectedConfidence` and `countSources`

Drop the separate `hubspotConnected` and `salesforceConnected` flags from `CreateICPDraft`. Replace with a single `crmConnected: boolean` derived once at the top of the page:

```tsx
const { workspacePreferences } = useAppBootstrap();
const { productId } = useCurrentProduct();
const { connectedTypes } = useIntegrations(productId);
const defaultCrm = workspacePreferences?.default_crm ?? null;
const crmConnected = defaultCrm ? connectedTypes.has(defaultCrm) : false;
```

Update [`expectedConfidence()`](../../src/pages/ICPFitEngineCreate.tsx#L67) to take a `{ websiteUrl, docCount, crmConnected, notes }` shape and weight CRM at `+2`:

```tsx
function expectedConfidence(input: {
  websiteUrl: boolean;
  docCount: number;
  crmConnected: boolean;
  notes: boolean;
}): ConfidenceBand {
  let score = 0;
  if (input.websiteUrl) score += 1;
  if (input.docCount > 0) score += 1;
  if (input.crmConnected) score += 2;
  if (input.notes) score += 0.5;
  if (score >= 3.5) return 'high';
  if (score >= 2) return 'medium';
  return 'low';
}
```

Update `countSources()` to count Website + Docs + CRM = 3 max (no longer 4).

### 6. Update `CreateICPDraft` type

**File**: [`src/types/icpFitEngine.ts`](../../src/types/icpFitEngine.ts)

Replace:

```ts
hubspotConnected: boolean;
salesforceConnected: boolean;
```

with:

```ts
/** Whether the workspace's default CRM is connected. The wizard
 *  doesn't pick a CRM — it reads from organizations.preferences. */
crmConnected: boolean;
```

### 7. Verification routes (dev only)

Re-add the `import.meta.env.DEV` preview routes from the earlier verification pass — they were removed before PR #591 merged. Use them to screenshot all four states of the CRM card:

- No default CRM set
- Default set, not connected
- Default set, connected (HubSpot brand)
- Default set, connected (Salesforce brand) — toggled via Supabase studio

---

## Acceptance criteria

- [ ] Step 1 of the wizard renders exactly **one** CRM card, not two.
- [ ] With `default_crm = 'hubspot'` in `organizations.preferences`, the CRM card shows the HubSpot icon and "Analyse both won and lost deals from your HubSpot pipeline."
- [ ] With `default_crm = 'salesforce'`, the same card shows the Salesforce icon and "…from your Salesforce pipeline." — no code change required to flip.
- [ ] With `default_crm` unset, the card shows the no-default notice and a **Set default CRM →** secondary button routing to `/settings/workspace`.
- [ ] With the default CRM connected, the card shows a solid green "Connected" badge and a **Manage →** secondary button.
- [ ] The three Evidence sources cards share identical wrapper className, identical active-state border, identical icon-tile placement, identical badge position.
- [ ] Sample Template and Manual Setup cards switch to the accent border when clicked. Their active state is honoured in local state and carried into Step 2.
- [ ] Evidence Summary side panel counts a connected CRM as 1 source (not 2). Confidence band shifts to High when Website + Docs + CRM are all on.
- [ ] No regression in `npx tsc --noEmit -p tsconfig.app.json` on any Fit Engine file.
- [ ] Vite dev preview shows all four CRM card states without errors.

---

## Files touched

| File | Change |
|---|---|
| `src/pages/ICPFitEngineCreate.tsx` | Refactor `EvidenceStep`. Remove inline `EvidenceSourceCard`. Wire `useAppBootstrap` + `useIntegrations`. Update `expectedConfidence`, `countSources`, draft shape. |
| `src/components/icp-fit-engine/CRMSourceCard.tsx` | **New.** Consolidated card. |
| `src/components/icp-fit-engine/AltStartCard.tsx` | **New.** Compact variant for Template/Manual Setup. |
| `src/components/icp-fit-engine/EvidenceSourceCard.tsx` | **New.** Extracted from the page. |
| `src/types/icpFitEngine.ts` | `CreateICPDraft.hubspotConnected/salesforceConnected` → `crmConnected`. |
| `src/App.tsx` | Re-add dev-only `__preview` routes for verification. **Remove again before merge.** |

---

## Risks & mitigations

| Risk | Mitigation |
|---|---|
| Workspace has no default CRM set on existing data | Render the **Set default CRM** notice. Evidence Summary degrades gracefully. |
| `useIntegrations(productId)` returns stale connection status after the user just connected in a new tab | TanStack Query default `staleTime` already triggers refetch on window focus. No new logic needed. |
| User wants to analyse a CRM other than the default | Out of scope for PRD 0. Future PRD could add a "pick a non-default source" advanced toggle. |
| Visual regression on `/icp-fit-engine/create` for unconnected workspaces in production | Storybook isn't set up here; rely on the dev preview routes (verification step) and a peer review screenshot in the PR. |
