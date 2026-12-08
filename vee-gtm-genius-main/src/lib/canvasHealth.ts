// ─────────────────────────────────────────────────────────────────────────────
// canvasHealth — static analysis of a star's canvas_data to surface
// unresolved {{token}} references and other design-time issues.
//
// Phase 2 specifically targets the legacy phantom Vee tokens (`{{vee.icp}}`,
// `{{vee.battlecards}}`, etc.) that the executor no longer populates. These
// would resolve to literal text at runtime; surface them so users can rewire
// to the new per-node namespace (`{{datasource.<id>.<field>}}`).
// ─────────────────────────────────────────────────────────────────────────────

const LEGACY_VEE_TOKENS = /\{\{vee\.[a-z_.]+\}\}/gi;
const ANY_TOKEN = /\{\{([^}]+)\}\}/g;

export interface CanvasIssue {
  severity: 'warning' | 'error';
  code: string;
  nodeId: string;
  nodeType?: string;
  field: string;
  token: string;
  message: string;
}

interface CanvasNode {
  id: string;
  type?: string;
  data?: Record<string, unknown>;
}

interface CanvasData {
  nodes?: CanvasNode[];
  edges?: unknown[];
}

interface SegmentLike {
  type?: string;
  value?: string;
  resolvedPath?: string;
}

function tokensInString(s: string): string[] {
  const m = s.match(ANY_TOKEN);
  return m ? Array.from(new Set(m)) : [];
}

function tokensInSegments(segs: SegmentLike[] | undefined): string[] {
  if (!segs?.length) return [];
  const out: string[] = [];
  for (const s of segs) {
    if (s.type === 'text' && s.value) out.push(...tokensInString(s.value));
    if (s.resolvedPath) {
      const wrapped = s.resolvedPath.includes('{{') ? s.resolvedPath : `{{${s.resolvedPath}}}`;
      out.push(wrapped);
    }
  }
  return out;
}

/**
 * Scan a canvas_data structure and return an array of issues. Currently:
 *   - Flags legacy `{{vee.*}}` tokens in actionBriefSegments, titleSegments,
 *     instructionSegments, promptTemplate, actionBrief, title.
 *   - Flags references to upstream nodes that no longer exist in the canvas.
 */
export function scanCanvasHealth(canvasData: CanvasData | null | undefined): CanvasIssue[] {
  if (!canvasData?.nodes) return [];
  const nodeIds = new Set(canvasData.nodes.map((n) => n.id));
  const issues: CanvasIssue[] = [];

  for (const n of canvasData.nodes) {
    const data = n.data ?? {};
    // Fields that may contain tokens
    const fields: Array<{ key: string; tokens: string[] }> = [
      { key: 'actionBriefSegments', tokens: tokensInSegments(data.actionBriefSegments as SegmentLike[]) },
      { key: 'titleSegments',       tokens: tokensInSegments(data.titleSegments as SegmentLike[]) },
      { key: 'instructionSegments', tokens: tokensInSegments(data.instructionSegments as SegmentLike[]) },
      { key: 'actionBrief',         tokens: tokensInString((data.actionBrief as string) ?? '') },
      { key: 'title',               tokens: tokensInString((data.title as string) ?? '') },
      { key: 'promptTemplate',      tokens: tokensInString((data.promptTemplate as string) ?? '') },
      { key: 'userPrompt',          tokens: tokensInString((data.userPrompt as string) ?? '') },
      { key: 'nlBrief',             tokens: tokensInString((data.nlBrief as string) ?? '') },
    ];

    for (const { key, tokens } of fields) {
      for (const token of tokens) {
        // Legacy phantom Vee tokens
        if (LEGACY_VEE_TOKENS.test(token)) {
          issues.push({
            severity: 'warning',
            code: 'legacy_vee_token',
            nodeId: n.id,
            nodeType: n.type,
            field: key,
            token,
            message: `Legacy Vee token ${token} — the executor no longer populates this. Replace with {{datasource.<dataSourceNodeId>.<field>}}.`,
          });
          // Reset regex lastIndex so multiple tokens scan correctly
          LEGACY_VEE_TOKENS.lastIndex = 0;
        }
        // Tokens that reference a nodeId not on the canvas (best-effort)
        const inner = token.slice(2, -2).trim();
        const parts = inner.split('.');
        // Namespaces that always carry a nodeId in position [1]
        const nodeIdNamespaces = new Set(['think', 'asset', 'aggregator', 'datasource', 'systemUpdate', 'formatter', 'reporter']);
        if (parts.length >= 2 && nodeIdNamespaces.has(parts[0]) && !nodeIds.has(parts[1])) {
          issues.push({
            severity: 'error',
            code: 'orphan_node_reference',
            nodeId: n.id,
            nodeType: n.type,
            field: key,
            token,
            message: `Token ${token} references node "${parts[1]}" which is not on the canvas.`,
          });
        }
      }
    }
  }

  // Deduplicate by (nodeId, token, code)
  const seen = new Set<string>();
  return issues.filter((i) => {
    const key = `${i.nodeId}::${i.token}::${i.code}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
