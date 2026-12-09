import React, { useState, useEffect } from "react"
import { supabase } from "@/integrations/supabase/client"
import { useAuth } from "@/contexts/AuthContext"
import { useToast } from "@/hooks/use-toast"
import { PageHeader } from "@/components/ui/page-header"
import { MissionElement, ElementLink, NarrativeUpdate, TreeNode as TreeNodeType } from '@/types/missionTypes'
import { buildTree } from '@/utils/treeUtils'
import { TreeNode } from '@/components/mission/TreeNode'
import { ElementSelectionModal } from '@/components/mission/ElementSelectionModal'
import { EpicCreationModal } from '@/components/mission/EpicCreationModal'
import { MissionOwnerAssignment } from '@/components/mission/MissionOwnerAssignment'
import { ImportableEpic } from '@/hooks/useMissionImport'
import { useSlackNotifications } from '@/hooks/useSlackNotifications'
import { Target, Filter, Eye, EyeOff, Plus, BarChart3, Download } from "@/components/icons/ds";
import { VeeLayers } from '@/components/icons/VeeIcons';
import { CustomSparklesIcon } from '@/components/stars/canvas/icons/FlowIcons'
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { setRLSContext, ensureRLSContext } from '@/lib/supabaseRLS'
import { useCurrentProduct } from '@/hooks/useCurrentProduct'
import SEO from "@/components/SEO";
import EmptyState from "@/components/ui/empty-state"

