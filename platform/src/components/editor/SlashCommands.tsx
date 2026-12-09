import { useState } from 'react'
import { Editor } from '@tiptap/react'
import { Command } from 'cmdk'
import { Wand2, RefreshCw, FileText, Brain, Lightbulb, Target, List, Code, Minus } from "@/components/icons/ds";
import { Variable, Heading1, Heading2, Heading3, ListOrdered, Quote, Bold, Italic, Strikethrough, Pilcrow } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons'
import { supabase } from '@/integrations/supabase/client'
import { useUser } from '@clerk/clerk-react'
import { useToast } from '@/hooks/use-toast'

interface SlashCommandsProps {
  editor: Editor
  query: string
  mode: 'formatting' | 'ai'
  onClose: () => void
  context?: {
    launch_id?: string
    product_id?: string
  }
}

interface Action {
  id: string
  label: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  action: (editor: Editor, context?: any) => Promise<void> | void
  needsSelection?: boolean
}

export function SlashCommands({ editor, query, mode, onClose, context }: SlashCommandsProps) {
  const [isExecuting, setIsExecuting] = useState<string | null>(null)
  const { user } = useUser()
  const { toast } = useToast()

  const executeAIAction = async (actionId: string, prompt: string, needsSelection = false) => {
    if (!user) return

    const selectedText = needsSelection ? editor.state.doc.textBetween(
      editor.state.selection.from,
      editor.state.selection.to
    ) : ''

    if (needsSelection && !selectedText.trim()) {
      toast({
        title: "Selection required",
        description: "Please select some text first",
        variant: "destructive"
      })
      return
    }

    try {
      setIsExecuting(actionId)

      const response = await supabase.functions.invoke('ai-assistant', {
        body: {
          action: 'process_text',
          prompt,
          text: selectedText || '',
          context: {
            ...context,
            editor_content: editor.getHTML()
          }
        }
      })

      if (response.error) throw response.error

      const result = response.data.result

      if (needsSelection && selectedText) {
        // Replace selected text
        editor
          .chain()
          .focus()
          .deleteSelection()
          .insertContent(result)
          .run()
      } else {
        // Insert at cursor
        editor
          .chain()
          .focus()
          .insertContent(result)
          .run()
      }

      toast({
        title: "Success",
        description: "AI action completed"
      })
    } catch (error) {
      console.error('AI action failed:', error)
      toast({
        title: "Error",
        description: "AI action failed. Please try again.",
        variant: "destructive"
      })
    } finally {
      setIsExecuting(null)
    }
  }

  const formattingActions: Action[] = [
    {
      id: 'heading1',
      label: 'Heading 1',
      description: 'Large section heading',
      icon: Heading1,
      action: (editor) => {
        editor.chain().focus().toggleHeading({ level: 1 }).run()
      }
    },
    {
      id: 'heading2',
      label: 'Heading 2',
      description: 'Medium section heading',
      icon: Heading2,
      action: (editor) => {
        editor.chain().focus().toggleHeading({ level: 2 }).run()
      }
    },
    {
      id: 'heading3',
      label: 'Heading 3',
      description: 'Small section heading',
      icon: Heading3,
      action: (editor) => {
        editor.chain().focus().toggleHeading({ level: 3 }).run()
      }
    },
    {
      id: 'paragraph',
      label: 'Paragraph',
      description: 'Regular text',
      icon: Pilcrow,
      action: (editor) => {
        editor.chain().focus().setParagraph().run()
      }
    },
    {
      id: 'bullet-list',
      label: 'Bullet List',
      description: 'Unordered list',
      icon: List,
      action: (editor) => {
        editor.chain().focus().toggleBulletList().run()
      }
    },
    {
      id: 'ordered-list',
      label: 'Numbered List',
      description: 'Ordered list',
      icon: ListOrdered,
      action: (editor) => {
        editor.chain().focus().toggleOrderedList().run()
      }
    },
    {
      id: 'quote',
      label: 'Quote',
      description: 'Block quote',
      icon: Quote,
      action: (editor) => {
        editor.chain().focus().toggleBlockquote().run()
      }
    },
    {
      id: 'code-block',
      label: 'Code Block',
      description: 'Code with syntax highlighting',
      icon: Code,
      action: (editor) => {
        editor.chain().focus().toggleCodeBlock().run()
      }
    },
    {
      id: 'divider',
      label: 'Divider',
      description: 'Horizontal rule',
      icon: Minus,
      action: (editor) => {
        editor.chain().focus().setHorizontalRule().run()
      }
    },
    {
      id: 'bold',
      label: 'Bold',
      description: 'Make text bold',
      icon: Bold,
      action: (editor) => {
        editor.chain().focus().toggleBold().run()
      }
    },
    {
      id: 'italic',
      label: 'Italic',
      description: 'Make text italic',
      icon: Italic,
      action: (editor) => {
        editor.chain().focus().toggleItalic().run()
      }
    },
    {
      id: 'strikethrough',
      label: 'Strikethrough',
      description: 'Strike through text',
      icon: Strikethrough,
      action: (editor) => {
        editor.chain().focus().toggleStrike().run()
      }
    }
  ]

  const aiActions: Action[] = [
    {
      id: 'generate',
      label: 'Generate content',
      description: 'Generate new content based on context',
      icon: Wand2,
      action: async () => {
        await executeAIAction(
          'generate',
          'Generate relevant content for this section based on the context and existing content. Keep it professional and concise.'
        )
      }
    },
    {
      id: 'rewrite',
      label: 'Rewrite selection',
      description: 'Rewrite selected text to improve clarity',
      icon: RefreshCw,
      needsSelection: true,
      action: async () => {
        await executeAIAction(
          'rewrite',
          'Rewrite the following text to be clearer, more professional, and engaging while maintaining the same meaning and key information:',
          true
        )
      }
    },
    {
      id: 'summarize',
      label: 'Summarize',
      description: 'Create a concise summary of selected text',
      icon: FileText,
      needsSelection: true,
      action: async () => {
        await executeAIAction(
          'summarize',
          'Create a concise, professional summary of the following text, highlighting the key points:',
          true
        )
      }
    },
    {
      id: 'proofread',
      label: 'Proofread',
      description: 'Check grammar and style of selected text',
      icon: VeeCircleCheck,
      needsSelection: true,
      action: async () => {
        await executeAIAction(
          'proofread',
          'Proofread and correct the following text for grammar, spelling, punctuation, and style. Maintain the original tone and meaning:',
          true
        )
      }
    },
    {
      id: 'expand',
      label: 'Expand ideas',
      description: 'Elaborate on selected text with more detail',
      icon: Lightbulb,
      needsSelection: true,
      action: async () => {
        await executeAIAction(
          'expand',
          'Expand on the following text with more detail, examples, and explanation while keeping it relevant and professional:',
          true
        )
      }
    },
    {
      id: 'tone',
      label: 'Adjust tone',
      description: 'Change tone to be more professional or casual',
      icon: Target,
      needsSelection: true,
      action: async () => {
        await executeAIAction(
          'tone',
          'Rewrite the following text with a more professional and engaging tone, suitable for business communications:',
          true
        )
      }
    }
  ]

  const insertActions: Action[] = [
    {
      id: 'insert-variable',
      label: 'Insert variable',
      description: 'Insert a dynamic variable',
      icon: Variable,
      action: () => {
        // Insert variable placeholder
        editor
          .chain()
          .focus()
          .insertContent('<span data-variable="product_name">{{product_name}}</span>')
          .run()
      }
    },
    {
      id: 'insert-template',
      label: 'Insert template',
      description: 'Insert a content template',
      icon: CustomBoltIcon,
      action: () => {
        const template = `
          <h2>What's New</h2>
          <ul>
            <li>Feature 1</li>
            <li>Feature 2</li>
          </ul>
          
          <h2>Improvements</h2>
          <ul>
            <li>Improvement 1</li>
            <li>Bug fix 1</li>
          </ul>
        `
        editor
          .chain()
          .focus()
          .insertContent(template)
          .run()
      }
    }
  ]

  const allActions = mode === 'ai' 
    ? aiActions 
    : [...formattingActions, ...insertActions]
  
  const filteredActions = query 
    ? allActions.filter(action => 
        action.label.toLowerCase().includes(query.toLowerCase()) ||
        action.description.toLowerCase().includes(query.toLowerCase())
      )
    : allActions

  return (
    <Command className="border rounded-ds-8 shadow-card bg-background max-w-sm">
      <Command.Input 
        placeholder="Search commands..." 
        value={query}
        className="border-0 focus:ring-0"
      />
      <Command.List className="max-h-64 overflow-y-auto p-2">
        {filteredActions.length === 0 && (
          <Command.Empty>No commands found.</Command.Empty>
        )}
        
        {mode === 'ai' ? (
          <Command.Group heading="AI Actions">
            {filteredActions.map(action => {
              const Icon = action.icon
              const isActionExecuting = isExecuting === action.id
              
              return (
                <Command.Item
                  key={action.id}
                  onSelect={() => {
                    action.action(editor)
                    onClose()
                  }}
                  disabled={isActionExecuting}
                  className="flex items-center gap-3 p-2 cursor-pointer hover:bg-accent rounded"
                >
                  {isActionExecuting ? (
                    <Brain className="w-4 h-4 animate-pulse text-primary" />
                  ) : (
                    <Icon className="w-4 h-4 text-muted-foreground" />
                  )}
                  <div>
                    <div className="font-medium">{action.label}</div>
                    <div className="text-sm text-muted-foreground">{action.description}</div>
                  </div>
                </Command.Item>
              )
            })}
          </Command.Group>
        ) : (
          <>
            {formattingActions.some(action => filteredActions.includes(action)) && (
              <Command.Group heading="Formatting">
                {formattingActions
                  .filter(action => filteredActions.includes(action))
                  .map(action => {
                    const Icon = action.icon
                    
                    return (
                      <Command.Item
                        key={action.id}
                        onSelect={() => {
                          action.action(editor)
                          onClose()
                        }}
                        className="flex items-center gap-3 p-2 cursor-pointer hover:bg-accent rounded"
                      >
                        <Icon className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <div className="font-medium">{action.label}</div>
                          <div className="text-sm text-muted-foreground">{action.description}</div>
                        </div>
                      </Command.Item>
                    )
                  })}
              </Command.Group>
            )}

            {insertActions.some(action => filteredActions.includes(action)) && (
              <Command.Group heading="Insert">
                {insertActions
                  .filter(action => filteredActions.includes(action))
                  .map(action => {
                    const Icon = action.icon
                    
                    return (
                      <Command.Item
                        key={action.id}
                        onSelect={() => {
                          action.action(editor)
                          onClose()
                        }}
                        className="flex items-center gap-3 p-2 cursor-pointer hover:bg-accent rounded"
                      >
                        <Icon className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <div className="font-medium">{action.label}</div>
                          <div className="text-sm text-muted-foreground">{action.description}</div>
                        </div>
                      </Command.Item>
                    )
                  })}
              </Command.Group>
            )}
          </>
        )}
      </Command.List>
    </Command>
  )
}