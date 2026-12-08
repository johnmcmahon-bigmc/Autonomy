import { motion, useReducedMotion } from "framer-motion"

/** Ambient flowing-particle overlay rendered behind the Value Composition
 *  donut + Strategic Pillars layout. Five Bezier paths arc from the right
 *  (pillar list) into the donut center on the left. Each path has a dot
 *  travelling along it via SVG `motion-path` with staggered delays so the
 *  composition reads as "value flowing in" without being distracting. */
export function ValueFlow() {
  const reduced = useReducedMotion()
  const paths = [
    { d: "M 720 60 C 540 60, 420 120, 240 200", delay: 0 },
    { d: "M 720 140 C 540 140, 420 180, 240 220", delay: 0.5 },
    { d: "M 720 220 C 540 220, 420 220, 240 240", delay: 1 },
    { d: "M 720 300 C 540 300, 420 280, 240 260", delay: 1.5 },
    { d: "M 720 380 C 540 380, 420 320, 240 280", delay: 2 },
  ]
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
      viewBox="0 0 800 480"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="value-flow-stroke" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#594CE8" stopOpacity="0" />
          <stop offset="40%" stopColor="#594CE8" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#594CE8" stopOpacity="0.65" />
        </linearGradient>
        <radialGradient id="value-flow-particle">
          <stop offset="0%" stopColor="#594CE8" stopOpacity="1" />
          <stop offset="60%" stopColor="#9D8DFF" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#9D8DFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      {paths.map((p, i) => (
        <g key={i}>
          <motion.path
            d={p.d}
            stroke="url(#value-flow-stroke)"
            strokeWidth={1.2}
            fill="none"
            strokeDasharray="4 6"
            initial={{ opacity: 0, pathLength: 0 }}
            animate={reduced ? { opacity: 0.3, pathLength: 1 } : { opacity: 0.4, pathLength: 1 }}
            transition={{ duration: 1.4, delay: p.delay * 0.3, ease: [0.2, 0, 0, 1] }}
          />
          {!reduced && (
            <motion.circle
              r={3.5}
              fill="url(#value-flow-particle)"
              initial={{ offsetDistance: "100%" as unknown as number }}
              animate={{ offsetDistance: ["100%", "0%"] as unknown as number[] }}
              transition={{
                duration: 4.5,
                delay: p.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              style={{
                offsetPath: `path('${p.d}')`,
                offsetRotate: "0deg",
              }}
            />
          )}
        </g>
      ))}
    </svg>
  )
}
