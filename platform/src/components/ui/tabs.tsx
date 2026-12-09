import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"

import { cn } from "@/lib/utils"

// DS §5.2 — Tabs.
//
// Two canonical visual variants:
//
//   - `segmented` (default) — the DS §5.2 segmented control: 12 px wrapper
//     on violete-light, 8 px items, accent fill on the active trigger.
//     This is the single canonical sub-menu style across the app.
//
//   - `pill`                — the legacy liquid-glass pill strip. Retained
//     for any surface that opts in explicitly; new surfaces should use
//     `segmented`.
//
// Pass `variant` once on <Tabs> — a context delivers it to TabsList and
// every TabsTrigger so consumers don't have to repeat themselves.
type TabsVariant = "pill" | "segmented"

const TabsVariantContext = React.createContext<TabsVariant>("segmented")

type TabsProps = React.ComponentPropsWithoutRef<typeof TabsPrimitive.Root> & {
  variant?: TabsVariant
}

const Tabs = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Root>,
  TabsProps
>(({ variant = "segmented", children, ...props }, ref) => (
  <TabsVariantContext.Provider value={variant}>
    <TabsPrimitive.Root ref={ref} {...props}>
      {children}
    </TabsPrimitive.Root>
  </TabsVariantContext.Provider>
))
Tabs.displayName = "Tabs"

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, children, ...props }, ref) => {
  const variant = React.useContext(TabsVariantContext)
  const listRef = React.useRef<HTMLDivElement | null>(null)
  const [indicator, setIndicator] = React.useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  })

  // Merge external ref with our internal one.
  const setRefs = React.useCallback(
    (node: HTMLDivElement | null) => {
      listRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node
    },
    [ref]
  )

  // Reposition the sliding indicator under the active trigger. Uses a
  // MutationObserver on `data-state` so we react to Radix's state change
  // synchronously, plus ResizeObserver for layout shifts.
  React.useLayoutEffect(() => {
    if (variant !== "segmented") return
    const list = listRef.current
    if (!list) return

    const measure = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][data-state="active"]')
      if (!active) return
      const listRect = list.getBoundingClientRect()
      const rect = active.getBoundingClientRect()
      setIndicator({
        left: rect.left - listRect.left,
        width: rect.width,
        ready: true,
      })
    }

    measure()

    const triggers = list.querySelectorAll<HTMLElement>('[role="tab"]')
    const mo = new MutationObserver(measure)
    triggers.forEach((t) => mo.observe(t, { attributes: true, attributeFilter: ["data-state"] }))

    const ro = new ResizeObserver(measure)
    ro.observe(list)
    triggers.forEach((t) => ro.observe(t))

    window.addEventListener("resize", measure)
    return () => {
      mo.disconnect()
      ro.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [variant, children])

  return (
    <TabsPrimitive.List
      ref={setRefs}
      className={cn(
        variant === "segmented"
          ? // DS §5.2 — segmented-control list. Now hosts a sliding white
            // indicator that translates between triggers; the active
            // trigger's background is transparent so the indicator shows
            // through.
            "relative inline-flex h-10 items-center justify-center rounded-full bg-corp-violet-light p-1 text-corp-violet-dark3 shadow-[inset_0_2px_4px_0_rgb(0_0_0_/_.05)]"
          : // Existing pill strip — kept verbatim for backward-compat.
            "vee-liquid-surface inline-flex h-15 items-center justify-center rounded-[40px] bg-card/45 p-1 text-muted-foreground",
        className
      )}
      {...props}
    >
      {variant === "segmented" && (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute left-0 top-1 bottom-1 rounded-full bg-white shadow-[0_1px_2px_rgba(16,20,26,0.08)]",
            // Spring-like ease + transform/width transition so the chip
            // glides between options instead of fading. Hidden until the
            // first measure to avoid an initial flash from 0,0.
            "transition-[transform,width] duration-[420ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          )}
          style={{
            transform: `translateX(${indicator.left}px)`,
            width: indicator.width,
            opacity: indicator.ready ? 1 : 0,
          }}
        />
      )}
      {children}
    </TabsPrimitive.List>
  )
})
TabsList.displayName = TabsPrimitive.List.displayName

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, style, ...props }, ref) => {
  const variant = React.useContext(TabsVariantContext)

  if (variant === "segmented") {
    return (
      <TabsPrimitive.Trigger
        ref={ref}
        className={cn(
          // Active state no longer paints its own background — the
          // sliding indicator in TabsList provides the white pill.
          // `relative` keeps the label above the absolute indicator.
          "relative z-10 inline-flex items-center justify-center whitespace-nowrap rounded-full px-4 py-1.5 text-[14px] font-[600] ring-offset-background transition-colors duration-ds-sm ease-ds-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:text-corp-violet-black data-[state=active]:text-foreground",
          className
        )}
        {...props}
      />
    )
  }

  // `pill` — preserved from the prior implementation so existing pages
  // render unchanged.
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-[40px] px-5 py-2.5 text-sm font-medium ring-offset-background transition-colors duration-ds-sm ease-ds-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:rounded-[40px] hover:bg-primary/6 hover:text-primary data-[state=active]:rounded-[40px] data-[state=active]:bg-primary/12 data-[state=active]:text-primary data-[state=active]:shadow-none",
        className
      )}
      style={{ borderRadius: 40, ...style }}
      {...props}
    />
  )
})
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  // DS §27.6 — crossfade the newly-mounted panel. tailwindcss-animate's
  // `animate-in fade-in` fires once when the element enters, which
  // matches Radix's mount-on-activate behaviour. Duration reads the DS
  // md token so reduced-motion collapses it to 0.
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:duration-ds-md",
      className
    )}
    {...props}
  />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }
