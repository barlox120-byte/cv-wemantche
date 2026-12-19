import React, { Suspense, useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Coins,
  FileEdit,
  FileUp,
  FolderOpen,
  Home,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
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
import { DashboardCreditsTab } from '../dashboard/DashboardCreditsTab';
import { DashboardSettingsTab } from '../dashboard/DashboardSettingsTab';
import { SilentErrorBoundary, lazyWithRetry } from '../SilentErrorBoundary';

const CVStudioView = lazyWithRetry(() =>
  import('./CVStudioView').then((m) => ({ default: m.CVStudioView }))
);
const CoverLetterView = lazyWithRetry(() =>
  import('./CoverLetterView').then((m) => ({ default: m.CoverLetterView }))
);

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
    createNewCv,
    createNewLetter,
    openImportModal,
    openStudioTab,
    logoutUser,
    setRoute,
  } = useWemantche();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  type SidebarMenuItem = {
    id: string;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    count?: number;
    isActive: boolean;
    onSelect: () => void;
  };

  const menuItems: SidebarMenuItem[] = [
    {
      id: 'overview',
      label: "Vue d'ensemble",
      icon: LayoutDashboard,
      isActive: dashboardTab === 'overview',
      onSelect: () => {
        setDashboardTab('overview');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'studio-editor',
      label: 'Studio CV A4',
      icon: FileEdit,
      isActive:
        dashboardTab === 'studio' &&
        studioSubTab !== 'ats' &&
        studioSubTab !== 'interview',
      onSelect: () => {
        openStudioTab('editor');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'letter',
      label: 'Lettre de motivation',
      icon: Mail,
      count: coverLetters.length,
      isActive: dashboardTab === 'letter',
      onSelect: () => {
        setDashboardTab('letter');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'studio-ats',
      label: 'Analyseur ATS IA',
      icon: Target,
      isActive: dashboardTab === 'studio' && studioSubTab === 'ats',
      onSelect: () => {
        openStudioTab('ats');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'studio-interview',
      label: 'Entretien IA',
      icon: MessageSquare,
      isActive: dashboardTab === 'studio' && studioSubTab === 'interview',
      onSelect: () => {
        openStudioTab('interview');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'documents',
      label: 'Mes CV',
      icon: FolderOpen,
      count: cvList.length,
      isActive: dashboardTab === 'documents',
      onSelect: () => {
        setDashboardTab('documents');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'applications',
      label: 'Candidatures',
      icon: Briefcase,
      count: applications.length,
      isActive: dashboardTab === 'applications',
      onSelect: () => {
        setDashboardTab('applications');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'credits',
      label: 'Crédits IA',
      icon: Coins,
      count: creditsBalance,
      isActive: dashboardTab === 'credits',
      onSelect: () => {
        setDashboardTab('credits');
        setMobileMenuOpen(false);
      },
    },
  ];

  const getActiveMeta = (): { title: string; subtitle: string } => {
    if (dashboardTab === 'studio') {
      if (studioSubTab === 'ats') {
        return {
          title: 'Analyseur ATS IA',
          subtitle:
            "Comparez votre CV à une offre d'emploi réelle, repérez les mots-clés manquants et optimisez votre score.",
        };
      }
      if (studioSubTab === 'interview') {
        return {
          title: 'Préparation Entretien IA',
          subtitle:
            'Générez 5 questions ciblées sur votre profil CV et préparez des réponses convaincantes.',
        };
      }
      return {
        title: 'Studio CV A4',
        subtitle:
          'Personnalisez votre CV parmi 20 modèles A4 gratuits et 13 rubriques modulables prêtes à imprimer.',
      };
    }

    const map: Record<Exclude<DashboardTab, 'studio'>, { title: string; subtitle: string }> = {
      overview: {
        title: 'Tableau de bord',
        subtitle:
          'Pilotez vos CV A4, vos lettres de motivation, vos analyses ATS et vos candidatures.',
      },
      letter: {
        title: 'Lettre de motivation A4',
        subtitle:
          'Rédigez une lettre assortie à votre CV, choisissez parmi 4 mises en page et exportez en PDF A4.',
      },
      documents: {
        title: 'Mes CV & Lettres',
        subtitle:
          'Importez un PDF/Word, gérez vos CV et lettres de motivation et exportez en A4 fidèle.',
      },
      applications: {
        title: 'Suivi candidatures',
        subtitle:
          'Suivez chaque offre envoyée, associez le bon CV et préparez vos entretiens.',
      },
      credits: {
        title: 'Crédits & Services IA',
        subtitle:
          'Consultez votre solde (1 crédit = 10 FCFA) pour les outils d’assistance IA.',
      },
      settings: {
        title: 'Paramètres du compte',
        subtitle:
          'Gérez votre profil, vos préférences et la sauvegarde complète de votre espace.',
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

  const handleSelectTab = (tab: DashboardTab) => {
    setDashboardTab(tab);
    setMobileMenuOpen(false);
  };

  const handleNavigateRoute = (target: 'home' | 'templates' | 'login') => {
    setMobileMenuOpen(false);
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F4F8FC] text-[#0B1F33]">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex w-64 shrink-0 flex-col justify-between bg-[#EAF2F8]/80 border-r border-[#DCE7F0] py-5 px-4 sticky top-0 h-screen overflow-y-auto">
        <div className="space-y-5">
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => handleNavigateRoute('home')}
            className="w-full flex items-center gap-3 px-2 py-1 text-left rounded-xl hover:bg-white/60 transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0057B8] to-[#00B8D9] p-0.5 flex items-center justify-center shrink-0 shadow-xs">
              <img
                src="/images/wemantche-logo.jpg"
                alt="Wemantche CV Go"
                className="w-full h-full rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <span className="font-display text-[17px] font-extrabold tracking-tight text-[#0B1F33] block leading-none">
                Wemantche
              </span>
              <span className="text-[10px] font-semibold text-[#0057B8] tracking-wide">
                CV Go · Espace Pro
              </span>
            </div>
          </button>

          {/* Services & Menu Group */}
          <div className="space-y-1.5">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5B7083]">
              Services &amp; Espace
            </div>
            <nav aria-label="Navigation du tableau de bord" className="space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onSelect}
                    className={`relative w-full flex items-center justify-between gap-2.5 pl-4 pr-3 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                      item.isActive
                        ? 'font-bold text-[#0B1F33] bg-white shadow-[0_2px_10px_rgba(0,87,184,0.08)]'
                        : 'font-medium text-[#5B7083] hover:text-[#0B1F33] hover:bg-white/60'
                    }`}
                  >
                    {item.isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#0057B8]"
                      />
                    )}
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Icon
                        size={16}
                        className={
                          item.isActive ? 'text-[#0057B8] shrink-0' : 'text-[#5B7083] shrink-0'
                        }
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span
                        className={`font-mono text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                          item.isActive
                            ? 'bg-[#0057B8] text-white'
                            : 'bg-white text-[#0B1F33] border border-[#DCE7F0]'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* General Group */}
          <div className="space-y-1.5 pt-1">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5B7083]">
              Général
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => handleSelectTab('settings')}
                className={`relative w-full flex items-center gap-2.5 pl-4 pr-3 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                  dashboardTab === 'settings'
                    ? 'font-bold text-[#0B1F33] bg-white shadow-[0_2px_10px_rgba(0,87,184,0.08)]'
                    : 'font-medium text-[#5B7083] hover:text-[#0B1F33] hover:bg-white/60'
                }`}
              >
                {dashboardTab === 'settings' && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#0057B8]"
                  />
                )}
                <Settings
                  size={16}
                  className={
                    dashboardTab === 'settings'
                      ? 'text-[#0057B8] shrink-0'
                      : 'text-[#5B7083] shrink-0'
                  }
                />
                <span>Paramètres</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigateRoute('templates')}
                className="w-full flex items-center gap-2.5 pl-4 pr-3 py-2.5 rounded-xl text-xs font-medium text-[#5B7083] hover:text-[#0B1F33] hover:bg-white/60 transition-colors cursor-pointer"
              >
                <LayoutTemplate size={16} className="text-[#5B7083] shrink-0" />
                <span>Modèles A4 (20)</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigateRoute('home')}
                className="w-full flex items-center gap-2.5 pl-4 pr-3 py-2.5 rounded-xl text-xs font-medium text-[#5B7083] hover:text-[#0B1F33] hover:bg-white/60 transition-colors cursor-pointer"
              >
                <Home size={16} className="text-[#5B7083] shrink-0" />
                <span>Accueil</span>
              </button>

              <button
                type="button"
                onClick={logoutUser}
                className="w-full flex items-center gap-2.5 pl-4 pr-3 py-2.5 rounded-xl text-xs font-medium text-[#5B7083] hover:text-red-700 hover:bg-red-50/70 transition-colors cursor-pointer"
              >
                <LogOut size={16} className="text-[#5B7083] shrink-0" />
                <span>Déconnexion</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Wemantche Blue Feature Card */}
        <div className="pt-4">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#063B73] via-[#0057B8] to-[#0077E6] p-4 text-white shadow-md shadow-[#0057B8]/15">
            <svg
              viewBox="0 0 240 160"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
              preserveAspectRatio="none"
            >
              <path
                d="M-10 130C40 90 110 150 180 80C215 45 235 15 250 10"
                fill="none"
                stroke="#00B8D9"
                strokeWidth="1.5"
                opacity="0.45"
              />
              <path
                d="M-20 150C55 110 120 165 195 100C225 72 240 48 255 38"
                fill="none"
                stroke="#93C5FD"
                strokeWidth="1.2"
                opacity="0.3"
              />
            </svg>

            <div className="relative z-10 space-y-2.5">
              <span className="w-7 h-7 rounded-full bg-white text-[#0057B8] flex items-center justify-center shadow-xs">
                <Sparkles size={14} />
              </span>
              <div>
                <div className="text-sm font-bold leading-snug text-white">
                  Import IA PDF / Word
                </div>
                <p className="text-[11px] text-white/85 leading-relaxed mt-0.5">
                  Extraction fidèle et remplissage automatique de vos 13 rubriques.
                </p>
              </div>
              <button
                type="button"
                onClick={openImportModal}
                className="w-full py-2 px-3 rounded-full bg-white hover:bg-[#EAF2F8] text-[#063B73] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                Importer un CV
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar & Collapsible Drawer */}
      <div className="no-print lg:hidden bg-white text-[#0B1F33] px-4 py-3 sticky top-0 z-40 border-b border-[#DCE7F0]">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleNavigateRoute('home')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <img
              src="/images/wemantche-logo.jpg"
              alt="Wemantche"
              className="w-8 h-8 rounded-full object-cover border border-[#DCE7F0]"
              referrerPolicy="no-referrer"
            />
            <div>
              <div className="text-sm font-extrabold text-[#0B1F33] leading-tight">
                Wemantche
              </div>
              <div className="text-[11px] text-[#0057B8] font-semibold">
                {activeMeta.title}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            className="w-9 h-9 rounded-xl bg-[#F4F8FC] hover:bg-[#EAF2F8] flex items-center justify-center cursor-pointer"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Menu mobile du tableau de bord"
            className="mt-3 pt-3 border-t border-[#DCE7F0] grid grid-cols-2 gap-1.5"
          >
            {menuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onSelect}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    item.isActive
                      ? 'bg-[#0057B8] text-white'
                      : 'text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <Icon size={14} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span className="font-mono text-[11px] tabular-nums">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleSelectTab('settings')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                dashboardTab === 'settings'
                  ? 'bg-[#0057B8] text-white'
                  : 'text-[#0B1F33] bg-[#F4F8FC]'
              }`}
            >
              <Settings size={14} />
              <span>Paramètres</span>
            </button>
            <button
              type="button"
              onClick={logoutUser}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-red-700 bg-red-50/70 cursor-pointer"
            >
              <LogOut size={14} />
              <span>Déconnexion</span>
            </button>
          </nav>
        )}
      </div>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Search & Profile Bar */}
        <header className="no-print px-4 sm:px-7 pt-4 pb-3 flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE7F0] bg-white/75 backdrop-blur-sm">
          {/* Search Pill */}
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5B7083] pointer-events-none"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un CV ou une candidature…"
              aria-label="Rechercher dans le tableau de bord"
              className="w-full pl-9 pr-14 py-2 text-xs sm:text-[13px] bg-[#F4F8FC] border border-[#DCE7F0] rounded-full text-[#0B1F33] placeholder:text-[#5B7083] focus:bg-white focus:outline-none focus:border-[#0057B8]"
            />
            <button
              type="button"
              onClick={() => {
                if (searchQuery) {
                  setSearchQuery('');
                } else {
                  searchInputRef.current?.focus();
                }
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full bg-white border border-[#DCE7F0] text-[10px] font-mono font-semibold text-[#5B7083] cursor-pointer"
            >
              {searchQuery ? '✕' : '⌘K'}
            </button>
          </div>

          {/* Right Service Quick Shortcuts + User Account Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigateRoute('templates')}
              title="Catalogue des 20 modèles A4"
              aria-label="Catalogue des 20 modèles A4"
              className="w-9 h-9 rounded-full bg-white border border-[#DCE7F0] hover:border-[#0057B8]/50 text-[#5B7083] hover:text-[#0057B8] flex items-center justify-center cursor-pointer transition-colors"
            >
              <LayoutTemplate size={15} />
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('letter')}
              title="Lettre de motivation A4"
              aria-label="Lettre de motivation A4"
              className="w-9 h-9 rounded-full bg-white border border-[#DCE7F0] hover:border-[#0057B8]/50 text-[#5B7083] hover:text-[#0057B8] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Mail size={15} />
            </button>

            <button
              type="button"
              onClick={() => openStudioTab('ats')}
              title="Analyseur ATS IA"
              aria-label="Analyseur ATS IA"
              className="w-9 h-9 rounded-full bg-white border border-[#DCE7F0] hover:border-[#0057B8]/50 text-[#5B7083] hover:text-[#0057B8] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Target size={15} />
            </button>

            <button
              type="button"
              onClick={() => openStudioTab('interview')}
              title="Préparation Entretien IA"
              aria-label="Préparation Entretien IA"
              className="w-9 h-9 rounded-full bg-white border border-[#DCE7F0] hover:border-[#0057B8]/50 text-[#5B7083] hover:text-[#0057B8] flex items-center justify-center cursor-pointer transition-colors"
            >
              <MessageSquare size={15} />
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('settings')}
              className="flex items-center gap-2.5 pl-1 pr-3 py-1 rounded-full bg-white border border-[#DCE7F0] hover:border-[#0057B8]/50 transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0057B8] to-[#063B73] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {userInitials || <User size={14} />}
              </span>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-bold text-[#0B1F33] max-w-[130px] truncate">
                  {user?.fullName}
                </div>
                <div className="text-[10px] text-[#5B7083] max-w-[140px] truncate">
                  {user?.email}
                </div>
              </div>
            </button>
          </div>
        </header>

        {/* Sub-Header Title & Primary Service Actions */}
        <div className="no-print px-4 sm:px-7 pt-5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <h1 className="text-2xl sm:text-[28px] font-bold text-[#0B1F33] tracking-tight truncate">
              {activeMeta.title}
            </h1>
            <p className="text-xs sm:text-[13px] text-[#5B7083]">
              {activeMeta.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {dashboardTab === 'letter' ? (
              <button
                type="button"
                onClick={() => createNewLetter({ cvId: activeCv.id })}
                className="px-4 py-2.5 bg-gradient-to-r from-[#0057B8] to-[#063B73] hover:from-[#063B73] hover:to-[#0057B8] text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors shadow-xs"
              >
                <Plus size={14} />
                <span>Nouvelle lettre</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => createNewCv(activeCv.templateId)}
                className="px-4 py-2.5 bg-gradient-to-r from-[#0057B8] to-[#063B73] hover:from-[#063B73] hover:to-[#0057B8] text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors shadow-xs"
              >
                <Plus size={14} />
                <span>Nouveau CV</span>
              </button>
            )}

            <button
              type="button"
              onClick={openImportModal}
              className="px-4 py-2.5 bg-white hover:bg-[#EAF2F8] text-[#0B1F33] border border-[#DCE7F0] text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <FileUp size={14} className="text-[#0057B8]" />
              <span>Importer PDF / Word</span>
            </button>
          </div>
        </div>

        {/* Active Dashboard View */}
        <div className="flex-1 px-4 sm:px-7 pb-8">
          {dashboardTab === 'overview' && (
            <DashboardOverviewTab searchQuery={searchQuery} />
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
          {dashboardTab === 'documents' && (
            <DashboardDocumentsTab searchQuery={searchQuery} />
          )}
          {dashboardTab === 'applications' && (
            <DashboardApplicationsTab searchQuery={searchQuery} />
          )}
          {dashboardTab === 'credits' && <DashboardCreditsTab />}
          {dashboardTab === 'settings' && <DashboardSettingsTab />}
        </div>
      </div>
    </div>
  );
}
