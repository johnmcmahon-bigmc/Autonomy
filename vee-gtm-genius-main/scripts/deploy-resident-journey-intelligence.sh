#!/usr/bin/env bash
set -euo pipefail

# Deploy the resident journey authoring and runtime functions with the auth posture
# required by this Clerk-backed application. All handlers enforce their own
# request and organisation boundaries; Supabase Auth sessions are not used.

PROJECT_REF="${SUPABASE_PROJECT_REF:-yehjduqagfajkpawevta}"
MODEL_PROVIDER="${RESIDENT_JOURNEY_MODEL_PROVIDER:-google}"
THINKING_LEVEL="${RESIDENT_JOURNEY_THINKING_LEVEL:-high}"

if ! command -v supabase >/dev/null 2>&1; then
  echo "Supabase CLI is required. Install it before running this script." >&2
  exit 1
fi

if [[ "$MODEL_PROVIDER" != "google" && "$MODEL_PROVIDER" != "lovable" ]]; then
  echo "RESIDENT_JOURNEY_MODEL_PROVIDER must be 'google' or 'lovable'." >&2
  exit 1
fi

if [[ "$THINKING_LEVEL" != "low" && "$THINKING_LEVEL" != "medium" && "$THINKING_LEVEL" != "high" ]]; then
  echo "RESIDENT_JOURNEY_THINKING_LEVEL must be low, medium or high." >&2
  exit 1
fi

required_secrets=(
  RESIDENT_JOURNEY_MODEL_PROVIDER
  RESIDENT_JOURNEY_THINKING_LEVEL
)

if [[ "$MODEL_PROVIDER" == "google" ]]; then
  required_secrets+=(GOOGLE_GEMINI_API_KEY)
else
  required_secrets+=(LOVABLE_API_KEY)
fi

secret_list="$(supabase secrets list --project-ref "$PROJECT_REF" 2>/dev/null || true)"
missing=()
for secret in "${required_secrets[@]}"; do
  if ! grep -qE "(^|[[:space:]])${secret}([[:space:]]|$)" <<<"$secret_list"; then
    missing+=("$secret")
  fi
done

if (( ${#missing[@]} > 0 )); then
  printf 'Missing required Supabase secret(s): %s\n' "${missing[*]}" >&2
  echo "Set them with 'supabase secrets set --project-ref $PROJECT_REF NAME=value'." >&2
  exit 1
fi

echo "Deploying design-resident-experience to $PROJECT_REF..."
supabase functions deploy design-resident-experience \
  --project-ref "$PROJECT_REF" \
  --no-verify-jwt

echo "Deploying resolve-journey-intelligence to $PROJECT_REF..."
supabase functions deploy resolve-journey-intelligence \
  --project-ref "$PROJECT_REF" \
  --no-verify-jwt

echo "Deploying conversation-runtime-v2 to $PROJECT_REF..."
supabase functions deploy conversation-runtime-v2 \
  --project-ref "$PROJECT_REF" \
  --no-verify-jwt

echo "Deploying conversation-runtime-v3 to $PROJECT_REF..."
supabase functions deploy conversation-runtime-v3 \
  --project-ref "$PROJECT_REF" \
  --no-verify-jwt

echo "Resident journey functions deployed successfully."