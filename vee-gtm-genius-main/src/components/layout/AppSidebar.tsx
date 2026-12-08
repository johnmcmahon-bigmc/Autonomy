import { ChevronDown, ChevronUp } from "@/components/icons/ds";
import { LogOut, PanelLeftOpen, PanelLeftClose, ArrowUpCircle, Gift, Palette, Landmark, ShieldCheck } from "lucide-react";
import { VeeSettings } from '@/components/icons/VeeIcons';
import { CustomSparklesIcon, MonitorHeartIcon } from '@/components/stars/canvas/icons/FlowIcons'
import { useWorkspaceMode } from "@/hooks/useWorkspaceMode"
import { Link, useLocation } from "react-router-dom"
import { useAuth } from "@/contexts/AuthContext"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarMenu,
  SidebarMenuButton, SidebarMenuItem, SidebarFooter, useSidebar,
} from "@/components/ui/sidebar"
import { useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { useHasPermission } from "@/hooks/useHasPermission"
import { useBillingSummary } from "@/hooks/useBillingSummary"
import { PlanGlyph } from "@/components/billing/PlanGlyph"
import type { PlanKey } from "@/lib/billing/types"
import {
  AnalyseIcon, TrainIcon, HomeIcon, BillingIcon,
  MembersIcon, MagicImportIcon, SettingsIcon, AppsIcon,
  StarforgeIcon,
  ICON_ACTIVE, ICON_INACTIVE,
} from "./VeeIcons"
import { MyChatsIcon } from "@/components/icons/MyChatsIcon"

/** AgentStore icon — 2x2 tile grid mark suggesting an app-store-style
 *  marketplace of installable agents. Replaces the older compass glyph. */
function AgentStoreNavIcon({ color = ICON_INACTIVE, size = 16 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 19 19" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="7.6" height="7.6" rx="1.8" fill={color} />
      <rect x="10.4" y="1" width="7.6" height="7.6" rx="1.8" fill={color} fillOpacity="0.55" />
      <rect x="1" y="10.4" width="7.6" height="7.6" rx="1.8" fill={color} fillOpacity="0.55" />
      <rect x="10.4" y="10.4" width="7.6" height="7.6" rx="1.8" fill={color} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type NavItem = {
  title: string
  url: string
  renderIcon: (active: boolean) => React.ReactNode
  /** RBAC Phase B: hide this nav entry when the user lacks the permission. */
  requiredPermission?: string
}

type NavSection = {
  title: string
  renderIcon: (active: boolean) => React.ReactNode
  url?: string
  isExpandable: boolean
  items?: NavItem[]
  /** RBAC Phase B: hide this section entirely when the user lacks the permission. */
  requiredPermission?: string
}

// ---------------------------------------------------------------------------
// Helper wrappers
// ---------------------------------------------------------------------------

function veeIcon(Icon: React.ComponentType<{ color?: string; size?: number }>) {
  return (active: boolean) => <Icon color={active ? ICON_ACTIVE : ICON_INACTIVE} size={16} />
}

// ---------------------------------------------------------------------------
// Navigation definition
// ---------------------------------------------------------------------------

const gtmNavigation: NavSection[] = [
  { title: "Workspace",  renderIcon: veeIcon(HomeIcon),        isExpandable: false, url: "/workspace" },
  { title: "My Agents",  renderIcon: veeIcon(StarforgeIcon),   isExpandable: false, url: "/star-registry" },
  // The supplied artwork is intrinsically violet — pass the active/inactive
  // colour through so the disc tracks selection (matching every other nav
  // icon: corp-violet-dark3 at rest, accent on active). The inner glyph
  // stays white in both states.
  { title: "My Chats",   renderIcon: (active: boolean) => <MyChatsIcon color={active ? ICON_ACTIVE : ICON_INACTIVE} size={16} />, isExpandable: false, url: "/chats" },
  { title: "AgentStore", renderIcon: (active: boolean) => <AgentStoreNavIcon color={active ? ICON_ACTIVE : ICON_INACTIVE} size={16} />, isExpandable: false, url: "/agentstore" },
  { title: "Apps",       renderIcon: veeIcon(AppsIcon),        isExpandable: false, url: "/integrations", requiredPermission: "app:page:view" },
  { title: "XFlow",      renderIcon: (active: boolean) => <MonitorHeartIcon className="h-4 w-4 shrink-0" color={active ? ICON_ACTIVE : ICON_INACTIVE} />, isExpandable: false, url: "/xflow" },
  { title: "GTM HQ",     renderIcon: veeIcon(TrainIcon),       isExpandable: false, url: "/gtm-hq" },
  { title: "Analyse",    renderIcon: veeIcon(AnalyseIcon),     isExpandable: false, url: "/analyse" },
]

/** Public Sector demo navigation. Same shell + look, different vocabulary:
 *  Procedures replace Agents, Policies get a first-class entry, Services
 *  swap in for Apps, and GTM-only surfaces (GTM HQ, Analyse) fall away. */
const publicSectorNavigation: NavSection[] = [
  { title: "Public Services", renderIcon: (active: boolean) => <Landmark className="h-4 w-4 shrink-0" style={{ color: active ? ICON_ACTIVE : ICON_INACTIVE }} />, isExpandable: false, url: "/public-services" },
  
  { title: "Procedures",    renderIcon: veeIcon(StarforgeIcon), isExpandable: false, url: "/star-registry" },
  { title: "Policies",      renderIcon: (active: boolean) => <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: active ? ICON_ACTIVE : ICON_INACTIVE }} />, isExpandable: false, url: "/policies" },
  { title: "My Chats",      renderIcon: (active: boolean) => <MyChatsIcon color={active ? ICON_ACTIVE : ICON_INACTIVE} size={16} />, isExpandable: false, url: "/chats" },
  { title: "Services",      renderIcon: veeIcon(AppsIcon), isExpandable: false, url: "/integrations", requiredPermission: "app:page:view" },
  { title: "XFlow",         renderIcon: (active: boolean) => <MonitorHeartIcon className="h-4 w-4 shrink-0" color={active ? ICON_ACTIVE : ICON_INACTIVE} />, isExpandable: false, url: "/xflow" },
]

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function AppSidebar() {
  const { user, signOut } = useAuth()
  const { open, setOpen } = useSidebar()
  const location = useLocation()
  const currentPath = location.pathname
  const [expandedSections, setExpandedSections] = useState<string[]>([])
  const { toast } = useToast()
  const { data: billingSummary } = useBillingSummary()
  const { isPublicSector } = useWorkspaceMode()
  const navigationSections = isPublicSector ? publicSectorNavigation : gtmNavigation


  const handleSignOut = async () => {
    try { await signOut() } catch (error) {
      console.error('Sign out failed:', error)
      toast({ title: "Sign out failed", description: "Please try again.", variant: "destructive" })
    }
  }

  const isActive = (path: string) => {
    if (path === '#') return false
    if (path === '/workspace' && currentPath === '/workspace') return true
    if (path !== '/workspace' && currentPath.startsWith(path)) return true
    return false
  }

  const isSectionActive = (section: NavSection) => {
    if (!section.isExpandable && section.url) return isActive(section.url)
    return section.items?.some((item) => isActive(item.url)) || false
  }

  const toggleSection = (title: string) => {
    if (!open) setOpen(true)
    setExpandedSections(prev =>
      prev.includes(title) ? prev.filter(s => s !== title) : [...prev, title]
    )
  }

  // No-op — clicking a non-expandable nav item should NOT expand the sidebar.
  // This keeps the collapsed state consistent across all top-level links.
  const handleMenuClick = () => {}

  return (
    <Sidebar
      collapsible="icon"
      className="z-40 border-none"
      style={{ '--sidebar-width': '15rem', '--sidebar-width-icon': '70px' } as React.CSSProperties}
    >
      <SidebarContent className="bg-transparent">

        {/* ── Logo ────────────────────────────────────────────────────── */}
        <SidebarGroup>
          {open ? (
            /* Expanded: full logo left + collapse button right */
            <div className="flex items-center justify-between border-b border-border py-3 px-4">
              <Link to={isPublicSector ? "/public-services" : "/workspace"} className="flex items-center hover:opacity-80 transition-opacity">
                {isPublicSector ? (
                  <img
                    src="/lovable-uploads/madetech-logo.png"
                    alt="Made Tech"
                    className="h-7 object-contain"
                  />
                ) : (
                  <img
                    src="/lovable-uploads/Vee_logo-color.svg"
                    alt="Vee"
                    className="h-7 object-contain"
                    onError={(e) => { e.currentTarget.src = "/lovable-uploads/Vee_logo-color.jpg" }}
                  />
                )}
              </Link>
              <button
                onClick={() => setOpen(false)}
                className="flex items-center justify-center w-7 h-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>
          ) : (
            /* Collapsed: symbol logo, hover → expand icon */
            <button
              onClick={() => setOpen(true)}
              className="group flex items-center justify-center border-b border-border py-3 w-full hover:bg-accent/50 transition-colors"
              aria-label="Expand sidebar"
            >
              <img
                src={isPublicSector ? "/lovable-uploads/madetech-symbol.png" : "/lovable-uploads/Vee_symbol-color.svg"}
                alt={isPublicSector ? "Made Tech" : "Vee"}
                style={{ width: 28, height: 28, minWidth: 28, display: 'block' }}
                className="object-contain group-hover:hidden"
                onError={(e) => { if (!isPublicSector) e.currentTarget.src = "/lovable-uploads/Vee_symbol-color.jpg" }}
              />
              <PanelLeftOpen className="h-5 w-5 text-muted-foreground hidden group-hover:block" />
            </button>
          )}
        </SidebarGroup>

        {/* ── Navigation ──────────────────────────────────────────────── */}
        <SidebarGroup className="flex-1 px-2 py-2">
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {navigationSections.map((section) => (
                <GatedSection
                  key={section.title}
                  section={section}
                  sectionActive={isSectionActive(section)}
                  isActive={isActive}
                  open={open}
                  expandedSections={expandedSections}
                  toggleSection={toggleSection}
                  handleMenuClick={handleMenuClick}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* ── Footer — Claude-style user menu ────────────────────────── */}
      <SidebarFooter className="border-t border-border/40 p-2 bg-transparent">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="h-12 rounded-ds-8 hover:bg-accent/50 transition-colors group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2 cursor-pointer"
                >
                  <Avatar className="h-7 w-7 shrink-0">
                    <AvatarImage src={user?.imageUrl} alt={user?.fullName || ''} />
                    <AvatarFallback className="bg-foreground text-background text-xs font-semibold">
                      {user?.fullName?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left leading-tight min-w-0 group-data-[collapsible=icon]:hidden">
                    <span className="truncate font-semibold text-foreground text-sm">
                      {user?.fullName || 'User'}
                    </span>
                    <span className="inline-flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                      {billingSummary?.plan_key ? (
                        <>
                          <PlanGlyph plan={billingSummary.plan_key as PlanKey} size="sm" className="h-3.5 w-3.5" />
                          <span className="uppercase font-medium tracking-wide">
                            {billingSummary.plan_name} plan
                          </span>
                        </>
                      ) : (
                        <span className="uppercase font-medium tracking-wide text-muted-foreground/60">No plan</span>
                      )}
                    </span>
                  </div>
                  <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                side="top"
                sideOffset={8}
                className="w-[--radix-dropdown-menu-trigger-width] min-w-56 bg-card border-border rounded-ds-12 shadow-card"
              >
                {/* User info */}
                <DropdownMenuItem disabled className="cursor-default opacity-100 py-2.5">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-semibold text-sm text-foreground">{user?.fullName || 'User'}</span>
                    <span className="text-xs text-muted-foreground">
                      {user?.primaryEmailAddress?.emailAddress || ''}
                    </span>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {/* Settings */}
                <DropdownMenuItem asChild>
                  <Link to="/settings" className="cursor-pointer flex items-center gap-3 py-2">
                    <VeeSettings className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Settings</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {/* Upgrade plan */}
                <DropdownMenuItem asChild>
                  <Link to="/plans-billing" className="cursor-pointer flex items-center gap-3 py-2">
                    <ArrowUpCircle className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Upgrade plan</span>
                  </Link>
                </DropdownMenuItem>
                {/* Get free credits */}
                <DropdownMenuItem asChild>
                  <Link to="/plans-billing" className="cursor-pointer flex items-center gap-3 py-2">
                    <Gift className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Get free credits</span>
                  </Link>
                </DropdownMenuItem>
                {/* Sign out */}
                <DropdownMenuItem
                  onClick={handleSignOut}
                  className="cursor-pointer flex items-center gap-3 py-2"
                >
                  <LogOut className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}

// ---------------------------------------------------------------------------
// GatedSection — RBAC Phase B
// Each top-level nav entry + each sub-item can declare `requiredPermission`.
// The section is hidden entirely when the user lacks it (the "hide" pattern
// from src/components/permissions/README.md — appropriate for nav because
// a disabled link with a tooltip adds noise without discoverability value).
// ---------------------------------------------------------------------------

interface GatedSectionProps {
  section: NavSection
  sectionActive: boolean
  isActive: (path: string) => boolean
  open: boolean
  expandedSections: string[]
  toggleSection: (title: string) => void
  handleMenuClick: () => void
}

function GatedSection({
  section, sectionActive, isActive, open, expandedSections, toggleSection, handleMenuClick,
}: GatedSectionProps) {
  // If the section itself is gated, hide it when denied.
  const sectionAllowed = useHasPermission(section.requiredPermission ?? '__always__')
  if (section.requiredPermission && !sectionAllowed) return null

  return (
    <SidebarMenuItem>
      {!section.isExpandable ? (
        // Non-expandable: Workspace, Apps, Billing, etc.
        // DS §13 — active row uses corp-violet-white2 (#F5F3FF) so the
        // accent icon (#594CE8) lands on its canonical hover/selected
        // background. Inactive label uses corp-violet-dark3 (#676597)
        // — same token as the inactive icon colour, so text + glyph
        // track each other.
        <SidebarMenuButton
          asChild
          isActive={sectionActive}
          className="h-8 !text-[1rem] font-medium transition-colors rounded-md data-[active=true]:bg-corp-violet-white2 data-[active=true]:text-corp-accent hover:bg-corp-violet-white2/60 text-corp-violet-dark3 w-full group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        >
          <Link
            to={section.url!}
            className="flex items-center gap-2.5 w-full"
            onClick={handleMenuClick}
          >
            <div className="shrink-0 group-data-[collapsible=icon]:mx-auto flex items-center">
              {section.renderIcon(sectionActive)}
            </div>
            <span className="truncate group-data-[collapsible=icon]:hidden">
              {section.title}
            </span>
          </Link>
        </SidebarMenuButton>
      ) : (
        /* Expandable: Settings */
        <Collapsible
          open={expandedSections.includes(section.title)}
          onOpenChange={() => toggleSection(section.title)}
        >
          <CollapsibleTrigger asChild>
            <SidebarMenuButton
              className={`h-8 !text-[1rem] font-medium transition-colors rounded-md hover:bg-corp-violet-white2/60 text-corp-violet-dark3 w-full justify-between group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 ${
                sectionActive ? 'bg-corp-violet-white2 text-corp-accent' : ''
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="shrink-0 group-data-[collapsible=icon]:mx-auto flex items-center">
                  {section.renderIcon(sectionActive)}
                </div>
                <span className="truncate group-data-[collapsible=icon]:hidden">
                  {section.title}
                </span>
              </div>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-data-[collapsible=icon]:hidden text-[#C7C7DF] ${
                  expandedSections.includes(section.title) ? 'rotate-180' : ''
                }`}
              />
            </SidebarMenuButton>
          </CollapsibleTrigger>

          {open && (
            <CollapsibleContent className="animate-accordion-down">
              <div className="pl-6 mt-0.5 space-y-0.5">
                {section.items?.map((item) => (
                  <GatedNavItem key={item.title} item={item} itemActive={isActive(item.url)} />
                ))}
              </div>
            </CollapsibleContent>
          )}
        </Collapsible>
      )}
    </SidebarMenuItem>
  )
}

function GatedNavItem({ item, itemActive }: { item: NavItem; itemActive: boolean }) {
  const allowed = useHasPermission(item.requiredPermission ?? '__always__')
  if (item.requiredPermission && !allowed) return null
  return (
    <SidebarMenuButton
      asChild
      isActive={itemActive}
      className="h-7 text-xs transition-colors rounded-md data-[active=true]:bg-corp-violet-white2 data-[active=true]:text-corp-accent hover:bg-corp-violet-white2/60 text-corp-violet-dark3"
    >
      <Link to={item.url} className="flex items-center gap-2 px-2">
        <div className="shrink-0 flex items-center">
          {item.renderIcon(itemActive)}
        </div>
        <span className="truncate">{item.title}</span>
      </Link>
    </SidebarMenuButton>
  )
}
