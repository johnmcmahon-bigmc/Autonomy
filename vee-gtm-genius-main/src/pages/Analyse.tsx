import { useState } from 'react';
import { subDays } from 'date-fns';
import { usePageHeader } from '@/components/ui/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AnalyseFilters from '@/components/analyse/AnalyseFilters';
import BriefingTab from '@/components/analyse/BriefingTab';
import MetricsTab from '@/components/analyse/MetricsTab';
import ValueAuditSheet from '@/components/analyse/ValueAuditSheet';
import PillarBreakdownSheet from '@/components/analyse/PillarBreakdownSheet';
import { ANALYSE_DEMO } from '@/components/analyse/demoData';
import type { AnalyseFilters as Filters } from '@/components/analyse/types';

export default function Analyse() {
  usePageHeader('Analyse', 'Real-time quantification of agentic ROI, strategic alignment, and operational velocity.');

  const [filters, setFilters] = useState<Filters>(() => {
    const to = new Date();
    const from = subDays(to, 90);
    return { roleLens: 'ceo-coo', dateRange: { from, to } };
  });
  const [valueAuditOpen, setValueAuditOpen] = useState(false);
  const [pillarSheetOpen, setPillarSheetOpen] = useState(false);
  const [activePillarId, setActivePillarId] = useState<string | null>(null);

  const openPillarBreakdown = (id: string) => {
    setValueAuditOpen(false);
    setActivePillarId(id);
    setPillarSheetOpen(true);
  };

  const openValueAudit = () => {
    setPillarSheetOpen(false);
    setValueAuditOpen(true);
  };

  return (
    <div className="space-y-1">
      {/* Page header with filters */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-2 pt-12 sm:pt-0">
        <div>
          <h1 className="text-[40px] font-extrabold leading-tight tracking-tight text-foreground">Analyse</h1>
          <p className="text-sm text-muted-foreground mt-1.5">
            Measure impact, quantify value, and align to strategy.
          </p>
        </div>
        <AnalyseFilters filters={filters} onChange={setFilters} />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="briefing">
        <TabsList>
          <TabsTrigger value="briefing">The Briefing</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
        </TabsList>

        <TabsContent value="briefing">
          <BriefingTab data={ANALYSE_DEMO} />
        </TabsContent>

        <TabsContent value="metrics">
          <MetricsTab
            data={ANALYSE_DEMO}
            filters={filters}
            onOpenValueAudit={openValueAudit}
            onOpenPillarBreakdown={openPillarBreakdown}
          />
        </TabsContent>
      </Tabs>

      {/* Slide-out sheets */}
      <ValueAuditSheet
        open={valueAuditOpen}
        onClose={() => setValueAuditOpen(false)}
        data={ANALYSE_DEMO.valueAudit}
        filters={filters}
      />

      <PillarBreakdownSheet
        open={pillarSheetOpen}
        onClose={() => setPillarSheetOpen(false)}
        data={activePillarId ? ANALYSE_DEMO.pillarBreakdowns[activePillarId] ?? null : null}
        filters={filters}
      />
    </div>
  );
}
