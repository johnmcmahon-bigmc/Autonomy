import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { useUser } from "@clerk/clerk-react";

const navigationSections = [
  { id: 'problem', label: '01. The Problem', offset: 0 },
  { id: 'agents', label: '02. Meet the Agents', offset: 0 },
  { id: 'how-it-works', label: '03. How Vee Works', offset: 0 },
  { id: 'use-cases', label: '04. Use Cases', offset: 0 },
  { id: 'integrations', label: '05. Integrations', offset: 0 },
  { id: 'pricing', label: '06. Pricing', offset: 0 },
  { id: 'security', label: '07. Security', offset: 0 },
  { id: 'faqs', label: '08. FAQs', offset: 0 },
];

export function StickyNavigation() {
  const [activeSection, setActiveSection] = useState('problem');
  const [isVisible, setIsVisible] = useState(false);
  const { user } = useUser();

  useEffect(() => {
    const handleScroll = () => {
      const problemSection = document.getElementById('problem');
      const faqsSection = document.getElementById('faqs');
      if (!problemSection || !faqsSection) return;

      const problemOffset = problemSection.offsetTop;
      const faqsOffset = faqsSection.offsetTop + faqsSection.offsetHeight;
      const scrollPosition = window.scrollY + 200;
      
      // Show navigation only when we reach the problem section and before we pass FAQs
      setIsVisible(scrollPosition >= problemOffset && scrollPosition < faqsOffset);

      const sections = navigationSections.map(section => ({
        ...section,
        element: document.getElementById(section.id)
      }));

      for (let i = sections.length - 1; i >= 0; i--) {
        const section = sections[i];
        if (section.element && scrollPosition >= section.element.offsetTop) {
          setActiveSection(section.id);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSignIn = () => {
    console.log('Sign in clicked');
  };

  if (!isVisible) return null;

  return (
    <>
      <nav className="fixed left-0 top-1/2 -translate-y-1/2 w-1/4 z-40 hidden lg:block animate-fade-in p-8 max-h-[80vh] overflow-y-auto">
        <div className="glassmorphic-panel p-4 space-y-2 w-full">
          {navigationSections.map((section) => (
            <button
              key={section.id}
              onClick={() => scrollToSection(section.id)}
              className={`block w-full text-left p-3 rounded-ds-8 text-sm font-medium transition-all duration-300 ${
                activeSection === section.id
                  ? 'bg-white/20 text-corp-violet-white border-l-2 border-white'
                  : 'text-corp-violet-white/70 hover:text-corp-violet-white hover:bg-white/5'
              }`}
            >
              {section.label}
            </button>
          ))}
          
          <div className="pt-4 border-t border-white/10">
            <Button 
              onClick={user ? () => window.location.href = '/dashboard' : handleSignIn}
              size="sm" 
              className="glassmorphic-cta w-full text-sm"
            >
              {user ? 'Dashboard' : 'Start Free Trial'}
            </Button>
          </div>
        </div>
      </nav>
      {/* Content spacer for desktop */}
      <div className="hidden lg:block w-1/4 h-screen fixed left-0 top-0 z-30"></div>
    </>
  );
}