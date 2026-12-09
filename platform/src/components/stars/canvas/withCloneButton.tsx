import { useState, type ComponentType } from 'react';
import { Copy } from "@/components/icons/ds";
import { type NodeProps } from '@xyflow/react';
import { useCloneContext } from './CloneContext';

export function withCloneButton<P extends NodeProps>(WrappedNode: ComponentType<P>) {
  function NodeWithClone(props: P) {
    const [hovered, setHovered] = useState(false);
    const { onCloneNode } = useCloneContext();

    return (
      <div
        className="relative pb-11"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <WrappedNode {...props} />
        {hovered && (
          <button
            className="absolute left-1/2 -translate-x-1/2 bottom-0 flex items-center gap-1.5 px-3 py-1.5 rounded-ds-8 border border-border/60 bg-card shadow-card text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all z-50"
            onClick={(e) => {
              e.stopPropagation();
              onCloneNode(props.id);
            }}
            title="Clone node"
          >
            <Copy className="h-3 w-3" />
            Clone
          </button>
        )}
      </div>
    );
  }

  NodeWithClone.displayName = `WithClone(${WrappedNode.displayName || WrappedNode.name})`;
  return NodeWithClone;
}
