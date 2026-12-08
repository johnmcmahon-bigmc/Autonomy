-- RBAC Phase E — rate limiting (Postgres-backed token bucket)
--
-- Why not Upstash: the original plan listed Upstash Redis as the
-- preferred backend. We're shipping a Postgres-native implementation
-- instead because (a) credentials never landed, and more importantly
-- (b) the per-request overhead of a single SECURITY DEFINER RPC
-- against a narrow, indexed, row-locked bucket is well under a
-- millisecond — plenty for Vee's scale today. When/if traffic outgrows
-- the DB, swapping the backend is a drop-in replacement behind the
-- `consume_rate_limit` RPC and the `_shared/rate_limit.ts` helper.
--
-- Design:
--   - `rate_limit_policies` — named policy catalogue. Scope is 'user'
--     or 'workspace'. `capacity` is the max bucket fill; `refill_rate`
--     is tokens replenished per minute.
--   - `rate_limit_buckets` — one row per (subject_id, key) pair.
--     `tokens` is a DOUBLE so fractional refill across sub-minute
--     windows is tracked faithfully.
--   - `consume_rate_limit` SECURITY DEFINER RPC — the single API
--     every caller uses. Locks the row, refills based on elapsed
--     time, either deducts or computes Retry-After. Returns a JSON
--     object so callers can use a single round-trip.
--
-- Wiring:
--   - `_shared/rate_limit.ts` in the edge functions layer exposes
--     `enforceRateLimit(userId, scopeId, key, cost)` which returns
--     either `null` (ok, proceed) or a 429 Response with Retry-After.
--   - Seed policies cover the three main spend surfaces Vee has today:
--       invite     — member invitations (abuse-prone)
--       agent_exec — star/agent executions (cost surface)
--       api        — generic API requests (catch-all)

