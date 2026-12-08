export function ProductShowcaseSection() {
  return (
    <section id="product" data-header-theme="dark" className="py-20 px-4" style={{ backgroundColor: '#0C0C1D' }}>
      <div className="container mx-auto max-w-5xl">

        {/* Heading */}
        <div className="text-center mb-10">
          <p className="text-corp-violet-white/40 text-xs font-semibold tracking-widest uppercase mb-4">Product</p>
          <h2 className="text-4xl sm:text-5xl font-bold text-corp-violet-white mb-4 leading-tight">
            See it{' '}
            <span
              style={{
                WebkitTextFillColor: 'transparent',
                backgroundImage: 'linear-gradient(90deg, #594CE8 0%, #594CE8 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
              }}
            >
              build itself.
            </span>
          </h2>
          <p className="text-lg text-corp-violet-white/50 max-w-xl mx-auto leading-relaxed">
            Describe a workflow in plain language. Vee wires it up, runs it, and delivers the output — in under a minute.
          </p>
        </div>

        {/* Browser chrome mockup */}
        <div
          className="rounded-ds-16 overflow-hidden"
          style={{
            border: '1px solid rgba(255,255,255,0.10)',
            boxShadow: '0 0 80px rgba(124,58,237,0.15), 0 0 40px rgba(99,102,241,0.08)',
          }}
        >
          {/* macOS-style chrome bar */}
          <div
            className="h-10 flex items-center px-4 gap-3"
            style={{ background: '#10141A', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
          >
            <div className="flex gap-1.5 shrink-0">
              <div className="h-3 w-3 rounded-full" style={{ background: '#c9201d' }} />
              <div className="h-3 w-3 rounded-full" style={{ background: '#594CE8' }} />
              <div className="h-3 w-3 rounded-full" style={{ background: '#52c49d' }} />
            </div>
            <div
              className="flex-1 h-5 rounded-md flex items-center px-3"
              style={{ background: 'rgba(255,255,255,0.05)' }}
            >
              <span className="text-corp-violet-white/25 text-[11px] font-medium">app.vee.ai</span>
            </div>
          </div>

          {/* Video content area */}
          <div className="aspect-video relative overflow-hidden" style={{ background: '#0c0c1d' }}>
            <video
              autoPlay
              muted
              loop
              playsInline
              className="absolute inset-0 w-full h-full object-cover"
            >
              <source src="/VeeHero.mp4" type="video/mp4" />
            </video>
          </div>
        </div>
      </div>
    </section>
  );
}
