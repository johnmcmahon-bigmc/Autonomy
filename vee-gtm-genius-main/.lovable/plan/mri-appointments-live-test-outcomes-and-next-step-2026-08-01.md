# MRI appointments: live test outcomes and next step

## What I tested (live, LBBDS test tenant)

All calls went through the deployed `mri-housing-preview` function against
`https://bnd-inbound-api.accuserv.cloud/AccuRESTAPItest/API`.

1. Endpoint discovery probe (21 paths)
2. `jobs.list` (10 jobs returned)
3. `repairs.get_job` for `LBBD000001` (2 appointments) and `LBBD000005` (1 appointment)
4. Date-parameter permutations on `/JOBS` (`FromDate/ToDate`, `fromDate/toDate`,
   `LoggedDateFrom/To`, `DateRaisedFrom/To`, UK date format, OData `$filter`)

## Outcome: no future-dated slots exist, and no availability endpoint exists

- `/APPOINTMENTS` returns **HTTP 400** — the appointment/diary resource is not in this API
  package. Same for `/ASSETS`, `/TENANCIES`, `/CUSTOMERS`, `/RENTACCOUNTS`, `/CONTRACTS`,
  `/TRADES`, and all metadata paths (`swagger`, `$metadata`, `help`).
- Only `/JOBS`, `/JOBS/{ref}` and `/PROPERTIES` are reachable (HTTP 200).
- Appointments only exist as **child records of a job** — there is no "offer me bookable
  slots" capability anywhere in the reachable surface.
- The whole test tenant holds 10 jobs, all logged 2020. The latest appointment found is
  `LBBD000001` event 3, dated **2024-09-09**, status `Open`, slot `PENDING 00:00 23:59`.
  Nothing is future-dated relative to today. No amount of query shaping changes this,
  because the dataset itself has no future data.
- Every date parameter permutation returned the **identical 10 rows** — MRI silently
  ignores unrecognised query parameters on `/JOBS`, so all filtering is client-side.

## Variables other than date that affect appointment availability semantics

These are the fields the appointment records actually carry, and what each one means for
availability. All are read-only and only filterable after retrieval:

| Field | Observed values | Availability meaning |
| --- | --- | --- |
| `Status` | `Open`, `Complete` | `Open` = slot still live; the only "bookable-ish" state |
| `Slot` | `ANYTIME 08:00 16:30`, `PM 12:00 16:30`, `PENDING 00:00 23:59` | Band token + start/end. `PENDING` = raised but not yet timed — the closest thing to an unallocated slot |
| `Action` | `FIRST VISIT` | Distinguishes investigation visit from follow-on works |
| `Result` / `SubResult` | `COMPLETED`, `JOB COMPLETE`, `""` | Empty result on an `Open` appointment = not yet attended |
| `Operative` | `BEN SAUNDERS`, `10.ADMIN`, `ACCESS AND LOCK` | `10.ADMIN` indicates an unassigned/admin-held slot rather than a real operative |
| `Trade` | `GAS REPAIR`, `SUBCONTRACTOR`, `""` | Empty trade on an open appointment = capacity not yet allocated |
| `NotifiedDateTime` | present | When the resident was told; absent = not yet notified |
| `AccessDetails` | free text | Access constraint that narrows usable slots |
| Job-level `Priority` + `TargetDateTime` | `SD`, `""` + timestamp | The SLA window any new appointment must fall inside |
| Job-level `Contract` | `LBBD GAS REPAIRS`, `LBBD SCHOOLS`, `LBBD RESPONSIVE REPAIRS` | Determines which contractor diary would hold capacity |
| `ArrivedDateTime` = `1753/01/01` | sentinel | MRI's "null date" — a reliable marker for "not attended yet" |

Practical rule derived: an appointment is "future/available-shaped" when
`Status = Open` AND `Result` is empty AND `ArrivedDateTime` is the 1753 sentinel, and it is
"unallocated" when `Slot` starts `PENDING` or `Operative` is `10.ADMIN`.

## Proposed next step

Add an `appointments.search` capability to `mri-housing-execute` and the preview function
that:

1. Pulls `/JOBS`, expands every `Appointments[]` child into a flat row.
2. Classifies each row using the rule above into `attended`, `open_scheduled`,
   `open_unallocated` (PENDING / `10.ADMIN`), and `future` (appointment date > today).
3. Exposes those classifications as filters in the natural-language compiler, so
   "show me available appointment slots next week" compiles to
   `status = Open AND appointment_at > today` rather than failing silently.
4. Surfaces an explicit empty-state in the preview panel: "MRI test tenant contains no
   future-dated appointments (latest is 2024-09-09) — connect a production tenant to see
   live slots." This stops the UI looking broken when the data is simply absent.

No availability/booking endpoint can be built until MRI enable the appointment resource on
the API package — that is a supplier request, not a code change.

## Technical notes

- Files touched: `supabase/functions/mri-housing-execute/index.ts`,
  `supabase/functions/mri-housing-preview/index.ts`,
  `supabase/functions/compile-mri-housing-query/index.ts`,
  `src/components/publicServices/MriHousingPreviewPanel.tsx`,
  `src/components/stars/canvas/MriNaturalLanguageDataSourceModal.tsx`.
- All three edge functions would need redeploying.
