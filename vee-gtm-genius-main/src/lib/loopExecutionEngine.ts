/**
 * loopExecutionEngine — Client-side orchestration logic for Loop Node execution.
 * Handles checkpointing, idempotency keys, exponential backoff, and state management.
 *
 * NOTE: This is a "ready-to-wire" engine. The actual API calls to external services
 * (HubSpot, Jira, etc.) will be handled by edge functions. This engine manages the
 * state machine, retry logic, and UI state updates.
 */

import type { IterationRecord, IterationStatus, BatchRun } from '@/components/stars/canvas/BatchStatusView';

// ── Idempotency Key Generation ────────────────────────────────────────────────

export function generateIdempotencyKey(loopId: string, iterationIndex: number, recordId: string): string {
  const raw = `${loopId}:${iterationIndex}:${recordId}`;
  // Simple hash — in production this would use crypto.subtle.digest
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0; // Convert to 32-bit integer
  }
  return `idem_${Math.abs(hash).toString(36)}_${loopId.slice(0, 8)}_${iterationIndex}`;
}

// ── Exponential Backoff ───────────────────────────────────────────────────────

const RETRY_DELAYS_MS = [5_000, 30_000, 120_000]; // 5s, 30s, 2min
const MAX_RETRIES = 3;

export interface RetryContext {
  retryCount: number;
  nextRetryAt: Date | null;
  shouldRetry: boolean;
}

export function getRetryContext(currentRetryCount: number, errorCode?: number): RetryContext {
  const isRetryable = errorCode === 429 || (errorCode != null && errorCode >= 500 && errorCode < 600);

  if (!isRetryable || currentRetryCount >= MAX_RETRIES) {
    return { retryCount: currentRetryCount, nextRetryAt: null, shouldRetry: false };
  }

  const delayMs = RETRY_DELAYS_MS[currentRetryCount] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1];
  const nextRetryAt = new Date(Date.now() + delayMs);

  return {
    retryCount: currentRetryCount + 1,
    nextRetryAt,
    shouldRetry: true,
  };
}

// ── Checkpoint State Machine ──────────────────────────────────────────────────

export type CheckpointState = 'pending' | 'processing' | 'success' | 'failed';

export interface IterationCheckpoint {
  index: number;
  recordId: string;
  state: CheckpointState;
  idempotencyKey: string;
  startedAt?: string;
  completedAt?: string;
  retryCount: number;
  errorCode?: number;
  errorMessage?: string;
}

export function createCheckpoint(
  loopId: string,
  index: number,
  recordId: string,
): IterationCheckpoint {
  return {
    index,
    recordId,
    state: 'pending',
    idempotencyKey: generateIdempotencyKey(loopId, index, recordId),
    retryCount: 0,
  };
}

export function transitionCheckpoint(
  checkpoint: IterationCheckpoint,
  newState: CheckpointState,
  extra?: { errorCode?: number; errorMessage?: string },
): IterationCheckpoint {
  return {
    ...checkpoint,
    state: newState,
    ...(newState === 'processing' ? { startedAt: new Date().toISOString() } : {}),
    ...(newState === 'success' || newState === 'failed' ? { completedAt: new Date().toISOString() } : {}),
    ...(extra?.errorCode ? { errorCode: extra.errorCode } : {}),
    ...(extra?.errorMessage ? { errorMessage: extra.errorMessage } : {}),
  };
}

// ── Resume Logic ──────────────────────────────────────────────────────────────

export function getResumeStartIndex(checkpoints: IterationCheckpoint[]): number {
  // Find the first non-success checkpoint
  for (let i = 0; i < checkpoints.length; i++) {
    if (checkpoints[i].state !== 'success') return i;
  }
  return checkpoints.length; // All done
}

export function shouldSkipIteration(checkpoint: IterationCheckpoint): boolean {
  return checkpoint.state === 'success';
}

// ── Batch Run Factory ─────────────────────────────────────────────────────────

export function createBatchRun(
  loopNodeId: string,
  loopLabel: string,
  sourceName: string,
  totalItems: number,
  maxIterations: number,
  sequence: 'parallel' | 'sequential',
  errorTolerance: 'stop' | 'continue',
  items: { id: string; name: string; url?: string }[],
): BatchRun {
  const cappedItems = items.slice(0, maxIterations);

  return {
    id: `run_${Date.now()}_${loopNodeId.slice(0, 8)}`,
    loopNodeId,
    loopLabel,
    sourceName,
    totalItems: cappedItems.length,
    maxIterations,
    sequence,
    errorTolerance,
    status: 'running',
    startedAt: new Date().toISOString(),
    iterations: cappedItems.map((item, index) => ({
      index: index + 1,
      itemId: item.id,
      itemName: item.name,
      itemUrl: item.url,
      status: 'pending' as IterationStatus,
      idempotencyKey: generateIdempotencyKey(loopNodeId, index + 1, item.id),
    })),
  };
}

export function createResumedBatchRun(
  previousRun: BatchRun,
): BatchRun {
  const resumeIndex = previousRun.iterations.findIndex(i => i.status !== 'success');
  if (resumeIndex === -1) return { ...previousRun, status: 'completed' };

  return {
    ...previousRun,
    id: `run_${Date.now()}_resumed`,
    status: 'running',
    startedAt: new Date().toISOString(),
    completedAt: undefined,
    isResumed: true,
    resumedFromIndex: resumeIndex,
    iterations: previousRun.iterations.map((iter, idx) => {
      if (idx < resumeIndex) return iter; // Keep successful ones
      return { ...iter, status: 'pending' as IterationStatus, timestamp: undefined, actionSummary: undefined, errorMessage: undefined };
    }),
  };
}

// ── Idempotency Check ─────────────────────────────────────────────────────────

const completedKeys = new Set<string>();

export function registerCompletedKey(key: string): void {
  completedKeys.add(key);
}

export function hasCompletedKey(key: string): boolean {
  return completedKeys.has(key);
}

export function clearCompletedKeys(): void {
  completedKeys.clear();
}

// ── Iteration Status Updater ──────────────────────────────────────────────────

export function updateIterationInRun(
  run: BatchRun,
  iterIndex: number,
  update: Partial<IterationRecord>,
): BatchRun {
  const updatedIterations = run.iterations.map(iter =>
    iter.index === iterIndex ? { ...iter, ...update } : iter,
  );

  // Determine overall run status
  const allDone = updatedIterations.every(i => ['success', 'failed', 'skipped'].includes(i.status));
  const anyFailed = updatedIterations.some(i => i.status === 'failed');

  let status = run.status;
  if (allDone) {
    status = anyFailed ? 'failed' : 'completed';
  }

  return {
    ...run,
    iterations: updatedIterations,
    status,
    ...(allDone ? { completedAt: new Date().toISOString() } : {}),
  };
}
