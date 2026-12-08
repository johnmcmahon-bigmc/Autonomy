import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';

export interface ResidentJourneyPerformancePoint {
  date: string;
  starts: number;
  completions: number;
  completionRate: number | null;
  clarificationRate: number | null;
  procedureStartSuccess: number | null;
  medianCompletionSeconds: number | null;
}

export interface ResidentJourneyPerformance {
  windowDays: number;
  windowStart: string;
  windowEnd: string;
  sample: {
    starts: number;
    completions: number;
    clarificationJourneys: number;
    procedureInvocations: number;
    procedureSuccesses: number;
    procedureFailures: number;
    interactions: number;
    factsResolved: number;
    modelFactsResolved: number;
  };
  metrics: {
    completionRate: number | null;
    medianCompletionSeconds: number | null;
    clarificationRate: number | null;
    procedureStartSuccess: number | null;
    interactionsPerCompletion: number | null;
    modelResolvedFactShare: number | null;
  };
  series: ResidentJourneyPerformancePoint[];
}

function number(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function nullableNumber(value: unknown) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}

function normalisePerformance(value: unknown): ResidentJourneyPerformance {
  const source = object(value);
  const sample = object(source.sample);
  const metrics = object(source.metrics);
  const series = Array.isArray(source.series) ? source.series.map((entry) => object(entry)) : [];
  return {
    windowDays: number(source.windowDays, 30),
    windowStart: String(source.windowStart ?? ''),
    windowEnd: String(source.windowEnd ?? ''),
    sample: {
      starts: number(sample.starts),
      completions: number(sample.completions),
      clarificationJourneys: number(sample.clarificationJourneys),
      procedureInvocations: number(sample.procedureInvocations),
      procedureSuccesses: number(sample.procedureSuccesses),
      procedureFailures: number(sample.procedureFailures),
      interactions: number(sample.interactions),
      factsResolved: number(sample.factsResolved),
      modelFactsResolved: number(sample.modelFactsResolved),
    },
    metrics: {
      completionRate: nullableNumber(metrics.completionRate),
      medianCompletionSeconds: nullableNumber(metrics.medianCompletionSeconds),
      clarificationRate: nullableNumber(metrics.clarificationRate),
      procedureStartSuccess: nullableNumber(metrics.procedureStartSuccess),
      interactionsPerCompletion: nullableNumber(metrics.interactionsPerCompletion),
      modelResolvedFactShare: nullableNumber(metrics.modelResolvedFactShare),
    },
    series: series.map((point) => ({
      date: String(point.date ?? ''),
      starts: number(point.starts),
      completions: number(point.completions),
      completionRate: nullableNumber(point.completionRate),
      clarificationRate: nullableNumber(point.clarificationRate),
      procedureStartSuccess: nullableNumber(point.procedureStartSuccess),
      medianCompletionSeconds: nullableNumber(point.medianCompletionSeconds),
    })).filter((point) => Boolean(point.date)),
  };
}

export function useResidentJourneyPerformance(
  serviceAreaId: string | undefined,
  procedureKey: string | undefined,
  days = 30,
) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['resident-journey-performance', serviceAreaId ?? 'none', procedureKey ?? 'none', days],
    enabled: Boolean(userId && serviceAreaId && procedureKey),
    staleTime: 60_000,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('get_resident_journey_performance', {
        p_service_area_id: serviceAreaId,
        p_procedure_key: procedureKey,
        p_days: days,
      });
      if (error) {
        const detail = [error.message, error.details, error.hint].filter(Boolean).join(' · ');
        throw new Error(detail || 'Journey performance could not be loaded.');
      }
      return normalisePerformance(data);
    },
  });
}
