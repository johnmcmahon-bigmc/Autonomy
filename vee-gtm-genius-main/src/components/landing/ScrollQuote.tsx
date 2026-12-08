import { useEffect, useRef, useState } from 'react';

interface ScrollQuoteProps {
  quote: string;
  author: string;
}

export function ScrollQuote({ quote, author }: ScrollQuoteProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visibleWords, setVisibleWords] = useState<number>(0);
  
  const words = quote.split(' ');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting) {
          // Calculate scroll progress within the container
          const handleScroll = () => {
            const rect = container.getBoundingClientRect();
            const windowHeight = window.innerHeight;
            
            // Calculate how much of the container is visible
            const containerTop = rect.top;
            const containerHeight = rect.height;
            
            // Progress from 0 to 1, with a longer animation window
            let progress = 0;
            if (containerTop < windowHeight && containerTop + containerHeight > 0) {
              // Start animation when container enters viewport
              // Complete animation when container top reaches 20% from top of viewport
              const startPoint = windowHeight * 0.8; // Start when container is 80% visible
              const endPoint = -containerHeight * 0.2; // End before it scrolls completely off
              
              if (containerTop <= startPoint && containerTop >= endPoint) {
                progress = (startPoint - containerTop) / (startPoint - endPoint);
              } else if (containerTop < endPoint) {
                progress = 1; // Keep all words white once animation is complete
              }
            }
            
            // Reveal words based on scroll progress
            const newVisibleWords = Math.ceil(progress * words.length);
            setVisibleWords(Math.min(words.length, Math.max(0, newVisibleWords)));
          };

          window.addEventListener('scroll', handleScroll);
          handleScroll(); // Initial call
          
          return () => window.removeEventListener('scroll', handleScroll);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(container);
    
    return () => observer.disconnect();
  }, [words.length]);

  return (
    <section 
      ref={containerRef}
      className="min-h-screen flex items-center justify-center px-4 py-20"
      style={{ backgroundColor: '#0C0C1D' }}
    >
      <div className="container mx-auto text-center max-w-5xl">
        <blockquote className="mb-8">
          <p className="text-2xl md:text-4xl lg:text-6xl font-bold leading-tight">
            {words.map((word, index) => (
              <span
                key={index}
                className={`inline-block mr-2 md:mr-3 transition-colors duration-300 ease-out ${
                  index < visibleWords ? 'text-corp-violet-white' : 'text-[#46446C]'
                }`}
              >
                {word}
              </span>
            ))}
          </p>
        </blockquote>
        <cite className="text-lg md:text-xl text-secondary-foreground not-italic">
          — {author}
        </cite>
      </div>
    </section>
  );
}