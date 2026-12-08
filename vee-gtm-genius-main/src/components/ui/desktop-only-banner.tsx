import { Monitor } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

interface DesktopOnlyBannerProps {
  feature?: string;
}

export function DesktopOnlyBanner({ feature = 'This feature' }: DesktopOnlyBannerProps) {
  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardContent className="p-4 flex items-center gap-3">
        <Monitor className="h-5 w-5 text-primary shrink-0" />
        <p className="text-sm text-muted-foreground">
          {feature} is optimised for desktop. Please open this page on a larger screen for the full experience.
        </p>
      </CardContent>
    </Card>
  );
}
