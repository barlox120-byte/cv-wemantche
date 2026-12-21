import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Briefcase,
  Coins,
  FileEdit,
  FileText,
  FileUp,
  FolderOpen,
  Globe,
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

interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  meta?: string | number;
  isActive: boolean;
  onSelect: () => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40 focus-visible:ring-offset-1';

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
    createNewLetter,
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

  const workspaceItems: SidebarNavItem[] = [
    {
      id: 'overview',
      label: "Vue d'ensemble",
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
  ];

  const studioItems: SidebarNavItem[] = [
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
  ];

  const accountItems: SidebarNavItem[] = [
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
        title: "Vue d'ensemble",
        subtitle: 'Retrouvez vos CV, vos lettres, vos candidatures et vos raccourcis.',
      },
      'ai-studio': {
        title: 'Studio AI',
        subtitle: 'Créez un CV par IA en important un ancien fichier ou en décrivant votre parcours (Groq Qwen 3.8 27B).',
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

  const handleNavigateRoute = (target: 'home' | 'templates') => {
    closeMobile();
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
        <div className="px-2.5 pb-1 text-[11px] font-medium text-[#64748B]">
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
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-0' : 'justify-between px-2.5'
            } h-9 rounded-lg text-[13px] transition-colors cursor-pointer whitespace-nowrap ${FOCUS_RING} ${
              item.isActive
                ? 'bg-[#EAF2F8] text-[#0057B8] font-semibold'
                : 'text-[#475569] hover:text-[#0B1F33] hover:bg-[#F4F8FC] font-medium'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <Icon size={16} className="shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </span>
            {!collapsed && item.meta !== undefined && (
              <span
                className={`font-mono text-[11px] tabular-nums shrink-0 ${
                  item.isActive ? 'text-[#0057B8] font-semibold' : 'text-[#64748B]'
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

  return (
    <div className="min-h-screen flex bg-[#F4F8FC] text-[#0B1F33]">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        aria-label="Navigation principale de l'espace"
        className={`no-print hidden lg:flex shrink-0 flex-col justify-between bg-white border-r border-[#DCE7F0] sticky top-0 h-screen overflow-y-auto transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[68px] px-2.5 py-4' : 'w-[240px] px-3.5 py-4'
        }`}
      >
        <div className="space-y-5">
          {/* Brand + Collapse Toggle */}
          <div
            className={`flex items-center ${
              sidebarCollapsed ? 'flex-col gap-3' : 'justify-between px-1'
            }`}
          >
            <button
              type="button"
              onClick={() => handleNavigateRoute('home')}
              title="Retour à l'accueil"
              className={`flex items-center gap-2.5 text-left rounded-lg cursor-pointer ${FOCUS_RING}`}
            >
              <img
                src="/images/wemantche-logo.jpg"
                alt="Wemantche"
                className="w-8 h-8 rounded-lg object-cover border border-[#DCE7F0] shrink-0"
                referrerPolicy="no-referrer"
              />
              {!sidebarCollapsed && (
                <span className="font-display text-[15px] font-bold tracking-tight text-[#0B1F33] whitespace-nowrap">
                  Wemantche
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? 'Déplier le menu' : 'Réduire le menu'}
              aria-label={sidebarCollapsed ? 'Déplier le menu' : 'Réduire le menu'}
              aria-expanded={!sidebarCollapsed}
              className={`w-8 h-8 rounded-lg text-[#64748B] hover:text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center justify-center cursor-pointer transition-colors shrink-0 ${FOCUS_RING}`}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          </div>

          {/* Primary Navigation Groups */}
          <nav aria-label="Sections du tableau de bord" className="space-y-5">
            {renderNavSection('Espace', workspaceItems, sidebarCollapsed)}
            {renderNavSection('Création & IA', studioItems, sidebarCollapsed)}
            {renderNavSection('Compte', accountItems, sidebarCollapsed)}
          </nav>
        </div>

        {/* Quiet Bottom Links */}
        <div className="pt-4 mt-4 border-t border-[#E2E8F0] space-y-1">
          <button
            type="button"
            onClick={() => handleNavigateRoute('templates')}
            title={sidebarCollapsed ? 'Modèles A4 (20)' : undefined}
            aria-label={sidebarCollapsed ? 'Modèles A4 (20)' : undefined}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
            } h-9 rounded-lg text-[13px] font-medium text-[#475569] hover:text-[#0B1F33] hover:bg-[#F4F8FC] cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING}`}
          >
            <LayoutTemplate size={16} className="shrink-0" />
            {!sidebarCollapsed && <span>Modèles A4 (20)</span>}
          </button>

          <button
            type="button"
            onClick={() => handleNavigateRoute('home')}
            title={sidebarCollapsed ? 'Accueil du site' : undefined}
            aria-label={sidebarCollapsed ? 'Accueil du site' : undefined}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
            } h-9 rounded-lg text-[13px] font-medium text-[#475569] hover:text-[#0B1F33] hover:bg-[#F4F8FC] cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING}`}
          >
            <Home size={16} className="shrink-0" />
            {!sidebarCollapsed && <span>Accueil</span>}
          </button>

          <button
            type="button"
            onClick={logoutUser}
            title={sidebarCollapsed ? 'Déconnexion' : undefined}
            aria-label={sidebarCollapsed ? 'Déconnexion' : undefined}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
            } h-9 rounded-lg text-[13px] font-medium text-[#475569] hover:text-red-700 hover:bg-red-50 cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING}`}
          >
            <LogOut size={16} className="shrink-0" />
            {!sidebarCollapsed && <span>Déconnexion</span>}
          </button>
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
              className="fixed inset-0 bg-[#0B1F33]/35 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Menu du tableau de bord"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[272px] max-w-[85vw] bg-white h-full border-r border-[#DCE7F0] flex flex-col justify-between p-4 overflow-y-auto"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handleNavigateRoute('home')}
                    className={`flex items-center gap-2.5 rounded-lg cursor-pointer ${FOCUS_RING}`}
                  >
                    <img
                      src="/images/wemantche-logo.jpg"
                      alt="Wemantche"
                      className="w-8 h-8 rounded-lg object-cover border border-[#DCE7F0]"
                      referrerPolicy="no-referrer"
                    />
                    <span className="font-display text-[15px] font-bold text-[#0B1F33]">
                      Wemantche
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={closeMobile}
                    aria-label="Fermer le menu"
                    className={`w-10 h-10 rounded-lg text-[#475569] hover:bg-[#F4F8FC] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                  >
                    <X size={18} />
                  </button>
                </div>

                <nav className="space-y-5">
                  {renderNavSection('Espace', workspaceItems, false)}
                  {renderNavSection('Création & IA', studioItems, false)}
                  {renderNavSection('Compte', accountItems, false)}
                </nav>
              </div>

              <div className="pt-4 mt-4 border-t border-[#E2E8F0] space-y-1">
                <button
                  type="button"
                  onClick={() => handleNavigateRoute('templates')}
                  className={`w-full h-11 px-2.5 rounded-lg text-[13px] font-medium text-[#475569] hover:bg-[#F4F8FC] flex items-center gap-2.5 cursor-pointer ${FOCUS_RING}`}
                >
                  <LayoutTemplate size={16} />
                  <span>Modèles A4 (20)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigateRoute('home')}
                  className={`w-full h-11 px-2.5 rounded-lg text-[13px] font-medium text-[#475569] hover:bg-[#F4F8FC] flex items-center gap-2.5 cursor-pointer ${FOCUS_RING}`}
                >
                  <Home size={16} />
                  <span>Accueil</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeMobile();
                    logoutUser();
                  }}
                  className={`w-full h-11 px-2.5 rounded-lg text-[13px] font-medium text-red-700 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer ${FOCUS_RING}`}
                >
                  <LogOut size={16} />
                  <span>Déconnexion</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Single-Row Top Bar */}
        <header className="no-print sticky top-0 z-30 h-14 px-4 sm:px-6 bg-white/95 backdrop-blur-sm border-b border-[#DCE7F0] flex items-center justify-between gap-3">
          {/* Left: Mobile trigger + Breadcrumb */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu de navigation"
              className={`lg:hidden w-10 h-10 -ml-1.5 rounded-lg text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
            >
              <Menu size={19} />
            </button>

            <div className="flex items-center gap-2 min-w-0 text-sm">
              <button
                type="button"
                onClick={() => setDashboardTab('overview')}
                className={`hidden sm:inline text-[#64748B] hover:text-[#0B1F33] transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded ${FOCUS_RING}`}
              >
                Espace
              </button>
              <span className="hidden sm:inline text-[#CBD5E1]" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#0B1F33] truncate">
                {activeMeta.title}
              </span>
            </div>
          </div>

          {/* Right: Smart Quick Search + Primary Action + Profile */}
          <div className="flex items-center gap-2 shrink-0">
            <div ref={searchContainerRef} className="relative hidden md:block w-56 xl:w-72">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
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
                placeholder="Rechercher…"
                aria-label="Rechercher un CV, une lettre ou une candidature"
                className={`w-full h-9 pl-8.5 pr-12 text-[13px] bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg text-[#0B1F33] placeholder:text-[#64748B] focus:bg-white focus:border-[#0057B8] ${FOCUS_RING}`}
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0B1F33] p-1 cursor-pointer"
                >
                  <X size={13} />
                </button>
              ) : (
                <kbd className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-[#64748B] bg-white border border-[#DCE7F0] rounded pointer-events-none">
                  ⌘K
                </kbd>
              )}

              {/* Quick-Jump Dropdown */}
              {searchOpen && (
                <div
                  role="region"
                  aria-label="Résultats rapides"
                  className="absolute right-0 mt-1.5 w-80 bg-white border border-[#DCE7F0] rounded-xl shadow-lg shadow-[#0B1F33]/8 p-2 z-50 space-y-2 max-h-[380px] overflow-y-auto"
                >
                  {!hasSearchResults ? (
                    <div className="px-3 py-4 text-xs text-center text-[#64748B]">
                      Aucun résultat pour « {searchQuery} ».
                    </div>
                  ) : (
                    <>
                      {quickResults.matchedCvs.length > 0 && (
                        <div>
                          <div className="px-2.5 py-1 text-[11px] font-medium text-[#64748B]">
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
                              className={`w-full px-2.5 py-2 rounded-lg text-left hover:bg-[#F4F8FC] flex items-center gap-2.5 cursor-pointer ${FOCUS_RING}`}
                            >
                              <FileText size={14} className="text-[#0057B8] shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#0B1F33] truncate">
                                  {doc.docTitle || doc.personal.fullName}
                                </div>
                                <div className="text-[11px] text-[#64748B] truncate">
                                  {doc.personal.title || 'CV A4'}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      {quickResults.matchedLetters.length > 0 && (
                        <div className="pt-1 border-t border-[#F1F5F9]">
                          <div className="px-2.5 py-1 text-[11px] font-medium text-[#64748B]">
                            Studio Lettre
                          </div>
                          {quickResults.matchedLetters.map((letter) => (
                            <button
                              key={letter.id}
                              type="button"
                              onClick={() => {
                                selectLetter(letter.id);
                                setSearchOpen(false);
                              }}
                              className={`w-full px-2.5 py-2 rounded-lg text-left hover:bg-[#F4F8FC] flex items-center gap-2.5 cursor-pointer ${FOCUS_RING}`}
                            >
                              <Mail size={14} className="text-[#0057B8] shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#0B1F33] truncate">
                                  {letter.docTitle}
                                </div>
                                <div className="text-[11px] text-[#64748B] truncate">
                                  {letter.recipient.company || letter.meta.objectLine}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      {quickResults.matchedApps.length > 0 && (
                        <div className="pt-1 border-t border-[#F1F5F9]">
                          <div className="px-2.5 py-1 text-[11px] font-medium text-[#64748B]">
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
                              className={`w-full px-2.5 py-2 rounded-lg text-left hover:bg-[#F4F8FC] flex items-center gap-2.5 cursor-pointer ${FOCUS_RING}`}
                            >
                              <Briefcase size={14} className="text-[#64748B] shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#0B1F33] truncate">
                                  {app.company}
                                </div>
                                <div className="text-[11px] text-[#64748B] truncate">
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

            {!isEmbeddedStudio && (
              <button
                type="button"
                onClick={openImportModal}
                className={`hidden sm:inline-flex h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F4F8FC] text-[#0B1F33] text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <FileUp size={14} className="text-[#0057B8]" />
                <span>Importer</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                dashboardTab === 'letter'
                  ? createNewLetter({ cvId: activeCv.id })
                  : createNewCv(activeCv.templateId)
              }
              className={`h-9 px-3.5 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Plus size={14} />
              <span className="hidden sm:inline">
                {dashboardTab === 'letter' ? 'Nouvelle lettre' : 'Nouveau CV'}
              </span>
              <span className="sm:hidden">Nouveau</span>
            </button>

            <button
              type="button"
              onClick={() => setDashboardTab('settings')}
              title={`${user?.fullName || 'Compte'} — Paramètres`}
              aria-label="Ouvrir les paramètres du compte"
              className={`w-9 h-9 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-bold flex items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              {userInitials || <User size={15} />}
            </button>
          </div>
        </header>

        {/* Main Workspace Content */}
        <div
          className={`flex-1 min-w-0 ${
            isEmbeddedStudio
              ? 'p-0'
              : 'max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6'
          }`}
        >
          {/* Quiet page header only for non-studio views so CV/Letter editors get full viewport height */}
          {isEmbeddedStudio ? (
            <h1 className="sr-only">{activeMeta.title}</h1>
          ) : (
            <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-1">
              <div className="space-y-1 min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-[#0B1F33] tracking-tight">
                  {activeMeta.title}
                </h1>
                <p className="text-[13px] text-[#5B7083]">
                  {activeMeta.subtitle}
                </p>
              </div>
              {dashboardTab === 'overview' && (
                <div className="text-xs text-[#64748B] shrink-0">
                  Bonjour{' '}
                  <span className="font-semibold text-[#0B1F33]">
                    {user?.fullName?.split(' ')[0] || 'Utilisateur'}
                  </span>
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
                      <div className="min-h-[calc(100vh-56px)] bg-[#06080D] flex items-center justify-center">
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
                        <div className="w-7 h-7 rounded-full border-2 border-[#DCE7F0] border-t-[#0057B8] animate-spin" />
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
                        <div className="w-7 h-7 rounded-full border-2 border-[#DCE7F0] border-t-[#0057B8] animate-spin" />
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
                        <div className="w-7 h-7 rounded-full border-2 border-[#DCE7F0] border-t-[#0057B8] animate-spin" />
                      </div>
                    }
                  >
                    <ATSAnalyzerView />
                  </Suspense>
                </SilentErrorBoundary>
              )}
              {dashboardTab === 'documents' && (
                <DashboardDocumentsTab searchQuery={searchQuery} />
              )}
              {dashboardTab === 'online-cv' && <DashboardOnlineCVTab />}
              {dashboardTab === 'applications' && (
                <DashboardApplicationsTab searchQuery={searchQuery} />
              )}
              {dashboardTab === 'credits' && <DashboardCreditsTab />}
              {dashboardTab === 'settings' && <DashboardSettingsTab />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
