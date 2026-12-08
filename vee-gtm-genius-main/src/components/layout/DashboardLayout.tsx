import { SidebarProvider, SidebarInset, useSidebar } from "@/components/ui/sidebar"
import { AppSidebar } from "./AppSidebar"
import { PageTitleProvider } from "@/hooks/usePageTitle"
import { PageTransition } from "@/components/motion/PageTransition"
import { Menu } from "lucide-react"
import { motion, useReducedMotion } from "framer-motion"
import { ModeToggle } from "@/components/mode/ModeToggle"
import { useWorkspaceMode } from "@/hooks/useWorkspaceMode"
import { Badge } from "@/components/ui/badge"
import { FEATURES } from "@/lib/features"

interface DashboardLayoutProps {
  children: React.ReactNode
  flush?: boolean
  transparentHeader?: boolean
  /** Override the pathname used as the page-transition key. Pass a stable
   *  value (e.g. "gtm-hq") for sibling routes that share a layout shell —
   *  the lift+fade entrance won't replay as the user moves between them. */
  pathKey?: string
}

export function DashboardLayout({ children, flush, pathKey }: DashboardLayoutProps) {
  return (
    <PageTitleProvider>
      <SidebarProvider defaultOpen={false}>
        <div className="min-h-screen flex w-full">
          {/* Fixed gradient backdrop — rendered as <img> so SVG filters
              (blur, opacity) fire correctly. `loading="eager"` and
              `decoding="sync"` prevent the two-phase paint where the
              centre region rendered first and the outer wash stuttered
              in. Combined with the <link rel="preload"> in index.html
              the backdrop is in the cache before React hydrates. */}
          <img
            src="/bg-gradient.svg"
            aria-hidden="true"
            loading="eager"
            decoding="sync"
            // @ts-expect-error fetchpriority is a valid <img> attribute but missing from React's HTMLAttributes typings
            fetchpriority="high"
            className="fixed inset-0 w-full h-full object-cover pointer-events-none select-none z-[-1] dark:hidden"
            style={{ minHeight: '100vh', minWidth: '100vw' }}
          />
          <AuroraDrift />
          <AppSidebar />
          <SidebarInset className="flex flex-col overflow-x-hidden relative min-w-0 sidebar-inset-transparent">
            <MobileSidebarButton />
            <TopModeBar />
            <div className={flush ? "flex-1 w-full overflow-hidden" : "flex-1 p-4 sm:p-6 max-w-[90rem] mx-auto w-full"}>
              {/* DS §27.5 — page body fades + lifts 8px on route change.
                  Sidebar stays mounted; only this slot remounts. */}
              <PageTransition pathKey={pathKey}>{children}</PageTransition>
            </div>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </PageTitleProvider>
  )
}

/** Mode toggle strip pinned to the top-right. When Public Sector demo mode
 *  is on we render a full-width teal banner across the top of the shell as
 *  well — no matter which route you're on it's unmistakable that the app
 *  is presenting the Public Sector demo lens. */
function TopModeBar() {
  const { isPublicSector } = useWorkspaceMode();
  return (
    <>
      {isPublicSector && (
        <div className="sticky top-0 z-30 flex items-center justify-center gap-2 bg-gradient-to-r from-[#0F766E] to-[#065F46] text-white text-[12px] font-medium px-4 py-1.5 shadow-sm">
          <span className="opacity-90">Public Sector · Demo mode</span>
          <span className="opacity-60">·</span>
          <span className="opacity-80 hidden sm:inline">Data and executions are illustrative — flip back to GTM to leave demo mode.</span>
        </div>
      )}
      <div className="fixed top-3 right-4 z-40 flex items-center gap-2">
        {isPublicSector && (
          <Badge className="bg-white/90 text-[#0F766E] border-[#0F766E]/30 hidden sm:inline-flex" variant="outline">
            Demo
          </Badge>
        )}
        {!FEATURES.HIDE_GTM_TOGGLE && <ModeToggle />}
      </div>
    </>
  );
}

/** Aurora drift — slow-moving violet/lavender radial blobs above the static
 *  bg-gradient.svg. Makes every glass surface read as alive because the wash
 *  behind the frost is moving. Honours reduced-motion via framer's hook. */
function AuroraDrift() {
  const reduced = useReducedMotion()
  const transition = {
    duration: 30,
    ease: "easeInOut" as const,
    repeat: Infinity,
    repeatType: "mirror" as const,
  }
  return (
    <div
      aria-hidden="true"
      className="aurora-drift fixed inset-0 pointer-events-none overflow-hidden z-[-1] dark:hidden"
    >
      <motion.div
        className="absolute -top-[20%] -left-[10%] w-[60vw] h-[60vw] rounded-full blur-[120px] opacity-[0.10]"
        style={{ background: "radial-gradient(circle, #594CE8 0%, transparent 60%)" }}
        animate={reduced ? undefined : { x: [0, 60, -20, 0], y: [0, -40, 20, 0], rotate: [0, 8, -4, 0] }}
        transition={transition}
      />
      <motion.div
        className="absolute -bottom-[20%] -right-[10%] w-[55vw] h-[55vw] rounded-full blur-[120px] opacity-[0.08]"
        style={{ background: "radial-gradient(circle, #9D8DFF 0%, transparent 60%)" }}
        animate={reduced ? undefined : { x: [0, -50, 30, 0], y: [0, 30, -20, 0], rotate: [0, -6, 4, 0] }}
        transition={{ ...transition, duration: 36 }}
      />
    </div>
  )
}

/** Floating hamburger for mobile — only visible below sm breakpoint */
function MobileSidebarButton() {
  const { toggleSidebar } = useSidebar()
  return (
    <button
      onClick={toggleSidebar}
      className="fixed top-4 left-4 z-50 flex sm:hidden items-center justify-center h-8 w-8 rounded-ds-8 bg-white/60 backdrop-blur-md border border-white/80 shadow-sm text-muted-foreground hover:text-foreground transition-colors"
      aria-label="Open menu"
    >
      <Menu className="h-4 w-4" />
    </button>
  )
}
