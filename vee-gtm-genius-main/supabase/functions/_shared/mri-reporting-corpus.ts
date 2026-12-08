// ─────────────────────────────────────────────────────────────────────────
// MRI Housing reporting corpus — pure helpers.
//
// This module contains no I/O and no Deno APIs so that it can be unit
// tested directly and reused by the MRI edge functions.
//
// Live behaviour of the connected AccuServ tenant that these helpers encode:
//   * MRI ignores collection filters and pagination on /JOBS, so date
//     filtering is authoritative locally.
//   * Dates arrive in mixed formats (ISO, ISO with time, dd/mm/yyyy,
//     yyyy/mm/dd) and 1753-01-01 is the null sentinel.
//   * Trade is frequently absent on the job and derives from the
//     appointment PrincipalTrade.
//   * Formal /JOBNOTES can be empty while the narrative sits in the
//     appointment ProblemDetail / ResultSummary fields.
//   * Appointment document calls can return HTTP 400; evidence retrieval
//     must be partial-safe.
//   * Costs are nested inside appointment Items.
// ─────────────────────────────────────────────────────────────────────────

export type RawRecord = Record<string, unknown>;

export const REPORTING_CORPUS_OPERATION = 'repairs.build_reporting_corpus';
export const MAXIMUM_REPORTING_JOBS = 200;

export const MANDATORY_CORPUS_WARNING =
  'This corpus is redacted and analysis-only. It is derived from a live read-only MRI Housing extract, is not a system of record, and must not be used for individual resident decisions or re-identification.';

/** MRI writes 1753-01-01 as its null date sentinel. */
export function isNullDateSentinel(value: unknown): boolean {
  const text = String(value ?? '').trim();
  if (!text) return true;
  return /^1753[/-]0?1[/-]0?1/.test(text);
}

/**
 * Normalise the mixed MRI date formats to `YYYY-MM-DD`.
 * Returns null for empty values and for the 1753 null sentinel.
 */
export function parseMriDate(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (isNullDateSentinel(text)) return null;

  const iso = text.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;

  const uk = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (uk) return `${uk[3]}-${uk[2].padStart(2, '0')}-${uk[1].padStart(2, '0')}`;

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    const day = parsed.toISOString().slice(0, 10);
    return isNullDateSentinel(day) ? null : day;
  }
  return null;
}

export function isWithinPeriod(value: unknown, from: string, to: string): boolean {
  const day = parseMriDate(value);
  if (!day) return false;
  return day >= from.slice(0, 10) && day <= to.slice(0, 10);
}

export function daysBetween(from: string | null, to: string | null): number | null {
  if (!from || !to) return null;
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.round((end - start) / 86_400_000);
}

// ── Identifiers ─────────────────────────────────────────────────────────

export function rawJobNumber(job: RawRecord): string {
  return String(job.AccuServJobNo ?? job.JobNo ?? job.JobNumber ?? job.id ?? '').trim();
}

export function rawAssetId(job: RawRecord): string {
  return String(job.AssetId ?? job.AssetID ?? job.PropertyId ?? '').trim();
}

export function rawAppointmentId(appointment: RawRecord): string {
  return String(appointment.JEK ?? appointment.AppointmentId ?? appointment.EventNo ?? appointment.id ?? '').trim();
}

export function appointmentsOf(job: RawRecord): RawRecord[] {
  const value = job.Appointments ?? job.appointments;
  return Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') as RawRecord[] : [];
}

// ── Pseudonymisation and redaction ──────────────────────────────────────

const PSEUDONYM_PREFIXES = {
  job: 'JOB',
  property: 'PROPERTY',
  appointment: 'APPT',
  person: 'PERSON',
  document: 'DOC',
} as const;

export type PseudonymKind = keyof typeof PSEUDONYM_PREFIXES;

/** Stable, in-memory-only pseudonyms. No raw identifier ever leaves the function. */
export class Pseudonymiser {
  private readonly maps = new Map<PseudonymKind, Map<string, string>>();

  pseudonym(kind: PseudonymKind, rawValue: unknown): string | null {
    const raw = String(rawValue ?? '').trim();
    if (!raw) return null;
    let map = this.maps.get(kind);
    if (!map) {
      map = new Map<string, string>();
      this.maps.set(kind, map);
    }
    const existing = map.get(raw);
    if (existing) return existing;
    const next = `${PSEUDONYM_PREFIXES[kind]}-${String(map.size + 1).padStart(4, '0')}`;
    map.set(raw, next);
    return next;
  }

