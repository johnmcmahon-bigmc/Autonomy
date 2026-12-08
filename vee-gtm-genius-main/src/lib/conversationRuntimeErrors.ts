const FRIENDLY_MESSAGES: Record<string, string> = {
  resident_contract_not_published: 'This Service does not have a published resident experience yet.',
  resident_contract_unavailable: 'The published Service version changed. Start a new preview session.',
  procedure_not_live: 'This Service is temporarily unavailable because its Procedure is not live.',
  submission_mapping_incomplete: 'The Service configuration is incomplete. Review the resident submission mapping.',
};

export interface RuntimeErrorPayload {
  error?: string;
  code?: string;
  detail?: string;
}

export function friendlyRuntimeError(payload: RuntimeErrorPayload | null | undefined): string | null {
  if (!payload) return null;
  if (payload.code && FRIENDLY_MESSAGES[payload.code]) return FRIENDLY_MESSAGES[payload.code];
  return payload.error?.trim() || payload.detail?.trim() || null;
}

/**
 * Supabase FunctionsHttpError retains the Edge Function response on `context`.
 * Read it before falling back to the SDK's generic non-2xx message.
 */
export async function extractRuntimeError(cause: unknown): Promise<string> {
  const fallback = cause instanceof Error ? cause.message : 'Something went wrong starting the Service.';
  if (!cause || typeof cause !== 'object') return fallback;

  const context = (cause as { context?: unknown }).context;
  if (!context || typeof context !== 'object') return fallback;
  const response = context as { clone?: () => unknown; json?: () => Promise<unknown>; text?: () => Promise<string> };

  try {
    const target = typeof response.clone === 'function' ? response.clone() as typeof response : response;
    if (typeof target.json === 'function') {
      const payload = await target.json() as RuntimeErrorPayload;
      return friendlyRuntimeError(payload) ?? fallback;
    }
  } catch {
    // Some response bodies are not JSON. Try text below.
  }

  try {
    const target = typeof response.clone === 'function' ? response.clone() as typeof response : response;
    if (typeof target.text === 'function') {
      const text = (await target.text()).trim();
      if (text) return text;
    }
  } catch {
    // Preserve the SDK fallback.
  }

  return fallback;
}
