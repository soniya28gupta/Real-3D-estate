import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { applyMagnetic, resetMagnetic } from '../utils/motion.ts';

interface NavbarProps {
  onScheduleClick: () => void;
  onOpenAdmin: () => void;
  favouritesCount: number;
}

const NAV_LINKS = [
  { label: 'Story', href: '#about', id: 'about' },
  { label: 'Residences', href: '#properties', id: 'properties' },
  { label: 'Gallery', href: '#gallery', id: 'gallery' },
  { label: 'Map', href: '#map-discovery', id: 'map-discovery' },
  { label: 'Study 3D', href: '#study-3d', id: 'study-3d' },
];

export const Navbar: React.FC<NavbarProps> = ({
  onScheduleClick,
  onOpenAdmin,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>('');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Track visible section to animate active underline in Navbar
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const sectionIds = ['top', ...NAV_LINKS.map((l) => l.id), 'afford', 'booking'];
    const els = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (els.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          const id = visible[0].target.id;
          setActiveId(id === 'top' ? '' : id);
        }
      },
      { threshold: [0.18, 0.4], rootMargin: '-18% 0px -45% 0px' }
    );

    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const surfaceClass =
    scrolled || menuOpen
      ? 'bg-[#FBF9F5]/96 text-[#191715] border-b border-[#E4DDD2] backdrop-blur-sm shadow-[0_6px_24px_-18px_rgba(25,23,21,0.3)]'
      : 'bg-gradient-to-b from-[#11100E]/75 to-transparent text-[#FBF9F5] border-b border-transparent';

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${surfaceClass}`}
    >
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-5 sm:px-8 h-16">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          className="font-serif text-[25px] font-medium tracking-[0.01em] whitespace-nowrap shrink-0 leading-none transition-opacity hover:opacity-80"
        >
          EstateVerse
        </a>

        {/* Zone 2: 5 concise single-line nav links with active bronze underline */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-[14px] tracking-[0.01em]"
        >
          {NAV_LINKS.map((link) => {
            const active = activeId === link.id;
            return (
              <a
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 transition-colors relative after:content-[''] after:absolute after:left-0 after:-bottom-1 after:h-[1.5px] after:transition-all after:duration-300 ${
                  active
                    ? scrolled
                      ? 'text-[#191715] font-medium after:w-full after:bg-[#8C6526]'
                      : 'text-[#FBF9F5] font-medium after:w-full after:bg-[#D4B47C]'
                    : scrolled
                      ? 'text-[#4A443C] hover:text-[#191715] after:w-0 hover:after:w-full after:bg-[#8C6526]'
                      : 'text-[#FBF9F5]/82 hover:text-[#FBF9F5] after:w-0 hover:after:w-full after:bg-[#D4B47C]'
                }`}
              >
                {link.label}
              </a>
            );
          })}
          <button
            type="button"
            onClick={onOpenAdmin}
            className={`whitespace-nowrap shrink-0 cursor-pointer relative transition-colors after:content-[''] after:absolute after:left-0 after:-bottom-1 after:h-[1.5px] after:w-0 after:transition-all after:duration-300 hover:after:w-full ${
              scrolled
                ? 'text-[#4A443C] hover:text-[#191715] after:bg-[#8C6526]'
                : 'text-[#FBF9F5]/82 hover:text-[#FBF9F5] after:bg-[#D4B47C]'
            }`}
          >
            Manage
          </button>
        </nav>

        {/* Zone 3: Single primary magnetic action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onScheduleClick}
            onMouseMove={(e) => applyMagnetic(e, 7, 5)}
            onMouseLeave={resetMagnetic}
            className={`ev-magnetic ev-cta-sheen hidden sm:inline-flex items-center justify-center whitespace-nowrap shrink-0 px-5 py-2.5 text-[13px] font-medium tracking-[0.02em] transition-colors cursor-pointer min-h-[40px] ${
              scrolled
                ? 'bg-[#191715] text-[#FBF9F5] hover:bg-[#8C6526]'
                : 'bg-[#FBF9F5] text-[#191715] hover:bg-[#D4B47C]'
            }`}
          >
            Schedule Visit
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 -mr-2 cursor-pointer"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down navigation */}
      {menuOpen && (
        <div className="md:hidden border-t border-[#E4DDD2] bg-[#FBF9F5] text-[#191715] px-5 py-5 animate-fade-up">
          <nav aria-label="Mobile navigation" className="flex flex-col divide-y divide-[#E4DDD2]">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={`py-3.5 text-[15px] font-medium min-h-[44px] flex items-center justify-between ${
                  activeId === link.id ? 'text-[#8C6526]' : 'text-[#191715]'
                }`}
              >
                <span>{link.label}</span>
                {activeId === link.id && (
                  <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#8C6526]">
                    Current
                  </span>
                )}
              </a>
            ))}
            <a
              href="#afford"
              onClick={() => setMenuOpen(false)}
              className="py-3.5 text-[15px] font-medium text-[#191715] min-h-[44px] flex items-center"
            >
              Affordability
            </a>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenAdmin();
              }}
              className="py-3.5 text-left text-[15px] font-medium text-[#191715] min-h-[44px] flex items-center cursor-pointer"
            >
              Manage Portfolio
            </button>
          </nav>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onScheduleClick();
            }}
            className="mt-4 w-full bg-[#191715] text-[#FBF9F5] py-3 text-[14px] font-medium tracking-[0.02em] min-h-[44px] cursor-pointer hover:bg-[#8C6526] transition-colors"
          >
            Schedule Visit
          </button>
        </div>
      )}
    </header>
  );
};
