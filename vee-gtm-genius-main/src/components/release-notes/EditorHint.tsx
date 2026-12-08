import React from 'react';
import { Slash, Command } from 'lucide-react';

export const EditorHint: React.FC = () => {
  return (
    <div className="flex items-center justify-center gap-4 py-2 text-xs text-muted-foreground border-t bg-background/50">
      <div className="flex items-center gap-1">
        <Slash className="w-3 h-3" />
        <span>formatting</span>
      </div>
      <div className="w-px h-3 bg-border" />
      <div className="flex items-center gap-1">
        <Command className="w-3 h-3" />
        <span>/</span>
        <span>AI</span>
      </div>
    </div>
  );
};