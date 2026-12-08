import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

function useRequiredUserId() {
  const { user } = useAuth();
  return user?.id ?? '';
}

export function useCapabilityRegistryList(
  organizationId: string | undefined,
  filters: { certification?: CapabilityCertification; enabled?: boolean } = {},
) {
  const userId = useRequiredUserId();
  return useQuery({
    queryKey: capabilityRegistryKeys.list(organizationId ?? '', filters.certification, filters.enabled),
    enabled: Boolean(organizationId && userId),
    queryFn: () => capabilityRegistryService.list({
      organizationId: organizationId!,
      userId,
      certification: filters.certification,
      enabled: filters.enabled,
    }),
  });
}

export function useCapabilityRegistryDetail(organizationId: string | undefined, id: string | undefined) {
  const userId = useRequiredUserId();
  return useQuery({
    queryKey: capabilityRegistryKeys.detail(organizationId ?? '', id ?? ''),
    enabled: Boolean(organizationId && id && userId),
    queryFn: () => capabilityRegistryService.get({ organizationId: organizationId!, userId, id: id! }),
  });
}

export function useCapabilityRegistryVersions(organizationId: string | undefined, id: string | undefined) {
  const userId = useRequiredUserId();
  return useQuery({
    queryKey: capabilityRegistryKeys.versions(organizationId ?? '', id ?? ''),
    enabled: Boolean(organizationId && id && userId),
    queryFn: () => capabilityRegistryService.versions({ organizationId: organizationId!, userId, id: id! }),
  });
}

export function useCapabilityRegistryMutations(organizationId: string) {
  const userId = useRequiredUserId();
  const queryClient = useQueryClient();

  const invalidate = async (id?: string) => {
    await queryClient.invalidateQueries({ queryKey: capabilityRegistryKeys.all });
    if (id) {
      await queryClient.invalidateQueries({ queryKey: capabilityRegistryKeys.detail(organizationId, id) });
      await queryClient.invalidateQueries({ queryKey: capabilityRegistryKeys.versions(organizationId, id) });
    }
  };

  const create = useMutation({
    mutationFn: (input: { definition: Record<string, unknown>; reason?: string }) =>
      capabilityRegistryService.create({ organizationId, userId, ...input }),
    onSuccess: () => invalidate(),
  });

  const update = useMutation({
    mutationFn: (input: { id: string; patch: Record<string, unknown>; reason?: string }) =>
      capabilityRegistryService.update({ organizationId, userId, ...input }),
    onSuccess: (capability) => invalidate(capability.id),
  });

  const certify = useMutation({
    mutationFn: (input: { id: string; certification: CapabilityCertification; reason?: string }) =>
      capabilityRegistryService.certify({ organizationId, userId, ...input }),
    onSuccess: (capability) => invalidate(capability.id),
  });

  const disable = useMutation({
    mutationFn: (input: { id: string; reason?: string }) =>
      capabilityRegistryService.disable({ organizationId, userId, ...input }),
    onSuccess: (capability) => invalidate(capability.id),
  });

  return { create, update, certify, disable };
}