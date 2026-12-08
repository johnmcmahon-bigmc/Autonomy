import * as React from 'react';
import type { LaunchTask } from '@/hooks/useLaunchTasks';
import type { LaunchStage } from '@/hooks/useLaunchStages';
import type { LaunchReadiness } from '@/hooks/useLaunchReadiness';
import { PlanOverviewCard } from './PlanOverviewCard';
import { WorkstreamCards } from './WorkstreamCards';
import { MilestoneTimelineStrip } from './MilestoneTimelineStrip';
import { PlanRightRail } from './PlanRightRail';

// PlanWorkspace = the redesigned Plan tab body. It frames the page with
// premium plan-overview + workstream + milestone components and slots the
// existing tasks UI in below as children, preserving the live task /
// stage / Slack functionality without rewriting it.

interface PlanWorkspaceProps {
  launchId: string;
  readiness: LaunchReadiness;
  stages: LaunchStage[];
  tasks: LaunchTask[];
  launchOwnerName: string | null;
  launchDate: string | null;
  /** The existing renderStagesContent output — keeps task CRUD untouched. */
  children?: React.ReactNode;
}

export function PlanWorkspace({
  launchId,
  readiness,
  stages,
  tasks,
  launchOwnerName,
  launchDate,
  children,
}: PlanWorkspaceProps) {
  return (
    <div className="space-y-6">
      <PlanOverviewCard readiness={readiness} />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] gap-6">
        <div className="space-y-6 min-w-0">
          <WorkstreamCards stages={stages} tasks={tasks} readiness={readiness} />
          <MilestoneTimelineStrip readiness={readiness} />
          {children && (
            <div className="space-y-6">{children}</div>
          )}
        </div>

        <PlanRightRail
          launchId={launchId}
          launchOwnerName={launchOwnerName}
          launchDate={launchDate}
        />
      </div>
    </div>
  );
}
