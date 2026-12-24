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
    <header className="no-print fixed top-0 inset-x-0 z-50 bg-white border-b border-[#DCE5F2]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div
          className={`flex items-center justify-between gap-4 transition-[height] duration-150 ${
            scrolled ? 'h-[60px]' : 'h-[66px]'
          }`}
        >
          {/* Brand */}
          <a
            href="#accueil"
            onClick={(e) => {
              e.preventDefault();
              scrollToHomeSection('accueil');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4]"
          >
            <img
              src="/images/wemantche-logo.jpg"
              alt="Wemantche"
              width={30}
              height={30}
              loading="eager"
              decoding="async"
              className="w-[30px] h-[30px] rounded-lg object-cover border border-[#DCE5F2] shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-[#050A38]">
              Wemantche
            </span>
          </a>

          {/* Primary Nav */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-1"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                className={`px-3 py-2 rounded-lg text-[13.5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4] ${
                  item.active
                    ? 'text-[#0B56A4] bg-[#F6F8FC] font-semibold'
                    : 'text-[#475569] hover:text-[#050A38] hover:bg-[#F6F8FC] font-medium'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="hidden sm:inline-flex items-center gap-2 px-4 h-9.5 text-[13px] font-semibold text-white bg-[#050A38] hover:bg-[#0B56A4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4]"
            >
              <span>{user ? 'Mon espace' : 'Créer mon CV'}</span>
              <ArrowRight size={14} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={mobileOpen}
              className="md:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#050A38] hover:bg-[#F6F8FC] transition-colors cursor-pointer"
            >
              {mobileOpen ? <X size={20} strokeWidth={1.75} /> : <Menu size={20} strokeWidth={1.75} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.nav
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              aria-label="Menu mobile"
              className="md:hidden border-t border-[#DCE5F2] py-3 flex flex-col gap-1 bg-white"
            >
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={`w-full text-left px-3 py-2.5 min-h-[42px] rounded-lg text-[14px] transition-colors cursor-pointer ${
                    item.active
                      ? 'bg-[#F6F8FC] text-[#0B56A4] font-semibold'
                      : 'text-[#475569] hover:bg-[#F6F8FC] font-medium'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="mt-2 w-full min-h-[42px] px-4 py-2.5 rounded-lg bg-[#050A38] hover:bg-[#0B56A4] text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{user ? 'Mon espace' : 'Créer mon CV'}</span>
                <ArrowRight size={14} strokeWidth={1.75} />
              </button>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
