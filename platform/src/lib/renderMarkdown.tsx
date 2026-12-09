import React from 'react';

/**
 * Lightweight markdown-to-JSX renderer.
 *
 * Supports: ## h2, ### h3, - bullet lists (with **bold** prefix),
 * ordered lists (1. …), inline **bold**, and plain paragraphs.
 * HTML comments (<!-- … -->) are silently stripped.
 */
export function renderMarkdown(md: string) {
  const sections = md.split('\n\n');
  return sections.map((block, i) => {
    const trimmed = block.trim();
    // Skip HTML comments (e.g. Visual Asset Briefs)
    if (trimmed.startsWith('<!--')) return null;
    if (trimmed.startsWith('### ')) {
      return <h3 key={i}>{trimmed.slice(4)}</h3>;
    }
    if (trimmed.startsWith('## ')) {
      return <h2 key={i}>{trimmed.slice(3)}</h2>;
    }
    if (trimmed.startsWith('- **')) {
      const items = trimmed.split('\n').map(line => line.trim()).filter(Boolean);
      return (
        <ul key={i}>
          {items.map((item, j) => {
            const clean = item.replace(/^- /, '');
            const boldMatch = clean.match(/^\*\*(.+?)\*\*:?\s*(.*)/);
            if (boldMatch) {
              return <li key={j}><strong>{boldMatch[1]}</strong>{boldMatch[2] ? `: ${boldMatch[2]}` : ''}</li>;
            }
            return <li key={j}>{clean}</li>;
          })}
        </ul>
      );
    }
    if (trimmed.startsWith('- ')) {
      const items = trimmed.split('\n').map(line => line.trim()).filter(Boolean);
      return (
        <ul key={i}>
          {items.map((item, j) => <li key={j}>{item.replace(/^- /, '')}</li>)}
        </ul>
      );
    }
    if (/^\d+\.\s/.test(trimmed)) {
      const items = trimmed.split('\n').map(line => line.trim()).filter(Boolean);
      return (
        <ol key={i}>
          {items.map((item, j) => {
            const clean = item.replace(/^\d+\.\s*/, '');
            const boldMatch = clean.match(/^\*\*(.+?)\*\*:?\s*(.*)/);
            if (boldMatch) {
              return <li key={j}><strong>{boldMatch[1]}</strong>{boldMatch[2] ? `: ${boldMatch[2]}` : ''}</li>;
            }
            return <li key={j}>{clean}</li>;
          })}
        </ol>
      );
    }
    // Parse inline bold
    const parts = trimmed.split(/(\*\*.+?\*\*)/g);
    const rendered = parts.map((part, j) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={j}>{part.slice(2, -2)}</strong>;
      }
      return part;
    });
    return <p key={i}>{rendered}</p>;
  });
}
