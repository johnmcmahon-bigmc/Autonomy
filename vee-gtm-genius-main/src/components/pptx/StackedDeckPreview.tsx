import { useRef } from "react";
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from "framer-motion";

interface StackedDeckPreviewProps {
  /** Deck title rendered on the front-most card. */
  title: string;
  /** Optional thumbnail URLs for the back layers. */
  layouts?: Array<{ id: string; name: string }>;
  /** Width in pixels — height auto-derived for 16:9. */
  width?: number;
}

/** Mouse-parallax 3D card stack matching reference image 1's hero deck.
 *  Front card has the brand violet gradient; back cards offset & rotate to
 *  imply depth. Idle drift adds a slow breathing rotation so the stack
 *  reads as alive even without cursor input. */
export function StackedDeckPreview({ title, layouts = [], width = 200 }: StackedDeckPreviewProps) {
  const reduced = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const height = Math.round(width * 0.5625);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const xSpring = useSpring(mouseX, { stiffness: 110, damping: 20, mass: 0.6 });
  const ySpring = useSpring(mouseY, { stiffness: 110, damping: 20, mass: 0.6 });

  const handleMove = (e: React.MouseEvent) => {
    if (reduced) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    mouseX.set(x - 0.5);
    mouseY.set(y - 0.5);
  };
  const handleLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const rotateY = useTransform(xSpring, [-0.5, 0.5], [-12, 12]);
  const rotateX = useTransform(ySpring, [-0.5, 0.5], [8, -8]);

  // Use first 3 layouts as back cards; if fewer, repeat.
  const backCards = layouts.slice(0, 3);
  while (backCards.length < 2) backCards.push({ id: `placeholder-${backCards.length}`, name: 'Layout' });

  return (
    <div
      ref={containerRef}
      className="relative shrink-0"
      style={{ width, height: height + 12, perspective: 1000 }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <motion.div
        className="absolute inset-0"
        style={{ transformStyle: "preserve-3d", rotateX, rotateY }}
        animate={reduced ? undefined : { rotateY: [-1.5, 1.5, -1.5] }}
        transition={reduced ? undefined : { duration: 9, ease: "easeInOut", repeat: Infinity }}
      >
        {/* Back card #2 — deepest */}
        <div
          className="absolute rounded-ds-12 border border-white/60 bg-white/85 backdrop-blur-sm shadow-[0_2px_8px_rgba(89,76,232,0.08)]"
          style={{
            width: width - 30,
            height,
            top: 16,
            left: 22,
            transform: "translateZ(-30px) rotate(3deg)",
          }}
        />
        {/* Back card #1 */}
        <div
          className="absolute rounded-ds-12 border border-white/60 bg-white/95 backdrop-blur-sm shadow-[0_4px_14px_rgba(89,76,232,0.1)]"
          style={{
            width: width - 18,
            height,
            top: 8,
            left: 10,
            transform: "translateZ(-15px) rotate(1.5deg)",
          }}
        >
          <div className="px-3 py-2.5 text-[8px] font-semibold uppercase tracking-widest text-[#594CE8]/40">
            {backCards[1]?.name ?? 'Slide'}
          </div>
        </div>
        {/* Front card — brand gradient */}
        <div
          className="absolute rounded-ds-12 overflow-hidden shadow-[0_18px_38px_-10px_rgba(89,76,232,0.4),0_8px_18px_-6px_rgba(89,76,232,0.2)] ring-1 ring-white/30"
          style={{
            width: width - 6,
            height,
            top: 0,
            left: 0,
            transform: "translateZ(0)",
            background: "linear-gradient(135deg, #594CE8 0%, #7E72F0 50%, #10141A 100%)",
          }}
        >
          {/* Glossy inner highlight */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(120% 60% at 0% 0%, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 60%)",
            }}
          />
          <div className="relative h-full flex flex-col justify-between p-3">
            <span className="text-[8px] font-semibold uppercase tracking-widest text-white/60">Master deck</span>
            <div>
              <h3 className="text-sm font-bold text-white leading-tight line-clamp-2">{title}</h3>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-white/80" />
                <span className="w-1 h-1 rounded-full bg-white/40" />
                <span className="w-1 h-1 rounded-full bg-white/40" />
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
