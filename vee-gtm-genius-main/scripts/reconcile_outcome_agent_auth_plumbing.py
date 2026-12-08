#!/usr/bin/env python3
"""Add verified Clerk-token plumbing for browser calls to agent Edge Functions."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def write(path: str, content: str) -> None:
    target = ROOT / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")


def replace_once(path: str, old: str, new: str, marker: str | None = None) -> None:
    text = read(path)
    if marker and marker in text:
        return
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f"{path}: expected one occurrence, found {count}: {old[:140]!r}")
    write(path, text.replace(old, new, 1))


# Capability registry service: every browser invocation carries the Clerk JWT
# in Authorization; body.user_id remains a server-checked correlation value.
CAPABILITY_SERVICE = "src/services/capabilityRegistryService.ts"
text = read(CAPABILITY_SERVICE)
if "accessToken: string;" not in text:
    text = text.replace(
        "interface InvokeOptions {\n  action: RegistryAction;\n  organizationId: string;\n  userId: string;",
        "interface InvokeOptions {\n  action: RegistryAction;\n  organizationId: string;\n  userId: string;\n  accessToken: string;",
        1,
    )
    text = text.replace(
        "async function invoke<T>({ action, organizationId, userId, ...payload }: InvokeOptions): Promise<T> {",
        "async function invoke<T>({ action, organizationId, userId, accessToken, ...payload }: InvokeOptions): Promise<T> {",
        1,
    )
    text = text.replace(
        "  const { data, error } = await supabase.functions.invoke('capability-registry', {\n    body:",
        "  const { data, error } = await supabase.functions.invoke('capability-registry', {\n    headers: { Authorization: `Bearer ${accessToken}` },\n    body:",
        1,
    )
    text = text.replace("organizationId: string; userId: string;", "organizationId: string; userId: string; accessToken: string;")
    write(CAPABILITY_SERVICE, text)


# The hook retrieves a fresh Clerk token for each query/mutation. This mirrors
# the existing star-executor hooks and avoids persisting session tokens.
write(
    "src/hooks/useCapabilityRegistry.ts",
    """import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth as useClerkAuth } from '@clerk/clerk-react';
import { useAuth } from '@/contexts/AuthContext';
import { capabilityRegistryService } from '@/services/capabilityRegistryService';
import type { CapabilityCertification } from '@/types/agentic';

export const capabilityRegistryKeys = {
  all: ['capability-registry'] as const,
  list: (organizationId: string, certification?: CapabilityCertification, enabled?: boolean) =>
    [...capabilityRegistryKeys.all, 'list', organizationId, certification ?? 'all', enabled ?? 'all'] as const,
  detail: (organizationId: string, id: string) =>
    [...capabilityRegistryKeys.all, 'detail', organizationId, id] as const,
  versions: (organizationId: string, id: string) =>
    [...capabilityRegistryKeys.all, 'versions', organizationId, id] as const,
};

function useRequiredAuth() {
  const { user } = useAuth();
  const { getToken } = useClerkAuth();
  return { userId: user?.id ?? '', getToken };
}

async function requiredToken(getToken: () => Promise<string | null>): Promise<string> {
  const token = await getToken();
  if (!token) throw new Error('Your authenticated session is unavailable. Please sign in again.');
  return token;
}

export function useCapabilityRegistryList(
  organizationId: string | undefined,
  filters: { certification?: CapabilityCertification; enabled?: boolean } = {},
) {
  const { userId, getToken } = useRequiredAuth();
  return useQuery({
    queryKey: capabilityRegistryKeys.list(organizationId ?? '', filters.certification, filters.enabled),
    enabled: Boolean(organizationId && userId),
    queryFn: async () => capabilityRegistryService.list({
      organizationId: organizationId!,
      userId,
      accessToken: await requiredToken(getToken),
      certification: filters.certification,
      enabled: filters.enabled,
    }),
  });
}

export function useCapabilityRegistryDetail(organizationId: string | undefined, id: string | undefined) {
  const { userId, getToken } = useRequiredAuth();
  return useQuery({
    queryKey: capabilityRegistryKeys.detail(organizationId ?? '', id ?? ''),
    enabled: Boolean(organizationId && id && userId),
    queryFn: async () => capabilityRegistryService.get({
      organizationId: organizationId!, userId, accessToken: await requiredToken(getToken), id: id!,
    }),
  });
}

export function useCapabilityRegistryVersions(organizationId: string | undefined, id: string | undefined) {
  const { userId, getToken } = useRequiredAuth();
  return useQuery({
    queryKey: capabilityRegistryKeys.versions(organizationId ?? '', id ?? ''),
    enabled: Boolean(organizationId && id && userId),
    queryFn: async () => capabilityRegistryService.versions({
      organizationId: organizationId!, userId, accessToken: await requiredToken(getToken), id: id!,
    }),
  });
}

export function useCapabilityRegistryMutations(organizationId: string) {
  const { userId, getToken } = useRequiredAuth();
  const queryClient = useQueryClient();

  const invalidate = async (id?: string) => {
    await queryClient.invalidateQueries({ queryKey: capabilityRegistryKeys.all });
    if (id) {
      await queryClient.invalidateQueries({ queryKey: capabilityRegistryKeys.detail(organizationId, id) });
      await queryClient.invalidateQueries({ queryKey: capabilityRegistryKeys.versions(organizationId, id) });
    }
  };
  const auth = async () => ({ organizationId, userId, accessToken: await requiredToken(getToken) });

  const create = useMutation({
    mutationFn: async (input: { definition: Record<string, unknown>; reason?: string }) =>
      capabilityRegistryService.create({ ...(await auth()), ...input }),
    onSuccess: () => invalidate(),
  });

  const update = useMutation({
    mutationFn: async (input: { id: string; patch: Record<string, unknown>; reason?: string }) =>
      capabilityRegistryService.update({ ...(await auth()), ...input }),
    onSuccess: (capability) => invalidate(capability.id),
  });

  const certify = useMutation({
    mutationFn: async (input: { id: string; certification: CapabilityCertification; reason?: string }) =>
      capabilityRegistryService.certify({ ...(await auth()), ...input }),
    onSuccess: (capability) => invalidate(capability.id),
  });

  const disable = useMutation({
    mutationFn: async (input: { id: string; reason?: string }) =>
      capabilityRegistryService.disable({ ...(await auth()), ...input }),
    onSuccess: (capability) => invalidate(capability.id),
  });

  return { create, update, certify, disable };
}
""",
)


# Compiler service.
COMPILER = "src/services/outcomeAgentCompilerService.ts"
replace_once(
    COMPILER,
    """export interface CompileAgentContractRequest extends AgentCompilerInput {
  userId: string;
}
""",
    """export interface CompileAgentContractRequest extends AgentCompilerInput {
  userId: string;
  accessToken: string;
}
""",
    marker="accessToken: string;",
)
replace_once(
    COMPILER,
    """  const { data, error } = await supabase.functions.invoke('compile-agent-contract', {
    body: {
""",
    """  const { data, error } = await supabase.functions.invoke('compile-agent-contract', {
    headers: { Authorization: `Bearer ${input.accessToken}` },
    body: {
""",
    marker="Bearer ${input.accessToken}",
)


# Contract/simulation service.
CONTRACT_SERVICE = "src/services/agentContractService.ts"
text = read(CONTRACT_SERVICE)
if "accessToken: string" not in text:
    text = text.replace(
        "async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {\n  const { data, error } = await supabase.functions.invoke(fn, { body });",
        "async function invoke<T>(fn: string, body: Record<string, unknown>, accessToken: string): Promise<T> {\n  const { data, error } = await supabase.functions.invoke(fn, { body, headers: { Authorization: `Bearer ${accessToken}` } });",
        1,
    )
    text = text.replace("  userId: string;\n  id: string;", "  userId: string;\n  accessToken: string;\n  id: string;")
    text = text.replace("  userId: string;\n  serviceAreaId: string;", "  userId: string;\n  accessToken: string;\n  serviceAreaId: string;")
    text = text.replace("  userId: string;\n  agentContractId: string;", "  userId: string;\n  accessToken: string;\n  agentContractId: string;")
    text = text.replace("  });\n  return data.contract", "  }, input.accessToken);\n  return data.contract")
    text = text.replace("  });\n  const run = data.run", "  }, input.accessToken);\n  const run = data.run")
    write(CONTRACT_SERVICE, text)


# Modal: retrieve the Clerk token at action time and pass it to the services.
MODAL = "src/components/stars/canvas/OutcomeAgentNodeModal.tsx"
replace_once(
    MODAL,
    "import { useEffect, useMemo, useState } from 'react';",
    "import { useEffect, useMemo, useState } from 'react';\nimport { useAuth as useClerkAuth } from '@clerk/clerk-react';",
    marker="useAuth as useClerkAuth",
)
replace_once(
    MODAL,
    """  const { user } = useAuth();
  const [step, setStep]""",
    """  const { user } = useAuth();
  const { getToken } = useClerkAuth();
  const [step, setStep]""",
    marker="const { getToken } = useClerkAuth();",
)
replace_once(
    MODAL,
    """  const withBusy = async (kind: NonNullable<typeof busy>, work: () => Promise<void>) => {""",
    """  const requireAccessToken = async () => {
    const token = await getToken();
    if (!token) throw new Error('Your authenticated session is unavailable. Please sign in again.');
    return token;
  };

  const withBusy = async (kind: NonNullable<typeof busy>, work: () => Promise<void>) => {""",
    marker="const requireAccessToken = async () =>",
)
replace_once(
    MODAL,
    """      const row = await getAgentContract({ organizationId, userId: user.id, id: data.contractId! });""",
    """      const accessToken = await getToken();
      if (!accessToken) throw new Error('Authenticated session is unavailable.');
      const row = await getAgentContract({ organizationId, userId: user.id, accessToken, id: data.contractId! });""",
    marker="getAgentContract({ organizationId, userId: user.id, accessToken",
)
replace_once(
    MODAL,
    """  }, [open, node, organizationId, user?.id]);""",
    """  }, [open, node, organizationId, user?.id, getToken]);""",
    marker="user?.id, getToken",
)
replace_once(
    MODAL,
    """    const proposal = await compileAgentContract({
      userId: user!.id,""",
    """    const proposal = await compileAgentContract({
      userId: user!.id,
      accessToken: await requireAccessToken(),""",
    marker="accessToken: await requireAccessToken(),",
)
replace_once(
    MODAL,
    """      ? await updateAgentContract({ organizationId: organizationId!, userId: user!.id, id: draft.contractId, label: draft.label, contract })
      : await createAgentContract({
          organizationId: organizationId!,
          userId: user!.id,""",
    """      ? await updateAgentContract({ organizationId: organizationId!, userId: user!.id, accessToken: await requireAccessToken(), id: draft.contractId, label: draft.label, contract })
      : await createAgentContract({
          organizationId: organizationId!,
          userId: user!.id,
          accessToken: await requireAccessToken(),""",
    marker="updateAgentContract({ organizationId: organizationId!, userId: user!.id, accessToken",
)
replace_once(
    MODAL,
    """    const outcome = await runAgentSimulation({ organizationId: organizationId!, userId: user!.id, agentContractId: draft.contractId });""",
    """    const outcome = await runAgentSimulation({ organizationId: organizationId!, userId: user!.id, accessToken: await requireAccessToken(), agentContractId: draft.contractId });""",
    marker="runAgentSimulation({ organizationId: organizationId!, userId: user!.id, accessToken",
)
replace_once(
    MODAL,
    """    const row = await publishAgentContract({ organizationId: organizationId!, userId: user!.id, id: draft.contractId! });""",
    """    const row = await publishAgentContract({ organizationId: organizationId!, userId: user!.id, accessToken: await requireAccessToken(), id: draft.contractId! });""",
    marker="publishAgentContract({ organizationId: organizationId!, userId: user!.id, accessToken",
)

# The first reconciliation script adds the rehydration marker before reaching
# the publication block; apply this publication-specific field separately.
text = read(MODAL)
old = """      simulationStatus: 'passed',
      validationIssueCount: 0,
"""
new = """      simulationStatus: 'passed',
      lastSimulationRunId: row.last_simulation_run_id ?? draft.lastSimulationRunId,
      validationIssueCount: 0,
"""
if "lastSimulationRunId: row.last_simulation_run_id ?? draft.lastSimulationRunId" not in text:
    if text.count(old) != 1:
        raise RuntimeError('Could not patch publication simulation run metadata.')
    write(MODAL, text.replace(old, new, 1))

print('Clerk-authenticated Outcome Agent client plumbing applied.')
