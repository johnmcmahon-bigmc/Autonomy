import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import React from 'react';
import { cn } from '@/lib/utils';

const PILL_STYLE = 'bg-white text-[#46446C] shadow-[0_1px_3px_rgba(0,0,0,0.08),0_0.5px_1px_rgba(0,0,0,0.06)]';

function VeePillComponent(props: ReactNodeViewProps) {
  const { label, semanticType, icon } = props.node.attrs as {
    entityId: string;
    label: string;
    semanticType: 'system' | 'activity' | 'asset' | 'intent' | 'object' | 'status';
    icon: string | null;
  };

  return (
    <NodeViewWrapper as="span" className="inline-flex items-center">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-sm font-medium align-baseline",
          semanticType === 'system' && 'relative top-[3px]',
          PILL_STYLE,
        )}
        contentEditable={false}
        data-type="vee-pill"
      >
        {semanticType === 'system' && icon && (
          <img src={icon} alt="" className="h-4 w-4 shrink-0 inline-block" />
        )}
        {label}
      </span>
    </NodeViewWrapper>
  );
}

export const VeePill = Node.create({
  name: 'veePill',
  group: 'inline',
  inline: true,
  selectable: false,
  atom: true,

  addAttributes() {
    return {
      entityId: { default: '' },
      label: { default: '' },
      semanticType: { default: 'system' },
      icon: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="vee-pill"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes({ 'data-type': 'vee-pill' }, HTMLAttributes), HTMLAttributes.label || ''];
  },

  addNodeView() {
    return ReactNodeViewRenderer(VeePillComponent);
  },
});
