// Public marketing navigation for the Made Tech Autonomy site.
// GTM entries are deliberately absent from the public nav — they remain
// reachable by direct URL for internal use only.

export type UseCaseSlug =
  | 'central-government'
  | 'housing'
  | 'local-government'
  | 'nhs'
  | 'policing'
  | 'education';

export interface UseCaseNavItem {
  slug: UseCaseSlug;
  label: string;
  href: string;
}

export const USE_CASE_NAV: UseCaseNavItem[] = [
  { slug: 'central-government', label: 'Central Government', href: '/use-cases/central-government' },
  { slug: 'housing',            label: 'Housing',            href: '/use-cases/housing' },
  { slug: 'local-government',   label: 'Local Government',   href: '/use-cases/local-government' },
  { slug: 'nhs',                label: 'NHS',                href: '/use-cases/nhs' },
  { slug: 'policing',           label: 'Policing',           href: '/use-cases/policing' },
  { slug: 'education',          label: 'Education',          href: '/use-cases/education' },
];

export const PRIMARY_NAV = [
  { label: 'Platform',       href: '/#platform' },
  { label: 'Why Made Tech',  href: '/#why-made-tech' },
];
