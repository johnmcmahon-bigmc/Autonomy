import React, { useCallback, useState, useRef, useEffect } from 'react';
import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import HorizontalRule from '@tiptap/extension-horizontal-rule';
import { cn } from '@/lib/utils';
import { SlashCommands } from './SlashCommands';

export interface TipTapEditorProps {
  content: string;
  onChange?: (html: string) => void;
  placeholder?: string;
  editable?: boolean;
  className?: string;
  context?: {
    launch_id?: string;
    product_id?: string;
  };
}

export const TipTapEditor: React.FC<TipTapEditorProps> = ({
  content,
  onChange,
  placeholder = "Type '/' for formatting. Press Ctrl-/ (Cmd-/) for AI.",
  editable = true,
  className,
  context
}) => {
  const [showSlashCommands, setShowSlashCommands] = useState(false)
  const [slashQuery, setSlashQuery] = useState('')
  const [commandsPosition, setCommandsPosition] = useState({ top: 0, left: 0 })
  const [commandMode, setCommandMode] = useState<'formatting' | 'ai'>('formatting')
  const editorRef = useRef<HTMLDivElement>(null)

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder,
      }),
      HorizontalRule,
    ],
    content,
    editable,
    onUpdate: ({ editor }) => {
      onChange?.(editor.getHTML());
      handleEditorUpdate(editor);
    },
  });

  const handleEditorUpdate = useCallback((editor: Editor) => {
    const { from, to } = editor.state.selection;
    const text = editor.state.doc.textBetween(Math.max(0, from - 20), to, '');
    
    // Check for slash command trigger (formatting only)
    const slashMatch = text.match(/\/(\w*)$/);
    
    if (slashMatch && editorRef.current) {
      const query = slashMatch[1] || '';
      setSlashQuery(query);
      setCommandMode('formatting');
      
      // Calculate position for slash commands popup
      const coords = editor.view.coordsAtPos(from);
      const editorRect = editorRef.current.getBoundingClientRect();
      
      setCommandsPosition({
        top: coords.top - editorRect.top + 24,
        left: coords.left - editorRect.left
      });
      
      setShowSlashCommands(true);
    } else {
      setShowSlashCommands(false);
      setSlashQuery('');
    }
  }, []);

  const handleAICommands = useCallback(() => {
    if (!editor || !editorRef.current) return;
    
    const { from } = editor.state.selection;
    
    // Calculate position for AI commands popup
    const coords = editor.view.coordsAtPos(from);
    const editorRect = editorRef.current.getBoundingClientRect();
    
    setCommandsPosition({
      top: coords.top - editorRect.top + 24,
      left: coords.left - editorRect.left
    });
    
    setSlashQuery('');
    setCommandMode('ai');
    setShowSlashCommands(true);
  }, [editor]);

  const handleCloseSlashCommands = useCallback(() => {
    setShowSlashCommands(false);
    setSlashQuery('');
    
    // Remove the slash and any query text only for formatting mode
    if (editor && commandMode === 'formatting') {
      const { from, to } = editor.state.selection;
      const text = editor.state.doc.textBetween(Math.max(0, from - 20), to, '');
      const slashMatch = text.match(/\/(\w*)$/);
      
      if (slashMatch) {
        const slashStart = from - slashMatch[0].length;
        editor
          .chain()
          .focus()
          .deleteRange({ from: slashStart, to: from })
          .run();
      }
    }
  }, [editor, commandMode]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && showSlashCommands) {
        event.preventDefault();
        setShowSlashCommands(false);
        setSlashQuery('');
      }
      
      // Ctrl-/ (Cmd-/) for AI commands
      if ((event.ctrlKey || event.metaKey) && event.key === '/') {
        event.preventDefault();
        handleAICommands();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showSlashCommands, handleAICommands]);

  return (
    <div ref={editorRef} className="relative">
      <EditorContent 
        editor={editor} 
        className={cn(
          "prose prose-sm max-w-none focus:outline-none",
          "prose-headings:font-semibold prose-p:my-2 prose-ul:my-2 prose-ol:my-2",
          "prose-li:my-0 prose-blockquote:my-3 prose-blockquote:border-l-primary",
          "[&_.ProseMirror]:min-h-[120px] [&_.ProseMirror]:p-3 [&_.ProseMirror]:focus:outline-none",
          className
        )}
      />
      
      {showSlashCommands && editor && (
        <div 
          className="absolute z-50"
          style={{
            top: commandsPosition.top,
            left: commandsPosition.left,
          }}
        >
          <SlashCommands
            editor={editor}
            query={slashQuery}
            mode={commandMode}
            onClose={handleCloseSlashCommands}
            context={context}
          />
        </div>
      )}
    </div>
  );
};