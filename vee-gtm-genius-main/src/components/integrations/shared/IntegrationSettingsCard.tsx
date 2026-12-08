import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface IntegrationSettingsCardProps {
  children: React.ReactNode;
  title?: string;
}

export function IntegrationSettingsCard({ children, title = 'Settings' }: IntegrationSettingsCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {children}
      </CardContent>
    </Card>
  );
}
