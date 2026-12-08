import type { ReactNode } from 'react';
import {
  MessagesSquare, Compass, ClipboardList,
  Rocket, Reply, MessageCircle, LifeBuoy,
} from 'lucide-react';
import { MessageSquare } from '@/components/icons/ds';

/**
 * Icons for the conversation node family, shared across the Add Node modal,
 * quick-add palette and toolbar flyout so the library tiles match the on-canvas
 * nodes. Keyed by the `iconKey` used in nodeLibrary.ts.
 */

export const ConversationCategoryIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <MessagesSquare className={className} />
);

export const CONVERSATION_ICON_MAP: Record<string, ReactNode> = {
  ConversationTrigger:    <MessageSquare className="h-4 w-4" />,
  IntentRouter:           <Compass className="h-4 w-4" />,
  CaptureClarify:         <ClipboardList className="h-4 w-4" />,
  ProcedureInvocation:    <Rocket className="h-4 w-4" />,
  ConversationHandback:   <Reply className="h-4 w-4" />,
  ConversationResponse:   <MessageCircle className="h-4 w-4" />,
  ConversationEscalation: <LifeBuoy className="h-4 w-4" />,
};