-- ─────────────────────────────────────────────────────────────────────
-- 1. Policy catalogue
-- ─────────────────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE public.rate_limit_scope AS ENUM ('user', 'workspace');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.rate_limit_policies (
  key              TEXT PRIMARY KEY,
  description      TEXT,
  scope            public.rate_limit_scope NOT NULL,
  capacity         INT NOT NULL CHECK (capacity > 0),
  refill_per_minute INT NOT NULL CHECK (refill_per_minute > 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.rate_limit_policies (key, description, scope, capacity, refill_per_minute)
VALUES
  ('invite.member',        'Workspace/team member invites',              'user',      20,  5),
  ('agent.execute',        'Star / agent / XFlow executions',            'user',      60, 30),
  ('agent.workspace_execute', 'Per-workspace agent execution ceiling',   'workspace', 300, 120),
  ('api.request',          'Generic API request (catch-all)',            'user',     300, 200),
  ('impersonation.grant',  'Creating support impersonation grants',      'user',       5,  1),
  ('siem.test',            'SIEM endpoint test-event dispatches',        'user',      10,  5)
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────
-- 2. Buckets
-- ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  subject_id       TEXT NOT NULL,   -- user_id OR organization_id
  key              TEXT NOT NULL REFERENCES public.rate_limit_policies(key) ON DELETE CASCADE,
  tokens           DOUBLE PRECISION NOT NULL,
  last_refill_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_consumed_at TIMESTAMPTZ,
  PRIMARY KEY (subject_id, key)
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_last_consumed
  ON public.rate_limit_buckets (last_consumed_at);

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;
-- No policies — service_role bypasses; regular users never read directly.

-- ─────────────────────────────────────────────────────────────────────
-- 3. consume_rate_limit — the single API every caller uses
-- ─────────────────────────────────────────────────────────────────────
-- Returns JSONB: { allowed: bool, tokens_remaining: float,
--                  retry_after_seconds: int|null,
--                  capacity: int, refill_per_minute: int }
CREATE OR REPLACE FUNCTION public.consume_rate_limit(
  p_subject_id TEXT,
  p_key        TEXT,
  p_cost       NUMERIC DEFAULT 1
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  pol RECORD;
  bkt RECORD;
  now_ts      TIMESTAMPTZ := now();
  elapsed_min DOUBLE PRECISION;
  refill      DOUBLE PRECISION;
  new_tokens  DOUBLE PRECISION;
  deficit     DOUBLE PRECISION;
  retry_s     INT;
BEGIN
  SELECT * INTO pol FROM public.rate_limit_policies WHERE key = p_key;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'unknown rate_limit_policy: %', p_key;
  END IF;

  IF p_cost IS NULL OR p_cost <= 0 THEN
    p_cost := 1;
  END IF;

  -- Upsert the bucket, locking the row via ON CONFLICT ... RETURNING.
  INSERT INTO public.rate_limit_buckets (subject_id, key, tokens, last_refill_at)
  VALUES (p_subject_id, p_key, pol.capacity, now_ts)
  ON CONFLICT (subject_id, key) DO NOTHING;

  -- Lock existing row for deterministic refill math.
  SELECT * INTO bkt
    FROM public.rate_limit_buckets
   WHERE subject_id = p_subject_id AND key = p_key
   FOR UPDATE;

  -- Refill based on elapsed time since last_refill_at.
  elapsed_min := EXTRACT(EPOCH FROM (now_ts - bkt.last_refill_at)) / 60.0;
  refill      := elapsed_min * pol.refill_per_minute;
  new_tokens  := LEAST(pol.capacity::float8, bkt.tokens + refill);

  IF new_tokens >= p_cost THEN
    UPDATE public.rate_limit_buckets
       SET tokens = new_tokens - p_cost,
           last_refill_at = now_ts,
           last_consumed_at = now_ts
     WHERE subject_id = p_subject_id AND key = p_key;

    RETURN jsonb_build_object(
      'allowed', true,
      'tokens_remaining', new_tokens - p_cost,
      'retry_after_seconds', NULL,
      'capacity', pol.capacity,
      'refill_per_minute', pol.refill_per_minute
    );
  ELSE
    -- Not enough tokens — persist the refill we computed so callers
    -- can't spam the endpoint to keep resetting last_refill_at.
    UPDATE public.rate_limit_buckets
       SET tokens = new_tokens,
           last_refill_at = now_ts
     WHERE subject_id = p_subject_id AND key = p_key;

    deficit := p_cost - new_tokens;
    -- Seconds until enough refill happens.
    retry_s := CEIL((deficit / pol.refill_per_minute) * 60.0)::INT;
    IF retry_s < 1 THEN retry_s := 1; END IF;

    RETURN jsonb_build_object(
      'allowed', false,
      'tokens_remaining', new_tokens,
      'retry_after_seconds', retry_s,
      'capacity', pol.capacity,
      'refill_per_minute', pol.refill_per_minute
    );
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, TEXT, NUMERIC)
  TO authenticated, service_role;

COMMENT ON FUNCTION public.consume_rate_limit IS
  'RBAC Phase E — token-bucket rate limiter. Call with (subject_id, policy_key, cost). Subject is user_id for user-scoped policies, organization_id for workspace-scoped policies. Returns JSON with allowed + retry_after_seconds.';

-- ─────────────────────────────────────────────────────────────────────
-- 4. Admin-facing read helpers
-- ─────────────────────────────────────────────────────────────────────
-- list_rate_limit_policies: anyone authenticated can read the catalogue
-- (it's descriptive, not sensitive).
CREATE OR REPLACE FUNCTION public.list_rate_limit_policies()
RETURNS TABLE (
  key TEXT,
  description TEXT,
  scope public.rate_limit_scope,
  capacity INT,
  refill_per_minute INT
)
LANGUAGE sql
STABLE
AS $$
  SELECT key, description, scope, capacity, refill_per_minute
    FROM public.rate_limit_policies
   ORDER BY key;
$$;

GRANT EXECUTE ON FUNCTION public.list_rate_limit_policies() TO authenticated, service_role;

-- inspect_rate_limit_buckets: workspace admin sees all buckets for any
-- subject in their org. We can't trivially join subject_id → org_id
-- (subject is either user_id or org_id), so we return everything and
-- let the UI filter. Service_role bypasses RLS when this is called
-- from an admin-gated edge function.
CREATE OR REPLACE FUNCTION public.inspect_rate_limit_buckets(p_user_id TEXT, p_organization_id UUID)
RETURNS TABLE (
  subject_id TEXT,
  key TEXT,
  tokens DOUBLE PRECISION,
  capacity INT,
  last_refill_at TIMESTAMPTZ,
  last_consumed_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_permission(p_user_id, 'workspace:admin:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: workspace:admin:manage required';
  END IF;

  RETURN QUERY
    SELECT b.subject_id, b.key, b.tokens, p.capacity, b.last_refill_at, b.last_consumed_at
      FROM public.rate_limit_buckets b
      JOIN public.rate_limit_policies p ON p.key = b.key
     WHERE b.subject_id = p_organization_id::text
        OR b.subject_id IN (
             SELECT user_id FROM public.workspace_role_assignments WHERE organization_id = p_organization_id
           )
     ORDER BY b.last_consumed_at DESC NULLS LAST
     LIMIT 500;
END;
$$;

GRANT EXECUTE ON FUNCTION public.inspect_rate_limit_buckets(TEXT, UUID) TO authenticated, service_role;
