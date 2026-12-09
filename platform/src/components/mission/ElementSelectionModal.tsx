import React from 'react'
import { MissionElement } from '@/types/missionTypes'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Target, Calendar, Clock, Star, Code, TrendingDown } from "@/components/icons/ds";
import { VeeActivity, VeeCircleCheck, VeeLayers, VeeTrendingUp } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons'

interface ElementSelectionModalProps {
  isOpen: boolean
  onClose: () => void
  onSelectElement: (elementType: MissionElement['element_type']) => void
  allowedTypes: MissionElement['element_type'][]
}

interface ElementTypeOption {
  type: MissionElement['element_type']
  label: string
  description: string
  icon: React.ReactNode
  category: 'strategic' | 'operational' | 'tactical'
}

const elementTypeOptions: ElementTypeOption[] = [
  {
    type: 'vision',
    label: 'Vision',
    description: 'Long-term aspirational description of what you want to achieve',
    icon: <Star className="h-5 w-5" />,
    category: 'strategic'
  },
  {
    type: 'mission',
    label: 'Mission',
    description: 'Core purpose and primary objective of your organization',
    icon: <Target className="h-5 w-5" />,
    category: 'strategic'
  },
  {
    type: 'objective',
    label: 'Objective',
    description: 'High-level goals that support your mission',
    icon: <VeeTrendingUp className="h-5 w-5" />,
    category: 'strategic'
  },
  {
    type: 'key_result',
    label: 'Key Result',
    description: 'Measurable outcomes that indicate objective achievement',
    icon: <VeeCircleCheck className="h-5 w-5" />,
    category: 'operational'
  },
  {
    type: 'initiative',
    label: 'Initiative',
    description: 'Strategic projects or programs to achieve key results',
    icon: <VeeActivity className="h-5 w-5" />,
    category: 'operational'
  },
  {
    type: 'epic',
    label: 'Epic',
    description: 'Large body of work broken down into smaller stories or tasks',
    icon: <Code className="h-5 w-5" />,
    category: 'operational'
  },
  {
    type: 'milestone',
    label: 'Milestone',
    description: 'Significant points or events in a project timeline',
    icon: <Calendar className="h-5 w-5" />,
    category: 'tactical'
  },
  {
    type: 'task',
    label: 'Task',
    description: 'Specific actionable items that need to be completed',
    icon: <VeeCircleCheck className="h-5 w-5" />,
    category: 'tactical'
  },
  {
    type: 'activity',
    label: 'Activity',
    description: 'Individual actions or processes within a task',
    icon: <CustomBoltIcon className="h-5 w-5" color="currentColor" />,
    category: 'tactical'
  },
  {
    type: 'event',
    label: 'Event',
    description: 'Scheduled occurrences or meetings related to your mission',
    icon: <Clock className="h-5 w-5" />,
    category: 'tactical'
  },
  {
    type: 'gtm_motion',
    label: 'GTM Motion',
    description: 'Go-to-market activities and campaigns',
    icon: <TrendingDown className="h-5 w-5" />,
    category: 'operational'
  }
]

const getCategoryColor = (category: string) => {
  switch (category) {
    case 'strategic': return 'text-[#594CE8] bg-[#F5F3FF]'
    case 'operational': return 'bg-[#594CE8] text-[#F8F8FF]'
    case 'tactical': return 'bg-[#52c49d] text-[#F8F8FF]'
    default: return 'text-[#676597] bg-[#F8F8FF]'
  }
}

export const ElementSelectionModal: React.FC<ElementSelectionModalProps> = ({
  isOpen,
  onClose,
  onSelectElement,
  allowedTypes
}) => {
  const allowedOptions = elementTypeOptions.filter(option => 
    allowedTypes.includes(option.type)
  )

  const groupedOptions = allowedOptions.reduce((acc, option) => {
    if (!acc[option.category]) {
      acc[option.category] = []
    }
    acc[option.category].push(option)
    return acc
  }, {} as Record<string, ElementTypeOption[]>)

  const categoryOrder = ['strategic', 'operational', 'tactical']

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <VeeLayers className="h-5 w-5" />
            Select Element Type
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {categoryOrder.map(category => {
            if (!groupedOptions[category]?.length) return null
            
            return (
              <div key={category} className="space-y-3">
                <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">
                  {category} Elements
                </h3>
                <div className="grid gap-2">
                  {groupedOptions[category].map(option => (
                    <Button
                      key={option.type}
                      variant="ghost"
                      className="justify-start h-auto p-4 hover:bg-muted/50"
                      onClick={() => {
                        onSelectElement(option.type)
                        onClose()
                      }}
                    >
                      <div className="flex items-start gap-3 text-left w-full">
                        <div className={`p-2 rounded-ds-8 ${getCategoryColor(option.category)}`}>
                          {option.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm">{option.label}</div>
                          <div className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            {option.description}
                          </div>
                        </div>
                      </div>
                    </Button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}