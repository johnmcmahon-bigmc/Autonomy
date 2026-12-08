# MRI Housing live data corpus and analysis-readiness diagnostic

You asked me to run this rather than plan it. I can't execute it in plan mode — the run needs new code (a batch harness plus new read-only endpoint coverage) and writes artifact files, both of which are blocked here. Approve this and I'll run the whole diagnostic end to end in the next turn.

## Why new code is needed

The existing `mri-housing-preview` edge function only supports `discovery.probe`, `query.run`, `appointments.search`, `jobs.list`, `jobs.by_day`, `repairs.get_job` and `property.get`. It has no pagination probing, no `JOBNOTES`/appointment-`Documents` fan-out, no concurrency control, no checkpointing and no corpus assembly. So Phases 2, 6, 7, 9 and 11 cannot run against what exists today.

## What I will build and run

1. **`mri-housing-diagnostic` edge function** (new, read-only, GET only). Server-side, so credentials stay in the existing encrypted connection resolution and never reach the browser, logs or artifacts. Operations:
   - `probe.collection` — status, latency, paging headers, envelope shape (`Jobs`/`Items`/`Results`/lowercase), record count, unique IDs, min/max `RecordedDateTime`.
   - `probe.pagination` — metadata first, then controlled variants (`Page/PageSize`, `PageNumber/PageSize`, `offset/limit`, `skip/take`, `$skip/$top`), comparing counts, first/last IDs and overlap; stops on identical results.
   - `probe.date_filter` — `FromDate/ToDate` and `LoggedDateFrom/LoggedDateTo` vs unfiltered; classified `server_side_confirmed` / `partially_effective` / `ignored_by_mri` / `cannot_determine`.
   - `corpus.fetch` — batched `GET /JOBS/{no}`, `/JOBS/{no}/JOBNOTES`, `/JOBS/{no}/Appointments/{id}/Documents`, plus one `/PROPERTIES` pull; concurrency 5/5/3, 25s timeout, 3 retries with exponential backoff, auto step-down on 429/5xx/timeout, checkpoint every 25 jobs, resumable via cursor. No POST anywhere in the function.
2. **Local runner** that drives the function, assembles the corpus, redacts and writes artifacts.

## Date range and fallback

Primary window computed at execution time: rolling 30 days ending now, Europe/London, reported as exact ISO timestamps. Local authoritative filter on parsed `RecordedDateTime` (supporting `YYYY-MM-DDTHH:mm:ss`, `YYYY/MM/DD HH:mm`, `YYYY-MM-DD`; unparseable values counted separately) regardless of what the server filter does.

If the primary window yields fewer than 25 jobs, I report that honestly and add a clearly separated `fallback_validation_period` (latest 30-day window, or the 100 most recent jobs). Prior probing of this tenant returned only 10 jobs dated 2020–2024, so a fallback is likely — historic data will never be presented as current performance.

## Redaction

Two corpora. Raw stays in the ephemeral sandbox (`/tmp`), never committed, never in chat. The analytical corpus strips or tokenises resident names, phone numbers, emails, full addresses, access codes and instructions, operative names, vulnerability text and identifiable free text, using stable pseudonyms (`JOB-0001`, `PROPERTY-0001`, `OPERATIVE-0001`, `RESIDENT-0001`) consistent across every file. Only the redacted corpus goes near a model.

## Derived signals and insight testing

Deterministic per-job signals as specified (age, target breach, visit counts, attendance, unallocated, future appointment, repeat visit, no-next-action, completion-without-result, completion-without-evidence, completeness score), with the 1753 sentinel treated as null and "open" never described as "bookable" without a proven availability endpoint. All 21 Director-level insights classified SUPPORTED / PARTIALLY SUPPORTED / NOT SUPPORTED with field coverage evidence.

## Connector parity (Phase 10)

Run `repairs.search_jobs`, `search_appointments`, `get_job`, `get_notes`, `get_evidence`, `get_complete_context` against the same jobs and diff field counts, lost fields, date handling, appointment/note/evidence counts, error handling and latency. Production mappers are not changed during the test — gaps are recorded, then listed as P0/P1/P2 fixes.

## Artifacts

Written to `/mnt/documents/mri-diagnostic/` (redacted only): `02_mri_redacted_analysis_corpus.jsonl`, `03_jobs.csv`, `04_appointments.csv`, `05_notes_redacted.csv`, `06_evidence_manifest.csv`, `07_cost_items.csv`, `08_retrieval_errors.csv`, `09_field_completeness.csv`, `10_capability_assessment.csv`, `11_mri_live_test_report.md`, `12_data_dictionary.md`. `01_mri_raw_jobs.jsonl` stays in `/tmp` only, with its location and non-persistence stated.

## Report

Delivered in your nine required sections, ending with a Yes / Yes-with-bounded-improvements / No verdict that separates proven data from declared connector capability, and states plainly any truncation, fallback, unproven completeness or unsupported endpoint.

## Guardrails

Read-only throughout: no `POST /JOBS`, no `POST /JOBNOTES`, no bookings, notes, uploads or record changes. No credentials in output. No raw customer data in the repository.
