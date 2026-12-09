import React from 'react'
import { MissionElement } from '@/types/missionTypes'
import { Star, Target, Code, Calendar, Clock, TrendingDown } from "@/components/icons/ds";
import { VeeActivity, VeeCircleCheck, VeeTrendingUp } from '@/components/icons/VeeIcons';

interface TypeIconProps {
  type: MissionElement['element_type']
  className?: string
}

const iconMap = {
  vision: Star,
  mission: Target,
  objective: VeeTrendingUp,
  key_result: VeeCircleCheck,
  initiative: VeeActivity,
  epic: Code,
  milestone: Calendar,
  task: VeeCircleCheck,
  activity: VeeActivity,
  event: Clock,
  gtm_motion: TrendingDown,
}

const colorMap = {
  vision: 'text-[hsl(var(--mission-vision))]',
  mission: 'text-[hsl(var(--mission-mission))]',
  objective: 'text-[hsl(var(--mission-objective))]',
  key_result: 'text-[hsl(var(--mission-key-result))]',
  initiative: 'text-[hsl(var(--mission-initiative))]',
  epic: 'text-[hsl(var(--mission-epic))]',
  milestone: 'text-[hsl(var(--mission-milestone))]',
  task: 'text-[hsl(var(--mission-task))]',
  activity: 'text-[hsl(var(--mission-activity))]',
  event: 'text-[hsl(var(--mission-event))]',
  gtm_motion: 'text-[hsl(var(--mission-gtm))]',
}

export function TypeIcon({ type, className = "h-4 w-4" }: TypeIconProps) {
  const Icon = iconMap[type] || Target
  const colorClass = colorMap[type] || 'text-primary'
  
  return <Icon className={`${colorClass} ${className}`} />
}