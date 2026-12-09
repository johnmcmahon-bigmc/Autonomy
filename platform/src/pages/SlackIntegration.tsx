import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from "@/components/icons/ds";
import { Button } from '@/components/ui/button';
import { useCurrentProduct } from "@/hooks/useCurrentProduct"
import { useIntegrations } from "@/hooks/useIntegrations";
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { SlackUserSync } from "@/components/integrations/SlackUserSync";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { usePageHeader } from '@/components/ui/page-header';
import PageHeader from '@/components/layout/PageHeader';

const SlackIntegration = () => {
  usePageHeader("Slack Integration", "Connect your product to Slack to receive notifications and updates.");
  
  const navigate = useNavigate();
  const { product: currentProduct, loading: productLoading } = useCurrentProduct();
  
  const {
    isSlackConnected,
    isLoading,
    toggleSlackIntegration,
    isConnecting,
    isDisconnecting
  } = useIntegrations(currentProduct?.id);

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <PageHeader 
          title="Slack Integration"
          subtitle="Connect your product to Slack to receive notifications and updates."
          actions={
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => navigate('/integrations')}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Apps
            </Button>
          }
        />
        
        {/* Product Selection */}
        <section>
          <h2 className="text-xl font-semibold">Current Product</h2>
          <p className="text-muted-foreground">Integration settings for your selected product.</p>
          {productLoading ? (
            <div className="mt-4 p-4 border rounded-ds-8 bg-card">
              <div className="animate-pulse">
                <div className="h-4 bg-muted rounded w-48 mb-2"></div>
                <div className="h-3 bg-muted rounded w-32"></div>
              </div>
            </div>
          ) : currentProduct ? (
            <div className="mt-4 p-4 border rounded-ds-8 bg-card">
              <h3 className="font-medium">{currentProduct.name}</h3>
              {currentProduct.description && (
                <p className="text-sm text-muted-foreground mt-1">{currentProduct.description}</p>
              )}
            </div>
          ) : (
            <div className="mt-4 p-4 border rounded-ds-8 bg-muted">
              <p className="text-muted-foreground">No product selected. Please set up a product first.</p>
            </div>
          )}
        </section>

        <Separator />

        {/* Slack Integration Configuration */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Enable Slack Integration</h2>
          <p className="text-muted-foreground">Send notifications to your Slack workspace.</p>
          <div className="flex items-center justify-between p-4 rounded-md border bg-card text-card-foreground shadow-sm">
            <div className="space-y-1">
              <p className="text-sm font-medium">Enable Slack Integration</p>
              <p className="text-xs text-muted-foreground">Send notifications to your Slack workspace.</p>
            </div>
            <Switch
              id="slack-integration"
              checked={isSlackConnected}
              onCheckedChange={toggleSlackIntegration}
              disabled={isLoading || isConnecting || isDisconnecting || productLoading || !currentProduct}
            />
          </div>
        </section>

        <Separator />

        {/* Slack Directory Test Section */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Slack Directory Test</h2>
          <p className="text-muted-foreground">Test the Slack integration by syncing and viewing the user directory</p>
          <SlackUserSync />
        </section>
      </div>
    </DashboardLayout>
  );
};

export default SlackIntegration;