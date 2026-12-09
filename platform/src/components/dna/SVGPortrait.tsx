import { useRef, useEffect, useCallback } from 'react';

/**
 * SVGPortrait — page-native scroll-driven SVG assembly.
 *
 * The component creates a tall (400vh) section so the page's own scrollbar
 * drives the animation. A sticky inner viewport stays pinned at the top
 * while the user scrolls through the section height.
 *
 * Progress 0 → 80% = pieces orbit in and assemble.
 * Progress 80–100% = portrait held fully assembled.
 * After the section ends, the page scrolls naturally to the next section.
 */

interface Piece {
  element: SVGElement;
  radius:     number;
  angle:      number;
  orbitSpeed: number;
  spinSpeed:  number;
  baseRot:    number;
}

export default function SVGPortrait() {
  const sectionRef     = useRef<HTMLDivElement>(null);
  const containerRef   = useRef<HTMLDivElement>(null);
  const scrollPromptRef = useRef<HTMLDivElement>(null);
  const piecesRef      = useRef<Piece[]>([]);
  const rafRef         = useRef<number>(0);
  const multiplierRef  = useRef(1);
  const svgElRef       = useRef<SVGSVGElement | null>(null);

  // ── Initialise pieces once SVG is injected ────────────────────────────────
  const initialisePieces = useCallback(() => {
    if (!containerRef.current) return;
    piecesRef.current = [];
    cancelAnimationFrame(rafRef.current);
    multiplierRef.current = 1;
    svgElRef.current = null;

    svgElRef.current = containerRef.current.querySelector('svg');
    const shapes = containerRef.current.querySelectorAll<SVGElement>('path, polygon, polyline, rect');

    shapes.forEach((shape) => {
      try {
        const bbox = (shape as SVGGraphicsElement).getBBox();
        const cx = bbox.x + bbox.width  / 2;
        const cy = bbox.y + bbox.height / 2;
        shape.style.transformOrigin = `${cx}px ${cy}px`;
      } catch {
        shape.style.transformOrigin = 'center';
      }

      piecesRef.current.push({
        element:    shape,
        radius:     Math.random() * 1500 + 300,
        angle:      Math.random() * Math.PI * 2,
        orbitSpeed: (Math.random() - 0.5) * 0.0005,
        spinSpeed:  (Math.random() - 0.5) * 0.05,
        baseRot:    Math.random() * 360,
      });
    });

    // Start the rAF render loop
    rafRef.current = requestAnimationFrame(renderLoop);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Continuous render loop ────────────────────────────────────────────────
  const renderLoop = useCallback((time: number) => {
    const section = sectionRef.current;
    if (!section || piecesRef.current.length === 0) return;

    // Progress within this section (0 → 1)
    const sectionTop    = section.offsetTop;
    const sectionHeight = section.offsetHeight - window.innerHeight;
    const rawProgress   = sectionHeight > 0
      ? (window.scrollY - sectionTop) / sectionHeight
      : 0;
    const progress = Math.min(Math.max(rawProgress, 0), 1);

    // Show / hide scroll prompt
    if (scrollPromptRef.current) {
      scrollPromptRef.current.style.opacity = progress > 0.02 ? '0' : '1';
    }

    // Assembly: 0–80% of the scroll range
    const assemblyProgress = Math.min(progress / 0.8, 1);
    const targetMultiplier = Math.pow(1 - assemblyProgress, 3);

    multiplierRef.current += (targetMultiplier - multiplierRef.current) * 0.08;

    // Trigger the squircle border when fully assembled
    if (svgElRef.current) {
      svgElRef.current.style.borderColor =
        assemblyProgress > 0.95 ? '#000000' : 'transparent';
    }

    const isAssembled = multiplierRef.current < 0.001;

    piecesRef.current.forEach((piece) => {
      if (isAssembled) {
        piece.element.style.transform = 'translate(0px, 0px) rotate(0deg)';
        return;
      }
      const currentAngle = piece.angle + time * piece.orbitSpeed;
      const finalX   = Math.cos(currentAngle) * piece.radius * multiplierRef.current;
      const finalY   = Math.sin(currentAngle) * piece.radius * multiplierRef.current;
      const finalRot = (piece.baseRot + time * piece.spinSpeed) * multiplierRef.current;
      piece.element.style.transform =
        `translate(${finalX}px, ${finalY}px) rotate(${finalRot}deg)`;
    });

    rafRef.current = requestAnimationFrame(renderLoop);
  }, []);

  // ── Fetch SVG and boot animation ─────────────────────────────────────────
  useEffect(() => {
    fetch('/dna-portrait.svg')
      .then((r) => {
        if (!r.ok) throw new Error('SVG not found');
        return r.text();
      })
      .then((svgText) => {
        if (!containerRef.current) return;
        containerRef.current.innerHTML = svgText;
        const svgEl = containerRef.current.querySelector('svg');
        if (svgEl) {
          svgEl.style.width        = '100%';
          svgEl.style.height       = '100%';
          svgEl.style.border       = '3px solid transparent';
          svgEl.style.borderRadius = '48px';
          svgEl.style.padding      = '24px';
          svgEl.style.boxSizing    = 'border-box';
          svgEl.style.transition   = 'border-color 0.8s ease-out';
          svgEl.style.overflow     = 'visible';
        }
        initialisePieces();
      })
      .catch((err) => console.warn('SVGPortrait: could not load SVG', err));

    return () => cancelAnimationFrame(rafRef.current);
  }, [initialisePieces]);

  return (
    <>
      {/* Tall section — page scroll drives the animation */}
      <div ref={sectionRef} style={{ position: 'relative', height: '400vh' }}>

        {/* Sticky viewport — stays pinned while parent scrolls */}
        <div
          style={{
            position: 'sticky',
            top: 0,
            height: '100vh',
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            background: '#ffffff',
          }}
        >
          {/* Portrait */}
          <div
            style={{
              width: '100%',
              maxWidth: 450,
              aspectRatio: '4/5',
              height: 'auto',
              maxHeight: '60vh',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              perspective: '1000px',
              zIndex: 2,
            }}
          >
            <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
          </div>

          {/* Founder attribution — larger, centred */}
          <div className="mt-8 flex items-center gap-4 z-10">
            <div className="text-center">
              <p className="font-bold text-[#0c0c1d] text-xl leading-tight">John McMahon</p>
              <p className="text-[#676597] text-base mt-0.5">Founder @ Vee</p>
            </div>
            <a
              href="https://www.linkedin.com/in/johnmcmahon2/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="John McMahon on LinkedIn"
              className="flex-shrink-0 hover:opacity-80 transition-opacity"
            >
              <svg width="32" height="32" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M2.66634 1.33398C1.92997 1.33398 1.33301 1.93094 1.33301 2.66732V17.334C1.33301 18.0704 1.92997 18.6673 2.66634 18.6673H17.333C18.0694 18.6673 18.6663 18.0704 18.6663 17.334V2.66732C18.6663 1.93094 18.0694 1.33398 17.333 1.33398H2.66634ZM4.06634 8.00065H6.59967V16.0007H4.06634V8.00065ZM6.76634 5.34065C6.76634 6.13226 6.12462 6.77398 5.33301 6.77398C4.54141 6.77398 3.89967 6.13226 3.89967 5.34065C3.89967 4.54904 4.54141 3.90732 5.33301 3.90732C6.12462 3.90732 6.76634 4.54904 6.76634 5.34065ZM15.9997 11.1435C15.9997 8.73676 14.4442 7.80109 12.899 7.80109C12.393 7.77616 11.8893 7.88224 11.438 8.10874C11.0953 8.28074 10.7365 8.67429 10.4599 9.35869H10.3887V8.00124H7.99967V16.0069H10.5412V11.7489C10.5045 11.3128 10.644 10.7492 10.9296 10.4138C11.2151 10.0784 11.6235 9.99832 11.9332 9.95764H12.0298C12.838 9.95764 13.4378 10.458 13.4378 11.7189V16.0069H15.9793L15.9997 11.1435Z"
                  fill="#594CE8"
                />
              </svg>
            </a>
          </div>

          {/* Scroll prompt — fades once user starts scrolling into section */}
          <div
            ref={scrollPromptRef}
            style={{
              position: 'absolute',
              bottom: 40,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              transition: 'opacity 0.3s',
              zIndex: 10,
            }}
          >
            <div
              style={{
                width: 22,
                height: 34,
                border: '2px solid #918EB1',
                borderRadius: 12,
                position: 'relative',
              }}
            >
              <div
                style={{
                  width: 4,
                  height: 6,
                  background: '#918EB1',
                  borderRadius: 2,
                  position: 'absolute',
                  top: 6,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  animation: 'dna-scroll-wheel 1.5s infinite',
                }}
              />
            </div>
            <p
              style={{
                fontSize: '0.7rem',
                color: '#918EB1',
                marginTop: 10,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
              }}
            >
              Scroll to align
            </p>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes dna-scroll-wheel {
          0%   { top: 6px;  opacity: 1; }
          100% { top: 18px; opacity: 0; }
        }
      `}</style>
    </>
  );
}
