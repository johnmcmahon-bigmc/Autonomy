import { describe, expect, it } from 'vitest';
import {
  MANDATORY_CORPUS_WARNING,
  Pseudonymiser,
  aggregateCosts,
  appointmentAttended,
  appointmentTrade,
  buildReportingCorpus,
  classifyAppointment,
  costLinesForAppointment,
  isNullDateSentinel,
  isReportingCorpusRequest,
  parseMriDate,
  redactFreeText,
  redactProperty,
  reportingIncludeFromRequest,
  reportingPeriodFromRequest,
  selectJobsForPeriod,
  type RawRecord,
} from '../../../supabase/functions/_shared/mri-reporting-corpus';

function job(overrides: RawRecord = {}): RawRecord {
  return {
    AccuServJobNo: 'J1000',
    AssetId: 'ASSET-1',
    Status: 'Open',
    Priority: 'Routine',
    JobDescription: 'Damp and mould in bathroom, contact Mr John Smith on 07700 900123 at SW1A 1AA',
    RecordedDateTime: '2026-07-20T09:00:00',
    CompletedDateTime: '1753-01-01T00:00:00',
    Appointments: [],
    ...overrides,
  };
}

describe('MRI date handling', () => {
  it('parses the mixed MRI date formats', () => {
    expect(parseMriDate('2020-06-29T10:00:00')).toBe('2020-06-29');
    expect(parseMriDate('2020/6/9 10:00')).toBe('2020-06-09');
    expect(parseMriDate('29/06/2020')).toBe('2020-06-29');
    expect(parseMriDate('')).toBeNull();
    expect(parseMriDate(null)).toBeNull();
  });

  it('treats 1753-01-01 as null', () => {
    expect(isNullDateSentinel('1753/01/01 00:00:00')).toBe(true);
    expect(isNullDateSentinel('1753-1-1')).toBe(true);
    expect(parseMriDate('1753-01-01T00:00:00')).toBeNull();
    expect(isNullDateSentinel('2026-01-01')).toBe(false);
  });
});

describe('appointment classification', () => {
  it('treats plain numbered visits as investigations', () => {
    expect(classifyAppointment({ ActionRequired: 'First Visit' })).toBe('investigation');
    expect(classifyAppointment({ ActionRequired: '2nd visit' })).toBe('investigation');
  });

  it('treats named actions as follow-on work', () => {
    expect(classifyAppointment({ ActionRequired: 'Renew extractor fan' })).toBe('follow_on_work');
  });

  it('marks missing actions as unclassified', () => {
    expect(classifyAppointment({})).toBe('unclassified');
  });

  it('derives trade from the appointment principal trade', () => {
    expect(appointmentTrade({ PrincipalTrade: 'Plumbing' })).toBe('Plumbing');
    expect(appointmentTrade({}, 'Electrical')).toBe('Electrical');
    expect(appointmentTrade({})).toBeNull();
  });

  it('detects attendance from arrival, result or status, ignoring the 1753 sentinel', () => {
    expect(appointmentAttended({ ArrivedDateTime: '1753-01-01T00:00:00' })).toBe(false);
    expect(appointmentAttended({ ArrivedDateTime: '2026-07-21T09:00:00' })).toBe(true);
    expect(appointmentAttended({ ResultSummary: 'Repaired' })).toBe(true);
    expect(appointmentAttended({ Status: 'Complete' })).toBe(true);
    expect(appointmentAttended({ Status: 'Open' })).toBe(false);
  });
});

describe('redaction and pseudonymisation', () => {
  it('removes names, phones, emails, postcodes and addresses from free text', () => {
    const output = redactFreeText('Call Mr John Smith on 07700 900123 or john@example.com, 12 Bramley Road, SW1A 1AA. Keysafe code 4821.');
    expect(output).not.toMatch(/John Smith/);
    expect(output).not.toMatch(/07700/);
    expect(output).not.toMatch(/example\.com/);
    expect(output).not.toMatch(/SW1A 1AA/);
    expect(output).not.toMatch(/Bramley Road/i);
    expect(output).not.toMatch(/4821|keysafe/i);
  });

  it('drops identifying property fields and keeps analytical attributes', () => {
    const property = redactProperty({
      AddressLine1: '12 Bramley Road',
      Postcode: 'SW1A 1AA',
      AccessDetails: 'Key safe 1234',
      TenantName: 'John Smith',
      PropertyType: 'Flat',
      Bedrooms: 2,
    });
    expect(property).toEqual({ PropertyType: 'Flat', Bedrooms: 2 });
  });

  it('issues stable pseudonyms per raw identifier', () => {
    const pseudonyms = new Pseudonymiser();
    expect(pseudonyms.pseudonym('job', 'J1000')).toBe('JOB-0001');
    expect(pseudonyms.pseudonym('job', 'J1001')).toBe('JOB-0002');
    expect(pseudonyms.pseudonym('job', 'J1000')).toBe('JOB-0001');
    expect(pseudonyms.pseudonym('property', 'ASSET-1')).toBe('PROPERTY-0001');
    expect(pseudonyms.pseudonym('job', '')).toBeNull();
  });
});

