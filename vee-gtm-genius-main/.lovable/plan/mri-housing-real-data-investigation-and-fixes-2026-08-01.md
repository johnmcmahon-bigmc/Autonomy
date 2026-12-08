# MRI Housing: real data investigation and fixes

## What I found (live calls against the LBBD AccuServ test tenant)

Base URL: `https://bnd-inbound-api.accuserv.cloud/AccuRESTAPItest/API`

### 1. Jobs list — works, returns real jobs
`GET /JOBS` → 200 in ~1.9s, **10 jobs**. Examples:

| Job | Contract | Asset | Status | Description |
|---|---|---|---|---|
| LBBD000001 | LBBDS | 010023593018 | Complete | Intruder alarm fault, Northbury Primary School |
| LBBD000005 | LBBD GAS REPAIRS | 000000910 | Complete | Vulnerable OAP, boiler not working, no heating |
| LBBD000014 | — | 000100036936 | Cancelled | No hot water, Eastbury children's centre |

Real job fields returned: `AccuServJobNo`, `Status`, `Status2`, `Priority`, `Client`, `ExternalContract`, `ExternalJobNo`, `AssetId`, `JobDescription`, `JobExtendedDescription`, `JobLocation`, `JobCategory`, `JobContactPhone`, `BookedBy`, `CreatedFrom`, `RecordedDateTime`, `TargetDateTime`, `CompletedDateTime`, `SORAttrib1`, plus a nested `Appointments[]` array.

### 2. Job detail — works
`GET /JOBS/LBBD000005` → 200 in 0.39s. Full record plus 1 appointment: operative BEN SAUNDERS, notified 19/10/2020 11:49, arrived 14:04, finished 14:25, result "JOB COMPLETE", trade GAS REPAIR, with costed `Items[]` (labour line, price/qty/account code).

### 3. Notes — endpoint exists, tenant has none
`GET /JOBS/LBBD000005/JOBNOTES` → 200 with `[]`. The narrative in this tenant lives in the appointment fields (`ProblemDetail`, `ProblemSummary`, `ResultSummary`, `SubResult`, `AccessDetails`) rather than in job notes.

### 4. Properties — works, but our mapper reads the wrong fields
`GET /PROPERTIES` → 200, 10 records. Real fields: `URN`, `AddressLine1`, `AddressLine2`, `Town`, `County`, `Postcode`, `Number`, `Area1-3`, `PropertyClass`, `PropertyTypeCode`, `HeatingTypeCode`, `YearBuilt`, `Active`, `RepairResponsibility`, `RightToBuyCode`, `ResponsiveContract`, `ServiceContract1-3`, `CommencementDate`, `TerminationDate`, tenant block (`TenantTitle/FirstName/Surname/Email/HomeTel/MobTel/Language`) and `Tenants[]`.

## Two real defects this exposes

1. **Every date query returns zero rows.** Our job mapper reads `LoggedDate` / `DateRaised`, which do not exist — the actual field is `RecordedDateTime`. So `logged_at` is always `null`, and the client-side date filter drops all rows. Confirmed: "jobs on 2020-10-19" returned `matched: 0` even though LBBD000005 was recorded that day.
2. **Property rows render blank.** Our mapper reads `PropertyRef`/`Address`, but MRI returns `URN` and `AddressLine1/2` + `Town`, so the preview table shows empty cells.

Also: `FromDate`/`ToDate` on `/JOBS` is silently ignored (same 10 rows returned), so all date filtering must be client-side — and `server_side_filtered` is currently reported incorrectly as `true`.

## Plan

### A. Fix the field mapping (`supabase/functions/mri-housing-preview/index.ts`)
- Job mapper: `logged_at` from `RecordedDateTime` (fallbacks `DateRaised`, `LoggedDate`); add `target_at` (`TargetDateTime`), `completed_at` (`CompletedDateTime`), `client`, `location`, `booked_by`, `appointments` count.
- Property mapper: `property_ref` from `URN`; `address` composed from `AddressLine1`, `AddressLine2`, `Town`; `postcode` from `Postcode`; `property_type` from `PropertyTypeCode`/`PropertyClass`; add `contract` from `ResponsiveContract`, `active`, `tenant` (name from `TenantTitle`/`FirstName`/`Surname`), `tenant_contact`.
- Date comparison: normalise MRI's `YYYY-MM-DDTHH:MM:SS` and `YYYY/MM/DD HH:MM` forms before comparing.
- Report `server_side_filtered: false` when the filtered path returned the same row count as the unfiltered endpoint.

### B. Add job-detail depth to the preview
- Extend `repairs.get_job` to return a flattened `appointments[]` (operative, slot, notified/arrived/finished, result, trade, access details) and `items[]` cost lines alongside the raw payload.
- Keep `JOBNOTES` and surface "no notes recorded" explicitly rather than an empty array.
- Add `property.get` (`GET /PROPERTIES` filtered by `URN` = the job's `AssetId`) so a job can be previewed with its property and tenant context in one view.

### C. Preview UI (`src/components/publicServices/MriHousingPreviewPanel.tsx`)
- Job results table gains Recorded / Target / Completed columns.
- Clicking a job row opens a detail view: job summary, property + tenant panel, appointment timeline, cost items, notes (or "none recorded").
- Show an explicit "filtered locally — MRI ignores date parameters on this tenant" note when applicable.

### D. Query parser (`src/lib/mriQueryParser.ts`)
- Keep natural-language parsing as-is, but make relative dates resolve against the data actually present: warn when a range matches zero of the returned jobs, and offer the newest available job date as a one-click alternative (this tenant's data is 2020–2024, so "yesterday" will legitimately return nothing).

### E. Runtime parity
- Apply the same corrected field mapping in `mri-housing-execute` so procedure nodes get the same values as the preview.

## Technical notes
- All calls stay read-only `GET`; no new endpoints beyond `/JOBS`, `/JOBS/{no}`, `/JOBS/{no}/JOBNOTES`, `/PROPERTIES`.
- `/ASSETS`, `/TENANCIES`, `/CUSTOMERS`, `/RENTACCOUNTS`, `/APPOINTMENTS`, `/CONTRACTS`, `/TRADES` remain 404 on this tenant — property/tenant context must come from `/PROPERTIES`.
- `/JOBS` appears to return an unpaged set of 10 in test; paging parameters need confirming with MRI before we rely on volume.
