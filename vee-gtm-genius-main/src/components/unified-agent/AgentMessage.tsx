import React from 'react'
import { AgentMessage as AgentMessageType } from './types'

interface AgentMessageProps {
  message: AgentMessageType
  avatarUrl?: string
}

export const AgentMessageComponent: React.FC<AgentMessageProps> = ({ message, avatarUrl }) => {
  const isUser = message.type === 'user'
  const isSystem = message.type === 'system'
  
  return (
    <div className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      {!isUser && avatarUrl && (
        <img 
          src={avatarUrl} 
          alt="Agent" 
          className="w-8 h-8 rounded-full flex-shrink-0 mt-1"
        />
      )}
      <div className={`rounded-ds-8 p-3 max-w-[80%] ${
        isUser 
          ? 'bg-primary text-corp-violet-white' 
          : isSystem
          ? 'bg-muted/70'
          : 'bg-card/80 backdrop-blur-sm border border-[#E1DBFF]/30'
      }`}>
        <p className="text-sm whitespace-pre-wrap" style={isUser ? { WebkitTextFillColor: 'white' } : undefined}>{message.content}</p>
        <p className="text-xs opacity-70 mt-1" style={isUser ? { WebkitTextFillColor: 'white' } : undefined}>
          {message.timestamp.toLocaleTimeString()}
        </p>
      </div>
    </div>
  )
}
