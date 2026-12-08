import { Outlet, useLocation, useParams, Link } from 'react-router-dom';
import { Activity, Boxes, ClipboardCheck, Inbox, SlidersHorizontal, Workflow } from 'lucide-react';
import { PublicServicesLayout } from './PublicServicesLayout';
import type { WorkspaceNavItem } from '@/components/autonomy/shell/WorkspaceSidebar';
import { useAutoSeedServiceAreas } from '@/hooks/useServiceAreas';
import ServiceAreaXFlow from './ServiceAreaXFlow';

export default function ServiceAreaShell() {
  const { areaId } = useParams<{ areaId: string }>();
  const location = useLocation();
  const { data: areas, isLoading, isSeeding, isError } = useAutoSeedServiceAreas();
  const area = areas?.find((candidate) => candidate.slug === areaId);

  if (isLoading || isSeeding || areas === undefined) {
    return <PublicServicesLayout><div className="py-16 text-center"><p className="text-sm text-mt-ink-muted">{isSeeding ? 'Setting up your service areas…' : 'Loading…'}</p></div></PublicServicesLayout>;
  }
  if (!area || isError) {
    return <PublicServicesLayout><div className="py-16 text-center"><p className="text-sm text-mt-ink-muted">Service area not found.</p><Link to="/public-services" className="mt-2 inline-block text-sm text-mt-accent hover:underline">Back to service areas</Link></div></PublicServicesLayout>;
  }

  const base = `/public-services/${area.slug}`;
  const xflowPath = `${base}/operator?view=xflow`;
  const isXFlowView = location.pathname === `${base}/operator` && new URLSearchParams(location.search).get('view') === 'xflow';
  const workspaceItems: WorkspaceNavItem[] = [
    { to: base, label: 'Services', icon: Boxes, end: true },
    { to: `${base}/procedures`, label: 'Procedures', icon: Workflow },
    { to: `${base}/cases`, label: 'Cases', icon: Inbox },
    { to: xflowPath, label: 'XFlow', icon: Activity },
    { to: `${base}/pending-review`, label: 'Pending review', icon: ClipboardCheck },
    { to: `${base}/settings?tab=case-types`, label: 'Case configuration', icon: SlidersHorizontal },
  ];


  return (
    <PublicServicesLayout workspace={{ organisation: area.organisation_label ?? 'Camden Council', workspace: area.name }} workspaceItems={workspaceItems}>
      {isXFlowView ? <ServiceAreaXFlow /> : <Outlet />}
    </PublicServicesLayout>
  );
}
