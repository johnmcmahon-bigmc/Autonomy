import React from 'react'

interface AgentThinkingStateProps {
  avatarUrl: string
  agentName: string
}

export const AgentThinkingState: React.FC<AgentThinkingStateProps> = ({ avatarUrl, agentName }) => {
  return (
    <div className="flex items-center gap-3 mr-8">
      <img 
        src={avatarUrl} 
        alt={agentName}
        className="w-8 h-8 rounded-full animate-pulse"
      />
      <div className="bg-card/80 backdrop-blur-sm border border-[#E1DBFF]/30 rounded-ds-8 p-3">
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            <span className="animate-bounce" style={{ animationDelay: '0ms' }}>.</span>
            <span className="animate-bounce" style={{ animationDelay: '150ms' }}>.</span>
            <span className="animate-bounce" style={{ animationDelay: '300ms' }}>.</span>
          </div>
          <span className="text-sm text-muted-foreground">Thinking</span>
        </div>
      </div>
    </div>
  )
}