  size(kind: PseudonymKind): number {
    return this.maps.get(kind)?.size ?? 0;
  }
}

const UK_POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/gi;
const EMAIL = /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g;
const PHONE = /\b(?:\+?44\s?|0)(?:\d\s?){9,12}\b/g;
const HOUSE_NUMBER = /\b\d{1,4}[a-z]?\s+(?:[A-Z][a-z]+\s){0,3}(?:road|rd|street|st|avenue|ave|close|court|drive|lane|way|gardens|grove|place|terrace|walk|crescent|house|flat)\b/gi;
const TITLED_NAME = /\b(?:mr|mrs|miss|ms|dr|sir|madam)\.?\s+[A-Z][a-zA-Z'-]+(?:\s+[A-Z][a-zA-Z'-]+)?/gi;
const ACCESS_DETAIL = /\b(?:key\s?-?safe|keysafe|access\s?code|door\s?code|entry\s?code|gate\s?code|lock\s?box|pin(?:\s?code)?|code)\b[^.;\n]{0,40}/gi;

/** Remove direct and obvious indirect identifiers from free text. */
export function redactFreeText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text
    .replace(ACCESS_DETAIL, '[ACCESS DETAIL REDACTED]')
    .replace(EMAIL, '[EMAIL REDACTED]')
    .replace(UK_POSTCODE, '[POSTCODE REDACTED]')
    .replace(PHONE, '[PHONE REDACTED]')
    .replace(HOUSE_NUMBER, '[ADDRESS REDACTED]')
    .replace(TITLED_NAME, '[NAME REDACTED]')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const FORBIDDEN_PROPERTY_KEYS = [
  'accessdetails', 'access_details', 'address', 'addressline', 'postcode', 'postalcode',
  'name', 'contact', 'telephone', 'phone', 'mobile', 'email', 'tenant', 'resident', 'occupier',
];

/** Keep only non-identifying property attributes. */
export function redactProperty(property: RawRecord | null | undefined): RawRecord | null {
  if (!property || typeof property !== 'object') return null;
  const safe: RawRecord = {};
  for (const [key, value] of Object.entries(property)) {
    const lower = key.toLowerCase();
    if (FORBIDDEN_PROPERTY_KEYS.some((needle) => lower.includes(needle))) continue;
    if (value === null || value === undefined || value === '') continue;
    if (typeof value === 'object') continue;
    safe[key] = typeof value === 'string' ? redactFreeText(value) : value;
  }
  return safe;
}

// ── Appointments ────────────────────────────────────────────────────────

export type AppointmentClassification = 'investigation' | 'follow_on_work' | 'unclassified';

/** Plain numbered visits are investigations; every other named action is follow-on work. */
export function classifyAppointment(appointment: RawRecord): AppointmentClassification {
  const action = String(appointment.ActionRequired ?? appointment.Action ?? '').trim();
  if (!action) return 'unclassified';
  return /^(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th)?)\s+visit$/i.test(action)
    ? 'investigation'
    : 'follow_on_work';
}

export function appointmentTrade(appointment: RawRecord, jobTrade?: unknown): string | null {
  const trade = appointment.PrincipalTrade ?? appointment.PrincipleTrade ?? appointment.Trade ?? jobTrade;
  const text = String(trade ?? '').trim();
  return text || null;
}

export function appointmentAttended(appointment: RawRecord): boolean {
  const arrived = appointment.ArrivedDateTime ?? appointment.Arrived;
  const status = String(appointment.Status ?? appointment.AppointmentStatus ?? '').trim().toLowerCase();
  const result = String(appointment.ResultSummary ?? appointment.Result ?? '').trim();
  if (result) return true;
  if (arrived !== undefined && arrived !== null && String(arrived).trim() && !isNullDateSentinel(arrived)) return true;
  return status === 'complete' || status === 'completed';
}

// ── Costs ───────────────────────────────────────────────────────────────

export interface CostLine {
  appointment_ref: string | null;
  job_ref: string | null;
  description: string | null;
  quantity: number;
  unit_value: number;
  line_total: number;
}

