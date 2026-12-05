import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { PageId } from '../../types/parallax';

interface LandingNavbarProps {
  onNavigate: (page: PageId) => void;
}

export function LandingNavbar({ onNavigate }: LandingNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E2D9] bg-[#F7F5EF]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="font-display text-lg font-bold tracking-tight text-[#343B38] whitespace-nowrap shrink-0"
        >
          PARALLAX
        </button>

        {/* Zone 2: 4 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#777A73]" aria-label="Primary">
          <button
            type="button"
            onClick={() => scrollToSection('how-it-works')}
            className="relative py-1 hover:text-[#343B38] transition-colors whitespace-nowrap shrink-0 after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-0 after:bg-[#557665] after:transition-all after:duration-200 hover:after:w-full"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('features')}
            className="relative py-1 hover:text-[#343B38] transition-colors whitespace-nowrap shrink-0 after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-0 after:bg-[#557665] after:transition-all after:duration-200 hover:after:w-full"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('why-parallax')}
            className="relative py-1 hover:text-[#343B38] transition-colors whitespace-nowrap shrink-0 after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-0 after:bg-[#557665] after:transition-all after:duration-200 hover:after:w-full"
          >
            Why Parallax
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="relative py-1 hover:text-[#343B38] transition-colors whitespace-nowrap shrink-0 after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-0 after:bg-[#557665] after:transition-all after:duration-200 hover:after:w-full"
          >
            Workspace
          </button>
        </nav>

        {/* Zone 3: 1 primary CTA button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('new-analysis')}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#557665] px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-[#466253] hover:-translate-y-px transition-all duration-200 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            Analyze a Request
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-[#E5E2D9] bg-white p-2 text-[#343B38] min-h-[44px] min-w-[44px]"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="border-t border-[#E5E2D9] bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-[#343B38] hover:bg-[#F7F5EF]"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-[#343B38] hover:bg-[#F7F5EF]"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('why-parallax')}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-[#343B38] hover:bg-[#F7F5EF]"
            >
              Why Parallax
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('dashboard');
              }}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-[#343B38] hover:bg-[#F7F5EF]"
            >
              Open Workspace
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('new-analysis');
              }}
              className="mt-2 flex min-h-[44px] items-center justify-center rounded-lg bg-[#557665] px-4 text-sm font-medium text-white hover:bg-[#466253]"
            >
              Analyze a Request
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
