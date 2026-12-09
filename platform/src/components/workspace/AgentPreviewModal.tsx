import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Copy, X } from "@/components/icons/ds";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { StarCanvasBuilder } from '@/components/stars/canvas/StarCanvasBuilder';
import { libraryAgentToStarDef, getAgentApps } from '@/lib/libraryAgentUtils';
import { integrationIcons } from '@/lib/integrationIcons';
import type { StarLibraryAgent } from '@/components/discover/AgentLibraryCard';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { DialogTitle } from '@/components/ui/dialog';

interface AgentPreviewModalProps {
  agent: StarLibraryAgent | null;
  open: boolean;
  onClose: () => void;
  onUseTemplate: (agent: StarLibraryAgent) => void;
  isAdded: boolean;
  isAdding: boolean;
}

export function AgentPreviewModal({
  agent,
  open,
  onClose,
  onUseTemplate,
  isAdded,
  isAdding,
}: AgentPreviewModalProps) {
  if (!agent) return null;

  const syntheticStar = libraryAgentToStarDef(agent);
  // QA round 8 — walk canvas nodes in addition to the declared scope so Think
  // providers (Claude) and canvas-only data sources (HubSpot) also surface.
  const allPlatforms = getAgentApps(agent);

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent
        // QA round 8 — sidepanel + surround background is #F8F8FF; overrides
        // the DialogContent default `bg-white` so the thin strip between the
        // canvas pane and the aside no longer reads as a seam.
        className="max-w-6xl w-[95vw] h-[85vh] p-0 overflow-hidden flex flex-col lg:flex-row bg-[#F8F8FF]"
        hideCloseButton
      >
        {/* Accessible title (visually hidden) */}
        <VisuallyHidden.Root>
          <DialogTitle>{agent.name}</DialogTitle>
        </VisuallyHidden.Root>

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-10 rounded-ds-4 p-1 opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </button>

        {/* Canvas preview — left 60%. Matches the sidepanel so there's no
            visible white strip between the two panes. */}
        <div className="flex-1 min-h-[300px] lg:min-h-0 border-b lg:border-b-0 lg:border-r border-border/40 bg-[#F8F8FF]">
          <StarCanvasBuilder
            star={syntheticStar}
            onBack={onClose}
            readOnly
          />
        </div>

        {/* Metadata panel — right */}
        <aside className="w-full lg:w-[500px] shrink-0 flex flex-col overflow-y-auto bg-[#F8F8FF]">
          {/* Cover image */}
          {agent.cover_image_url && (
            <div className="w-full aspect-[4/3] overflow-hidden">
              <img
                src={agent.cover_image_url}
                alt=""
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="flex flex-col gap-5 p-6 flex-1">
            {/* Title + description */}
            <div>
              <h2 className="text-xl font-bold text-foreground leading-tight">{agent.name}</h2>
              {agent.description && (
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{agent.description}</p>
              )}
            </div>

            {/* 2×2 metadata grid */}
            <div className="grid grid-cols-2 gap-px bg-border/60 rounded-ds-12 overflow-hidden border border-border/60">
              {/* Apps */}
              {allPlatforms.length > 0 && (
                <div className="bg-white p-4 flex flex-col gap-2">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Apps</p>
                  <div className="flex flex-wrap gap-1.5">
                    {allPlatforms.map(name => {
                      const url = integrationIcons[name];
                      return (
                        <div key={name} className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                          {url && (
                            <img
                              src={url}
                              alt={name}
                              className="h-4 w-4 object-contain"
                              onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                            />
                          )}
                          {name}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Impact */}
              {agent.cost_of_inaction && (
                <div className="bg-white p-4 flex flex-col gap-2">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Impact</p>
                  <div className="flex items-start gap-1.5 text-sm text-foreground">
                    <CustomBoltIcon className="h-4 w-4 shrink-0 mt-0.5 text-[#594CE8]" color="currentColor" />
                    <span>{agent.cost_of_inaction}</span>
                  </div>
                </div>
              )}

              {/* Who Benefits */}
              {agent.primary_beneficiary && (
                <div className="bg-white p-4 flex flex-col gap-2">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Who Benefits</p>
                  <div className="flex items-center gap-1.5 text-sm text-foreground">
                    <svg className="h-4 w-4 shrink-0 text-[#594CE8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    <span>{agent.primary_beneficiary}</span>
                  </div>
                </div>
              )}

              {/* Category */}
              {agent.category && (
                <div className="bg-white p-4 flex flex-col gap-2">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Category</p>
                  <div className="flex items-center gap-1.5 text-sm text-foreground">
                    <svg className="h-4 w-4 shrink-0 text-[#594CE8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                    <span>{agent.category}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Builder */}
            <div className="border-t border-border/60 pt-4">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Builder</p>
              <div className="flex items-center gap-2">
                <img
                  src="/lovable-uploads/Vee_symbol-color.svg"
                  alt="Vee"
                  className="h-5 w-5"
                  onError={e => { e.currentTarget.style.display = 'none'; }}
                />
                <span className="text-sm font-medium text-foreground">{agent.builder}</span>
                {agent.is_featured && (
                  <Badge variant="secondary" className="text-[10px]">Featured</Badge>
                )}
              </div>
            </div>

            {/* CTA */}
            <div className="mt-auto pt-4 border-t border-border">
              {isAdded ? (
                <Button className="w-full gap-2" disabled>
                  <VeeCircleCheck className="h-4 w-4" />
                  Added to My Agents
                </Button>
              ) : (
                <Button
                  className="w-full gap-2 text-sm font-semibold"
                  size="lg"
                  onClick={() => onUseTemplate(agent)}
                  disabled={isAdding}
                >
                  {isAdding ? (
                    <>
                      <div className="h-4 w-4 rounded-full border-2 border-primary-foreground/40 border-t-primary-foreground animate-spin" />
                      Adding…
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Use Template
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </aside>
      </DialogContent>
    </Dialog>
  );
}
