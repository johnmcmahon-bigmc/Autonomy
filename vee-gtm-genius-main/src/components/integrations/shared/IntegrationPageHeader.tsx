import { Loader2 } from 'lucide-react';

interface IntegrationPageHeaderProps {
  logo: React.ReactNode;
  name: string;
  description: string;
  isConnected: boolean;
  isLoading?: boolean;
}

export function IntegrationPageHeader({ logo, name, description, isLoading }: IntegrationPageHeaderProps) {
  return (
    <div className="flex items-center gap-4">
      <div className="flex items-center gap-4">
        <div className="h-12 w-12 rounded-ds-12 flex items-center justify-center bg-white border border-border/50 shrink-0">
          {logo}
        </div>
        <div>
          <h1 className="text-2xl font-semibold">{name}</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{description}</p>
        </div>
      </div>
      {isLoading && (
        <div className="ml-auto shrink-0">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  );
}
