export interface AgentMessage {
  id: string
  type: 'user' | 'agent' | 'system'
  content: string
  timestamp: Date
  actions?: AgentAction[]
  data?: any
}

export interface AgentAction {
  id: string
  label: string
  type: 'button' | 'card' | 'launch-type-card' | 'selection' | 'input' | 'textarea' | 'date'
  action: string
  data?: any
  logo?: string
  placeholder?: string
  primary?: boolean
}

export interface UnifiedAgentProps {
  agentName: string
  agentType: 'sales_copilot' | 'positioning_suggestions'
  avatarUrl?: string
  edgeFunctionName: string
  context: Record<string, any>
  initialGreeting?: string
  defaultMode?: 'fullscreen' | 'widget' | 'collapsed'
  onModeChange?: (mode: 'fullscreen' | 'widget' | 'collapsed') => void
  enableVoiceInput?: boolean
  enableFileUpload?: boolean
  suggestionsMode?: boolean
  className?: string
}
