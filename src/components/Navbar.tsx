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
      id: 'faq',
      label: 'FAQ',
      active: route === 'home' && activeSection === 'faq',
      action: () => scrollToHomeSection('faq'),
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
      openDashboardTab('overview');
    } else {
      openStudioTab('editor');
    }
  };

  return (
    <header
      className={`no-print fixed top-0 inset-x-0 z-50 transition-all duration-200 ${
        scrolled
          ? 'bg-white/95 backdrop-blur-md border-b border-[#ECEAF5] shadow-[0_6px_24px_rgba(17,17,20,0.04)]'
          : 'bg-white/90 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 h-[72px] flex items-center justify-between gap-6">
        {/* Zone 1: Brand wordmark */}
        <a
          href="#accueil"
          onClick={(e) => {
            e.preventDefault();
            scrollToHomeSection('accueil');
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFA]"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#8A6AFD] to-[#6E49EB] p-0.5 flex items-center justify-center shadow-[0_4px_12px_rgba(124,92,250,0.28)] shrink-0">
            <img
              src="/images/wemantche-logo.jpg"
              alt="Wemantche"
              width={28}
              height={28}
              loading="eager"
              decoding="async"
              className="w-full h-full rounded-[10px] object-cover"
              referrerPolicy="no-referrer"
            />
          </span>
          <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-[#0D0E12]">
            Wemantche
          </span>
        </a>

        {/* Zone 2: Minimal centered nav links with dot indicator */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-6 lg:gap-7"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.action}
              className={`inline-flex items-center gap-1.5 text-[13.5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7C5CFA] ${
                item.active
                  ? 'text-[#0D0E12] font-semibold'
                  : 'text-[#626273] hover:text-[#0D0E12] font-medium'
              }`}
            >
              {item.active && (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-[#7C5CFA] shrink-0"
                />
              )}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Zone 3: Single primary dark pill button with white circular arrow */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="hidden sm:inline-flex items-center gap-2.5 pl-4 pr-1.5 py-1.5 h-10 text-[13px] font-semibold text-white bg-[#0D0E12] hover:bg-[#1E1F28] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_18px_rgba(13,14,18,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFA]"
          >
            <span>{user ? 'Mon espace' : 'Créer mon CV'}</span>
            <span className="w-7 h-7 rounded-full bg-white text-[#0D0E12] flex items-center justify-center shrink-0">
              <ArrowRight size={14} strokeWidth={2.4} />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
            className="md:hidden w-10 h-10 inline-flex items-center justify-center rounded-full text-[#0D0E12] hover:bg-[#F5F2FF] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Menu mobile"
            className="md:hidden mx-4 mb-3 rounded-2xl bg-white border border-[#ECEAF5] shadow-[0_14px_36px_rgba(13,14,18,0.12)] p-2.5 flex flex-col gap-1"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                className={`w-full text-left px-4 py-2.5 min-h-[44px] rounded-xl text-sm flex items-center gap-2 transition-colors cursor-pointer ${
                  item.active
                    ? 'bg-[#F5F2FF] text-[#6D4AFF] font-semibold'
                    : 'text-[#4A4A5A] hover:bg-[#F7F7FB] font-medium'
                }`}
              >
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[#7C5CFA]"
                  />
                )}
                <span>{item.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="mt-1.5 w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D0E12] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{user ? 'Mon espace' : 'Créer mon CV'}</span>
              <ArrowRight size={15} />
            </button>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
