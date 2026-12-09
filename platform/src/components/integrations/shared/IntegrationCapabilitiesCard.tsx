import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface Capability {
  icon: React.ReactNode;
  title: string;
  description: string;
}

interface IntegrationCapabilitiesCardProps {
  capabilities: Capability[];
  title?: string;
}

export function IntegrationCapabilitiesCard({ capabilities, title = 'What this integration provides' }: IntegrationCapabilitiesCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {capabilities.map((cap, i) => (
            <div key={i} className="flex items-start gap-3 rounded-ds-8 border border-border/50 p-3">
              {/* Force all capability icons to the DS accent colour (#594CE8) regardless of
                  the per-integration brand class the caller originally passed. */}
              <div className="shrink-0 mt-0.5 [&_svg]:!text-[#594CE8]">{cap.icon}</div>
              <div>
                <p className="text-sm font-medium">{cap.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{cap.description}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
