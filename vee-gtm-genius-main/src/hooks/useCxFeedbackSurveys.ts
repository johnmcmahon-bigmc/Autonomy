/**
 * useCxFeedbackSurveys — deterministic mock list of CX-Feedback surveys.
 *
 * Backs the "Survey" dropdown on the System Update node when the CX-Feedback
 * channel is selected. Replace with a real CX-Feedback API call once the
 * connector's read secrets are wired through the gateway.
 */

export interface CxFeedbackSurvey {
  id: string;
  name: string;
  status: 'live' | 'draft' | 'paused';
  questionCount: number;
}

const MOCK_SURVEYS: CxFeedbackSurvey[] = [
  { id: 'srv_csat_post_call',      name: 'Post-Call CSAT',                 status: 'live',   questionCount: 3 },
  { id: 'srv_nps_quarterly',       name: 'Quarterly NPS',                  status: 'live',   questionCount: 2 },
  { id: 'srv_ces_ticket_resolved', name: 'CES — Ticket Resolved',          status: 'live',   questionCount: 4 },
  { id: 'srv_onboarding_30d',      name: 'Onboarding 30-day Check-in',     status: 'live',   questionCount: 6 },
  { id: 'srv_renewal_pulse',       name: 'Renewal Pulse',                  status: 'draft',  questionCount: 5 },
  { id: 'srv_repair_followup',     name: 'Repair Follow-up (Housing)',     status: 'live',   questionCount: 4 },
];

export function useCxFeedbackSurveys() {
  return {
    surveys: MOCK_SURVEYS,
    isLoading: false,
    error: null as Error | null,
  };
}
