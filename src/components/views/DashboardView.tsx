import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Briefcase,
  Coins,
  FileEdit,
  FileText,
  FileUp,
  FolderOpen,
  Globe,
  HelpCircle,
  Home,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Target,
  User,
  X,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { DashboardTab } from '../../types/wemantche';
import { DashboardOverviewTab } from '../dashboard/DashboardOverviewTab';
import { DashboardDocumentsTab } from '../dashboard/DashboardDocumentsTab';
import { DashboardApplicationsTab } from '../dashboard/DashboardApplicationsTab';
import { DashboardOnlineCVTab } from '../dashboard/DashboardOnlineCVTab';
import { DashboardCreditsTab } from '../dashboard/DashboardCreditsTab';
import { DashboardSettingsTab } from '../dashboard/DashboardSettingsTab';
import { SilentErrorBoundary, lazyWithRetry } from '../SilentErrorBoundary';
import { LETTER_LAYOUT_CONFIGS } from '../../data/letterheads';

const StudioAIView = lazyWithRetry(() =>
  import('./StudioAIView').then((m) => ({ default: m.StudioAIView }))
);
const CVStudioView = lazyWithRetry(() =>
  import('./CVStudioView').then((m) => ({ default: m.CVStudioView }))
);
const CoverLetterView = lazyWithRetry(() =>
  import('./CoverLetterView').then((m) => ({ default: m.CoverLetterView }))
);
const ATSAnalyzerView = lazyWithRetry(() =>
  import('./ATSAnalyzerView').then((m) => ({ default: m.ATSAnalyzerView }))
);
const AdminDashboardTab = lazyWithRetry(() =>
  import('../dashboard/AdminDashboardTab').then((m) => ({ default: m.AdminDashboardTab }))
);

interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  meta?: string | number;
  isActive: boolean;
  onSelect: () => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#175C3B]/35 focus-visible:ring-offset-1';

