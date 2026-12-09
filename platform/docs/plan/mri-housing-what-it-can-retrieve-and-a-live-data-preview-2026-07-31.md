# MRI Housing: what it can retrieve, and a live data preview

## What the MRI connection can actually retrieve today

Confirmed by reading `supabase/functions/mri-housing-execute/index.ts` and `src/data/connectorCapabilities.ts`:

Live against the connected AccuServ REST API (`repairs` domain only):
- Load repair job — `GET /JOBS/{jobNo}` (status, priority, contract, asset ID, description, logged date, appointments)
- Load job notes — `GET /JOBS/{jobNo}/JOBNOTES`
- Load appointment evidence — `GET /JOBS/{jobNo}/Appointments/{JEK}/Documents`
- Complete repair context — job + notes + evidence for every appointment
- Writes: create job (`POST /JOBS`), add note (`POST /JOBS/{jobNo}/JOBNOTES`)

Authored but **not executable** (marked `profile_required`; the execute function returns HTTP 409 `MRI_CAPABILITY_PROFILE_REQUIRED`):
- Find resident and tenancy, read property/asset context, read rent account, read rent transactions

So the only real proof-of-data available right now is the repairs/jobs package. The connect flow already probes `GET /JOBS` for validation, so a job list is reachable.

## Jobs for a given day, and discovering the full endpoint surface

Our code only ever calls `/JOBS/{jobNo}` and its sub-resources, plus a bare `GET /JOBS` used purely as a reachability probe during connect. We have never tested whether that collection endpoint accepts date or status filters, so no claim either way is verified yet — AccuServ tenants also differ in which API packages are enabled.

AccuServ is a plain REST API with no published discovery document we can rely on, so the plan is to probe the live tenant rather than guess:

- **Endpoint discovery probe** (part of the new preview function, admin-only, read-only): try a small ordered list of GETs against the connected base URL and record status + shape for each — `/JOBS`, `/JOBS?...` with candidate filter styles (`FromDate`/`ToDate`, `LoggedDateFrom`, `DateRaised`, `$filter`, `PageSize`/`PageNumber`), plus sibling roots (`/PROPERTIES`, `/ASSETS`, `/TENANCIES`, `/CUSTOMERS`, `/RENTACCOUNTS`, `/APPOINTMENTS`, `/help`, `/swagger/v1/swagger.json`, `/$metadata`). Each result is stored as reachable / not-found / unauthorised / not-in-package.
- Results render as a "What this tenant exposes" report on the connector page, giving a factual list of endpoints and working query parameters instead of assumptions.
- Whichever date filter comes back working is then promoted into a real `repairs.list_jobs_by_day` capability (inputs: date, optional status/contract; outputs: job list) wired into `mri-housing-execute` and `connectorCapabilities.ts`. If none works, we fall back to whatever paging the collection supports and filter by logged date server-side, and say plainly in the UI that MRI is not filtering it.
- Probe runs are rate-limited, capped in count, and never issue writes.

## What to build: a preview, like HubSpot's

Mirror the HubSpot data-source pattern (`HubSpotDataSourceModal.tsx` "Data Preview" tab: run, show a row table, show a debug/why-empty panel), but for MRI.


### 1. New edge function `mri-housing-preview`
`mri-housing-execute` is service-role only (server-to-server), so the browser cannot call it. Add a read-only sibling:
- Auth: verify the Clerk user is a member of the organisation (same `assertMembership` check used by `mri-housing-connect`).
- Reuses the same credential load/decrypt and retry logic as `mri-housing-execute`.
- Read-only whitelist: `jobs.list` (`GET /JOBS`, capped page), `repairs.get_job`, `repairs.get_notes`, `repairs.get_complete_context`. No writes, ever.
- Returns `{ rows, total, sample_raw, endpoint, http_status, duration_ms, truncated }` and redacts nothing beyond what MRI already returns (flagged sensitive fields hidden behind a "show raw" toggle).
- Every preview call is logged (operation, org, user, status) for audit.

### 2. Preview panel on the MRI Housing connector page
In `MriHousingCredentialsPanel.tsx` (shown when connected), add a "Preview live data" card:
- Button "Fetch sample jobs" → calls `jobs.list`, renders a compact table (job number, status, priority, contract, asset ID, logged date) with a row count and the endpoint/latency line.
- Optional job-number input to fetch one job with notes and appointment count.
- Clear empty/error states: credential rejection, timeout, and the 409 "capability not in this API profile" message surfaced verbatim.

### 3. Preview tab in the node modal
Add a "Data preview" tab to `PublicServiceDataSourceModal.tsx`, enabled only for `mri_housing` capabilities with `runtimeSupport: 'live'` and only when required inputs resolve to literals (variables can't be resolved at design time). Same table renderer, reused as a small shared component so other connectors can adopt it later.

### 4. Honest capability labelling
On the connector detail page, split capabilities into "Live now" and "Requires API package enablement" so it is obvious that rent/tenancy/property reads will not return data until MRI enables those endpoints for the tenant.

## Technical notes
- New: `supabase/functions/mri-housing-preview/index.ts`, `src/hooks/useMriHousingPreview.ts`, shared `ConnectorPreviewTable` component.
- Edited: `MriHousingCredentialsPanel.tsx`, `PublicServiceDataSourceModal.tsx`, connector detail capability list.
- No schema migration needed; the preview reads existing `public_sector_connector_connections` + `public_sector_connector_secret_values`.
- Add the new function paths to `.github/workflows/validate-mri-housing-connector.yml`.
