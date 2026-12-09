import { MissionElement, ElementLink, TreeNode } from '@/types/missionTypes'

export function buildTree(
  elements: MissionElement[],
  elementLinks: ElementLink[]
): TreeNode[] {
  // Create a map for quick element lookup
  const elementMap = new Map<string, MissionElement>()
  elements.forEach(element => {
    elementMap.set(element.id, element)
  })

  // Create a map of parent -> children relationships
  const childrenMap = new Map<string, string[]>()
  const parentMap = new Map<string, string>()
  
  elementLinks.forEach(link => {
    if (!childrenMap.has(link.parent_element_id)) {
      childrenMap.set(link.parent_element_id, [])
    }
    childrenMap.get(link.parent_element_id)!.push(link.child_element_id)
    parentMap.set(link.child_element_id, link.parent_element_id)
  })

  // Find root elements (elements that are not children of any other element)
  const rootElements = elements.filter(element => !parentMap.has(element.id))
  const sortedRootElements = [...rootElements].sort((a, b) =>
    new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  )

  // Recursively build tree nodes
  function buildTreeNode(element: MissionElement): TreeNode {
    const childIds = childrenMap.get(element.id) || []
    const children = childIds
      .map(childId => elementMap.get(childId))
      .filter(Boolean)
      .map(child => buildTreeNode(child!))

    // Ensure children are consistently ordered by creation time
    children.sort((a, b) => new Date(a.element.created_at).getTime() - new Date(b.element.created_at).getTime())

    return {
      element,
      children
    }
  }

  // Build the tree starting from root elements
  return sortedRootElements.map(rootElement => buildTreeNode(rootElement))
}