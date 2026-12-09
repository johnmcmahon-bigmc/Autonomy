import { useState, type ReactNode, isValidElement } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Copy, Check } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

/**
 * Single source of truth for rendering assistant-message markdown.
 *
 * - GFM is enabled via `remark-gfm` so the model's pipe-table answers (the
 *   default Gemini / Claude / GPT format for tabular data) render as real
 *   `<table>` elements instead of a wall of pipes.
 * - Each table is wrapped in a card with a Copy-to-clipboard button that
 *   copies a tab-separated version (works in Excel / Google Sheets / Notion).
 *
 * The persona-aware system prompt nudges models to prefer bulleted lists for
 * short answers, but tables are still the right shape for >5 rows of dense
 * data — so we render them well rather than try to ban them.
 */
interface ChatMarkdownProps {
  text: string;
  className?: string;
}

export function ChatMarkdown({ text, className }: ChatMarkdownProps) {
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Tables render in a card with a Copy button. Inner element styling
          // mirrors the shadcn `<Table>` primitive used on the Members page
          // (`src/components/ui/table.tsx`) so chat tables look like the
          // rest of the product, not a markdown-renderer afterthought.
          // Copy payload is TSV so it pastes into Sheets / Excel / Notion.
          table: ({ children }) => <CopyableTable>{children}</CopyableTable>,
          thead: ({ children }) => <thead className="[&_tr]:border-b">{children}</thead>,
          tbody: ({ children }) => <tbody className="[&_tr:last-child]:border-0">{children}</tbody>,
          tr: ({ children }) => (
            <tr className="border-b transition-colors hover:bg-muted/50">{children}</tr>
          ),
          th: ({ children }) => (
            <th className="h-10 px-4 text-left align-middle text-[12px] font-medium text-muted-foreground whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-4 py-2 text-[13px] align-middle">{children}</td>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

/** Wraps a `<table>` in a bordered, scroll-on-overflow card with a copy
 *  button that drops a TSV onto the clipboard. */
function CopyableTable({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const tsv = extractTSV(children);
    if (!tsv) return;
    void navigator.clipboard
      .writeText(tsv)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1200);
      })
      .catch(() => {
        // Silent — clipboard failures are noisy and not actionable.
      });
  };

  return (
    <div className="my-2 rounded-ds-12 border border-border/60 bg-background overflow-hidden">
      <div className="flex items-center justify-end px-2 py-1 border-b border-border/40 bg-muted/20">
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy table"
          className={cn(
            'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors',
            copied
              ? 'text-[#52c49d]'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/40',
          )}
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">{children}</table>
      </div>
    </div>
  );
}

/** Walk the rendered table tree to recover the cell text and emit a tab-
 *  separated string. Robust enough for the cell shapes ReactMarkdown
 *  produces from a GFM pipe table (text, inline code, links). */
function extractTSV(children: ReactNode): string {
  const rows: string[][] = [];
  const visit = (node: ReactNode, currentRow: string[] | null): string[] | null => {
    if (node === null || node === undefined || node === false) return currentRow;
    if (typeof node === 'string' || typeof node === 'number') {
      if (currentRow) currentRow[currentRow.length - 1] += String(node);
      return currentRow;
    }
    if (Array.isArray(node)) {
      let row = currentRow;
      for (const child of node) row = visit(child, row);
      return row;
    }
    if (!isValidElement(node)) return currentRow;
    const type = (node.type as { name?: string } | string);
    const name = typeof type === 'string' ? type : (type as { name?: string }).name ?? '';
    const lower = name.toLowerCase();
    const props = node.props as { children?: ReactNode };
    if (lower === 'tr') {
      const newRow: string[] = [];
      visit(props.children, newRow);
      rows.push(newRow);
      return currentRow;
    }
    if (lower === 'th' || lower === 'td') {
      if (currentRow) {
        currentRow.push('');
        visit(props.children, currentRow);
      } else {
        // Standalone cell (rare). Push as a single-cell row.
        const cell = [''];
        visit(props.children, cell);
        rows.push(cell);
      }
      return currentRow;
    }
    return visit(props.children, currentRow);
  };
  visit(children, null);
  return rows.map((r) => r.map((c) => c.replace(/\s+/g, ' ').trim()).join('\t')).join('\n');
}
