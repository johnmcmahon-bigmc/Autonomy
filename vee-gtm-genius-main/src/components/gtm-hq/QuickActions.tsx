import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Wand2, RefreshCw, Target, MessageSquare } from '@/components/icons/ds';
import { Rocket } from 'lucide-react';
import { SectionHeading } from '@/components/gtm-hq/SectionHeading';

interface QuickAction {
  label: string;
  icon: React.ReactNode;
  href: string;
}

const ACTIONS: QuickAction[] = [
  { label: 'Refresh ICP', icon: <Target className="w-4 h-4 mr-2 shrink-0" />, href: '/icp' },
  { label: 'Add persona', icon: <Plus className="w-4 h-4 mr-2 shrink-0" />, href: '/personas' },
  { label: 'Update positioning', icon: <Wand2 className="w-4 h-4 mr-2 shrink-0" />, href: '/positioning-canvas' },
  { label: 'Refresh messaging', icon: <MessageSquare className="w-4 h-4 mr-2 shrink-0" />, href: '/messaging' },
  { label: 'Refresh battlecards', icon: <RefreshCw className="w-4 h-4 mr-2 shrink-0" />, href: '/battlecards' },
  { label: 'Plan a launch', icon: <Rocket className="w-4 h-4 mr-2 shrink-0" />, href: '/launch-plan' },
];

export function QuickActions() {
  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-4 sm:p-5">
        <SectionHeading index={7} title="Quick Actions" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {ACTIONS.map((action) => (
            <Button key={action.href} asChild variant="outline" size="sm" className="justify-start">
              <Link to={action.href} className="min-w-0">
                {action.icon}
                <span className="truncate">{action.label}</span>
              </Link>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