describe('cost aggregation', () => {
  it('reads nested appointment items and aggregates values', () => {
    const lines = costLinesForAppointment(
      {
        Items: [
          { Description: 'Labour', Quantity: 2, Rate: 30 },
          { Description: 'Extractor fan', LineTotal: '£45.50' },
        ],
      },
      { appointment_ref: 'APPT-0001', job_ref: 'JOB-0001' },
    );
    expect(lines).toHaveLength(2);
    expect(lines[0].line_total).toBe(60);
    expect(lines[1].line_total).toBe(45.5);
    expect(aggregateCosts(lines)).toEqual({
      cost_line_count: 2,
      total_value: 105.5,
      average_value_per_line: 52.75,
    });
  });

  it('returns no lines when appointments carry no items', () => {
    expect(costLinesForAppointment({}, { appointment_ref: null, job_ref: null })).toEqual([]);
  });
});

describe('period selection', () => {
  const jobs = [
    job({ AccuServJobNo: 'J1', RecordedDateTime: '2026-07-20T09:00:00' }),
    job({ AccuServJobNo: 'J2', RecordedDateTime: '2020-10-19T09:00:00' }),
    job({ AccuServJobNo: 'J3', RecordedDateTime: '2020-06-29T09:00:00' }),
  ];

  it('prefers the current period over the historic fallback', () => {
    const selection = selectJobsForPeriod(jobs, {
      from: '2026-07-01', to: '2026-07-31', allowHistoricalFallback: true, maximumJobs: 200,
    });
    expect(selection.dataset_mode).toBe('current_period');
    expect(selection.jobs_in_period).toBe(1);
    expect(selection.selected).toHaveLength(1);
  });

  it('uses a clearly labelled historic fallback when the period is empty', () => {
    const selection = selectJobsForPeriod(jobs, {
      from: '2025-01-01', to: '2025-01-31', allowHistoricalFallback: true, maximumJobs: 2,
    });
    expect(selection.dataset_mode).toBe('historic_fallback');
    expect(selection.jobs_in_period).toBe(0);
    expect(selection.selected).toHaveLength(2);
    expect(selection.warnings.join(' ')).toMatch(/HISTORIC FALLBACK/);
  });

  it('returns an empty dataset when the fallback is not allowed', () => {
    const selection = selectJobsForPeriod(jobs, {
      from: '2025-01-01', to: '2025-01-31', allowHistoricalFallback: false, maximumJobs: 200,
    });
    expect(selection.dataset_mode).toBe('empty');
    expect(selection.selected).toEqual([]);
  });

  it('caps selection at the requested maximum', () => {
    const selection = selectJobsForPeriod(jobs, {
      from: '2020-01-01', to: '2026-12-31', allowHistoricalFallback: false, maximumJobs: 1,
    });
    expect(selection.selected).toHaveLength(1);
    expect(selection.warnings.join(' ')).toMatch(/most recent jobs/);
    expect(selection.truncated).toBe(true);
  });
});

