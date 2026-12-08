import { useEffect, useRef, useState } from 'react';
import mountainsHero from '@/assets/autonomy-mountains-hero.png.asset.json';

/**
 * Full-bleed Autonomy hero with a subtle parallax on the mountain photograph.
 * Breaks out of the shell's horizontal padding and max-width so it sits flush
 * with the navbar and spans the full main content area.
 */
export function PublicServicesHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        const limit = Math.max(24, rect.height * 0.15);
        setOffset(Math.max(-limit, Math.min(limit, -rect.top * 0.3)));
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section
      ref={containerRef}
      className="relative left-1/2 -mt-5 mb-6 w-screen -translate-x-1/2 overflow-hidden sm:-mt-6 lg:-mt-7 lg:w-[calc(100vw-68px)] xl:-mt-8"
    >
      <div className="relative min-h-[260px] sm:min-h-[360px] lg:min-h-[420px]">
        <div
          aria-hidden
          className="absolute -inset-y-[18%] inset-x-0 bg-cover bg-center will-change-transform"
          style={{ backgroundImage: `url(${mountainsHero.url})`, transform: `translate3d(0, ${offset}px, 0)` }}
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#06332f]/55" />

        <div className="relative z-10 flex min-h-[260px] flex-col items-center justify-between gap-4 px-4 py-5 text-center sm:min-h-[360px] sm:px-8 sm:py-8 lg:min-h-[420px] lg:px-12 lg:py-10">
          <div className="flex flex-col items-center">
            <img src="/made-tech-logo.svg" alt="Made Tech" className="mt-2 h-5 w-auto sm:mt-6 sm:h-8 lg:h-10" />
            <span
              className="mt-1 leading-none tracking-tight sm:mt-[10px]"
              style={{
                fontFamily: "'Playfair Display', serif",
                fontSize: 'clamp(1.75rem, 8vw, 2.5rem)',
                color: '#0B3E39',
                WebkitTextFillColor: '#0B3E39',
              }}
            >
              Autonomy
            </span>
          </div>

          <div>
            <h1
              className="tracking-tight drop-shadow-sm"
              style={{
                fontFamily: "'Playfair Display', serif",
                fontSize: 'clamp(1.5rem, 6.5vw, 2.25rem)',
                lineHeight: 1.15,
                color: '#FFFFFF',
                WebkitTextFillColor: '#FFFFFF',
              }}
            >
              Autonomous Public Services
            </h1>
            <p
              className="mx-auto mt-2 max-w-2xl text-[0.8125rem] leading-5 sm:mt-3 sm:text-sm sm:leading-6 lg:text-base"
              style={{ color: 'rgba(255,255,255,0.92)', WebkitTextFillColor: 'rgba(255,255,255,0.92)' }}
            >
              Policy, procedures and systems working together to deliver measurable public value.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