export function DashboardView() {
  const {
    dashboardTab,
    setDashboardTab,
    studioSubTab,
    user,
    creditsBalance,
    cvList,
    coverLetters,
    applications,
    activeCv,
    selectCv,
    selectLetter,
    createNewCv,
    openImportModal,
    openStudioTab,
    logoutUser,
    setRoute,
  } = useWemantche();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = user?.role === 'administrateur';

  // Ensure non-admins cannot stay on the admin tab
  useEffect(() => {
    if (dashboardTab === 'admin' && !isAdmin) {
      setDashboardTab('overview');
    }
  }, [dashboardTab, isAdmin, setDashboardTab]);

  const isEmbeddedStudio =
    dashboardTab === 'ai-studio' ||
    dashboardTab === 'studio' ||
    dashboardTab === 'letter' ||
    dashboardTab === 'online-cv';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const closeMobile = () => setMobileMenuOpen(false);

  const menuItems: SidebarNavItem[] = [
    {
      id: 'overview',
      label: 'Tableau de bord',
      icon: LayoutDashboard,
      isActive: dashboardTab === 'overview',
      onSelect: () => {
        setDashboardTab('overview');
        closeMobile();
      },
    },
    {
      id: 'documents',
      label: 'Mes documents',
      icon: FolderOpen,
      meta: cvList.length + coverLetters.length,
      isActive: dashboardTab === 'documents',
      onSelect: () => {
        setDashboardTab('documents');
        closeMobile();
      },
    },
    {
      id: 'applications',
      label: 'Candidatures',
      icon: Briefcase,
      meta: applications.length,
      isActive: dashboardTab === 'applications',
      onSelect: () => {
        setDashboardTab('applications');
        closeMobile();
      },
    },
    {
      id: 'online-cv',
      label: 'CV en ligne',
      icon: Globe,
      isActive: dashboardTab === 'online-cv',
      onSelect: () => {
        setDashboardTab('online-cv');
        closeMobile();
      },
    },
    {
      id: 'ai-studio',
      label: 'Studio AI',
      icon: Sparkles,
      isActive: dashboardTab === 'ai-studio',
      onSelect: () => {
        setDashboardTab('ai-studio');
        closeMobile();
      },
    },
    {
      id: 'studio-editor',
      label: 'Studio CV A4',
      icon: FileEdit,
      isActive: dashboardTab === 'studio' && studioSubTab !== 'interview',
      onSelect: () => {
        openStudioTab('editor');
        closeMobile();
      },
    },
    {
      id: 'letter',
      label: 'Studio Lettre',
      icon: Mail,
      meta: coverLetters.length,
      isActive: dashboardTab === 'letter',
      onSelect: () => {
        setDashboardTab('letter');
        closeMobile();
      },
    },
    {
      id: 'ats',
      label: 'Analyseur ATS',
      icon: Target,
      isActive: dashboardTab === 'ats',
      onSelect: () => {
        setDashboardTab('ats');
        closeMobile();
      },
    },
    {
      id: 'studio-interview',
      label: 'Entretien IA',
      icon: MessageSquare,
      isActive: dashboardTab === 'studio' && studioSubTab === 'interview',
      onSelect: () => {
        openStudioTab('interview');
        closeMobile();
      },
    },
    ...(isAdmin
      ? [
          {
            id: 'admin',
            label: 'Administration',
            icon: Shield,
            isActive: dashboardTab === 'admin',
            onSelect: () => {
              setDashboardTab('admin');
              closeMobile();
            },
          } satisfies SidebarNavItem,
        ]
      : []),
  ];

  const generalItems: SidebarNavItem[] = [
    {
      id: 'credits',
      label: 'Crédits IA',
      icon: Coins,
      meta: creditsBalance,
      isActive: dashboardTab === 'credits',
      onSelect: () => {
        setDashboardTab('credits');
        closeMobile();
      },
    },
    {
      id: 'settings',
      label: 'Paramètres',
      icon: Settings,
      isActive: dashboardTab === 'settings',
      onSelect: () => {
        setDashboardTab('settings');
        closeMobile();
      },
    },
    {
      id: 'templates',
      label: 'Modèles A4 (20)',
      icon: LayoutTemplate,
      isActive: false,
      onSelect: () => {
        closeMobile();
        setRoute('templates');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      id: 'help',
      label: 'Accueil',
      icon: Home,
      isActive: false,
      onSelect: () => {
        closeMobile();
        setRoute('home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
  ];

  const getActiveMeta = (): { title: string; subtitle: string } => {
    if (dashboardTab === 'studio') {
      if (studioSubTab === 'interview') {
        return {
          title: 'Entretien IA',
          subtitle: 'Générez 5 questions ciblées sur votre profil et préparez vos réponses.',
        };
      }
      return {
        title: 'Studio CV A4',
        subtitle: 'Studio Simple manuel ou Studio IA assisté par JSON avec aperçu A4 en direct.',
      };
    }

    const map: Record<Exclude<DashboardTab, 'studio'>, { title: string; subtitle: string }> = {
      overview: {
        title: 'Tableau de bord',
        subtitle: 'Planifiez, créez et suivez vos CV, lettres et candidatures en toute simplicité.',
      },
      'ai-studio': {
        title: 'Studio AI',
        subtitle: 'Créez un CV par IA en important un ancien fichier ou en décrivant votre parcours.',
      },
      letter: {
        title: 'Studio Lettre',
        subtitle: `${LETTER_LAYOUT_CONFIGS.length} mises en page et en-têtes vectoriels multi-pages A4.`,
      },
      ats: {
        title: 'Analyseur ATS',
        subtitle: 'Évaluez ensemble votre CV et votre lettre de motivation face à une offre d’emploi.',
      },
      documents: {
        title: 'Mes documents',
        subtitle: 'Gérez, dupliquez et exportez vos CV et lettres de motivation A4.',
      },
      'online-cv': {
        title: 'CV en ligne',
        subtitle: 'Publiez un lien personnalisé partageable et suivez le nombre de vues.',
      },
      applications: {
        title: 'Candidatures',
        subtitle: 'Suivez chaque offre envoyée, associez un CV et préparez vos entretiens.',
      },
      credits: {
        title: 'Crédits IA',
        subtitle: 'Solde et historique de vos opérations (1 crédit = 10 FCFA).',
      },
      settings: {
        title: 'Paramètres',
        subtitle: 'Profil, sauvegarde complète JSON et réinitialisation locale.',
      },
      admin: {
        title: 'Administration',
        subtitle: 'Pilotage complet des comptes, crédits, CV en ligne, paiements et sécurité.',
      },
    };
    return map[dashboardTab];
  };

  const activeMeta = getActiveMeta();

  const userInitials = user?.fullName
    ? user.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('')
    : '';

  const interviewCount = useMemo(
    () => applications.filter((a) => a.status === 'interview').length,
    [applications]
  );

  // Unified quick-jump search results (available from every dashboard tab)
  const quickResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchedCvs = cvList
      .filter((doc) =>
        !q
          ? true
          : `${doc.docTitle} ${doc.personal.fullName} ${doc.personal.title}`
              .toLowerCase()
              .includes(q)
      )
      .slice(0, 4);
    const matchedLetters = coverLetters
      .filter((l) =>
        !q
          ? true
          : `${l.docTitle} ${l.recipient.company} ${l.meta.objectLine}`
              .toLowerCase()
              .includes(q)
      )
      .slice(0, 3);
    const matchedApps = applications
      .filter((a) =>
        !q
          ? true
          : `${a.company} ${a.role} ${a.location || ''}`.toLowerCase().includes(q)
      )
      .slice(0, 3);
    return { matchedCvs, matchedLetters, matchedApps };
  }, [searchQuery, cvList, coverLetters, applications]);

  const hasSearchResults =
    quickResults.matchedCvs.length > 0 ||
    quickResults.matchedLetters.length > 0 ||
    quickResults.matchedApps.length > 0;

  const renderNavSection = (
    heading: string,
    items: SidebarNavItem[],
    collapsed: boolean
  ) => (
    <div className="space-y-1">
      {!collapsed && (
        <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8B9891]">
          {heading}
        </div>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onSelect}
            title={collapsed ? item.label : undefined}
            aria-label={collapsed ? item.label : undefined}
            aria-current={item.isActive ? 'page' : undefined}
            className={`relative w-full flex items-center ${
              collapsed ? 'justify-center px-0' : 'justify-between px-3'
            } h-10 rounded-xl text-[13px] transition-all cursor-pointer whitespace-nowrap ${FOCUS_RING} ${
              item.isActive
                ? 'bg-[#EEF5F1] text-[#11221A] font-semibold'
                : 'text-[#64736B] hover:text-[#11221A] hover:bg-[#F4F6F5] font-medium'
            }`}
          >
            {item.isActive && (
              <span
                aria-hidden="true"
                className="absolute -left-3.5 top-2 bottom-2 w-1 rounded-r-full bg-[#145335]"
              />
            )}
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <Icon
                size={16}
                className={`shrink-0 ${
                  item.isActive ? 'text-[#145335]' : 'text-[#7C8B83]'
                }`}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </span>
            {!collapsed && item.meta !== undefined && (
              <span
                className={`font-mono text-[10px] tabular-nums shrink-0 px-1.5 py-0.5 rounded-md ${
                  item.isActive
                    ? 'bg-[#145335] text-white font-semibold'
                    : 'bg-[#E9EFEC] text-[#3B5246] font-semibold'
                }`}
              >
                {item.meta}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const renderPromoCard = (collapsed: boolean) => {
    if (collapsed) return null;
    return (
      <div className="relative overflow-hidden rounded-[20px] bg-[#0B2B1C] p-4 text-white">
        <svg
          aria-hidden="true"
          viewBox="0 0 240 160"
          className="absolute inset-0 w-full h-full opacity-55 pointer-events-none"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="wm-side-wave" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1E7B4F" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#082014" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <path
            d="M0,115 C50,70 115,155 180,95 C208,68 226,52 240,42 L240,160 L0,160 Z"
            fill="url(#wm-side-wave)"
          />
          <path
            d="M-10,145 C55,95 120,165 190,110 C215,90 232,76 250,66"
            stroke="#36A16E"
            strokeOpacity="0.35"
            strokeWidth="1.5"
            fill="none"
          />
          <path
            d="M-10,92 C60,40 120,120 200,52 C222,34 236,24 252,16"
            stroke="#59BD8B"
            strokeOpacity="0.22"
            strokeWidth="1.5"
            fill="none"
          />
        </svg>

        <div className="relative z-10 space-y-2.5">
          <div className="w-7 h-7 rounded-full bg-white/15 border border-white/20 flex items-center justify-center">
            <Sparkles size={13} className="text-[#8CE0B4]" />
          </div>
          <div>
            <div className="text-[13px] font-bold leading-snug">
              Boostez votre CV avec l’IA
            </div>
            <p className="text-[11px] text-white/70 mt-0.5 leading-relaxed">
              Import intelligent & optimisation ATS en un clic.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDashboardTab('ai-studio');
              closeMobile();
            }}
            className={`w-full h-9 rounded-full bg-[#175C3B] hover:bg-[#1F754C] text-white text-xs font-semibold transition-colors cursor-pointer ${FOCUS_RING}`}
          >
            Ouvrir Studio AI
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6F5] text-[#11221A] p-0 lg:p-3 lg:gap-3">
      {/* Desktop Collapsible Floating Sidebar */}
      <aside
        aria-label="Navigation principale de l'espace"
        className={`no-print hidden lg:flex shrink-0 flex-col justify-between bg-white border border-[#E6ECE8] rounded-[24px] sticky top-3 h-[calc(100vh-24px)] overflow-y-auto transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px] px-2.5 py-4' : 'w-[244px] px-3.5 py-5'
        }`}
      >
        <div className="space-y-6">
          {/* Brand + Collapse Toggle */}
          <div
            className={`flex items-center ${
              sidebarCollapsed ? 'flex-col gap-3' : 'justify-between px-1.5'
            }`}
          >
            <button
              type="button"
              onClick={() => setDashboardTab('overview')}
              title="Wemantche — Tableau de bord"
              className={`flex items-center gap-2.5 text-left rounded-xl cursor-pointer ${FOCUS_RING}`}
            >
              <img
                src="/images/wemantche-logo.jpg"
                alt="Wemantche"
                className="w-8 h-8 rounded-full object-cover border border-[#DCE5DF] shrink-0"
                referrerPolicy="no-referrer"
              />
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <span className="block font-display text-[16px] font-bold tracking-tight text-[#11221A] leading-none">
                    Wemantche
                  </span>
                  {isAdmin && (
                    <span className="block text-[10px] font-semibold text-[#175C3B] mt-0.5">
                      Admin Mode
                    </span>
                  )}
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? 'Déplier le menu' : 'Réduire le menu'}
              aria-label={sidebarCollapsed ? 'Déplier le menu' : 'Réduire le menu'}
              aria-expanded={!sidebarCollapsed}
              className={`w-8 h-8 rounded-lg text-[#7C8B83] hover:text-[#11221A] hover:bg-[#F4F6F5] flex items-center justify-center cursor-pointer transition-colors shrink-0 ${FOCUS_RING}`}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          </div>

          {/* Primary Navigation Groups */}
          <nav aria-label="Sections du tableau de bord" className="space-y-5">
            {renderNavSection('Menu', menuItems, sidebarCollapsed)}
            {renderNavSection('Général', generalItems, sidebarCollapsed)}
          </nav>
        </div>

        <div className="pt-4 mt-4 space-y-3">
          <button
            type="button"
            onClick={logoutUser}
            title={sidebarCollapsed ? 'Déconnexion' : undefined}
            aria-label={sidebarCollapsed ? 'Déconnexion' : undefined}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
            } h-9 rounded-xl text-[13px] font-medium text-[#64736B] hover:text-red-700 hover:bg-red-50 cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING}`}
          >
            <LogOut size={16} className="shrink-0" />
            {!sidebarCollapsed && <span>Déconnexion</span>}
          </button>

          {renderPromoCard(sidebarCollapsed)}
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="no-print lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={closeMobile}
              className="fixed inset-0 bg-[#0B2B1C]/40 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Menu du tableau de bord"
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[280px] max-w-[86vw] bg-white h-full border-r border-[#E6ECE8] flex flex-col justify-between p-4 overflow-y-auto"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDashboardTab('overview');
                      closeMobile();
                    }}
                    className={`flex items-center gap-2.5 rounded-xl cursor-pointer ${FOCUS_RING}`}
                  >
                    <img
                      src="/images/wemantche-logo.jpg"
                      alt="Wemantche"
                      className="w-8 h-8 rounded-full object-cover border border-[#DCE5DF]"
                      referrerPolicy="no-referrer"
                    />
                    <span className="font-display text-[16px] font-bold text-[#11221A]">
                      Wemantche
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={closeMobile}
                    aria-label="Fermer le menu"
                    className={`w-10 h-10 rounded-full text-[#64736B] hover:bg-[#F4F6F5] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                  >
                    <X size={18} />
                  </button>
                </div>

                <nav className="space-y-5">
                  {renderNavSection('Menu', menuItems, false)}
                  {renderNavSection('Général', generalItems, false)}
                </nav>
              </div>

              <div className="pt-4 mt-4 border-t border-[#E6ECE8] space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    closeMobile();
                    logoutUser();
                  }}
                  className={`w-full h-10 px-3 rounded-xl text-[13px] font-medium text-red-700 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer ${FOCUS_RING}`}
                >
                  <LogOut size={16} />
                  <span>Déconnexion</span>
                </button>
                {renderPromoCard(false)}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col gap-3">
        {/* Floating Rounded Single-Row Top Bar */}
        <header className="no-print sticky top-0 lg:top-3 z-30 bg-white border-b lg:border border-[#E6ECE8] lg:rounded-[20px] px-4 sm:px-5 h-16 flex items-center justify-between gap-3">
          {/* Left: Mobile trigger + Pill Search */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu de navigation"
              className={`lg:hidden w-10 h-10 -ml-1.5 rounded-full text-[#11221A] hover:bg-[#F4F6F5] flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
            >
              <Menu size={19} />
            </button>

            <div ref={searchContainerRef} className="relative flex-1 min-w-0">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7C8B83] pointer-events-none"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Rechercher un CV, une lettre…"
                aria-label="Rechercher un CV, une lettre ou une candidature"
                className={`w-full h-10 pl-10 pr-14 text-[13px] bg-[#F4F6F5] border border-transparent rounded-full text-[#11221A] placeholder:text-[#7C8B83] focus:bg-white focus:border-[#175C3B]/40 ${FOCUS_RING}`}
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7C8B83] hover:text-[#11221A] p-1 cursor-pointer"
                >
                  <X size={13} />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-0.5 text-[10px] font-mono text-[#64736B] bg-white border border-[#E2E8E4] rounded-md pointer-events-none">
                  ⌘K
                </kbd>
              )}

              {/* Quick-Jump Dropdown */}
              {searchOpen && (
                <div
                  role="region"
                  aria-label="Résultats rapides"
                  className="absolute left-0 right-0 mt-2 bg-white border border-[#E6ECE8] rounded-2xl shadow-lg shadow-[#0B2B1C]/8 p-2 z-50 space-y-2 max-h-[380px] overflow-y-auto"
                >
                  {!hasSearchResults ? (
                    <div className="px-3 py-4 text-xs text-center text-[#7C8B83]">
                      Aucun résultat pour « {searchQuery} ».
                    </div>
                  ) : (
                    <>
                      {quickResults.matchedCvs.length > 0 && (
                        <div>
                          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8B9891]">
                            CV A4
                          </div>
                          {quickResults.matchedCvs.map((doc) => (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={() => {
                                selectCv(doc.id);
                                setSearchOpen(false);
                              }}
                              className={`w-full px-2.5 py-2 rounded-xl text-left hover:bg-[#F4F6F5] flex items-center gap-2.5 cursor-pointer ${FOCUS_RING}`}
                            >
                              <FileText size={14} className="text-[#175C3B] shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#11221A] truncate">
                                  {doc.docTitle || doc.personal.fullName}
                                </div>
                                <div className="text-[11px] text-[#7C8B83] truncate">
                                  {doc.personal.title || 'CV A4'}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      {quickResults.matchedLetters.length > 0 && (
                        <div className="pt-1 border-t border-[#F0F4F1]">
                          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8B9891]">
                            Lettres de motivation
                          </div>
                          {quickResults.matchedLetters.map((letter) => (
                            <button
                              key={letter.id}
                              type="button"
                              onClick={() => {
                                selectLetter(letter.id);
                                setSearchOpen(false);
                              }}
                              className={`w-full px-2.5 py-2 rounded-xl text-left hover:bg-[#F4F6F5] flex items-center gap-2.5 cursor-pointer ${FOCUS_RING}`}
                            >
                              <Mail size={14} className="text-[#175C3B] shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#11221A] truncate">
                                  {letter.docTitle}
                                </div>
                                <div className="text-[11px] text-[#7C8B83] truncate">
                                  {letter.recipient.company || letter.meta.objectLine}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      {quickResults.matchedApps.length > 0 && (
                        <div className="pt-1 border-t border-[#F0F4F1]">
                          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8B9891]">
                            Candidatures
                          </div>
                          {quickResults.matchedApps.map((app) => (
                            <button
                              key={app.id}
                              type="button"
                              onClick={() => {
                                setDashboardTab('applications');
                                setSearchOpen(false);
                              }}
                              className={`w-full px-2.5 py-2 rounded-xl text-left hover:bg-[#F4F6F5] flex items-center gap-2.5 cursor-pointer ${FOCUS_RING}`}
                            >
                              <Briefcase size={14} className="text-[#64736B] shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#11221A] truncate">
                                  {app.company}
                                </div>
                                <div className="text-[11px] text-[#7C8B83] truncate">
                                  {app.role}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Circular Action Buttons + User Profile Chip */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDashboardTab('letter')}
              title="Ouvrir le Studio Lettre"
              aria-label="Ouvrir le Studio Lettre"
              className={`w-9 h-9 rounded-full border border-[#E6ECE8] bg-white hover:bg-[#F4F6F5] text-[#495B51] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Mail size={16} />
            </button>

            <button
              type="button"
              onClick={() => setDashboardTab(isAdmin ? 'admin' : 'applications')}
              title={
                isAdmin
                  ? 'Console d’administration'
                  : `Candidatures (${interviewCount} entretien${interviewCount > 1 ? 's' : ''})`
              }
              aria-label={isAdmin ? 'Ouvrir la console d’administration' : 'Voir les candidatures'}
              className={`relative w-9 h-9 rounded-full border border-[#E6ECE8] bg-white hover:bg-[#F4F6F5] text-[#495B51] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Bell size={16} />
              {(interviewCount > 0 || isAdmin) && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#175C3B]"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => setDashboardTab('settings')}
              title={`${user?.fullName || 'Compte'} — Paramètres`}
              aria-label="Ouvrir les paramètres du compte"
              className={`flex items-center gap-2.5 pl-1 pr-1 sm:pr-3 py-1 rounded-full hover:bg-[#F4F6F5] transition-colors cursor-pointer ${FOCUS_RING}`}
            >
              <span className="w-9 h-9 rounded-full bg-[#DCEBE2] text-[#0E3B25] text-xs font-bold flex items-center justify-center shrink-0">
                {userInitials || <User size={15} />}
              </span>
              <span className="hidden md:flex flex-col text-left leading-tight min-w-0 max-w-[155px]">
                <span className="text-[13px] font-semibold text-[#11221A] truncate">
                  {user?.fullName || 'Utilisateur'}
                </span>
                <span className="text-[11px] text-[#7C8B83] truncate">
                  {user?.email || ''}
                </span>
              </span>
            </button>
          </div>
        </header>

        {/* Main Workspace Surface */}
        <div
          className={`flex-1 min-w-0 ${
            isEmbeddedStudio
              ? 'bg-white lg:rounded-[24px] lg:border lg:border-[#E6ECE8] overflow-hidden'
              : 'w-full px-4 sm:px-5 lg:px-1 py-4 lg:py-2 space-y-5'
          }`}
        >
          {/* Page Header for non-studio tabs (with pill CTAs matching Donezo) */}
          {isEmbeddedStudio ? (
            <h1 className="sr-only">{activeMeta.title}</h1>
          ) : (
            <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-0.5">
              <div className="space-y-1 min-w-0">
                <h1 className="font-display text-2xl sm:text-[28px] font-bold text-[#11221A] tracking-tight leading-tight">
                  {activeMeta.title}
                </h1>
                <p className="text-[13px] text-[#6E7E75]">{activeMeta.subtitle}</p>
              </div>

              {dashboardTab === 'admin' ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDashboardTab('overview')}
                    className={`h-10 px-4 rounded-full border border-[#145335]/25 bg-white hover:bg-[#EEF5F1] text-[#11221A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <LayoutDashboard size={14} className="text-[#145335]" />
                    <span>Vue utilisateur</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => createNewCv(activeCv.templateId)}
                    className={`h-10 px-5 rounded-full bg-[#145335] hover:bg-[#0E3B25] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <Plus size={15} />
                    <span>Nouveau CV</span>
                  </button>

                  <button
                    type="button"
                    onClick={openImportModal}
                    className={`h-10 px-4 rounded-full border border-[#D4DFD8] bg-white hover:bg-[#EEF5F1] text-[#11221A] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <FileUp size={14} className="text-[#145335]" />
                    <span className="hidden sm:inline">Importer un CV</span>
                    <span className="sm:hidden">Importer</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={`${dashboardTab}-${dashboardTab === 'studio' ? studioSubTab : ''}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            >
              {dashboardTab === 'overview' && (
                <DashboardOverviewTab searchQuery={searchQuery} />
              )}
              {dashboardTab === 'ai-studio' && (
                <SilentErrorBoundary>
                  <Suspense
                    fallback={
                      <div className="min-h-[calc(100vh-110px)] bg-[#06080D] flex items-center justify-center">
                        <div className="w-7 h-7 rounded-full border-2 border-white/15 border-t-[#199BE2] animate-spin" />
                      </div>
                    }
                  >
                    <StudioAIView />
                  </Suspense>
                </SilentErrorBoundary>
              )}
              {dashboardTab === 'studio' && (
                <SilentErrorBoundary>
                  <Suspense
                    fallback={
                      <div className="min-h-[60vh] flex items-center justify-center">
                        <div className="w-7 h-7 rounded-full border-2 border-[#DCE5DF] border-t-[#145335] animate-spin" />
                      </div>
                    }
                  >
                    <CVStudioView embedded />
                  </Suspense>
                </SilentErrorBoundary>
              )}
              {dashboardTab === 'letter' && (
                <SilentErrorBoundary>
                  <Suspense
                    fallback={
                      <div className="min-h-[60vh] flex items-center justify-center">
                        <div className="w-7 h-7 rounded-full border-2 border-[#DCE5DF] border-t-[#145335] animate-spin" />
                      </div>
                    }
                  >
                    <CoverLetterView embedded />
                  </Suspense>
                </SilentErrorBoundary>
              )}
              {dashboardTab === 'ats' && (
                <SilentErrorBoundary>
                  <Suspense
                    fallback={
                      <div className="min-h-[60vh] flex items-center justify-center">
                        <div className="w-7 h-7 rounded-full border-2 border-[#DCE5DF] border-t-[#145335] animate-spin" />
                      </div>
                    }
                  >
                    <ATSAnalyzerView />
                  </Suspense>
                </SilentErrorBoundary>
              )}
              {dashboardTab === 'documents' && (
                <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-4 sm:p-6">
                  <DashboardDocumentsTab searchQuery={searchQuery} />
                </div>
              )}
              {dashboardTab === 'online-cv' && <DashboardOnlineCVTab />}
              {dashboardTab === 'applications' && (
                <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-4 sm:p-6">
                  <DashboardApplicationsTab searchQuery={searchQuery} />
                </div>
              )}
              {dashboardTab === 'credits' && (
                <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-4 sm:p-6">
                  <DashboardCreditsTab />
                </div>
              )}
              {dashboardTab === 'settings' && (
                <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-4 sm:p-6">
                  <DashboardSettingsTab />
                </div>
              )}
              {dashboardTab === 'admin' && isAdmin && (
                <SilentErrorBoundary>
                  <Suspense
                    fallback={
                      <div className="min-h-[60vh] bg-white border border-[#E6ECE8] rounded-[22px] flex items-center justify-center">
                        <div className="w-7 h-7 rounded-full border-2 border-[#DCE5DF] border-t-[#145335] animate-spin" />
                      </div>
                    }
                  >
                    <AdminDashboardTab />
                  </Suspense>
                </SilentErrorBoundary>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Unused icon import safeguard */}
      <span className="sr-only" aria-hidden="true">
        <HelpCircle size={1} />
      </span>
    </div>
  );
}
