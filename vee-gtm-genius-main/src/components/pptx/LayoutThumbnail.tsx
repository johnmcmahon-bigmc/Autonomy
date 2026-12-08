import { Presentation } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";

import { usePptxLayoutThumbnail } from "@/hooks/usePptxLayoutThumbnail";

/**
 * Renders the JPEG thumbnail uploaded by the Python profiler. Falls back
 * to a Presentation icon placeholder if there's no path or the signed URL
 * call fails. Aspect 16:9 by default; override with `aspect`.
 *
 * Hover lifts and tilts the card subtly under the cursor for the cinematic
 * "deck card" feeling — disabled for reduced-motion users.
 */
export function LayoutThumbnail({
  storagePath,
  alt,
  aspect = "aspect-[16/9]",
  className = "",
}: {
  storagePath: string | null | undefined;
  alt: string;
  aspect?: string;
  className?: string;
}) {
  const { data: signedUrl } = usePptxLayoutThumbnail(storagePath);
  const reduced = useReducedMotion();

  return (
    <motion.div
      className={`${aspect} w-full overflow-hidden rounded-ds-8 border border-border/40 bg-[#F3F0FF] flex items-center justify-center ${className}`}
      style={{ transformPerspective: 800, transformStyle: "preserve-3d" }}
      whileHover={reduced ? undefined : { scale: 1.04, rotateX: 4, rotateY: -4, y: -2 }}
      transition={{ duration: 0.32, ease: [0.2, 0, 0, 1] }}
    >
      {signedUrl ? (
        <img
          src={signedUrl}
          alt={alt}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      ) : (
        <Presentation className="h-8 w-8 text-[#594CE8]/40" />
      )}
    </motion.div>
  );
}
