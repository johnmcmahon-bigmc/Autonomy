import React from 'react'
import { MissionElement, NarrativeUpdate } from '@/types/missionTypes'
import { TypeIcon } from './TypeIcon'
import { StatusPill } from './StatusPill'
import { ProgressRAG } from './ProgressRAG'
import { Progress } from '@/components/ui/progress'
import { MissionOwnerAssignment } from './MissionOwnerAssignment'
import { InlineEditableField } from './InlineEditableField'
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { getIntegrationIconProps } from '@/lib/integrationIcons'
import { useEpicTaskStats } from '@/hooks/useEpicTaskStats'
import { ChevronDown, ChevronRight, ChevronUp, Plus, Edit, Trash2, Calendar, DollarSign, Users, Target, MessageSquare } from "@/components/icons/ds";

interface MissionCardProps {
  element: MissionElement
  narrativeUpdates: NarrativeUpdate[]
  hasChildren: boolean
  isExpanded: boolean
  depth: number
  siblingIndex: number
  siblingCount: number
  childElementTypes: MissionElement['element_type'][]
  onToggleExpand: () => void
  onEdit: () => void
  onDelete: () => void
  onAddChild: () => void
  onMoveUp: () => void
  onMoveDown: () => void
  onOwnerAssign?: (ownerId: string | null) => void
  onInlineUpdate?: (field: string, value: any) => Promise<void>
}

