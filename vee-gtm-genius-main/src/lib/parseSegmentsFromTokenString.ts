import type { Segment } from '@/types/thinkNode';
import type { CanvasVariable } from '@/lib/variableResolver';
import { buildPillFromInsert } from '@/components/stars/canvas/SidebarDataTokens';

/**
 * Converts a string containing {{token}} references into a Segment[] array.
 *
 * Known tokens (present in `availableVars`) become PillSegments;
 * unknown tokens are left as plain text so nothing breaks.
 *
 * This is the inverse of `serializeSegments()` in thinkNode.ts.
 */
export function parseSegmentsFromTokenString(
  text: string,
  availableVars: CanvasVariable[],
): Segment[] {
  if (!text) return [{ type: 'text', value: '' }];

  // Build lookup: "hubspot.deal.value" → CanvasVariable
  const varMap = new Map(
    availableVars.map(v => [
      v.token.replace(/^\{\{/, '').replace(/\}\}$/, ''),
      v,
    ]),
  );

  const segments: Segment[] = [];
  const regex = /\{\{([^}]+)\}\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    // Text before this token
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }

    const tokenInner = match[1].trim();
    const variable = varMap.get(tokenInner);

    if (variable) {
      segments.push(
        buildPillFromInsert({ token: variable.token, label: variable.label, group: variable.group }),
      );
    } else {
      // Unknown token — keep as plain text rather than creating a broken pill
      segments.push({ type: 'text', value: match[0] });
    }

    lastIndex = match.index + match[0].length;
  }

  // Remaining text after last token
  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ type: 'text', value: '' }];
}
