import { LifeBuoy } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { ServiceArea } from '@/data/serviceAreaRegistry';

// Illustrative trigger + SLA per route (Phase-0 mock).
const ROUTE_DETAIL: Record<string, { trigger: string; sla: string; notify: string }> = {
  'Damp & mould specialist queue': { trigger: 'Hazard case + delay or complaint risk', sla: '2 hours', notify: 'Teams · Case queue' },
  'Duty manager': { trigger: 'Out-of-hours emergency', sla: 'Same day', notify: 'Teams · Callback' },
  'Safeguarding': { trigger: 'Child or adult at risk detected', sla: '4 hours', notify: 'MASH · Email' },
  'Complaints': { trigger: 'Explicit complaint or Ombudsman risk', sla: 'Next working day', notify: 'Case queue' },
  'Benefits caseworker': { trigger: 'Award change needing approval', sla: 'Same day', notify: 'Case queue' },
  'Welfare team': { trigger: 'Hardship or vulnerability', sla: 'Same day', notify: 'Email' },
  'Planning officer': { trigger: 'Non-standard application', sla: 'Next working day', notify: 'Case queue' },
  'Validation team': { trigger: 'Missing documents', sla: 'Next working day', notify: 'Email' },
  'Depot supervisor': { trigger: 'Repeat missed collection', sla: 'Same day', notify: 'In-cab · SMS' },
  'Rounds team': { trigger: 'Assisted collection setup', sla: 'Next working day', notify: 'Case queue' },
  'MASH': { trigger: 'Safeguarding concern', sla: '4 hours', notify: 'MASH' },
  'Duty social worker': { trigger: 'Urgent care need', sla: 'Same day', notify: 'Callback' },
  'Repairs call centre': { trigger: 'Status chase needing a human', sla: 'Same day', notify: 'Callback' },
};

export function TrainEscalationPanel({ area }: { area: ServiceArea }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground max-w-2xl">
        Where a live case transfers, under what trigger, with what SLA. Conversation Escalation nodes route
        to these named destinations — a transfer of responsibility, not just a notification.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {area.escalationRoutes.map((route) => {
          const d = ROUTE_DETAIL[route] ?? { trigger: 'Configured trigger', sla: 'Same day', notify: 'Case queue' };
          return (
            <Card key={route} className="p-4 bg-white/70 backdrop-blur-sm border-border/60">
              <div className="flex items-center gap-2">
                <LifeBuoy className="h-4 w-4" style={{ color: area.accent }} />
                <h3 className="text-sm font-semibold text-foreground">{route}</h3>
              </div>
              <p className="text-xs text-muted-foreground mt-2">{d.trigger}</p>
              <div className="flex items-center gap-2 mt-3">
                <Badge variant="outline" className="text-[10px] border-mt-warn/30 text-mt-warn">SLA {d.sla}</Badge>
                <span className="text-[11px] text-muted-foreground">{d.notify}</span>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
