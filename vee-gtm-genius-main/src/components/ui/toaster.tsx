import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

/**
 * DS §7.2 — Floating toasts carry a **leading variant icon** so the type of
 * the message reads at a glance. QA round 5 called out that our toasts were
 * icon-less next to the canonical design-system reference (violet Check for
 * success/info, rose X for error, amber Alert for warning). This renderer
 * auto-prepends the right glyph based on the toast variant so existing
 * `toast({ title, description, variant })` callers don't need to change.
 *
 * Icons are drawn inline with `currentColor` so they can't inherit a
 * hard-coded stroke (the shared DS `Check` icon hard-codes `#60BE54` green,
 * which would read olive on the rose/violet toast surfaces).
 */

function ToastVariantIcon({ variant }: { variant?: string | null }) {
  // Success / info share the same violet circle-check glyph per §7.2.
  if (variant === "success" || variant === "info") {
    return (
      <span
        aria-hidden="true"
        className="shrink-0 mt-0.5 inline-flex h-[22px] w-[22px] items-center justify-center rounded-full border-2"
        style={{ color: "#594CE8", borderColor: "#594CE8" }}
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M5 12.5L10 17.5L19 7.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    )
  }

  if (variant === "destructive" || variant === "error") {
    return (
      <span
        aria-hidden="true"
        className="shrink-0 mt-0.5 inline-flex h-[22px] w-[22px] items-center justify-center rounded-full"
        style={{ color: "#C91E1C", backgroundColor: "rgba(201,30,28,0.10)" }}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M6 6L18 18M6 18L18 6" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
        </svg>
      </span>
    )
  }

  if (variant === "warning") {
    return (
      <span
        aria-hidden="true"
        className="shrink-0 mt-0.5 inline-flex h-[22px] w-[22px] items-center justify-center rounded-full"
        style={{ color: "#f09c4c", backgroundColor: "rgba(240,156,75,0.12)" }}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 8V13M12 16V16.5M4.5 19L12 5L19.5 19H4.5Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    )
  }

  return null
}

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        const variant = (props as { variant?: string | null }).variant
        return (
          <Toast key={id} {...props}>
            <ToastVariantIcon variant={variant} />
            <div className="grid gap-0.5 flex-1 min-w-0">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && (
                <ToastDescription>{description}</ToastDescription>
              )}
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
