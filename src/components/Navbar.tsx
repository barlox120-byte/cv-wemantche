import React, { useEffect, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../context/WemantcheContext';

export function Navbar() {
  const {
    route,
    setRoute,
    dashboardTab,
    openDashboardTab,
    openStudioTab,
    user,
  } = useWemantche();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('accueil');

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
      if (route !== 'home') return;
      const ids = ['contact', 'faq', 'tarifs', 'modeles', 'fonctionnalites'];
      let current = 'accueil';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 140) {
            current = id;
            break;
          }
        }
      }
      setActiveSection(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [route]);

  const scrollToHomeSection = (sectionId: string) => {
    setMobileOpen(false);
    if (route !== 'home') {
      setRoute('home');
      setTimeout(() => {
        if (sectionId === 'accueil') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document
            .getElementById(sectionId)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 90);
      return;
    }
    setActiveSection(sectionId);
    if (sectionId === 'accueil') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      document
        .getElementById(sectionId)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const navItems = [
    {
      id: 'accueil',
      label: 'Accueil',
      active: route === 'home' && activeSection === 'accueil',
      action: () => scrollToHomeSection('accueil'),
    },
    {
      id: 'fonctionnalites',
      label: 'Fonctionnalités',
      active: route === 'home' && activeSection === 'fonctionnalites',
      action: () => scrollToHomeSection('fonctionnalites'),
    },
    {
      id: 'modeles',
      label: 'Modèles',
      active:
        route === 'templates' ||
        (route === 'home' && activeSection === 'modeles'),
      action: () => {
        setMobileOpen(false);
        setRoute('templates');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      id: 'tarifs',
      label: 'Tarifs',
      active: route === 'home' && activeSection === 'tarifs',
      action: () => scrollToHomeSection('tarifs'),
    },
    {
      id: 'talents',
      label: 'Talents',
      active: route === 'talents',
      action: () => {
        setMobileOpen(false);
        setRoute('talents');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      id: 'studio',
      label: 'Studio CV',
      active:
        (route === 'workspace' || route === 'studio') &&
        dashboardTab === 'studio',
      action: () => {
        setMobileOpen(false);
        openStudioTab('editor');
      },
    },
  ];

  const handlePrimaryAction = () => {
    setMobileOpen(false);
    if (user) {
      openDashboardTab(user.role === 'administrateur' ? 'admin' : 'overview');
    } else {
      openStudioTab('editor');
    }
  };

  return (
    <header className="no-print fixed top-3.5 sm:top-4.5 inset-x-0 z-50 px-3 sm:px-6 pointer-events-none">
      <div className="max-w-[1260px] mx-auto pointer-events-auto">
        <div
          className={`h-[62px] sm:h-[74px] px-3.5 sm:px-5 rounded-2xl border backdrop-blur-xl flex items-center justify-between gap-2.5 sm:gap-5 transition-all duration-200 ${
            scrolled
              ? 'bg-white/95 border-[#DCE9FD] shadow-[0_16px_42px_rgba(5,10,56,0.10)]'
              : 'bg-white/90 border-[#E1EAF8]/95 shadow-[0_10px_32px_rgba(5,10,56,0.06)]'
          }`}
        >
          {/* Zone 1: Brand wordmark */}
          <a
            href="#accueil"
            onClick={(e) => {
              e.preventDefault();
              scrollToHomeSection('accueil');
            }}
            className="flex items-center gap-3 whitespace-nowrap shrink-0 rounded-xl pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4]"
          >
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0B56A4] via-[#1D4ED8] to-[#082A73] p-0.5 flex items-center justify-center shadow-[0_5px_14px_rgba(11,86,164,0.28)] shrink-0">
              <img
                src="/images/wemantche-logo.jpg"
                alt="Wemantche"
                width={36}
                height={36}
                loading="eager"
                decoding="async"
                className="w-full h-full rounded-[10px] object-cover"
                referrerPolicy="no-referrer"
              />
            </span>
            <span className="font-display text-[18px] sm:text-[19px] font-bold tracking-[-0.02em] text-[#050A38]">
              Wemantche
            </span>
          </a>

          {/* Zone 2: Floating nav links with subtle rounded-lg active state */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-1.5 lg:gap-2"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                className={`relative px-3.5 py-2 rounded-[10px] text-[14.5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4] ${
                  item.active
                    ? 'text-[#0B56A4] bg-[#E7F0FF] font-semibold'
                    : 'text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF] font-medium'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary action with softly rounded square corners */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="hidden sm:inline-flex items-center gap-3 pl-5 pr-2 h-11.5 text-[14px] font-semibold text-white bg-[#050A38] hover:bg-[#0B56A4] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_20px_rgba(5,10,56,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4]"
            >
              <span>{user ? 'Mon espace' : 'Créer mon CV'}</span>
              <span className="w-8 h-8 rounded-lg bg-white text-[#050A38] flex items-center justify-center shrink-0">
                <ArrowRight size={15} strokeWidth={2.4} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={mobileOpen}
              className="md:hidden w-11 h-11 inline-flex items-center justify-center rounded-xl text-[#050A38] hover:bg-[#F4F8FF] transition-colors cursor-pointer"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Floating Mobile Drawer matching rounded-2xl geometry */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.nav
              initial={{ opacity: 0, y: -6, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.99 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Menu mobile"
              className="md:hidden mt-2 rounded-2xl bg-white/95 backdrop-blur-xl border border-[#E1EAF8] shadow-[0_14px_36px_rgba(5,10,56,0.12)] p-2 flex flex-col gap-1"
            >
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={`w-full text-left px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm flex items-center justify-between transition-colors cursor-pointer ${
                    item.active
                      ? 'bg-[#E7F0FF] text-[#0B56A4] font-semibold'
                      : 'text-[#64748B] hover:bg-[#F4F8FF] font-medium'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="mt-1 w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#050A38] hover:bg-[#0B56A4] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{user ? 'Mon espace' : 'Créer mon CV'}</span>
                <ArrowRight size={15} />
              </button>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
