export interface MissionElement {
  id: string
  title: string
  description?: string
  element_type: 'vision' | 'mission' | 'objective' | 'key_result' | 'initiative' | 'milestone' | 'task' | 'activity' | 'event' | 'epic' | 'gtm_motion'
  status: 'on_track' | 'at_risk' | 'off_track' | 'completed' | 'not_started' | 'cancelled'
  due_date?: string
  target_value?: number
  current_value?: number
  target_metric?: string
  progress_percentage: number
  cost?: number
  target_audience?: string
  event_type?: string
  activity_type?: string
  date_established?: string
  event_date?: string
  product_id: string
  owner_id?: string
  team_id?: string
  dependencies?: string[]
  blockers?: string[]
  metadata?: any
  linear_project_id?: string
  linear_synced_at?: string
  prep_sessions?: any
  created_at: string
  updated_at: string
}

export interface ElementLink {
  id: string
  parent_element_id: string
  child_element_id: string
  link_type: string
  created_at: string
}

export interface NarrativeUpdate {
  id: string
  element_id: string
  author_id: string
  content: string
  update_type: string
  metadata?: any
  created_at: string
}

export interface TreeNode {
  element: MissionElement
  children: TreeNode[]
}