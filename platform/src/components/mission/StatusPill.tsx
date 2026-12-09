import React from 'react'
import { MissionElement } from '@/types/missionTypes'
import { Badge } from "@/components/ui/badge"

interface StatusPillProps {
  status: MissionElement['status']
  className?: string
}

const statusConfig = {
  on_track: {
    label: 'On Track',
    className: 'bg-[hsl(var(--status-on-track))] text-corp-violet-white border-0 hover:bg-[hsl(var(--status-on-track))]/80'
  },
  at_risk: {
    label: 'At Risk',
    className: 'bg-[hsl(var(--status-at-risk))] text-corp-violet-white border-0 hover:bg-[hsl(var(--status-at-risk))]/80'
  },
  off_track: {
    label: 'Off Track',
    className: 'bg-[hsl(var(--status-off-track))] text-corp-violet-white border-0 hover:bg-[hsl(var(--status-off-track))]/80'
  },
  completed: {
    label: 'Completed',
    className: 'bg-[hsl(var(--status-completed))] text-corp-violet-white border-0 hover:bg-[hsl(var(--status-completed))]/80'
  },
  not_started: {
    label: 'Not Started',
    className: 'bg-[hsl(var(--status-not-started))] text-[hsl(var(--status-cancelled))] border-0 hover:bg-[hsl(var(--status-not-started))]/80'
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-[hsl(var(--status-cancelled))] text-corp-violet-white border-0 hover:bg-[hsl(var(--status-cancelled))]/80'
  },
}

export function StatusPill({ status, className }: StatusPillProps) {
  const config = statusConfig[status] || statusConfig.not_started
  
  return (
    <Badge 
      className={`text-xs font-medium px-2 py-1 ${config.className} ${className || ''}`}
    >
      {config.label}
    </Badge>
  )
}