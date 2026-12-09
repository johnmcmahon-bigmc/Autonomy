export const SERVICE_BUILDER_RELEASE = 'service-builder-826-828-consolidated';

export const SERVICE_BUILDER_RELEASE_CONTENT = {
  explainablePlans: true,
  highContrastFramework: true,
  iconLedChannels: true,
  technicalDetailsBehindDisclosure: true,
  connectedSystemsFirst: true,
  autonomyIncludedByDefault: true,
} as const;

export function markServiceBuilderRelease(): void {
  document.documentElement.dataset.serviceBuilderRelease = SERVICE_BUILDER_RELEASE;
}
