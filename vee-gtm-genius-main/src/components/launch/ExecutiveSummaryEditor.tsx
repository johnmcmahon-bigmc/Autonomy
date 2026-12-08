import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TipTapEditor } from '@/components/editor/TipTapEditor';
import { buildInitialHtmlFromJson } from '@/lib/summaryDoc';
import { ExecutiveSummary } from '@/hooks/useExecutiveSummary';
import { Save, X } from "@/components/icons/ds";

interface ExecutiveSummaryEditorProps {
  summary: ExecutiveSummary;
  onSave: (html: string) => Promise<void>;
  onCancel: () => void;
}

export const ExecutiveSummaryEditor: React.FC<ExecutiveSummaryEditorProps> = ({
  summary,
  onSave,
  onCancel
}) => {
  let initialContent: string;
  try {
    initialContent = summary.data?.editorHtml || buildInitialHtmlFromJson(summary.data);
  } catch (error) {
    console.error('Error initializing editor content:', error);
    initialContent = '<h2>Executive Summary</h2><p>Loading document...</p>';
  }
  
  const [content, setContent] = useState(initialContent);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave(content);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="relative">
      {/* Fixed controls bar */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm border-b p-4 mb-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Edit Executive Summary</h2>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onCancel}
              disabled={isSaving}
            >
              <X className="w-4 h-4 mr-1" />
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={isSaving}
            >
              <Save className="w-4 h-4 mr-1" />
              {isSaving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </div>
      </div>

      {/* Editor content */}
      <div className="max-w-4xl mx-auto px-4 pb-20">
        <TipTapEditor
          content={content}
          onChange={setContent}
          placeholder="Type '/' for formatting options..."
          className="min-h-[600px] p-6"
        />
      </div>
    </div>
  );
};