export default function MeasureYourMission() {
  const { user } = useAuth()
  const { toast } = useToast()
  const { sendMissionAssignmentNotification } = useSlackNotifications()
  
  // States
  const [elements, setElements] = useState<MissionElement[]>([])
  const [narrativeUpdates, setNarrativeUpdates] = useState<Record<string, NarrativeUpdate[]>>({})
  const [elementLinks, setElementLinks] = useState<ElementLink[]>([])
  const [treeData, setTreeData] = useState<TreeNodeType[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedElements, setExpandedElements] = useState<Set<string>>(new Set())
  const [showForm, setShowForm] = useState(false)
  const [selectedElementType, setSelectedElementType] = useState<MissionElement['element_type']>('vision')
  const [parentElementId, setParentElementId] = useState<string | null>(null)
  const [editingElement, setEditingElement] = useState<MissionElement | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [isSelectionModalOpen, setIsSelectionModalOpen] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)
  const [showEpicCreation, setShowEpicCreation] = useState(false)
  const [visibleElementTypes, setVisibleElementTypes] = useState<Set<MissionElement['element_type']>>(
    new Set(['vision', 'mission', 'objective', 'key_result', 'initiative', 'milestone', 'task', 'activity', 'event', 'epic', 'gtm_motion'])
  )
  const [showElements, setShowElements] = useState(true)

  const { product, productId, loading: loadingProduct } = useCurrentProduct()

  useEffect(() => {
    if (user?.id && productId && !loadingProduct) {
      console.log('MeasureYourMission component mounted')
      console.log('User:', user)
      console.log('User ID for Supabase:', user?.id)
      loadMissionElements()
    }
  }, [user?.id, productId, loadingProduct])

  // Rebuild tree when elements or links change (for instant UI updates)
  useEffect(() => {
    if (elements.length > 0 || elementLinks.length > 0) {
      const tree = buildTree(elements, elementLinks)
      setTreeData(tree)
    }
  }, [elements, elementLinks])

  const loadMissionElements = async () => {
    try {
      setLoading(true)
      if (!user?.id) {
        setElements([])
        setTreeData([])
        setElementLinks([])
        return
      }
      if (!productId) {
        console.warn('No product selected; skipping mission elements load')
        setElements([])
        setTreeData([])
        setElementLinks([])
        return
      }

      console.log('Loading mission elements for product:', productId)
      
      // Fetch mission data via RLS-safe RPC
      const { data: missionData, error: missionError } = await (supabase.rpc as any)('get_mission_data_for_product', {
        p_user_id: user.id,
        p_product_id: productId
      });

      if (missionError) {
        console.error('get_mission_data_for_product error:', missionError);
        throw missionError;
      }

      const payload = (missionData as any) || {};
      const elementsData = (payload.elements || []) as any[];
      const linksData = (payload.links || []) as any[];
      const narrativeArr = (payload.narrative_updates || []) as any[];

      const mappedElements = (elementsData || []).map((el: any) => ({
        ...el,
        element_type: el.element_type as MissionElement['element_type'],
        status: el.status as MissionElement['status'],
      }));

      setElements(mappedElements);
      setElementLinks(linksData as ElementLink[]);

      const updatesByElement = narrativeArr.reduce((acc: Record<string, NarrativeUpdate[]>, update: any) => {
        const id = update.element_id;
        if (!acc[id]) acc[id] = [];
        acc[id].push(update as NarrativeUpdate);
        return acc;
      }, {});
      setNarrativeUpdates(updatesByElement);

      // Always show elements section after loading
      setShowElements(true);

      const tree = buildTree(mappedElements, linksData as ElementLink[]);
      setTreeData(tree)

    } catch (error: any) {
      console.error('Error loading mission elements:', error)
      toast({
        title: "Error",
        description: "Failed to load mission elements",
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  const handleMoveUp = async (elementId: string) => {
    try {
      const element = elements.find(el => el.id === elementId)
      if (!element) return

      const parentLink = elementLinks.find(link => link.child_element_id === elementId)
      const parentId = parentLink?.parent_element_id

      const siblings = elements
        .filter(el => {
          const link = elementLinks.find(l => l.child_element_id === el.id)
          return link?.parent_element_id === parentId
        })
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())

      const currentIndex = siblings.findIndex(el => el.id === elementId)
      if (currentIndex <= 0) return

      const prevElement = siblings[currentIndex - 1]

      // Optimistic UI: swap created_at locally
      const prevElements = elements
      const aTs = element.created_at
      const bTs = prevElement.created_at
      const newElements = prevElements.map(el =>
        el.id === elementId ? { ...el, created_at: bTs } :
        el.id === prevElement.id ? { ...el, created_at: aTs } :
        el
      )
      setElements(newElements)
      setTreeData(buildTree(newElements, elementLinks))

      // Persist in background
      await setRLSContext(user!.id)
      const { error } = await supabase.rpc('swap_mission_elements_order', {
        p_user_id: user!.id,
        p_element_id_a: elementId,
        p_element_id_b: prevElement.id,
      })

      if (error) {
        // Revert on error
        setElements(prevElements)
        setTreeData(buildTree(prevElements, elementLinks))
        throw error
      }
    } catch (error) {
      console.error('Error moving element up:', error)
      toast({
        title: "Error",
        description: "Failed to move element up",
        variant: "destructive"
      })
    }
  }

  const handleMoveDown = async (elementId: string) => {
    try {
      const element = elements.find(el => el.id === elementId)
      if (!element) return

      const parentLink = elementLinks.find(link => link.child_element_id === elementId)
      const parentId = parentLink?.parent_element_id

      const siblings = elements
        .filter(el => {
          const link = elementLinks.find(l => l.child_element_id === el.id)
          return link?.parent_element_id === parentId
        })
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())

      const currentIndex = siblings.findIndex(el => el.id === elementId)
      if (currentIndex >= siblings.length - 1) return

      const nextElement = siblings[currentIndex + 1]

      // Optimistic UI: swap created_at locally
      const prevElements = elements
      const aTs = element.created_at
      const bTs = nextElement.created_at
      const newElements = prevElements.map(el =>
        el.id === elementId ? { ...el, created_at: bTs } :
        el.id === nextElement.id ? { ...el, created_at: aTs } :
        el
      )
      setElements(newElements)
      setTreeData(buildTree(newElements, elementLinks))

      // Persist in background
      await setRLSContext(user!.id)
      const { error } = await supabase.rpc('swap_mission_elements_order', {
        p_user_id: user!.id,
        p_element_id_a: elementId,
        p_element_id_b: nextElement.id,
      })

      if (error) {
        // Revert on error
        setElements(prevElements)
        setTreeData(buildTree(prevElements, elementLinks))
        throw error
      }
    } catch (error) {
      console.error('Error moving element down:', error)
      toast({
        title: "Error",
        description: "Failed to move element down",
        variant: "destructive"
      })
    }
  }

  const handleDeleteElement = async (elementId: string) => {
    try {
      if (!user?.id) {
        toast({
          title: "Error",
          description: "You must be logged in to delete elements",
          variant: "destructive"
        })
        return
      }

      await setRLSContext(user.id)

      const { error } = await supabase.rpc('delete_mission_element_with_rls', {
        p_user_id: user.id,
        p_element_id: elementId
      })

      if (error) throw error

      toast({
        title: "Success",
        description: "Element deleted successfully"
      })

      await loadMissionElements()
    } catch (error) {
      console.error('Error deleting element:', error)
      toast({
        title: "Error",
        description: "Failed to delete element",
        variant: "destructive"
      })
    }
  }

  const handleToggleExpand = (elementId: string) => {
    const newExpanded = new Set(expandedElements)
    if (newExpanded.has(elementId)) {
      newExpanded.delete(elementId)
    } else {
      newExpanded.add(elementId)
    }
    setExpandedElements(newExpanded)
  }

  const handleExpandAll = () => {
    const allElementIds = new Set(elements.map(el => el.id))
    setExpandedElements(allElementIds)
    setShowElements(true)
  }

  const handleCollapseAll = () => {
    setExpandedElements(new Set())
    setShowElements(true)
  }

  const handleAddChild = (parentElementId: string, elementType: MissionElement['element_type']) => {
    setParentElementId(parentElementId)
    setSelectedElementType(elementType)
    setEditingElement(null)
    
    // Handle epic specially - show epic creation modal instead of regular form
    if (elementType === 'epic') {
      setShowForm(false)
      setShowEpicCreation(true)
    } else {
      setShowEpicCreation(false)
      setShowForm(true)
    }
  }

  const handleEdit = (element: MissionElement) => {
    setEditingElement(element)
    setSelectedElementType(element.element_type)
    setParentElementId(null)
    setShowForm(true)
  }

  const handleSaveElement = async (formData: any, elementType?: MissionElement['element_type']) => {
    const type = elementType || selectedElementType
    if (!type || !productId || !user?.id) return

    try {
      await setRLSContext(user.id)

      if (editingElement) {
        // Update existing element
        const { error } = await supabase.rpc('update_mission_element_with_rls', {
          p_user_id: user.id,
          p_element_id: editingElement.id,
          p_patch: JSON.stringify({
            title: formData.title,
            description: formData.description,
            due_date: formData.due_date,
            status: formData.status,
            progress_percentage: formData.progress_percentage,
            target_value: formData.target_value,
            target_metric: formData.target_metric,
            cost: formData.cost,
            target_audience: formData.target_audience,
            event_type: formData.event_type,
            activity_type: formData.activity_type,
            owner_id: formData.owner_id,
            updated_at: new Date().toISOString()
          })
        })

        if (error) {
          console.error('Error updating mission element:', error)
          toast({
            title: "Error",
            description: "Failed to update element",
            variant: "destructive"
          })
          return
        }

        toast({
          title: "Success", 
          description: "Element updated successfully"
        })
      } else {
        // Create new element
        const { error } = await supabase.rpc('insert_mission_element_with_link', {
          p_user_id: user.id,
          p_title: formData.title,
          p_element_type: type,
          p_product_id: productId,
          p_description: formData.description || null,
          p_status: formData.status || 'on_track',
          p_due_date: formData.due_date || null,
          p_progress_percentage: formData.progress_percentage || 0,
          p_target_value: formData.target_value || null,
          p_current_value: null,
          p_target_metric: formData.target_metric || null,
          p_cost: formData.cost || null,
          p_target_audience: formData.target_audience || null,
          p_event_type: formData.event_type || null,
          p_activity_type: formData.activity_type || null,
          p_date_established: null,
          p_event_date: null,
          p_owner_id: formData.owner_id || null,
          p_parent_element_id: parentElementId
        })

        if (error) {
          console.error('Error creating mission element:', error)
          toast({
            title: "Error",
            description: "Failed to create element",
            variant: "destructive"
          })
          return
        }

        toast({
          title: "Success",
          description: "Element created successfully"
        })
      }

      await loadMissionElements()
      setShowForm(false)
      setEditingElement(null)
      setParentElementId(null)
    } catch (error) {
      console.error('Error saving mission element:', error)
      toast({
        title: "Error",
        description: "Failed to save element",
        variant: "destructive"
      })
    }
  }

  const handleImportEpic = async (epic: ImportableEpic) => {
    if (!user?.id || !productId) return

    try {
      // Ensure RLS context is set reliably
      const ok = await ensureRLSContext(user.id)
      if (!ok) {
        toast({ title: "Auth error", description: "Could not authenticate with database", variant: "destructive" })
        return
      }

      // Minimal required payload for RPC to avoid type coercion issues
      const args: any = {
        p_user_id: user.id,
        p_title: epic.name,
        p_element_type: 'epic',
        p_product_id: productId,
        p_description: epic.description || null,
        p_status: epic.status === 'completed' ? 'completed' : 'on_track',
        p_due_date: epic.date ? new Date(epic.date).toISOString().split('T')[0] : null,
        p_progress_percentage: 0,
        // Store source information for displaying icons
        p_target_audience: `Source: ${epic.source}`,
        // Store source data in activity_type for future reference
        p_activity_type: epic.sourceData ? JSON.stringify(epic.sourceData) : null
      }
      if (parentElementId) args.p_parent_element_id = parentElementId

      const { error } = await supabase.rpc('insert_mission_element_with_link', args)

      if (error) {
        console.error('insert_mission_element_with_link error:', error)
        throw error
      }

      toast({
        title: "Success",
        description: `Epic "${epic.name}" linked successfully`
      })
      await loadMissionElements()
      setShowEpicCreation(false)

    } catch (error) {
      console.error('Error importing epic:', error)
      toast({
        title: "Error",
        description: "Failed to import epic",
        variant: "destructive"
      })
    }
  }

  const handleOwnerAssignment = async (elementId: string, newOwnerId: string | null) => {
    if (!user?.id || !productId) return

    const element = elements.find(e => e.id === elementId)
    if (!element) return

    try {
      await setRLSContext(user.id)

      const { error } = await supabase.rpc('update_mission_element_with_rls', {
        p_user_id: user.id,
        p_element_id: elementId,
        p_patch: JSON.stringify({ owner_id: newOwnerId })
      })

      if (error) throw error

      // Send Slack notification if owner is assigned (not unassigned)
      if (newOwnerId && productId) {
        await sendMissionAssignmentNotification(
          productId,
          newOwnerId,
          {
            title: element.title,
            element_type: element.element_type,
            due_date: element.due_date || undefined,
            id: element.id
          }
        )
      }

      await loadMissionElements()

    } catch (error) {
      console.error('Error updating owner:', error)
      toast({
        title: "Error",
        description: "Failed to update owner",
        variant: "destructive"
      })
    }
  }

  const handleInlineUpdate = async (elementId: string, field: string, value: any) => {
    if (!user?.id) return

    try {
      await setRLSContext(user.id)

      const patch: any = { [field]: value }
      
      const { error } = await supabase.rpc('update_mission_element_with_rls', {
        p_user_id: user.id,
        p_element_id: elementId,
        p_patch: JSON.stringify(patch)
      })

      if (error) throw error

      // Update local state immediately for instant feedback
      setElements(prevElements => 
        prevElements.map(el => 
          el.id === elementId 
            ? { ...el, [field]: value, updated_at: new Date().toISOString() }
            : el
        )
      )

      toast({
        title: "Saved",
        description: `${field === 'title' ? 'Title' : 'Description'} updated successfully`
      })

    } catch (error) {
      console.error('Error updating element:', error)
      toast({
        title: "Error",
        description: "Failed to save changes",
        variant: "destructive"
      })
      // Reload to revert to saved state
      await loadMissionElements()
    }
  }

  const getAllowedRootTypes = (): MissionElement['element_type'][] => {
    return ['vision', 'mission', 'objective', 'initiative', 'epic', 'gtm_motion']
  }

  const ElementForm = ({ element, elementType }: { element?: MissionElement | null, elementType: MissionElement['element_type'] }) => {
    const [formData, setFormData] = useState({
      title: element?.title || '',
      description: element?.description || '',
      due_date: element?.due_date || '',
      status: element?.status || 'on_track',
      progress_percentage: element?.progress_percentage || 0,
      target_value: element?.target_value || 0,
      target_metric: element?.target_metric || '',
      cost: element?.cost || 0,
      target_audience: element?.target_audience || '',
      event_type: element?.event_type || 'other',
      activity_type: element?.activity_type || 'other',
      owner_id: element?.owner_id || '',
    })

    return (
      <div className="space-y-4">
        <div>
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="Enter title"
          />
        </div>

        <div>
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Enter description"
            rows={3}
          />
        </div>

        {elementType !== 'vision' && elementType !== 'mission' && (
          <>
            <div>
              <Label htmlFor="due_date">Due Date</Label>
              <Input
                id="due_date"
                type="date"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="status">Status</Label>
              <Select value={formData.status} onValueChange={(value: MissionElement['status']) => setFormData({ ...formData, status: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="on_track">On Track</SelectItem>
                  <SelectItem value="at_risk">At Risk</SelectItem>
                  <SelectItem value="off_track">Off Track</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="not_started">Not Started</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="progress">Progress %</Label>
              <Input
                id="progress"
                type="number"
                min="0"
                max="100"
                value={formData.progress_percentage}
                onChange={(e) => setFormData({ ...formData, progress_percentage: parseInt(e.target.value) || 0 })}
              />
            </div>
          </>
        )}

        {(elementType === 'key_result' || elementType === 'objective') && (
          <>
            <div>
              <Label htmlFor="target_value">Target Value</Label>
              <Input
                id="target_value"
                type="number"
                value={formData.target_value}
                onChange={(e) => setFormData({ ...formData, target_value: parseInt(e.target.value) || 0 })}
                placeholder="Enter target value"
              />
            </div>
            <div>
              <Label htmlFor="target_metric">Target Metric</Label>
              <Input
                id="target_metric"
                value={formData.target_metric}
                onChange={(e) => setFormData({ ...formData, target_metric: e.target.value })}
                placeholder="e.g., customers, revenue, users"
              />
            </div>
          </>
        )}

        {elementType === 'event' && (
          <>
            <div>
              <Label htmlFor="event_type">Event Type</Label>
              <Select value={formData.event_type} onValueChange={(value) => setFormData({ ...formData, event_type: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="conference">Conference</SelectItem>
                  <SelectItem value="webinar">Webinar</SelectItem>
                  <SelectItem value="workshop">Workshop</SelectItem>
                  <SelectItem value="meeting">Meeting</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="cost">Cost</Label>
              <Input
                id="cost"
                type="number"
                value={formData.cost}
                onChange={(e) => setFormData({ ...formData, cost: parseInt(e.target.value) || 0 })}
                placeholder="Enter cost"
              />
            </div>

            <div>
              <Label htmlFor="target_audience">Target Audience</Label>
              <Input
                id="target_audience"
                value={formData.target_audience}
                onChange={(e) => setFormData({ ...formData, target_audience: e.target.value })}
                placeholder="Who is this event for?"
              />
            </div>
          </>
        )}

        {elementType === 'activity' && (
          <div>
            <Label htmlFor="activity_type">Activity Type</Label>
            <Select value={formData.activity_type} onValueChange={(value) => setFormData({ ...formData, activity_type: value })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="checklist">Checklist</SelectItem>
                <SelectItem value="campaign">Campaign</SelectItem>
                <SelectItem value="content">Content</SelectItem>
                <SelectItem value="research">Research</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {(elementType === 'gtm_motion' || elementType === 'epic') && (
          <>
            <div>
              <Label htmlFor="cost">Budget</Label>
              <Input
                id="cost"
                type="number"
                value={formData.cost}
                onChange={(e) => setFormData({ ...formData, cost: parseInt(e.target.value) || 0 })}
                placeholder="Enter budget"
              />
            </div>

            <div>
              <Label htmlFor="target_audience">Target Audience</Label>
              <Input
                id="target_audience"
                value={formData.target_audience}
                onChange={(e) => setFormData({ ...formData, target_audience: e.target.value })}
                placeholder="Who is the target audience?"
              />
            </div>
          </>
        )}

        {/* Owner Assignment */}
        {productId && elementType !== 'vision' && elementType !== 'mission' && (
          <MissionOwnerAssignment
            productId={productId}
            currentOwnerId={formData.owner_id}
            onOwnerChange={(ownerId) => setFormData({ ...formData, owner_id: ownerId || '' })}
          />
        )}

        <div className="flex gap-2">
          <Button onClick={() => handleSaveElement(formData)}>
            {element ? 'Update' : 'Create'} {elementType.replace('_', ' ')}
          </Button>
          <Button variant="outline" onClick={() => setShowForm(false)}>
            Cancel
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      <SEO title="Measure Your Mission®" description="Measure Your Mission transforms your mission statement into a dynamic framework by aligning vision, mission, and objectives with measurable Key Results (OKRs)." />
      <PageHeader 
        title="Measure Your Mission®"
      />

      {/* Page Description */}
      <div className="mb-6">
        <p className="text-muted-foreground">
          Measure Your Mission transforms your mission statement into a dynamic framework by aligning vision, mission, and objectives with measurable Key Results (OKRs). This adaptive tool ensures continuous evaluation and realignment to drive meaningful outcomes, even as strategies evolve.
        </p>
      </div>

      {/* Enhanced Mission Control Toolbar - Mobile Optimized */}
      <div className="sticky top-16 z-10 bg-background/95 backdrop-blur-sm border-b border-border/50 -mx-6 px-3 sm:px-6 py-3 sm:py-4 mb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <Button 
              variant="outline" 
              size="sm"
              className="gap-2 text-xs h-9 sm:h-8 min-w-0 bg-background text-foreground border-border hover:bg-muted"
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter className="w-4 h-4 text-foreground" />
              <span className="hidden xs:inline text-foreground">Filter</span>
            </Button>
            
            {elements.length > 0 && (
              <>
                <Button 
                  variant="outline" 
                  size="sm"
                  className="gap-2 text-xs h-9 sm:h-8 min-w-0 bg-background text-foreground border-border hover:bg-muted"
                  onClick={handleExpandAll}
                >
                  <Eye className="w-4 h-4 text-foreground" />
                  <span className="hidden xs:inline text-foreground">Expand</span>
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  className="gap-2 text-xs h-9 sm:h-8 min-w-0 bg-background text-foreground border-border hover:bg-muted"
                  onClick={handleCollapseAll}
                >
                  <EyeOff className="w-4 h-4 text-foreground" />
                  <span className="hidden xs:inline text-foreground">Collapse</span>
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button 
              size="sm"
              className="gap-2 modern-cta w-full sm:w-auto h-9 sm:h-8"
              onClick={() => {
                setSelectedElementType(null)
                setParentElementId(null)
                setIsSelectionModalOpen(true)
              }}
            >
              <Plus className="w-4 h-4" />
              Add Element
            </Button>
          </div>
        </div>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="flex flex-wrap gap-2">
              <span className="text-sm font-medium text-muted-foreground mr-2 mb-2 sm:mb-0">Show:</span>
              {['vision', 'mission', 'objective', 'key_result', 'initiative', 'milestone', 'task', 'activity', 'event', 'epic', 'gtm_motion'].map((type) => (
                <Button
                  key={type}
                  variant={visibleElementTypes.has(type as any) ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    const newVisible = new Set(visibleElementTypes)
                    if (newVisible.has(type as any)) {
                      newVisible.delete(type as any)
                    } else {
                      newVisible.add(type as any)
                    }
                    setVisibleElementTypes(newVisible)
                  }}
                  className="text-xs h-8"
                >
                  {type.replace('_', ' ')}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Content */}
      <div className="space-y-6">
        {loading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="mt-2 text-muted-foreground">Loading mission elements...</p>
          </div>
        ) : treeData.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <EmptyState
              icon={CustomSparklesIcon}
              title="Build Your Mission Tree"
              description="Transform your vision into reality with structured objectives, key results, and initiatives. Start by creating your foundational elements."
            >
              <div className="flex flex-col sm:flex-row gap-3 mt-6">
                <Button
                  onClick={() => {
                    setSelectedElementType('vision')
                    setParentElementId(null)
                    setEditingElement(null)
                    setShowForm(true)
                  }}
                  className="gap-2 modern-cta"
                >
                  <Target className="h-4 w-4" />
                  Create Vision
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedElementType('objective')
                    setParentElementId(null)
                    setEditingElement(null)
                    setShowForm(true)
                  }}
                  className="gap-2 hover:bg-[hsl(var(--mission-objective))]/10 hover:border-[hsl(var(--mission-objective))]/30"
                >
                  <VeeLayers className="h-4 w-4" />
                  Add Objective
                </Button>
              </div>
            </EmptyState>
          </div>
        ) : (
          <div className="grid gap-3 sm:gap-4 lg:grid-cols-1">
             {treeData
               .filter(node => visibleElementTypes.has(node.element.element_type))
               .map((node, index) => (
               <TreeNode
                  key={node.element.id}
                  node={node}
                  narrativeUpdates={narrativeUpdates}
                  expandedElements={expandedElements}
                  onToggleExpand={handleToggleExpand}
                  onEdit={handleEdit}
                  onDelete={handleDeleteElement}
                  onAddChild={handleAddChild}
                  onMoveUp={handleMoveUp}
                  onMoveDown={handleMoveDown}
                  onOwnerAssign={handleOwnerAssignment}
                  onInlineUpdate={handleInlineUpdate}
                  siblingCount={treeData.length}
                  siblingIndex={index}
                  visibleElementTypes={visibleElementTypes}
                />
             ))}
          </div>
        )}
      </div>

      {/* Element Form Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingElement ? 'Edit' : 'Create'} {selectedElementType?.replace('_', ' ') || 'Element'}
            </DialogTitle>
          </DialogHeader>
          {selectedElementType && <ElementForm element={editingElement} elementType={selectedElementType} />}
        </DialogContent>
      </Dialog>

      {/* Element Selection Modal */}
      <ElementSelectionModal
        isOpen={isSelectionModalOpen}
        onClose={() => setIsSelectionModalOpen(false)}
        onSelectElement={(type) => {
          setSelectedElementType(type)
          if (type === 'epic') {
            setShowForm(false)
            setShowEpicCreation(true)
          } else {
            setShowEpicCreation(false)
            setShowForm(true)
          }
          setIsSelectionModalOpen(false)
        }}
        allowedTypes={getAllowedRootTypes()}
      />

      {/* Epic Creation Modal */}
      {productId && (
        <EpicCreationModal
          isOpen={showEpicCreation}
          onClose={() => setShowEpicCreation(false)}
          productId={productId}
          onCreateFromScratch={() => {
            setSelectedElementType('epic')
            setEditingElement(null)
            setParentElementId(null)
            setShowForm(true)
            setShowEpicCreation(false)
          }}
          onImportEpic={handleImportEpic}
        />
      )}
    </>
  )
}