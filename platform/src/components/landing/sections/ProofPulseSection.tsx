const quotes = [
  { text: '"If your GTM stack isn\'t wired together, you\'re leaving money on the table."', source: 'McKinsey' },
  { text: '"The cost of misalignment between sales and marketing is $1 trillion annually."', source: 'Harvard Business Review' },
  { text: '"Sales reps waste 30% of their time searching for content."', source: 'Forrester' },
  { text: '"Companies with aligned teams grow 24% faster."', source: 'HubSpot Research' },
  { text: '"87% of sales and marketing teams say their GTM strategies are misaligned."', source: 'Pandadoc' },
  { text: '"Only 8% of companies say their sales and marketing teams are highly aligned."', source: 'Marketo' },
];

export function ProofPulseSection() {
  return (
    <section className="py-6 overflow-hidden" style={{ backgroundColor: '#0C0C1D', borderTop: '1px solid rgba(255,255,255,0.06)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
      <style>{`
        @keyframes proof-scroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .proof-track {
          display: flex;
          width: max-content;
          animation: proof-scroll 40s linear infinite;
        }
        .proof-track:hover {
          animation-play-state: paused;
        }
      `}</style>
      <div className="proof-track">
        {[...quotes, ...quotes].map((q, i) => (
          <div key={i} className="flex items-center shrink-0 px-10">
            <span className="text-corp-violet-white/80 text-sm font-medium whitespace-nowrap">{q.text}</span>
            <span className="text-corp-violet-white/35 text-xs font-semibold ml-2 whitespace-nowrap">— {q.source}</span>
            <span className="mx-10 text-corp-violet-white/15 text-lg">✦</span>
          </div>
        ))}
      </div>
    </section>
  );
}
