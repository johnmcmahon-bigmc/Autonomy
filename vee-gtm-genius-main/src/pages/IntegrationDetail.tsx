import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from "@/components/icons/ds";
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { LinearIntegration } from '@/components/integrations/LinearIntegration';
import { HubSpotIntegration } from '@/components/integrations/HubSpotIntegration';
import { LightfieldIntegration } from '@/components/integrations/LightfieldIntegration';
import { PipedriveIntegration } from '@/components/integrations/PipedriveIntegration';
import { NotionIntegration } from '@/components/integrations/NotionIntegration';
import { SlackIntegration } from '@/components/integrations/SlackIntegration';
import { TeamsIntegration } from '@/components/integrations/TeamsIntegration';
import { OpenAIIntegration } from '@/components/integrations/OpenAIIntegration';
import { ProductboardIntegration } from '@/components/integrations/ProductboardIntegration';
import ProdPadIntegration from '@/components/integrations/ProdPadIntegration';
import { HeyGenIntegration } from '@/components/integrations/HeyGenIntegration';
import { JiraIntegration } from '@/components/integrations/JiraIntegration';
import { PlaceholderIntegration } from '@/components/integrations/PlaceholderIntegration';
import { GammaIntegration } from '@/components/integrations/GammaIntegration';
import { LinkedInIntegration } from '@/components/integrations/LinkedInIntegration';
import { CannyIntegration } from '@/components/integrations/CannyIntegration';
import { ApolloIntegration } from '@/components/integrations/ApolloIntegration';
import { ElevenLabsIntegration } from '@/components/integrations/ElevenLabsIntegration';
import { TwilioIntegration } from '@/components/integrations/TwilioIntegration';
import { SendGridIntegration } from '@/components/integrations/SendGridIntegration';
import { PowerPointIntegration } from '@/components/integrations/PowerPointIntegration';

interface IntegrationDetailProps {
  productId: string;
}

export function IntegrationDetail({ productId }: IntegrationDetailProps) {
  const { integrationName } = useParams<{ integrationName: string }>();
  const { product } = useCurrentProduct();
  const navigate = useNavigate();

  const renderIntegrationComponent = () => {
    if (!integrationName) return null;
    
    const productName = product?.name;
    
    switch (integrationName.toLowerCase()) {
      case 'linear':
        return <LinearIntegration productId={productId} productName={productName} />;
      case 'hubspot':
        return <HubSpotIntegration productId={productId} productName={productName} />;
      case 'lightfield':
        return <LightfieldIntegration productId={productId} productName={productName} />;
      case 'pipedrive':
        return <PipedriveIntegration productId={productId} productName={productName} />;
      case 'notion':
        return <NotionIntegration productId={productId} />;
      case 'slack':
        return <SlackIntegration productId={productId} />;
      case 'teams':
        return <TeamsIntegration productId={productId} />;
      case 'openai':
        return <OpenAIIntegration productId={productId} />;
      case 'jira':
        return <JiraIntegration productId={productId} productName={productName} />;
      case 'azure-devops':
        return (
          <PlaceholderIntegration
            name="Azure DevOps"
            description="Microsoft DevOps platform"
            logo="/lovable-uploads/d4e4fd8e-0df8-426d-a33c-048f8f8aa67b.png"
            features={[
              "Integrate with Microsoft's comprehensive DevOps suite for enterprise teams.",
              "CI/CD pipeline integration",
              "Work item tracking",
              "Repository management"
            ]}
          />
        );
      case 'salesforce':
        return (
          <PlaceholderIntegration
            name="Salesforce"
            description="Enterprise CRM platform"
            logo="/lovable-uploads/f4332268-09a9-444e-a070-3b80511e37f8.png"
            features={[
              "Sync enterprise sales data, opportunities, and account information for comprehensive GTM intelligence.",
              "Advanced sales analytics",
              "Custom workflow automation",
              "Enterprise-grade security"
            ]}
          />
        );
      case 'heygen':
        return product ? (
          <HeyGenIntegration
            organizationId={product.portfolio.team.organization.id}
            productId={productId}
            onSaved={() => navigate('/integrations')}
          />
        ) : null;
      case 'productboard':
        return <ProductboardIntegration productId={productId} productName={productName} onSaved={() => navigate('/integrations')} />;
      case 'prodpad':
        return <ProdPadIntegration productId={productId} productName={productName} />;
      case 'gamma':
        return <GammaIntegration productId={productId} />;
      case 'linkedin':
        return <LinkedInIntegration productId={productId} />;
      case 'canny':
        return <CannyIntegration productId={productId} productName={productName} />;
      case 'apollo':
        return <ApolloIntegration productId={productId} productName={productName} />;
      case 'elevenlabs':
        return <ElevenLabsIntegration productId={productId} />;
      case 'twilio':
        return <TwilioIntegration productId={productId} />;
      case 'sendgrid':
        return <SendGridIntegration productId={productId} productName={productName} />;
      case 'powerpoint':
        return <PowerPointIntegration />;
      case 'airfocus':
        return (
          <PlaceholderIntegration
            name="Airfocus"
            description="Modular product management platform"
            logo="/lovable-uploads/5398fe9c-f296-4e1e-99c2-de8f3a8d5bba.png"
            features={[
              "Flexible product management with customizable workflows and priority scoring.",
              "Priority scoring frameworks",
              "Strategic alignment tools",
              "Custom workflows"
            ]}
          />
        );
      default:
        return (
          <div className="text-center py-8">
            <h2 className="text-xl font-semibold mb-2">App Not Found</h2>
            <p className="text-muted-foreground">
              The requested app "{integrationName}" could not be found.
            </p>
          </div>
        );
    }
  };

  return (
    <DashboardLayout>
      <div className="container mx-auto py-8 space-y-6">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => navigate('/integrations')}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Apps
          </Button>
        </div>

        {renderIntegrationComponent()}
      </div>
    </DashboardLayout>
  );
}