import React from 'react';
import { TipTapEditor } from '@/components/editor/TipTapEditor';
import { cn } from '@/lib/utils';

export interface RichTextAreaProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  minHeight?: string;
}

export const RichTextArea: React.FC<RichTextAreaProps> = ({
  value,
  onChange,
  placeholder = "Type '/' for commands...",
  className,
  disabled = false,
  minHeight = "120px"
}) => {
  return (
    <div 
      className={cn(
        "rounded-md border border-input bg-background text-sm ring-offset-background",
        "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
        disabled && "cursor-not-allowed opacity-50",
        className
      )}
      style={{ minHeight }}
    >
      <div className="p-3">
        <TipTapEditor
          content={value}
          onChange={onChange}
          placeholder={placeholder}
          editable={!disabled}
          className="min-h-[80px]"
        />
      </div>
    </div>
  );
};