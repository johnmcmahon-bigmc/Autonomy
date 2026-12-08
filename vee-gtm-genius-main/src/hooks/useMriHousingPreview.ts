import { useMutation } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';

export interface MriPreviewRow {
  job_number: string | number | null;
  status: string | null;
  priority: string | null;
  contract: string | null;
  asset_id: string | null;
  description: string | null;
  logged_at: string | null;
  target_at?: string | null;
  completed_at?: string | null;
  client?: string | null;
  location?: string | null;
  booked_by?: string | null;
  appointments?: number;
}

export interface MriAppointmentRow {
  event_no?: string | number | null;
  status?: string | null;
  trade?: string | null;
  operative?: string | null;
  action?: string | null;
  slot?: string | null;
  appointment_at?: string | null;
  notified_at?: string | null;
  [key: string]: unknown;
}

export interface MriPropertyRow {
  property_ref?: string | null;
  address?: string | null;
  postcode?: string | null;
  property_type?: string | null;
  tenant?: string | null;
  tenant_contact?: string | null;
  active?: boolean | null;
  contract?: string | null;
}

export interface MriPreviewResult {
  success: true;
  operation: string;
  endpoint: string;
  http_status: number;
  duration_ms: number;
  total: number;
  returned: number;
  truncated: boolean;
  server_side_date_filter?: boolean | null;
  rows: MriPreviewRow[];
  notes?: Array<Record<string, unknown>>;
  notes_status?: number | null;
  notes_available?: boolean;
  appointments?: MriAppointmentRow[];
  appointment_count?: number;
  items?: Array<Record<string, unknown>>;
  property?: MriPropertyRow | null;
  property_raw?: Record<string, unknown> | null;
  sample_raw: Record<string, unknown> | null;
}


export interface MriProbeResult {
  path: string;
  http_status: number | null;
  outcome: 'reachable' | 'unauthorised' | 'not_in_package' | 'method_not_allowed' | 'error';
  row_count?: number | null;
  sample_keys?: string[];
  duration_ms?: number;
  error?: string;
}

export interface MriDiscoveryResult {
  success: true;
  operation: 'discovery.probe';
  connection: { name: string; environment: string; base_url: string };
  probes: MriProbeResult[];
  probed_at: string;
}

export interface MriQueryRunResult {
  success: true;
  operation: 'query.run';
  entity: 'jobs' | 'properties';
  query: Record<string, unknown>;
  endpoint: string;
  attempts: Array<{ path: string; http_status: number }>;
  http_status: number;
  duration_ms: number;
  total: number;
  matched: number;
  returned: number;
  truncated: boolean;
  server_side_filtered: boolean;
  columns: string[];
  rows: Array<Record<string, unknown>>;
  sample_raw: Record<string, unknown> | null;
}

export interface MriAppointmentSearchResult {
  success: true;
  operation: 'appointments.search';
  endpoint: string;
  http_status: number;
  duration_ms: number;
  total: number;
  matched: number;
  returned: number;
  truncated: boolean;
  counts: Record<string, number>;
  future_count: number;
  latest_appointment_at: string | null;
  no_future_appointments: boolean;
  today: string;
  rows: Array<Record<string, unknown>>;
  sample_raw: Record<string, unknown> | null;
}

export type MriPreviewOperation =
  | 'jobs.list'
  | 'jobs.by_day'
  | 'repairs.get_job'
  | 'property.get'
  | 'discovery.probe'
  | 'query.run'
  | 'appointments.search';


async function readEdgeError(error: unknown, data: unknown) {
  const payload = data as { error?: string; detail?: string } | null;
  if (payload?.error) return new Error(payload.detail ? `${payload.error} ${payload.detail}` : payload.error);
  const response = (error as { context?: Response } | null)?.context;
  if (response?.clone) {
    try {
      const text = await response.clone().text();
      if (text) {
        try {
          const parsed = JSON.parse(text) as { error?: string; detail?: string };
          if (parsed.error) return new Error(parsed.detail ? `${parsed.error} ${parsed.detail}` : parsed.error);
        } catch {
          return new Error(text);
        }
      }
    } catch { /* fall through */ }
  }
  return new Error(error instanceof Error ? error.message : 'MRI Housing preview failed.');
}

export function useMriHousingPreview() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();

  return useMutation({
    mutationFn: async (input: { operation: MriPreviewOperation; inputs?: Record<string, unknown> }) => {
      if (!userId || !workspace?.organization_id) throw new Error('Organisation context is not available.');
      const { data, error } = await supabase.functions.invoke('mri-housing-preview', {
        body: {
          organization_id: workspace.organization_id,
          user_id: userId,
          operation: input.operation,
          inputs: input.inputs ?? {},
        },
      });
      if (error || (data as { error?: string } | null)?.error) throw await readEdgeError(error, data);
      return data as MriPreviewResult | MriDiscoveryResult | MriQueryRunResult | MriAppointmentSearchResult;
    },
  });
}
