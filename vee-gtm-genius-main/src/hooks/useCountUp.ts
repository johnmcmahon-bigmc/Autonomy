import { useEffect, useState, useRef } from "react"

interface Options {
  /** Tween duration in ms. Default 800. */
  duration?: number
  /** Decimal places to render. Default 0. */
  decimals?: number
  /** Whether to start the tween. Default true. */
  enabled?: boolean
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

/** Tween a number from 0 → target on mount via requestAnimationFrame.
 *  Used on demo KPI hero numbers so they tick up on first paint.
 *  Honours `prefers-reduced-motion` by snapping to the target instantly. */
export function useCountUp(target: number, opts: Options = {}): number {
  const { duration = 800, decimals = 0, enabled = true } = opts
  const [value, setValue] = useState(0)
  const startRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    if (!enabled || !Number.isFinite(target)) {
      setValue(target)
      return
    }
    const reduced = typeof window !== "undefined"
      && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    if (reduced) {
      setValue(target)
      return
    }
    startRef.current = null
    const tick = (t: number) => {
      if (startRef.current === null) startRef.current = t
      const elapsed = t - startRef.current
      const progress = Math.min(1, elapsed / duration)
      const eased = easeOutCubic(progress)
      const next = Number((eased * target).toFixed(decimals))
      setValue(next)
      if (progress < 1) rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [target, duration, decimals, enabled])

  return value
}
