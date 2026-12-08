import React, { useState } from 'react'
import { TreeNode as TreeNodeType, MissionElement, NarrativeUpdate } from '@/types/missionTypes'
import { ElementSelectionModal } from './ElementSelectionModal'
import { MissionCard } from './MissionCard'

interface TreeNodeProps {
  node: TreeNodeType
  depth?: number
  narrativeUpdates: Record<string, NarrativeUpdate[]>
  expandedElements: Set<string>
  onToggleExpand: (elementId: string) => void
  onEdit: (element: MissionElement) => void
  onDelete: (elementId: string) => void
  onAddChild: (parentElementId: string, elementType: MissionElement['element_type']) => void
  onMoveUp: (elementId: string) => void
  onMoveDown: (elementId: string) => void
  onOwnerAssign?: (elementId: string, ownerId: string | null) => void
  onInlineUpdate?: (elementId: string, field: string, value: any) => Promise<void>
  siblingCount?: number
  siblingIndex?: number
  visibleElementTypes?: Set<MissionElement['element_type']>
}


const BELOW_MISSION_TYPES: MissionElement['element_type'][] = [
  'objective',
  'key_result',
  'initiative',
  'milestone',
  'task',
  'activity',
  'event',
  'epic',
  'gtm_motion',
]

const getChildElementTypes = (parentType: MissionElement['element_type']): MissionElement['element_type'][] => {
  if (parentType === 'vision') {
    // Vision can only have one Mission as its child
    return ['mission']
  }
  // For mission and any nodes below mission, allow any "below mission" type as children
  return BELOW_MISSION_TYPES
}

export const TreeNode: React.FC<TreeNodeProps> = ({
  node,
  depth = 0,
  narrativeUpdates,
  expandedElements,
  onToggleExpand,
  onEdit,
  onDelete,
  onAddChild,
  onMoveUp,
  onMoveDown,
  onOwnerAssign,
  onInlineUpdate,
  siblingCount = 1,
  siblingIndex = 0,
  visibleElementTypes
}) => {
  const [showElementModal, setShowElementModal] = useState(false)

  const isExpanded = expandedElements.has(node.element.id)
  const hasChildren = node.children.length > 0
  const elementUpdates = narrativeUpdates[node.element.id] || []
  const childElementTypes = getChildElementTypes(node.element.element_type)

  // Filter visible children
  const visibleChildren = visibleElementTypes 
    ? node.children.filter(child => visibleElementTypes.has(child.element.element_type))
    : node.children

  return (
    <div className={`mb-4 ${depth > 0 ? 'ml-8' : ''} group`}>
      <MissionCard
        element={node.element}
        narrativeUpdates={elementUpdates}
        hasChildren={hasChildren}
        isExpanded={isExpanded}
        depth={depth}
        siblingIndex={siblingIndex}
        siblingCount={siblingCount}
        childElementTypes={childElementTypes}
        onToggleExpand={() => onToggleExpand(node.element.id)}
        onEdit={() => onEdit(node.element)}
        onDelete={() => onDelete(node.element.id)}
        onAddChild={() => setShowElementModal(true)}
        onMoveUp={() => onMoveUp(node.element.id)}
        onMoveDown={() => onMoveDown(node.element.id)}
        onOwnerAssign={(ownerId) => onOwnerAssign?.(node.element.id, ownerId)}
        onInlineUpdate={onInlineUpdate ? (field, value) => onInlineUpdate(node.element.id, field, value) : undefined}
      />

      {/* Children */}
      {hasChildren && isExpanded && visibleChildren.length > 0 && (
        <div className="mt-4 relative">
          {/* Connection Line */}
          <div className="absolute left-4 top-0 bottom-4 w-px bg-gradient-to-b from-border via-border/50 to-transparent" />
          
          {visibleChildren.map((childNode, index) => (
            <TreeNode
              key={childNode.element.id}
              node={childNode}
              depth={depth + 1}
              narrativeUpdates={narrativeUpdates}
              expandedElements={expandedElements}
              onToggleExpand={onToggleExpand}
              onEdit={onEdit}
              onDelete={onDelete}
              onAddChild={onAddChild}
              onMoveUp={onMoveUp}
              onMoveDown={onMoveDown}
              onOwnerAssign={onOwnerAssign}
              onInlineUpdate={onInlineUpdate}
              siblingCount={visibleChildren.length}
              siblingIndex={index}
              visibleElementTypes={visibleElementTypes}
            />
          ))}
        </div>
      )}

      {/* Element Selection Modal */}
      <ElementSelectionModal
        isOpen={showElementModal}
        onClose={() => setShowElementModal(false)}
        onSelectElement={(elementType) => onAddChild(node.element.id, elementType)}
        allowedTypes={childElementTypes}
      />
    </div>
  )
}
