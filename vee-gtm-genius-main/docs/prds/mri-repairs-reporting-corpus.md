# MRI Housing repairs reporting corpus

## Purpose

Directors and heads of repairs need an evidence-based view of repairs risk and
performance. Today the MRI Housing connector exposes operational, record-level
reads only: they answer "what is happening on this job", not "what is happening
across the service". This slice adds one live, read-only operation,
`repairs.build_reporting_corpus`, that produces a redacted, analysis-ready
corpus with a deterministic summary and an honest data-quality report.

## Live MRI facts this design encodes

These were established by live read-only diagnostics against the connected
AccuServ tenant:

1. MRI ignores collection filters and pagination on `/JOBS`. Date filtering is
   therefore applied locally and is authoritative.
2. Dates arrive in mixed formats (ISO, ISO with time, `dd/mm/yyyy`,
   `yyyy/mm/dd`), and `1753-01-01` is the null sentinel.
3. Trade is frequently absent on the job and derives from the appointment
   `PrincipalTrade`.
4. Formal `/JOBNOTES` can be empty while the real narrative sits in the
   appointment `ProblemDetail` and `ResultSummary` fields.
5. Property lookup by ID (`/PROPERTIES/{assetId}`) works, while the property
   collection is unrelated to the job set.
6. Appointment document calls can return HTTP 400. Evidence retrieval must be
   partial-safe and reported, never fatal.
7. Costs are nested inside appointment `Items`.

## Operation

`repairs.build_reporting_corpus` (read, live).

### Inputs

| Input | Type | Notes |
| --- | --- | --- |
| `reporting.from` | date | Defaults to 30 days before `reporting.to`. |
| `reporting.to` | date | Defaults to today. |
| `reporting.allow_historical_fallback` | boolean | Off by default. |
| `reporting.redact_for_analysis` | boolean | Forced to `true`; a request that disables it is rejected with HTTP 400. |
| `reporting.include` | list | `appointments`, `notes`, `costs`, `evidence`, `property_context`. |
| `repair.maximum_jobs` | number | Capped at 200. |

### Behaviour

1. Load `/JOBS` once. No pagination is implemented because MRI does not support
   it on this profile.
2. Apply the reporting period locally against the normalised logged date.
3. If the period contains jobs, dataset mode is `current_period`. The current
   period always takes precedence.
4. If the period is empty and the caller allowed it, dataset mode is
   `historic_fallback`: the most recent available jobs are used and a loud
   warning states the effective window and forbids presenting the figures as
   current performance. Otherwise dataset mode is `empty`.
5. Fan out per selected job to `/JOBS/{job}`, `/JOBNOTES`,
   `/PROPERTIES/{assetId}` and appointment `/Documents`, counting every attempt
   and failure.
6. Redact and pseudonymise before anything is returned.
7. Emit the corpus, deterministic summary, retrieval quality, field
   completeness, data-quality warnings, dataset mode and the mandatory warning.

### Outputs

- `corpus.jobs`, `corpus.appointments`, `corpus.cost_lines`,
  `corpus.evidence_manifest`
- `summary` — volumes, open jobs, average days to completion, repeat visits,
  investigations versus follow-on work, jobs by trade and status, cost totals
- `retrieval_quality` — attempts, failures, success rate, duration, evidence
  call outcomes, partial flag
- `field_completeness` — populated percentage per reporting field
- `data_quality_warnings`, `dataset_mode`, `mandatory_warning`
- `server_side_filter_applied: false`, `filter_applied_by_autonomy: true`,
  `collection_completeness: unproven` and `corpus_partial`

## Privacy

Raw payloads are never persisted. Raw job IDs, asset IDs, names, phone numbers,
email addresses, postcodes, full addresses, access codes, PINs, keysafe references
and `AccessDetails` never leave the edge function. Identifiers are replaced with stable in-memory pseudonyms
(`JOB-0001`, `PROPERTY-0001`, `APPT-0001`, `DOC-0001`), and free text is swept
for names, phones, emails, postcodes and street addresses.

Every response carries the mandatory warning: the corpus is redacted and
analysis-only, is not a system of record, and must not be used for individual
resident decisions or re-identification.

## Compiler routing

Management-reporting requests are routed deterministically, without AI. A
request such as "Build a redacted repairs risk reporting corpus for the last 30
days, including appointments, costs, evidence and property context" compiles
straight to `repairs.build_reporting_corpus`, never `repairs.search_jobs`.
Requests that reference a single job, repair, tenancy or appointment stay on the
operational reads.

## Preview

The preview panel reports dataset mode, jobs in period, jobs selected and
enriched, appointment, evidence and cost totals, retrieval quality and every
data-quality warning, alongside a ten-row redacted sample.

## Out of scope

No generic For Each node, no persistent analytical store, no binary image
analysis, no predictive forecasting, no unsupported pagination implementation
and no cross-system joins.