describe('corpus assembly', () => {
  const enriched = job({
    Appointments: [
      {
        JEK: 'A1', ActionRequired: 'First Visit', PrincipalTrade: 'Plumbing',
        ArrivedDateTime: '2026-07-21T09:00:00', ResultSummary: 'Damp confirmed for Mrs Jane Doe',
        Items: [{ Description: 'Labour', Quantity: 1, Rate: 40 }],
      },
      {
        JEK: 'A2', ActionRequired: 'Renew extractor fan', Status: 'Open',
        AppointmentDateTime: '2026-07-30T09:00:00',
      },
    ],
    CompletedDateTime: '2026-07-25T00:00:00',
  });

  function build(overrides: Partial<Parameters<typeof buildReportingCorpus>[0]> = {}) {
    const selection = selectJobsForPeriod([enriched], {
      from: '2026-07-01', to: '2026-07-31', allowHistoricalFallback: false, maximumJobs: 200,
    });
    return buildReportingCorpus({
      jobs: [enriched],
      jobDetails: { J1000: enriched },
      notes: {},
      noteErrors: {},
      properties: { 'ASSET-1': { PropertyType: 'Flat', Postcode: 'SW1A 1AA' } },
      propertyErrors: {},
      evidence: [
        { jobKey: 'J1000', appointmentKey: 'A1', documents: { Documents: [{ DocumentId: 'D1', DocumentType: 'photo' }] } },
        { jobKey: 'J1000', appointmentKey: 'A2', error: 'MRI Housing returned HTTP 400' },
      ],
      selection,
      include: ['appointments', 'costs', 'evidence', 'property_context', 'notes'],
      requestedAt: '2026-08-01T00:00:00.000Z',
      retrieval: { requests_attempted: 6, requests_failed: 1, duration_ms: 1200 },
      ...overrides,
    });
  }

  it('produces a redacted, pseudonymised, analysis-ready corpus', () => {
    const result = build();
    const [first] = result.corpus.jobs;
    expect(first.job_ref).toBe('JOB-0001');
    expect(first.property_ref).toBe('PROPERTY-0001');
    expect(first.trade).toBe('Plumbing');
    expect(first.days_to_completion).toBe(5);
    expect(first.investigation_count).toBe(1);
    expect(first.follow_on_work_count).toBe(1);
    expect(first.property_context).toEqual({ PropertyType: 'Flat' });
    expect(JSON.stringify(result)).not.toMatch(/J1000|ASSET-1|Jane Doe|SW1A 1AA|07700/);
    expect(result.mandatory_warning).toBe(MANDATORY_CORPUS_WARNING);
    expect(result.redacted).toBe(true);
    expect(result.server_side_filter_applied).toBe(false);
    expect(result.filter_applied_by_autonomy).toBe(true);
    expect(result.collection_completeness).toBe('unproven');
    expect(result.corpus_partial).toBe(true);
  });

  it('summarises volumes, costs and dataset mode deterministically', () => {
    const result = build();
    expect(result.summary.dataset_mode).toBe('current_period');
    expect(result.summary.jobs_selected).toBe(1);
    expect(result.summary.appointment_count).toBe(2);
    expect(result.summary.total_value).toBe(40);
    expect(result.summary.average_days_to_completion).toBe(5);
    expect(result.summary.evidence_document_count).toBe(1);
    expect(result.summary.evidence_unavailable_count).toBe(1);
    expect(result.field_completeness.find((entry) => entry.field === 'trade')?.completeness_percent).toBe(100);
  });

  it('stays partial-safe when evidence calls fail', () => {
    const result = build();
    expect(result.retrieval_quality.evidence_calls_failed).toBe(1);
    expect(result.retrieval_quality.partial).toBe(true);
    expect(result.data_quality_warnings.join(' ')).toMatch(/Evidence could not be retrieved/);
  });

  it('falls back to appointment narrative when formal notes are empty', () => {
    const result = build();
    expect(result.corpus.jobs[0].note_count).toBe(0);
    expect(result.corpus.jobs[0].narrative.join(' ')).toMatch(/Damp confirmed/);
    expect(result.data_quality_warnings.join(' ')).toMatch(/no formal job notes/);
  });
});

describe('deterministic compiler routing', () => {
  it('routes management reporting requests to the corpus operation', () => {
    expect(isReportingCorpusRequest('Build a redacted repairs risk reporting corpus for the last 30 days, including appointments, costs, evidence and property context')).toBe(true);
    expect(isReportingCorpusRequest('Give me a director level analysis-ready dataset of damp and mould repairs')).toBe(true);
  });

  it('leaves operational single-record requests on the job search', () => {
    expect(isReportingCorpusRequest('Find all open repairs for this property')).toBe(false);
    expect(isReportingCorpusRequest('Show the reporting corpus for this job number')).toBe(false);
    expect(isReportingCorpusRequest('')).toBe(false);
  });

  it('derives include options and reporting periods from the request', () => {
    expect(reportingIncludeFromRequest('costs, evidence and property context')).toEqual(
      expect.arrayContaining(['appointments', 'notes', 'costs', 'evidence', 'property_context']),
    );
    expect(reportingPeriodFromRequest('last 30 days', '2026-08-01')).toEqual({ from: '2026-07-03', to: '2026-08-01' });
    expect(reportingPeriodFromRequest('past 2 weeks', '2026-08-01')).toEqual({ from: '2026-07-19', to: '2026-08-01' });
    expect(reportingPeriodFromRequest('no period stated', '2026-08-01').from).toBe('2026-07-03');
  });
});
