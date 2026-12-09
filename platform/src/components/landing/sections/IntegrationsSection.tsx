import { Card, CardContent } from "@/components/ui/card";
import { getIntegrationIcon } from "@/lib/integrationIcons";

const integrations = [
  { name: 'HubSpot',      tooltip: 'Sync CRM data into battlecards' },
  { name: 'Linear',       tooltip: 'Connect product roadmap to GTM' },
  { name: 'Jira',         tooltip: 'Sync development priorities' },
  { name: 'Claude',       tooltip: 'AI reasoning and content generation' },
  { name: 'OpenAI',       tooltip: 'AI-powered content generation' },
  { name: 'Clay',         tooltip: 'Enrich and activate GTM data' },
  { name: 'HeyGen',       tooltip: 'AI video generation' },
  { name: 'Gamma',        tooltip: 'AI-powered presentations' },
  { name: 'ProdPad',      tooltip: 'Product strategy alignment' },
  { name: 'Notion',       tooltip: 'Documentation sync and updates' },
  { name: 'Slack',        tooltip: 'Team notifications and updates' },
  { name: 'MS Teams',     tooltip: 'Enterprise communication' },
  { name: 'Productboard', tooltip: 'Product feedback and roadmap' },
  { name: 'Confluence',   tooltip: 'Knowledge base integration' },
  { name: 'Google Drive', tooltip: 'Document analysis and sync' },
];

export function IntegrationsSection() {
  return (
    <section id="integrations" className="py-4 px-0">
      <div className="container mx-auto">
        {/* Scrollable Integration Banner */}
        <div className="relative overflow-hidden">
          <div className="flex space-x-6 animate-scroll-x pb-4">
            {/* First set */}
            {integrations.map((integration, index) => (
              <Card 
                key={`first-${index}`}
                className="glassmorphic-panel min-w-[200px] hover-scale group relative"
              >
                <CardContent className="p-6 text-center">
                  <img 
                    src={getIntegrationIcon(integration.name)} 
                    alt={`${integration.name} logo`}
                    className="h-12 w-12 mx-auto mb-3"
                  />
                  <h3 className="font-semibold text-foreground mb-2">
                    {integration.name}
                  </h3>
                  
                  {/* Hover Tooltip */}
                  <div className="absolute -top-16 left-1/2 transform -translate-x-1/2 bg-black/90 text-corp-violet-white px-3 py-2 rounded-ds-8 text-sm opacity-0 group-hover:opacity-100 transition-opacity duration-300 whitespace-nowrap z-10">
                    {integration.tooltip}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-black/90"></div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {/* Duplicate set for seamless scroll */}
            {integrations.map((integration, index) => (
              <Card 
                key={`second-${index}`}
                className="glassmorphic-panel min-w-[200px] hover-scale group relative"
              >
                <CardContent className="p-6 text-center">
                  <img 
                    src={getIntegrationIcon(integration.name)} 
                    alt={`${integration.name} logo`}
                    className="h-12 w-12 mx-auto mb-3"
                  />
                  <h3 className="font-semibold text-foreground mb-2">
                    {integration.name}
                  </h3>
                  
                  {/* Hover Tooltip */}
                  <div className="absolute -top-16 left-1/2 transform -translate-x-1/2 bg-black/90 text-corp-violet-white px-3 py-2 rounded-ds-8 text-sm opacity-0 group-hover:opacity-100 transition-opacity duration-300 whitespace-nowrap z-10">
                    {integration.tooltip}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-black/90"></div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}