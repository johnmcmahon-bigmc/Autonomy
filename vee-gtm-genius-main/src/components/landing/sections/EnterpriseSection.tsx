import { Lock } from "@/components/icons/ds";

export function EnterpriseSection() {
  return (
    <section className="py-20 px-4 bg-white">
      <div className="container mx-auto max-w-5xl">
        <div className="flex flex-col md:flex-row items-center gap-16">

          {/* ── Visual (left) ─────────────────────────────────────────── */}
          <div className="w-full md:w-1/2 shrink-0">
            <div
              className="relative rounded-ds-16 overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, #0c0c1d 0%, #0c0c1d 45%, #323052 100%)',
                aspectRatio: '4 / 3',
              }}
            >
              {/* Subtle grid overlay */}
              <div
                className="absolute inset-0 opacity-10"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(255,255,255,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.15) 1px, transparent 1px)',
                  backgroundSize: '28px 28px',
                }}
              />

              {/* Selection-handle dots (corners + midpoints around the card) */}
              {/* Top row */}
              <div className="absolute top-[28%] left-[22%] h-2 w-2 rounded-full bg-foreground/80" />
              <div className="absolute top-[28%] left-[50%] -translate-x-1/2 h-2 w-2 rounded-full bg-foreground/80" />
              <div className="absolute top-[28%] right-[22%] h-2 w-2 rounded-full bg-foreground/80" />
              {/* Mid row */}
              <div className="absolute top-[50%] -translate-y-1/2 left-[22%] h-2 w-2 rounded-full bg-foreground/80" />
              <div className="absolute top-[50%] -translate-y-1/2 right-[22%] h-2 w-2 rounded-full bg-foreground/80" />
              {/* Bottom row */}
              <div className="absolute bottom-[28%] left-[22%] h-2 w-2 rounded-full bg-foreground/80" />
              <div className="absolute bottom-[28%] left-[50%] -translate-x-1/2 h-2 w-2 rounded-full bg-foreground/80" />
              <div className="absolute bottom-[28%] right-[22%] h-2 w-2 rounded-full bg-foreground/80" />

              {/* Floating coloured squares — scattered */}
              <div className="absolute top-[14%] left-[30%]  h-3.5 w-3.5 rounded bg-[#0D4BA8]/70" />
              <div className="absolute top-[10%] right-[28%] h-2.5 w-2.5 rounded bg-[#594CE8]/60" />
              <div className="absolute top-[38%] right-[12%] h-3   w-3   rounded bg-[#c9201d]/55" />
              <div className="absolute bottom-[10%] left-[18%] h-3   w-3   rounded bg-[#c9201d]/60" />
              <div className="absolute bottom-[16%] right-[14%] h-4   w-4   rounded bg-[#594CE8]/50" />
              <div className="absolute bottom-[30%] left-[10%] h-2.5 w-2.5 rounded bg-[#594CE8]/55" />
              <div className="absolute top-[20%] left-[10%]  h-2   w-2   rounded bg-[#0D4BA8]/50" />

              {/* Centre white card with lock */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="bg-white rounded-ds-16 p-9 shadow-card-lg">
                  <Lock className="h-14 w-14 text-[#0c0c1d]" strokeWidth={1.4} />
                </div>
              </div>
            </div>
          </div>

          {/* ── Text (right) ──────────────────────────────────────────── */}
          <div className="flex-1">
            <h2 className="text-4xl sm:text-5xl font-bold text-foreground leading-tight mb-5">
              Secure, Private, and Enterprise-Ready AI
            </h2>
            <p className="text-lg text-muted-foreground leading-relaxed">
              No data training. SOC 2 in progress. End-to-end encryption. Your data never leaves your control.
            </p>
          </div>

        </div>
      </div>
    </section>
  );
}
