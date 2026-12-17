import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../context/WemantcheContext';

export function Navbar() {
  const {
    route,
    setRoute,
    dashboardTab,
    openDashboardTab,
    studioSubTab,
    openStudioTab,
    user,
  } = useWemantche();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isInDashboard = route === 'workspace' || route === 'studio';

  const navItems = [
    {
      id: 'home',
      label: 'Accueil',
      active: route === 'home',
      action: () => {
        setRoute('home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      id: 'templates',
      label: 'Modèles',
      active: route === 'templates',
      action: () => {
        setRoute('templates');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      id: 'studio-editor',
      label: 'Studio CV',
      active: isInDashboard && dashboardTab === 'studio' && studioSubTab !== 'ats',
      action: () => openStudioTab('editor'),
    },
    {
      id: 'studio-ats',
      label: 'Analyseur ATS',
      active: isInDashboard && dashboardTab === 'studio' && studioSubTab === 'ats',
      action: () => openStudioTab('ats'),
    },
    {
      id: 'dashboard',
      label: 'Dashboard',
      active: isInDashboard && dashboardTab !== 'studio',
      action: () => openDashboardTab('overview'),
    },
  ];

  const handleNav = (fn: () => void) => {
    fn();
    setMobileOpen(false);
  };

  return (
    <header
      className={`no-print sticky top-0 z-50 w-full transition-colors duration-200 border-b ${
        scrolled
          ? 'bg-white/95 backdrop-blur-md border-[#E2E8F0] shadow-[0_1px_12px_rgba(11,31,51,0.04)]'
          : 'bg-white/92 backdrop-blur-md border-[#EEF2F6]'
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Clean single-line brand wordmark */}
        <a
          href="#accueil"
          onClick={(e) => {
            e.preventDefault();
            handleNav(navItems[0].action);
          }}
          className="flex items-center gap-2.5 text-[#0B1F33] whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
        >
          <img
            src="/images/wemantche-logo.jpg"
            alt="Wemantche"
            className="w-7 h-7 rounded-lg object-cover border border-[#E2E8F0]"
            referrerPolicy="no-referrer"
          />
          <span className="font-display text-[17px] font-bold tracking-tight text-[#0B1F33]">
            Wemantche
          </span>
        </a>

        {/* Zone 2: Minimal typographic nav links */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-7 lg:gap-8"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.action)}
              className={`relative py-2 text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0057B8] rounded-sm ${
                item.active
                  ? 'text-[#0057B8] font-semibold'
                  : 'text-[#475569] hover:text-[#0B1F33] font-medium'
              }`}
            >
              {item.label}
              {item.active && (
                <motion.span
                  layoutId="landing-nav-underline"
                  className="absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full bg-[#0057B8]"
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                />
              )}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single primary action + Mobile trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (user) {
                openDashboardTab('overview');
              } else {
                setRoute('login');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
              setMobileOpen(false);
            }}
            className="px-4 py-2 text-[13px] font-semibold text-white bg-[#0B1F33] hover:bg-[#0057B8] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
          >
            {user ? 'Mon espace' : 'Se connecter'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
            className="md:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#0B1F33] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Clean Mobile Dropdown Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Menu mobile"
            className="md:hidden border-t border-[#E2E8F0] bg-white px-4 py-3 shadow-[0_12px_28px_rgba(11,31,51,0.08)]"
          >
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.action)}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm transition-colors cursor-pointer ${
                    item.active
                      ? 'bg-[#F0F6FC] text-[#0057B8] font-semibold'
                      : 'text-[#334155] hover:bg-[#F8FAFC] font-medium'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