export function MissionCard({
  element,
  narrativeUpdates,
  hasChildren,
  isExpanded,
  depth,
  siblingIndex,
  siblingCount,
  childElementTypes,
  onToggleExpand,
  onEdit,
  onDelete,
  onAddChild,
  onMoveUp,
  onMoveDown,
  onOwnerAssign,
  onInlineUpdate
}: MissionCardProps) {
  // Fetch real progress for epics
  const { stats: epicStats } = useEpicTaskStats(
    element.element_type === 'epic' ? [element.title] : []
  );

  // Get the real progress if this is an epic with launch tasks
  const epicTaskStat = epicStats?.find(stat => stat.epicName === element.title);
  const actualProgress = epicTaskStat?.progressPercentage ?? element.progress_percentage;

  // Dynamic styling based on depth and type
  const marginLeft = `${depth * 2}rem`
  
  const gradientClass = element.element_type === 'vision' 
    ? 'border-l-[#594CE8] bg-gradient-to-r from-[#F5F3FF] to-[#F5F3FF] dark:from-[#594CE8]/30 dark:to-[#594CE8]/20' 
    : element.element_type === 'mission'
    ? 'border-l-[#0D4BA8] bg-gradient-to-r from-[#ECF5FF] to-[#ECF5FF] dark:from-[#0D4BA8]/30 dark:to-[#0D4BA8]/20'
    : element.element_type === 'objective'
    ? 'border-l-[#52c49d] bg-gradient-to-r from-[#F5F3FF] to-[#F5F3FF] dark:from-[#52c49d]/30 dark:to-[#52c49d]/20'
    : element.element_type === 'key_result'
    ? 'border-l-[#594CE8] bg-gradient-to-r from-[#F5F3FF] to-[#F5F3FF] dark:from-[#594CE8]/30 dark:to-[#594CE8]/20'
    : element.element_type === 'epic'
    ? 'border-l-[#0D4BA8] bg-white dark:bg-[#0c0c1d]'
    : 'border-l-muted-foreground/20 bg-gradient-to-r from-muted/30 to-background'

  const titleSizeClass = depth === 0 
    ? 'text-base md:text-lg font-semibold'  
    : 'text-sm font-medium'

  // Extract source information from target_audience field or use fallbacks
  const getSourceInfo = () => {
    // First check target_audience field
    if (element.target_audience && element.target_audience.startsWith('Source: ')) {
      const source = element.target_audience.replace('Source: ', '').toLowerCase();
      const sourceMap: Record<string, string> = {
        'productboard': 'Productboard',
        'prodpad': 'ProdPad', 
        'linear': 'Linear'
      };
      const displayName = sourceMap[source] || source;
      return getIntegrationIconProps(displayName);
    }
    
    // Fallback: try to extract from activity_type field (where JSON sourceData might be stored)
    if (element.activity_type) {
      try {
        const sourceData = JSON.parse(element.activity_type);
        if (sourceData && sourceData.source) {
          const sourceMap: Record<string, string> = {
            'productboard': 'Productboard',
            'prodpad': 'ProdPad', 
            'linear': 'Linear'
          };
          const displayName = sourceMap[sourceData.source.toLowerCase()] || sourceData.source;
          return getIntegrationIconProps(displayName);
        }
      } catch (e) {
        // Not JSON, ignore
      }
    }
    
    // For existing epics without source info, use smart defaults based on naming patterns
    if (element.element_type === 'epic') {
      // Common patterns for different tools
      if (element.title.includes('AI x PMM') || element.title.includes('Phase')) {
        return getIntegrationIconProps('Productboard');
      }
      if (element.title.toLowerCase().includes('linear') || element.title.includes('LIN-')) {
        return getIntegrationIconProps('Linear');
      }
      if (element.title.toLowerCase().includes('prodpad')) {
        return getIntegrationIconProps('ProdPad');
      }
      // Default fallback for epics - show Productboard icon
      return getIntegrationIconProps('Productboard');
    }
    
    return null;
  };

  const sourceIconProps = getSourceInfo();

  return (
    <Card 
      className={`group relative transition-all duration-200 hover:shadow-card border-l-4 modern-card
        ${gradientClass} 
        hover:shadow-card hover:border-l-primary/80
      `}
      style={{ marginLeft: depth > 0 ? marginLeft : '0' }}
    >
      <CardContent className="p-4 space-y-3">
        <div className="flex gap-3 min-h-[48px]">
          {/* Mobile-First Controls */}
          <div className="flex flex-col items-center gap-1 pt-1 min-w-[24px]">
            <Button
              variant="ghost"
              size="sm"
              className="p-0 h-6 w-6 hover:bg-muted text-foreground"
              onClick={onMoveUp}
              disabled={siblingIndex === 0}
            >
              <ChevronUp className="h-4 w-4 text-foreground" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="p-0 h-6 w-6 hover:bg-muted text-foreground"
              onClick={onMoveDown}
              disabled={siblingIndex === siblingCount - 1}
            >
              <ChevronDown className="h-4 w-4 text-foreground" />
            </Button>
          </div>

          {/* Expand/Collapse */}
          {hasChildren && (
            <Button
              variant="ghost"
              size="sm"
              className="p-0 h-8 w-8 hover:bg-muted mt-0.5 text-foreground"
              onClick={onToggleExpand}
            >
              {isExpanded ? (
                <ChevronDown className="h-5 w-5 text-foreground" />
              ) : (
                <ChevronRight className="h-5 w-5 text-foreground" />
              )}
            </Button>
          )}

          {/* Add Child */}
          {childElementTypes.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="p-0 h-8 w-8 hover:bg-muted mt-0.5 text-foreground"
              onClick={onAddChild}
            >
              <Plus className="h-5 w-5 text-foreground" />
            </Button>
          )}

          {/* Main Content - Mobile Optimized */}
          <div className="flex-1 min-w-0 space-y-3">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {/* Source Icon & Type Icon */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  {sourceIconProps && (
                    <img 
                      {...sourceIconProps}
                      className="w-5 h-5"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.style.display = 'none';
                      }}
                    />
                  )}
                  <TypeIcon type={element.element_type} className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  {onInlineUpdate ? (
                    <InlineEditableField
                      value={element.title}
                      onSave={(newValue) => onInlineUpdate('title', newValue)}
                      displayClassName={`${titleSizeClass} text-foreground font-medium -ml-2`}
                      placeholder="Enter title"
                    />
                  ) : (
                    <h3 className={`${titleSizeClass} text-foreground font-medium`}>
                      {element.title}
                    </h3>
                  )}
                  <div className="flex items-center gap-2 mt-1">
                    <StatusPill status={element.status} />
                    <span className="text-xs text-muted-foreground capitalize">
                      {element.element_type.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              </div>
              
              {/* Actions */}
              <div className="flex gap-1 transition-all duration-200">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 hover:bg-muted text-foreground"
                  onClick={onEdit}
                >
                  <Edit className="h-4 w-4 text-foreground" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 hover:bg-muted text-foreground"
                  onClick={onDelete}
                >
                  <Trash2 className="h-4 w-4 text-foreground" />
                </Button>
              </div>
            </div>

            {/* Description */}
            {onInlineUpdate ? (
              <InlineEditableField
                value={element.description || ''}
                onSave={(newValue) => onInlineUpdate('description', newValue)}
                multiline
                displayClassName="text-sm text-foreground/70 leading-relaxed -ml-2"
                placeholder="Add description..."
              />
            ) : element.description ? (
              <p className="text-sm text-foreground/70 leading-relaxed">
                {element.description}
              </p>
            ) : null}

            {/* Progress */}
            {(actualProgress > 0 || element.element_type === 'epic') && (
              <div className="space-y-1">
                {epicTaskStat && epicTaskStat.totalTasks > 0 && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-medium">
                      {epicTaskStat.completedTasks}/{epicTaskStat.totalTasks} ({epicTaskStat.progressPercentage}%)
                    </span>
                  </div>
                )}
                {element.element_type === 'epic' && epicTaskStat ? (
                  <Progress value={actualProgress} className="h-2" showZeroGradient />
                ) : (
                  <ProgressRAG 
                    value={actualProgress} 
                    status={element.status}
                    className="max-w-xs"
                    showLabel={!epicTaskStat || epicTaskStat.totalTasks === 0}
                  />
                )}
              </div>
            )}

            {/* Metrics Row */}
            <div className="flex flex-wrap items-center gap-4 text-xs text-foreground/60">
              {element.due_date && (
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-foreground/60" />
                  <span className="hidden sm:inline">{new Date(element.due_date).toLocaleDateString()}</span>
                  <span className="sm:hidden">{new Date(element.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                </div>
              )}
              {element.cost && (
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-foreground/60" />
                  <span>${element.cost.toLocaleString()}</span>
                </div>
              )}
              {element.target_audience && !element.target_audience.startsWith('Source: ') && (
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-foreground/60" />
                  <span className="truncate max-w-[150px]">{element.target_audience}</span>
                </div>
              )}
              {element.target_value && element.target_metric && (
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-foreground/60" />
                  <span>
                    {element.current_value || 0}/{element.target_value} {element.target_metric}
                  </span>
                </div>
              )}
            </div>

            {/* Owner & Updates */}
            <div className="flex items-center justify-between">
              <MissionOwnerAssignment 
                productId={element.product_id}
                currentOwnerId={element.owner_id}
                onOwnerChange={(ownerId) => onOwnerAssign?.(ownerId)}
              />
              
              {narrativeUpdates.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>{narrativeUpdates.length} update{narrativeUpdates.length !== 1 ? 's' : ''}</span>
                </div>
              )}
            </div>

            {/* Latest Update */}
            {narrativeUpdates.length > 0 && (
              <div className="bg-background/50 rounded-ds-8 p-3 border border-border/30">
                <p className="text-xs text-muted-foreground mb-1 font-medium">Latest Update:</p>
                <p className="text-xs text-foreground leading-relaxed">
                  {narrativeUpdates[0].content}
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}