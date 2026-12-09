import { useParams, Link, Navigate } from 'react-router-dom';
import { ArrowLeft } from '@/components/icons/ds';
import { PublicServicesLayout } from './PublicServicesLayout';
import { getConnector } from '@/data/connectorRegistry';
import { ResponsiveConnectorDetail } from '@/components/publicServices/ResponsiveConnectorDetail';

export default function PublicServicesConnectorDetail() {
  const { connectorId } = useParams<{ connectorId: string }>();
  const connector = getConnector(connectorId);

  if (!connector) return <Navigate to="/public-services/connectors" replace />;

  return (
    <PublicServicesLayout>
      <div className="space-y-4">
        <Link
          to="/public-services/connectors"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All connectors
        </Link>
        <ResponsiveConnectorDetail connector={connector} />
      </div>
    </PublicServicesLayout>
  );
}
