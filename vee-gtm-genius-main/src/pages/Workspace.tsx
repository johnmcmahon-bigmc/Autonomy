import { useState, useCallback, useEffect } from 'react';
import { useNavigate, useSearchParams, useParams } from 'react-router-dom';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '@/components/ui/resizable';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { WorkspaceLanding } from '@/components/workspace/WorkspaceLanding';
import { WorkspaceChat } from '@/components/workspace/WorkspaceChat';
import { WorkspaceCanvas } from '@/components/workspace/WorkspaceCanvas';
import { WorkspaceDocument } from '@/components/workspace/WorkspaceDocument';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useIntegrations } from '@/hooks/useIntegrations';
import { getConnectedIntegrationKeys } from '@/lib/integrationRegistry';
import { useIsMobile } from '@/hooks/use-mobile';
import { useWorkspaceSessions } from '@/hooks/useWorkspaceSessions';
import type { Node, Edge } from '@xyflow/react';
import type { ProcessedAttachment } from '@/lib/attachmentProcessor';

type WorkspaceState = 'landing' | 'active';
type WorkspaceMode = 'flow' | 'document';
type ChatMode = 'agent' | 'question';

export default function Workspace() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Deep-link target for /chats/:sessionId — when set, the workspace boots
  // straight into the active chat with that session hydrated.
  const { sessionId: routeSessionId } = useParams<{ sessionId?: string }>();
  const autoFocusComposer = searchParams.get('focus') === 'composer';
  // Optional deep-link target tab — used by the tabs on the My Agents page
  // so users can jump directly into Recent / Discover from /star-registry.
  const initialTab = searchParams.get('tab') as 'recent' | 'my-agents' | 'discover' | null;
  const { workspace } = useAppBootstrap();
  const productId = workspace?.current_product_id;
  const { connectedTypes } = useIntegrations(productId);
  // Shared helper with the Apps page so the landing count and the Apps
  // "Connected" tab can't drift. Padding with merely-available apps (the
  // previous behaviour) made the landing claim "32 apps connected" while
  // the Apps page showed 17.
  const connectedIntegrations = getConnectedIntegrationKeys(connectedTypes);
  // Session list is needed so a /chats/:sessionId resume can read the row's
  // workspace_mode and pick the right shell (question vs agent) on first
  // paint — without it the centred ChatGPT-style layout flashes the agent
  // split layout for one frame.
  const { sessions } = useWorkspaceSessions();
  const isMobile = useIsMobile();
  const [state, setState] = useState<WorkspaceState>('landing');
  const [initialPrompt, setInitialPrompt] = useState('');
  // Chat shell mode. 'question' = ChatGPT-style centred full-width chat (no
  // canvas right-pane). 'agent' = split chat + canvas, the legacy default.
  // Set from the landing pill or from the resumed session's workspace_mode.
  const [chatMode, setChatMode] = useState<ChatMode>('agent');
  // Model id chosen on the landing page — forwarded to WorkspaceChat so the
  // user's pick (Gemini / GPT / Claude) drives the very first response.
  const [initialModel, setInitialModel] = useState<string | undefined>(undefined);
  // Attachments selected on the landing composer — handed off to the active
  // chat session so the very first turn includes their content.
  const [initialAttachments, setInitialAttachments] = useState<ProcessedAttachment[]>([]);
  const [chatFullscreen, setChatFullscreen] = useState(false);
  const [generatedNodes, setGeneratedNodes] = useState<Node[]>([]);
  const [generatedEdges, setGeneratedEdges] = useState<Edge[]>([]);
  const [agentName, setAgentName] = useState<string>('');
  const [agentDescription, setAgentDescription] = useState<string>('');
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('flow');
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [nodeContext, setNodeContext] = useState<string | null>(null);
  // Session id to hydrate WorkspaceChat with — set when the user resumes a
  // chat from the History drawer on the landing screen.
  const [resumeSessionId, setResumeSessionId] = useState<string | null>(null);

  const handleStartSession = useCallback(
    (prompt: string, modelId?: string, attachments?: ProcessedAttachment[], mode?: ChatMode) => {
      setInitialPrompt(prompt);
      setInitialModel(modelId);
      setInitialAttachments(attachments ?? []);
      setResumeSessionId(null);
      setChatMode(mode ?? 'agent');
      // Question mode is a single-column ChatGPT-style chat — boot it edge-
      // to-edge (no DashboardLayout chrome) so it actually feels like one.
      // Agent mode keeps the legacy split + sidebar.
      if (mode === 'question') setChatFullscreen(true);
      setState('active');
    },
    [],
  );

  const handleOpenSession = useCallback((sessionId: string) => {
    setInitialPrompt('');
    setInitialAttachments([]);
    setResumeSessionId(sessionId);
    setState('active');
  }, []);

  // /chats/:sessionId deep-links jump straight into the active chat.
  useEffect(() => {
    if (routeSessionId) handleOpenSession(routeSessionId);
  }, [routeSessionId, handleOpenSession]);

  // /workspace?prompt=...&mode=question deep-links from My Chats' Common
  // Questions cards. Auto-starts a session with the provided prompt so the
  // user lands directly in the chat with their question already submitted.
  // Only fires when no other entry point is active (no routeSessionId, no
  // resume already in flight) to avoid racing with chat-resume hydration.
  useEffect(() => {
    const promptParam = searchParams.get('prompt');
    const modeParam = searchParams.get('mode');
    if (!promptParam || routeSessionId || resumeSessionId) return;
    const mode: ChatMode = modeParam === 'question' ? 'question' : 'agent';
    handleStartSession(promptParam, undefined, [], mode);
    // Clear the params from the URL so a refresh doesn't re-trigger send.
    const url = new URL(window.location.href);
    url.searchParams.delete('prompt');
    url.searchParams.delete('mode');
    window.history.replaceState({}, '', url.toString());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resolve the right shell for a resumed session by looking at its persisted
  // `workspace_mode` (set when the row was created from the landing pill).
  // 'question' opens the centred full-width chat; anything else (default
  // 'agent') keeps the split agent + canvas layout.
  useEffect(() => {
    if (!resumeSessionId) return;
    const row = sessions.find((s) => s.id === resumeSessionId);
    if (!row) return;
    const isQuestion = row.workspace_mode === 'question';
    setChatMode(isQuestion ? 'question' : 'agent');
    // Match the auto-fullscreen behaviour shipped on creation so /chats/:id
    // deep-links and history-drawer resumes reproduce the same edge-to-edge
    // chrome the user saw when the session was first created.
    if (isQuestion) setChatFullscreen(true);
  }, [resumeSessionId, sessions]);

  const handleFlowGenerated = useCallback((nodes: Node[], edges: Edge[], name?: string, description?: string) => {
    setGeneratedNodes(nodes);
    setGeneratedEdges(edges);
    if (name) setAgentName(name);
    if (description) setAgentDescription(description);
    setWorkspaceMode('flow');
  }, []);

  const handleDocumentGenerated = useCallback((title: string, content: string) => {
    setDocTitle(title);
    setDocContent(content);
    setWorkspaceMode('document');
  }, []);

  const handleCanvasChange = useCallback((nodes: Node[], edges: Edge[]) => {
    setGeneratedNodes(nodes);
    setGeneratedEdges(edges);
  }, []);

  const handleNodeClick = useCallback((label: string, type: string, data: Record<string, unknown>) => {
    setNodeContext(`User selected the "${label}" ${type.replace('Node', '')} node. Help me configure or modify it.`);
  }, []);

  const handleBackToLanding = useCallback(() => {
    setState('landing');
    setInitialPrompt('');
    setGeneratedNodes([]);
    setGeneratedEdges([]);
    setAgentName('');
    setAgentDescription('');
    setChatFullscreen(false);
    setWorkspaceMode('flow');
    setDocTitle('');
    setDocContent('');
    setNodeContext(null);
    setResumeSessionId(null);
    setChatMode('agent');
  }, []);

  const handleOpenAgent = useCallback((starId: string) => {
    navigate(`/star-registry?open=${starId}`);
  }, [navigate]);

  const hasRightPanel = workspaceMode === 'flow' ? generatedNodes.length > 0 : !!docContent;

  if (state === 'landing') {
    return (
      <DashboardLayout flush transparentHeader>
        <WorkspaceLanding
          onStartSession={handleStartSession}
          onOpenAgent={handleOpenAgent}
          onOpenSession={handleOpenSession}
          autoFocusComposer={autoFocusComposer}
          initialTab={initialTab ?? undefined}
          connectedIntegrations={connectedIntegrations}
        />
      </DashboardLayout>
    );
  }

  // Active state.
  // On mobile (or when explicitly fullscreened) render the chat as a
  // top-level fixed overlay outside DashboardLayout so there is zero
  // sidebar / navbar / inset chrome around it — true edge-to-edge chat.
  if (chatFullscreen || isMobile) {
    // Question mode is the ChatGPT-style centred chat — constrain content to
    // a max-w-4xl centred column so long lines/tables don't sprawl edge-to-
    // edge on wide monitors. Mobile + agent-fullscreen keep the existing
    // edge-to-edge behaviour.
    const isQuestionDesktop = chatMode === 'question' && !isMobile;
    return (
      <div className="fixed inset-0 z-50 bg-background overflow-hidden">
        <div className={isQuestionDesktop ? 'mx-auto h-full w-full max-w-4xl' : 'h-full w-full'}>
          <WorkspaceChat
            initialPrompt={initialPrompt}
            initialModel={initialModel}
            initialAttachments={initialAttachments}
            initialSessionId={resumeSessionId}
            isFullscreen={true}
            onToggleFullscreen={() => setChatFullscreen(false)}
            mode={chatMode}
            onFlowGenerated={handleFlowGenerated}
            onDocumentGenerated={handleDocumentGenerated}
            agentName={agentName}
            agentDescription={agentDescription}
            onBack={handleBackToLanding}
            canvasNodes={generatedNodes}
            canvasEdges={generatedEdges}
            nodeContext={nodeContext}
            onNodeContextConsumed={() => setNodeContext(null)}
            connectedIntegrations={connectedIntegrations}
          />
        </div>
      </div>
    );
  }

  // Desktop. Two distinct shells:
  //   - 'question' → ChatGPT-style centred, full-width, single-column chat
  //                  (no canvas pane).
  //   - 'agent'    → split chat + canvas/document, the legacy default.
  // WorkspaceChat is rendered as a single, unconditionally-mounted element
  // per shell so React keeps its local state across UI tweaks.
  return (
    <DashboardLayout flush>
      {/* `flush` mode renders no header above us, so the prior
          `calc(100vh-3.5rem)` was subtracting a 56px navbar that doesn't
          exist on this route — leaving a stub of empty dashboard at the
          bottom of the chat. Use the full viewport height instead. */}
      <div className="h-screen flex flex-col">
        {chatMode === 'question' ? (
          <div className="flex-1 mx-auto w-full max-w-3xl">
            <WorkspaceChat
              initialPrompt={initialPrompt}
              initialModel={initialModel}
              initialAttachments={initialAttachments}
              initialSessionId={resumeSessionId}
              isFullscreen={false}
              onToggleFullscreen={() => setChatFullscreen(true)}
              mode="question"
              onFlowGenerated={handleFlowGenerated}
              onDocumentGenerated={handleDocumentGenerated}
              agentName={agentName}
              agentDescription={agentDescription}
              onBack={handleBackToLanding}
              canvasNodes={generatedNodes}
              canvasEdges={generatedEdges}
              nodeContext={nodeContext}
              onNodeContextConsumed={() => setNodeContext(null)}
              connectedIntegrations={connectedIntegrations}
            />
          </div>
        ) : (
          <ResizablePanelGroup direction="horizontal" className="flex-1">
            <ResizablePanel defaultSize={35} minSize={25} maxSize={50}>
              <WorkspaceChat
                initialPrompt={initialPrompt}
                initialModel={initialModel}
                initialAttachments={initialAttachments}
                initialSessionId={resumeSessionId}
                isFullscreen={false}
                onToggleFullscreen={() => setChatFullscreen(true)}
                mode="agent"
                onFlowGenerated={handleFlowGenerated}
                onDocumentGenerated={handleDocumentGenerated}
                agentName={agentName}
                agentDescription={agentDescription}
                onBack={handleBackToLanding}
                canvasNodes={generatedNodes}
                canvasEdges={generatedEdges}
                nodeContext={nodeContext}
                onNodeContextConsumed={() => setNodeContext(null)}
                connectedIntegrations={connectedIntegrations}
              />
            </ResizablePanel>
            {/* Transparent / invisible resize handle — preserves drag affordance without a visible bar */}
            <ResizableHandle className="!bg-transparent !w-2" />
            <ResizablePanel defaultSize={65} minSize={40}>
              {workspaceMode === 'document' && docContent ? (
                <WorkspaceDocument
                  title={docTitle}
                  content={docContent}
                  onBack={handleBackToLanding}
                />
              ) : hasRightPanel ? (
                <WorkspaceCanvas
                  externalNodes={generatedNodes}
                  externalEdges={generatedEdges}
                  agentName={agentName}
                  agentDescription={agentDescription}
                  onBack={handleBackToLanding}
                  onCanvasChange={handleCanvasChange}
                  onNodeClick={handleNodeClick}
                />
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  <div className="text-center space-y-2">
                    <p className="text-sm">Your agent workflow will appear here</p>
                    <p className="text-xs">Describe what you want in the chat to generate it.</p>
                  </div>
                </div>
              )}
            </ResizablePanel>
          </ResizablePanelGroup>
        )}
      </div>
    </DashboardLayout>
  );
}
