import React from 'react';
import DOMPurify from 'dompurify';

interface RichTextDisplayProps {
  html: string;
  className?: string;
}

export const RichTextDisplay: React.FC<RichTextDisplayProps> = ({ html, className }) => {
  const sanitizedHtml = DOMPurify.sanitize(html);
  
  return (
    <div 
      className={`prose prose-sm max-w-none dark:prose-invert ${className || ''}`}
      dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
    />
  );
};

export const renderRichText = (html: string, className?: string) => {
  return <RichTextDisplay html={html} className={className} />;
};

export const stripHtmlToPlainText = (html: string): string => {
  // Create a temporary div to parse HTML
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = DOMPurify.sanitize(html);
  
  // Get text content and clean up whitespace
  return tempDiv.textContent || tempDiv.innerText || '';
};