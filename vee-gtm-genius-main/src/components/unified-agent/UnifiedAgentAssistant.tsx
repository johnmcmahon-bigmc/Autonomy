import React, { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { X, Send, Maximize2 } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { supabase } from '@/integrations/supabase/client'
import { useUser } from '@clerk/clerk-react'
import { useToast } from '@/hooks/use-toast'
import { AgentMessageComponent } from './AgentMessage'
import { AgentThinkingState } from './AgentThinkingState'
import { AgentMessage, UnifiedAgentProps } from './types'
import willAvatar from '@/assets/will-avatar.png'

export const UnifiedAgentAssistant: React.FC<UnifiedAgentProps> = ({
  agentName,
  edgeFunctionName,
  context,
  initialGreeting,
  defaultMode = 'widget',
  onModeChange,
  avatarUrl = willAvatar,
  className = ''
}) => {
  const { user } = useUser()
  const { toast } = useToast()
  const [messages, setMessages] = useState<AgentMessage[]>([])
  const [query, setQuery] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [mode, setMode] = useState(defaultMode)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (initialGreeting && messages.length === 0) {
      setMessages([{
        id: Date.now().toString(),
        type: 'agent',
        content: initialGreeting,
        timestamp: new Date()
      }])
    }
  }, [initialGreeting])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim() || !user || isLoading) return

    const userQuery = query.trim()
    setQuery('')
    setIsLoading(true)

    // Add user message
    const userMsg: AgentMessage = {
      id: Date.now().toString(),
      type: 'user',
      content: userQuery,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMsg])

    try {
      const { data, error } = await supabase.functions.invoke(edgeFunctionName, {
        body: {
          query: userQuery,
          message: userQuery,
          ...context,
          user_id: user.id
        }
      })

      if (error) {
        // Check for specific error types
        if (error.message?.includes('Rate limit') || error.message?.includes('429')) {
          throw new Error('AI service is temporarily busy. Please try again in a moment.')
        }
        if (error.message?.includes('credits') || error.message?.includes('402')) {
          throw new Error('AI credits exhausted. Please contact support to add more credits.')
        }
        throw error
      }

      const agentMsg: AgentMessage = {
        id: (Date.now() + 1).toString(),
        type: 'agent',
        content: data.response || data.answer || data.content || 'No response generated',
        timestamp: new Date(),
        actions: data.actions || []
      }

      setMessages(prev => [...prev, agentMsg])

    } catch (error) {
      console.error('Agent error:', error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to get response. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleModeChange = (newMode: 'fullscreen' | 'widget' | 'collapsed') => {
    setMode(newMode)
    onModeChange?.(newMode)
  }

  // Collapsed mode
  if (mode === 'collapsed') {
    return (
      <Button
        onClick={() => handleModeChange('widget')}
        className={`fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-card-lg bg-gradient-to-r from-primary to-[#594CE8] hover:from-primary/90 hover:to-[#594CE8]/90 border-2 border-white/20 ${className}`}
      >
        <img src={avatarUrl} alt={agentName} className="w-8 h-8 rounded-full" />
      </Button>
    )
  }

  // Widget mode
  if (mode === 'widget') {
    return (
      <Card className={`fixed bottom-6 right-6 w-96 h-[600px] shadow-card-lg flex flex-col bg-gradient-to-br from-background/95 via-[#F5F3FF]/70 to-[#F5F3FF]/80 backdrop-blur-[15px] border-[#E1DBFF]/70 ${className}`}>
        <CardHeader className="pb-3 flex-shrink-0 bg-gradient-to-r from-[#F5F3FF]/80 to-[#F5F3FF]/70 border-b border-[#E1DBFF]/60">
          <CardTitle className="flex items-center gap-2 text-sm">
            <img 
              src={avatarUrl} 
              alt={agentName}
              className="w-5 h-5 rounded-full flex-shrink-0"
            />
            {agentName}
            <div className="ml-auto flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleModeChange('fullscreen')}
                className="h-7 px-2 text-xs"
              >
                <Maximize2 className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleModeChange('collapsed')}
                className="h-7 w-7 p-0"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          </CardTitle>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col pt-0 gap-4 overflow-hidden">
          <ScrollArea className="flex-1 pr-2" ref={scrollAreaRef}>
            <div className="space-y-4 py-4">
              {messages.map((msg) => (
                <div key={msg.id} className="space-y-3">
                  <AgentMessageComponent message={msg} avatarUrl={avatarUrl} />
                </div>
              ))}
              {isLoading && <AgentThinkingState avatarUrl={avatarUrl} agentName={agentName} />}
              <div ref={bottomRef} />
            </div>
          </ScrollArea>

          <form onSubmit={handleSubmit} className="flex gap-2 flex-shrink-0">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything..."
              disabled={isLoading}
              className="flex-1"
            />
            <Button
              type="submit"
              disabled={isLoading || !query.trim()}
              size="sm"
              className="rounded-full"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    )
  }

  // Fullscreen mode
  return (
    <div className={`fixed inset-0 bg-gradient-to-br from-background via-[#F5F3FF]/40 to-[#F5F3FF]/50 z-50 flex flex-col ${className}`}>
      <div className="border-b bg-gradient-to-r from-[#F5F3FF]/60 to-[#F5F3FF]/50 backdrop-blur-sm border-[#E1DBFF]/50">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <img 
                src={avatarUrl} 
                alt={agentName}
                className="w-16 h-16 rounded-full object-cover border-2 border-white/20"
              />
              <div>
                <h1 className="text-2xl font-bold text-[#594CE8]">{agentName}</h1>
                <p className="text-sm text-[#594CE8]">AI Assistant</p>
              </div>
            </div>
            <Button
              variant="ghost"
              onClick={() => handleModeChange('widget')}
              className="h-10 w-10 p-0"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex-1 container mx-auto px-4 py-6 flex flex-col max-w-4xl overflow-hidden">
        <ScrollArea className="flex-1 pr-4" ref={scrollAreaRef}>
          <div className="space-y-6 py-2">
            {messages.map((msg) => (
              <AgentMessageComponent key={msg.id} message={msg} avatarUrl={avatarUrl} />
            ))}
            {isLoading && <AgentThinkingState avatarUrl={avatarUrl} agentName={agentName} />}
            <div ref={bottomRef} />
          </div>
        </ScrollArea>

        <form onSubmit={handleSubmit} className="mt-6">
          <div className="flex items-center bg-muted/50 border rounded-full px-6 py-3 gap-3 max-w-4xl mx-auto">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything..."
              disabled={isLoading}
              className="flex-1 border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 text-lg"
            />
            <Button
              type="submit"
              disabled={isLoading || !query.trim()}
              className="rounded-full p-0 w-10 h-10 flex-shrink-0"
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5" />
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