const QUANTITY_KEYS = ['Quantity', 'Qty', 'Units', 'NoOfUnits'];
const VALUE_KEYS = ['LineTotal', 'TotalValue', 'Total', 'NetValue', 'Value', 'Cost', 'Amount', 'Price', 'Rate'];

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(String(value).replace(/[£,\s]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function firstNumeric(record: RawRecord, keys: string[]): number | null {
  for (const key of keys) {
    const value = numeric(record[key]);
    if (value !== null) return value;
  }
  return null;
}

/** Costs are nested in appointment `Items`. */
export function costLinesForAppointment(
  appointment: RawRecord,
  refs: { appointment_ref: string | null; job_ref: string | null },
): CostLine[] {
  const items = appointment.Items ?? appointment.items ?? appointment.CostItems;
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && typeof item === 'object')
    .map((raw) => {
      const item = raw as RawRecord;
      const quantity = firstNumeric(item, QUANTITY_KEYS) ?? 1;
      const explicitTotal = numeric(item.LineTotal ?? item.TotalValue ?? item.Total);
      const unit = firstNumeric(item, VALUE_KEYS) ?? 0;
      return {
        appointment_ref: refs.appointment_ref,
        job_ref: refs.job_ref,
        description: redactFreeText(item.Description ?? item.ItemDescription ?? item.SORCode ?? item.Code),
        quantity,
        unit_value: unit,
        line_total: Number(((explicitTotal ?? unit * quantity)).toFixed(2)),
      };
    });
}

export function aggregateCosts(lines: CostLine[]) {
  const total = lines.reduce((sum, line) => sum + (Number.isFinite(line.line_total) ? line.line_total : 0), 0);
  return {
    cost_line_count: lines.length,
    total_value: Number(total.toFixed(2)),
    average_value_per_line: lines.length ? Number((total / lines.length).toFixed(2)) : 0,
  };
}

// ── Period selection and dataset mode ───────────────────────────────────

export type DatasetMode = 'current_period' | 'historic_fallback' | 'empty';

export interface PeriodSelection {
  dataset_mode: DatasetMode;
  requested_period: { from: string; to: string };
  effective_period: { from: string; to: string } | null;
  jobs_in_period: number;
  selected: RawRecord[];
  truncated: boolean;
  warnings: string[];
}

export function jobLoggedAt(job: RawRecord): string | null {
  return parseMriDate(
    job.RecordedDateTime ?? job.LoggedDate ?? job.ReportedDate ?? job.CreatedDate ?? job.LoggedDateTime,
  );
}

/**
 * Authoritative local date filtering. The current period always takes
 * precedence; the historic fallback is only used when the current period is
 * empty and the caller explicitly allowed it, and it is clearly labelled.
 */
export function selectJobsForPeriod(
  jobs: RawRecord[],
  options: { from: string; to: string; allowHistoricalFallback: boolean; maximumJobs: number },
): PeriodSelection {
  const from = options.from.slice(0, 10);
  const to = options.to.slice(0, 10);
  const cap = Math.max(1, Math.min(Math.trunc(options.maximumJobs) || 1, MAXIMUM_REPORTING_JOBS));
  const warnings: string[] = [];

  const inPeriod = jobs.filter((job) => {
    const logged = jobLoggedAt(job);
    return Boolean(logged) && logged! >= from && logged! <= to;
  });

  if (inPeriod.length) {
    const sorted = [...inPeriod].sort((a, b) => String(jobLoggedAt(b)).localeCompare(String(jobLoggedAt(a))));
    if (sorted.length > cap) warnings.push(`Only the ${cap} most recent jobs in the period were enriched.`);
    return {
      dataset_mode: 'current_period',
      requested_period: { from, to },
      effective_period: { from, to },
      jobs_in_period: inPeriod.length,
      selected: sorted.slice(0, cap),
      truncated: sorted.length > cap,
      warnings,
    };
  }

  if (!options.allowHistoricalFallback) {
    warnings.push('No repair jobs were logged in the requested period and the historic fallback was not allowed.');
    return {
      dataset_mode: 'empty',
      requested_period: { from, to },
      effective_period: null,
      jobs_in_period: 0,
      selected: [],
      truncated: false,
      warnings,
    };
  }

  const dated = jobs
    .map((job) => ({ job, logged: jobLoggedAt(job) }))
    .filter((entry): entry is { job: RawRecord; logged: string } => Boolean(entry.logged))
    .sort((a, b) => b.logged.localeCompare(a.logged));

  if (!dated.length) {
    warnings.push('MRI returned no jobs with a usable logged date.');
    return {
      dataset_mode: 'empty',
      requested_period: { from, to },
      effective_period: null,
      jobs_in_period: 0,
      selected: [],
      truncated: false,
      warnings,
    };
  }

  const selected = dated.slice(0, cap);
  const oldest = selected[selected.length - 1].logged;
  const newest = selected[0].logged;
  warnings.push(
    `HISTORIC FALLBACK: no jobs were logged between ${from} and ${to}, so the corpus uses the most recent available jobs (${oldest} to ${newest}). Do not present these figures as current performance.`,
  );
  return {
    dataset_mode: 'historic_fallback',
    requested_period: { from, to },
    effective_period: { from: oldest, to: newest },
    jobs_in_period: 0,
    selected: selected.map((entry) => entry.job),
    truncated: dated.length > cap,
    warnings,
  };
}

// ── Corpus assembly ─────────────────────────────────────────────────────

export interface EvidenceOutcome {
  jobKey: string;
  appointmentKey: string;
  documents?: unknown;
  error?: string;
}

export interface CorpusBuildInput {
  jobs: RawRecord[];
  jobDetails: Record<string, RawRecord | null>;
  notes: Record<string, unknown>;
  noteErrors: Record<string, string>;
  properties: Record<string, RawRecord | null>;
  propertyErrors: Record<string, string>;
  evidence: EvidenceOutcome[];
  selection: PeriodSelection;
  include: string[];
  requestedAt: string;
  retrieval: { requests_attempted: number; requests_failed: number; duration_ms: number };
}

export interface CorpusJob {
  job_ref: string | null;
  property_ref: string | null;
  status: string | null;
  priority: string | null;
  contract: string | null;
  category: string | null;
  trade: string | null;
  description: string | null;
  logged_on: string | null;
  target_on: string | null;
  completed_on: string | null;
  age_days: number | null;
  days_to_completion: number | null;
  is_open: boolean;
  appointment_count: number;
  investigation_count: number;
  follow_on_work_count: number;
  attended_appointment_count: number;
  repeat_visit: boolean;
  note_count: number;
  narrative: string[];
  evidence_count: number;
  cost_total: number;
  property_context: RawRecord | null;
}

function noteTexts(value: unknown): string[] {
  if (!value) return [];
  const rows = Array.isArray(value) ? value : [value];
  return rows
    .map((row) => {
      if (typeof row === 'string') return redactFreeText(row);
      if (row && typeof row === 'object') {
        const record = row as RawRecord;
        return redactFreeText(record.Text ?? record.Note ?? record.NoteText ?? record.Description ?? '');
      }
      return null;
    })
    .filter((text): text is string => Boolean(text));
}

function documentRows(value: unknown): RawRecord[] {
  if (Array.isArray(value)) return value.filter((item) => item && typeof item === 'object') as RawRecord[];
  if (!value || typeof value !== 'object') return [];
  const record = value as RawRecord;
  for (const key of ['Documents', 'documents', 'Items', 'items', 'Results', 'results']) {
    const candidate = record[key];
    if (Array.isArray(candidate)) return candidate.filter((item) => item && typeof item === 'object') as RawRecord[];
  }
  return [record];
}

export function buildReportingCorpus(input: CorpusBuildInput) {
  const pseudonyms = new Pseudonymiser();
  const today = input.requestedAt.slice(0, 10);
  const include = new Set(input.include);

  const jobs: CorpusJob[] = [];
  const appointments: Array<Record<string, unknown>> = [];
  const costLines: CostLine[] = [];
  const evidenceManifest: Array<Record<string, unknown>> = [];
  const warnings: string[] = [...input.selection.warnings];

  const evidenceByAppointment = new Map<string, EvidenceOutcome>();
  for (const outcome of input.evidence) {
    evidenceByAppointment.set(`${outcome.jobKey}::${outcome.appointmentKey}`, outcome);
  }

  let evidenceAttempted = 0;
  let evidenceFailed = 0;
  let notesEmpty = 0;
  let tradeFromAppointment = 0;
  let missingLoggedDate = 0;

  for (const raw of input.selection.selected) {
    const rawKey = rawJobNumber(raw);
    const detail = input.jobDetails[rawKey] ?? null;
    const job: RawRecord = { ...raw, ...(detail ?? {}) };
    const jobRef = pseudonyms.pseudonym('job', rawKey);
    const assetId = rawAssetId(job);
    const propertyRef = pseudonyms.pseudonym('property', assetId);

    const loggedOn = jobLoggedAt(job);
    if (!loggedOn) missingLoggedDate += 1;
    const completedOn = parseMriDate(job.CompletedDateTime ?? job.CompletedDate);
    const targetOn = parseMriDate(job.TargetDateTime ?? job.TargetDate);
    const status = String(job.Status ?? job.JobStatus ?? '').trim() || null;
    const isOpen = !completedOn && !/^(complete|completed|cancelled|closed)$/i.test(status ?? '');

    const rawAppointments = appointmentsOf(job);
    let investigation = 0;
    let followOn = 0;
    let attended = 0;
    const narrative: string[] = [];
    let jobCostTotal = 0;
    let jobEvidenceCount = 0;
    let jobTrade = String(job.PrincipleTrade ?? job.PrincipalTrade ?? job.Trade ?? '').trim() || null;

    for (const rawAppointment of rawAppointments) {
      const appointmentKey = rawAppointmentId(rawAppointment);
      const appointmentRef = pseudonyms.pseudonym('appointment', `${rawKey}:${appointmentKey}`);
      const classification = classifyAppointment(rawAppointment);
      if (classification === 'investigation') investigation += 1;
      if (classification === 'follow_on_work') followOn += 1;
      const didAttend = appointmentAttended(rawAppointment);
      if (didAttend) attended += 1;

      const trade = appointmentTrade(rawAppointment);
      if (!jobTrade && trade) {
        jobTrade = trade;
        tradeFromAppointment += 1;
      }

      const problem = redactFreeText(rawAppointment.ProblemDetail ?? rawAppointment.Description);
      const result = redactFreeText(rawAppointment.ResultSummary ?? rawAppointment.Result);
      if (problem) narrative.push(problem);
      if (result) narrative.push(result);

      const lines = include.has('costs')
        ? costLinesForAppointment(rawAppointment, { appointment_ref: appointmentRef, job_ref: jobRef })
        : [];
      const appointmentCost = lines.reduce((sum, line) => sum + line.line_total, 0);
      jobCostTotal += appointmentCost;
      costLines.push(...lines);

      const outcome = appointmentKey ? evidenceByAppointment.get(`${rawKey}::${appointmentKey}`) : undefined;
      if (outcome) {
        evidenceAttempted += 1;
        if (outcome.error) {
          evidenceFailed += 1;
          evidenceManifest.push({
            job_ref: jobRef,
            appointment_ref: appointmentRef,
            status: 'unavailable',
            reason: outcome.error.slice(0, 200),
          });
        } else {
          const documents = documentRows(outcome.documents);
          jobEvidenceCount += documents.length;
          for (const document of documents) {
            const record = (document && typeof document === 'object' ? document : {}) as RawRecord;
            evidenceManifest.push({
              job_ref: jobRef,
              appointment_ref: appointmentRef,
              document_ref: pseudonyms.pseudonym('document', `${rawKey}:${appointmentKey}:${String(record.DocumentId ?? record.Id ?? record.FileName ?? evidenceManifest.length)}`),
              status: 'available',
              document_type: redactFreeText(record.DocumentType ?? record.Type ?? record.Extension ?? 'unknown'),
              recorded_on: parseMriDate(record.CreatedDateTime ?? record.CreatedDate ?? record.DateAdded),
            });
          }
        }
      }

      if (include.has('appointments')) {
        appointments.push({
          job_ref: jobRef,
          appointment_ref: appointmentRef,
          property_ref: propertyRef,
          status: String(rawAppointment.Status ?? rawAppointment.AppointmentStatus ?? '').trim() || null,
          appointment_on: parseMriDate(rawAppointment.AppointmentDateTime ?? rawAppointment.AppointmentDate ?? rawAppointment.ScheduledStart),
          arrived_on: parseMriDate(rawAppointment.ArrivedDateTime),
          action_required: redactFreeText(rawAppointment.ActionRequired ?? rawAppointment.Action),
          classification,
          trade,
          attended: didAttend,
          problem_detail: problem,
          result_summary: result,
          cost_total: Number(appointmentCost.toFixed(2)),
        });
      }
    }

    const notes = noteTexts(input.notes[rawKey]);
    if (!notes.length) notesEmpty += 1;

    jobs.push({
      job_ref: jobRef,
      property_ref: propertyRef,
      status,
      priority: String(job.Priority ?? '').trim() || null,
      contract: String(job.ExternalContract ?? job.Contract ?? '').trim() || null,
      category: String(job.JobCategory ?? job.Category ?? '').trim() || null,
      trade: jobTrade,
      description: redactFreeText(job.JobDescription ?? job.Description),
      logged_on: loggedOn,
      target_on: targetOn,
      completed_on: completedOn,
      age_days: loggedOn ? daysBetween(loggedOn, completedOn ?? today) : null,
      days_to_completion: loggedOn && completedOn ? daysBetween(loggedOn, completedOn) : null,
      is_open: isOpen,
      appointment_count: rawAppointments.length,
      investigation_count: investigation,
      follow_on_work_count: followOn,
      attended_appointment_count: attended,
      repeat_visit: attended > 1,
      note_count: notes.length,
      narrative: notes.length ? notes : narrative,
      evidence_count: jobEvidenceCount,
      cost_total: Number(jobCostTotal.toFixed(2)),
      property_context: include.has('property_context') ? redactProperty(input.properties[assetId]) : null,
    });
  }

  // ── Data-quality warnings ────────────────────────────────────────────
  if (notesEmpty) {
    warnings.push(`${notesEmpty} of ${jobs.length} jobs had no formal job notes. Narrative was taken from appointment problem and result fields.`);
  }
  if (tradeFromAppointment) {
    warnings.push(`${tradeFromAppointment} jobs had no trade recorded on the job; trade was derived from the appointment principal trade.`);
  }
  if (missingLoggedDate) {
    warnings.push(`${missingLoggedDate} jobs had no usable logged date (empty or 1753 sentinel) and cannot be aged.`);
  }
  if (evidenceFailed) {
    warnings.push(`Evidence could not be retrieved for ${evidenceFailed} of ${evidenceAttempted} appointments. The corpus is partial for evidence.`);
  }
  for (const [assetId, message] of Object.entries(input.propertyErrors)) {
    warnings.push(`Property context was unavailable for ${pseudonyms.pseudonym('property', assetId)}: ${message.slice(0, 120)}`);
  }
  for (const message of Object.values(input.noteErrors)) {
    warnings.push(`Job notes were unavailable for one job: ${message.slice(0, 120)}`);
  }

  const corpusPartial = input.selection.truncated || input.retrieval.requests_failed > 0 || evidenceFailed > 0;

  const costs = aggregateCosts(costLines);
  const openJobs = jobs.filter((job) => job.is_open);
  const completed = jobs.filter((job) => job.days_to_completion !== null);
  const byTrade: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  for (const job of jobs) {
    const trade = job.trade ?? 'Unrecorded';
    byTrade[trade] = (byTrade[trade] ?? 0) + 1;
    const status = job.status ?? 'Unrecorded';
    byStatus[status] = (byStatus[status] ?? 0) + 1;
  }

  const summary = {
    dataset_mode: input.selection.dataset_mode,
    requested_period: input.selection.requested_period,
    effective_period: input.selection.effective_period,
    jobs_returned_by_mri: input.jobs.length,
    jobs_in_period: input.selection.jobs_in_period,
    jobs_selected: jobs.length,
    jobs_enriched: jobs.length,
    open_jobs: openJobs.length,
    completed_jobs: completed.length,
    average_days_to_completion: completed.length
      ? Number((completed.reduce((sum, job) => sum + (job.days_to_completion ?? 0), 0) / completed.length).toFixed(1))
      : null,
    repeat_visit_jobs: jobs.filter((job) => job.repeat_visit).length,
    appointment_count: appointments.length,
    investigation_count: jobs.reduce((sum, job) => sum + job.investigation_count, 0),
    follow_on_work_count: jobs.reduce((sum, job) => sum + job.follow_on_work_count, 0),
    evidence_document_count: evidenceManifest.filter((item) => item.status === 'available').length,
    evidence_unavailable_count: evidenceManifest.filter((item) => item.status === 'unavailable').length,
    jobs_by_trade: byTrade,
    jobs_by_status: byStatus,
    ...costs,
  };

  const attempted = Math.max(input.retrieval.requests_attempted, 1);
  const retrieval_quality = {
    requests_attempted: input.retrieval.requests_attempted,
    requests_failed: input.retrieval.requests_failed,
    success_rate: Number((((attempted - input.retrieval.requests_failed) / attempted) * 100).toFixed(1)),
    duration_ms: input.retrieval.duration_ms,
    evidence_calls_attempted: evidenceAttempted,
    evidence_calls_failed: evidenceFailed,
    partial: corpusPartial,
  };

  return {
    dataset_mode: input.selection.dataset_mode,
    mandatory_warning: MANDATORY_CORPUS_WARNING,
    redacted: true,
    server_side_filter_applied: false,
    filter_applied_by_autonomy: true,
    collection_completeness: 'unproven' as const,
    corpus_partial: corpusPartial,
    generated_at: input.requestedAt,
    corpus: {
      jobs,
      appointments,
      cost_lines: costLines,
      evidence_manifest: evidenceManifest,
    },
    summary,
    retrieval_quality,
    field_completeness: fieldCompleteness(jobs),
    data_quality_warnings: warnings,
  };
}

export function fieldCompleteness(jobs: CorpusJob[]) {
  const fields: Array<keyof CorpusJob> = [
    'status', 'priority', 'contract', 'category', 'trade', 'description',
    'logged_on', 'target_on', 'completed_on', 'property_ref',
  ];
  const total = jobs.length;
  return fields.map((field) => {
    const populated = jobs.filter((job) => {
      const value = job[field];
      return value !== null && value !== undefined && value !== '';
    }).length;
    return {
      field: String(field),
      populated,
      total,
      completeness_percent: total ? Number(((populated / total) * 100).toFixed(1)) : 0,
    };
  });
}

// ── Deterministic compiler routing ──────────────────────────────────────

const REPORTING_SIGNALS = /\b(corpus|reporting|report pack|management report|director|board|portfolio|analysis[- ]ready|analytical|dataset|data set|risk profile|risk reporting|trend|performance overview|aggregate)\b/i;
const REDACTION_SIGNALS = /\b(redact|redacted|pseudonymis|pseudonymiz|anonymis|anonymiz|de-identif)\b/i;
const SINGLE_RECORD_SIGNALS = /\b(this job|this repair|job number|specific job|for job\b|jek\b|this resident|this tenancy|this appointment)\b/i;

/**
 * Management-reporting requests must route to the reporting corpus rather
 * than the single-purpose job search. Deterministic, no AI involved.
 */
export function isReportingCorpusRequest(request: string): boolean {
  const text = String(request ?? '');
  if (!text.trim()) return false;
  if (SINGLE_RECORD_SIGNALS.test(text)) return false;
  if (REDACTION_SIGNALS.test(text) && /\b(repair|job|damp|mould|corpus|dataset)\b/i.test(text)) return true;
  if (!REPORTING_SIGNALS.test(text)) return false;
  return /\b(repair|job|works|damp|mould|maintenance)\b/i.test(text);
}

export const REPORTING_INCLUDE_OPTIONS = ['appointments', 'costs', 'evidence', 'property_context', 'notes'] as const;

/** Derive the corpus include list from the plain-English request. */
export function reportingIncludeFromRequest(request: string): string[] {
  const text = String(request ?? '').toLowerCase();
  const include = new Set<string>(['appointments', 'notes']);
  if (/cost|spend|value|financial|£/.test(text)) include.add('costs');
  if (/evidence|photo|document|image/.test(text)) include.add('evidence');
  if (/property|asset|stock|archetype|component/.test(text)) include.add('property_context');
  return Array.from(include);
}

/** Resolve a reporting window such as "the last 30 days" from the request. */
export function reportingPeriodFromRequest(request: string, today: string): { from: string; to: string } {
  const text = String(request ?? '').toLowerCase();
  const match = text.match(/(?:last|previous|past)\s+(\d{1,3})\s+(day|week|month|year)s?/);
  let days = 30;
  if (match) {
    const amount = Number(match[1]);
    const unit = match[2];
    days = unit === 'day' ? amount : unit === 'week' ? amount * 7 : unit === 'month' ? amount * 30 : amount * 365;
  }
  const to = today.slice(0, 10);
  const from = new Date(Date.parse(`${to}T00:00:00Z`) - (Math.max(1, days) - 1) * 86_400_000).toISOString().slice(0, 10);
  return { from, to };
}
