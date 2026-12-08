// ─────────────────────────────────────────────────────────────────────────
// Extract a readable error message from a Supabase Functions invoke error.
//
// When an edge function returns a non-2xx status, `supabase.functions.invoke`
// returns a `FunctionsHttpError` whose generic `.message` is the unhelpful
// "Edge Function returned a non-2xx status code". The real JSON body is
// attached as a Response on `error.context` and the `data` field from
// invoke is `null`.
//
// This helper awaits that response body (if present), pulls `.error` or
// `.message` out, and falls back to the generic message so the caller
// always gets a plain `Error` with something the user can read.
// ─────────────────────────────────────────────────────────────────────────

export async function extractEdgeFunctionError(
  error: unknown,
  data: unknown,
): Promise<Error> {
  // If invoke wrote a body into `data` (non-error path that still carries
  // { error }), prefer that.
  if (data && typeof data === 'object' && 'error' in (data as any)) {
    const msg = (data as any).error;
    if (typeof msg === 'string' && msg.trim()) return new Error(msg);
  }

  // FunctionsHttpError case: the real body lives on error.context.
  const ctx = (error as any)?.context;
  if (ctx && typeof ctx === 'object') {
    // context may be the raw Response, or { response, ... }
    const response: Response | undefined =
      typeof ctx?.clone === 'function' ? ctx : ctx?.response;

    if (response && typeof response.clone === 'function') {
      try {
        const body = await response.clone().json();
        const msg =
          (body?.error as string | undefined) ??
          (body?.message as string | undefined);
        if (msg && msg.trim()) return new Error(msg);
      } catch {
        // Not JSON — fall through to text.
        try {
          const text = await response.clone().text();
          if (text && text.trim()) return new Error(text);
        } catch {
          /* ignore */
        }
      }
    }
  }

  const fallback =
    (error as any)?.message ??
    (typeof error === 'string' ? error : 'Request failed');
  return new Error(fallback);
}
