/**
 * PublicFooter — shared footer across all public pages
 * Matches the footer in LandingPage.tsx exactly.
 */
import { Link } from 'react-router-dom';
import { useClerk } from '@clerk/clerk-react';
import linkedinIcon from '@/assets/linkedin-icon.png';

export function PublicFooter() {
  const { openSignIn } = useClerk();

  return (
    <footer data-header-theme="light" className="py-8 px-4 border-t border-border bg-white">
      <div className="container mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <img
            src="/lovable-uploads/Vee_logo-color.svg"
            alt="Vee Logo"
            className="h-6 cursor-pointer"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            onError={(e) => {
              e.currentTarget.src = '/lovable-uploads/d4e4fd8e-0df8-426d-a33c-048f8f8aa67b.png';
            }}
          />
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Link to="/terms-and-conditions" className="hover:text-foreground transition-colors">
              Terms and Conditions
            </Link>
            <span>|</span>
            <Link to="/privacy-policy" className="hover:text-foreground transition-colors">
              Privacy Policy
            </Link>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Copyright Vee © 2026.{' '}
          <span
            role="button"
            tabIndex={0}
            onClick={() => openSignIn()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openSignIn();
              }
            }}
            className="cursor-default select-none outline-none"
          >
            All Rights Reserved
          </span>
        </p>
        <a href="https://www.linkedin.com/company/vee-gtm" target="_blank" rel="noopener noreferrer">
          <img
            src={linkedinIcon}
            alt="Vee on LinkedIn"
            className="h-10 w-10 rounded-full hover:opacity-80 transition-opacity"
          />
        </a>
      </div>
    </footer>
  );
}
