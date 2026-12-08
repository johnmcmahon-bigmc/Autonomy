import React from 'react'
import { Progress } from "@/components/ui/progress"

interface ProgressRAGProps {
  value: number | null | undefined
  status?: 'on_track' | 'at_risk' | 'off_track' | 'completed' | 'not_started' | 'cancelled'
  showLabel?: boolean
  className?: string
}

export function ProgressRAG({ value, status = 'on_track', showLabel = true, className }: ProgressRAGProps) {
  const safeValue = typeof value === 'number' && isFinite(value) ? Math.max(0, Math.min(100, value)) : 0

  const getProgressColor = () => {
    if (safeValue === 100 || status === 'completed') return 'hsl(var(--status-completed))'
    if (status === 'off_track') return 'hsl(var(--status-off-track))'
    if (status === 'at_risk') return 'hsl(var(--status-at-risk))'
    return 'hsl(var(--status-on-track))'
  }

  const getProgressBg = () => {
    return 'hsl(var(--muted))'
  }

  return (
    <div className={`space-y-1 ${className || ''}`}>
      {showLabel && (
        <div className="flex justify-between items-center">
          <span className="text-xs font-medium text-muted-foreground">Progress</span>
          <span className="text-xs font-semibold">{safeValue}%</span>
        </div>
      )}
      <div className="relative">
        <Progress 
          value={safeValue} 
          className="h-2"
          style={{
            backgroundColor: getProgressBg(),
          }}
        />
        <div 
          className="absolute top-0 left-0 h-full rounded-full transition-all duration-300"
          style={{
            width: `${safeValue}%`,
            backgroundColor: getProgressColor(),
          }}
        />
      </div>
    </div>
  )
}