import { motion, type Variants } from "framer-motion"
import type { ReactNode } from "react"

interface RevealOnScrollProps {
  children: ReactNode
  /** Stagger offset per ordinal — used to cascade siblings. Seconds. */
  delay?: number
  /** Extra Y offset; defaults to 12px. */
  y?: number
  className?: string
}

const variants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0 },
}

export function RevealOnScroll({ children, delay = 0, y, className }: RevealOnScrollProps) {
  const initial = y !== undefined ? { opacity: 0, y } : "hidden"
  return (
    <motion.div
      className={className}
      initial={initial}
      whileInView="visible"
      variants={variants}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 0.32, ease: [0.2, 0, 0, 1], delay }}
    >
      {children}
    </motion.div>
  )
}
