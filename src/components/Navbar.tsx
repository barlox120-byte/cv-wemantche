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
    <header className="no-print fixed top-3 sm:top-4 inset-x-0 z-50 px-3 sm:px-6 pointer-events-none">
      <div className="max-w-[1180px] mx-auto pointer-events-auto">
        <div
          className={`h-[60px] px-3 sm:px-4 rounded-2xl border backdrop-blur-xl flex items-center justify-between gap-4 transition-all duration-200 ${
            scrolled
              ? 'bg-white/95 border-[#DFDAEE] shadow-[0_14px_38px_rgba(13,14,18,0.10)]'
              : 'bg-white/88 border-[#E8E4F3]/95 shadow-[0_8px_28px_rgba(13,14,18,0.06)]'
          }`}
        >
          {/* Zone 1: Brand wordmark */}
          <a
            href="#accueil"
            onClick={(e) => {
              e.preventDefault();
              scrollToHomeSection('accueil');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-xl pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFA]"
          >
            <span className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#8A6AFD] to-[#6E49EB] p-0.5 flex items-center justify-center shadow-[0_4px_12px_rgba(124,92,250,0.26)] shrink-0">
              <img
                src="/images/wemantche-logo.jpg"
                alt="Wemantche"
                width={28}
                height={28}
                loading="eager"
                decoding="async"
                className="w-full h-full rounded-[8px] object-cover"
                referrerPolicy="no-referrer"
              />
            </span>
            <span className="font-display text-[16.5px] font-bold tracking-[-0.02em] text-[#0D0E12]">
              Wemantche
            </span>
          </a>

          {/* Zone 2: Minimal floating nav links with subtle rounded-lg active state */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-1 lg:gap-1.5"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                className={`relative px-3 py-1.5 rounded-[10px] text-[13.5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFA] ${
                  item.active
                    ? 'text-[#6D4AFF] bg-[#F3EFFF] font-semibold'
                    : 'text-[#5A5A6B] hover:text-[#0D0E12] hover:bg-[#F6F5FA] font-medium'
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
              className="hidden sm:inline-flex items-center gap-2.5 pl-4 pr-1.5 h-10 text-[13px] font-semibold text-white bg-[#0D0E12] hover:bg-[#1E1F28] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_18px_rgba(13,14,18,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFA]"
            >
              <span>{user ? 'Mon espace' : 'Créer mon CV'}</span>
              <span className="w-7 h-7 rounded-lg bg-white text-[#0D0E12] flex items-center justify-center shrink-0">
                <ArrowRight size={14} strokeWidth={2.4} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={mobileOpen}
              className="md:hidden w-10 h-10 inline-flex items-center justify-center rounded-xl text-[#0D0E12] hover:bg-[#F5F2FF] transition-colors cursor-pointer"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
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
              className="md:hidden mt-2 rounded-2xl bg-white/95 backdrop-blur-xl border border-[#E5E2F2] shadow-[0_14px_36px_rgba(13,14,18,0.12)] p-2 flex flex-col gap-1"
            >
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={`w-full text-left px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm flex items-center justify-between transition-colors cursor-pointer ${
                    item.active
                      ? 'bg-[#F3EFFF] text-[#6D4AFF] font-semibold'
                      : 'text-[#4A4A5A] hover:bg-[#F6F5FA] font-medium'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="mt-1 w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D0E12] hover:bg-[#1E1F28] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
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
