import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Coins,
  FileEdit,
  FileUp,
  FolderOpen,
  Home,
  LayoutDashboard,
  LayoutTemplate,
  LogIn,
  LogOut,
  Menu,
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

const CVStudioView = lazy(() =>
  import('./CVStudioView').then((m) => ({ default: m.CVStudioView }))
);
import { DashboardDocumentsTab } from '../dashboard/DashboardDocumentsTab';
import { DashboardApplicationsTab } from '../dashboard/DashboardApplicationsTab';
import { DashboardCreditsTab } from '../dashboard/DashboardCreditsTab';
import { DashboardSettingsTab } from '../dashboard/DashboardSettingsTab';

export function DashboardView() {
  const {
    dashboardTab,
    setDashboardTab,
    user,
    creditsBalance,
    cvList,
    applications,
    activeCv,
    createNewCv,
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

  const menuTabs: {
    id: DashboardTab;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    count?: number;
  }[] = [
    {
      id: 'overview',
      label: "Vue d'ensemble",
      icon: LayoutDashboard,
    },
    {
      id: 'studio',
      label: 'Studio CV',
      icon: FileEdit,
    },
    {
      id: 'documents',
      label: 'Mes CV',
      icon: FolderOpen,
      count: cvList.length,
    },
    {
      id: 'applications',
      label: 'Candidatures',
      icon: Briefcase,
      count: applications.length,
    },
    {
      id: 'credits',
      label: 'Crédits IA',
      icon: Coins,
      count: creditsBalance,
    },
  ];

  const tabDescriptions: Record<DashboardTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Tableau de bord',
      subtitle: 'Planifiez, priorisez et pilotez vos CV A4 et candidatures en toute simplicité.',
    },
    studio: {
      title: 'Studio CV A4',
      subtitle: 'Personnalisez votre CV parmi 12 modèles gratuits et 13 rubriques modulables.',
    },
    documents: {
      title: 'Mes CV enregistrés',
      subtitle: 'Dupliquez, adaptez et exportez vos différentes versions de CV.',
    },
    applications: {
      title: 'Suivi candidatures',
      subtitle: 'Suivez chaque offre envoyée, vos entretiens et les retours recruteurs.',
    },
    credits: {
      title: 'Crédits & IA',
      subtitle: 'Gérez votre solde pour les imports PDF/Word, scores ATS et entretiens.',
    },
    settings: {
      title: 'Paramètres',
      subtitle: 'Profil utilisateur, sauvegarde locale et préférences de votre espace.',
    },
  };

  const activeMeta = tabDescriptions[dashboardTab];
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
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F8F7] text-[#111827]">
      {/* Desktop Left Soft Sidebar (Donezo-inspired) */}
      <aside className="no-print hidden lg:flex w-64 shrink-0 flex-col justify-between bg-[#F3F5F4] border-r border-[#E4E8E6] py-5 px-4 sticky top-0 h-screen">
        <div className="space-y-6">
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => handleNavigateRoute('home')}
            className="w-full flex items-center gap-3 px-2 py-1 text-left rounded-xl hover:bg-black/5 transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#12452F] to-[#1D7A52] p-0.5 flex items-center justify-center shrink-0 shadow-xs">
              <img
                src="/images/wemantche-logo.jpg"
                alt="Wemantche CV Go"
                className="w-full h-full rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#111827] whitespace-nowrap">
              Wemantche
            </span>
          </button>

          {/* Menu Group */}
          <div className="space-y-1.5">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8B9490]">
              Menu
            </div>
            <nav aria-label="Navigation du tableau de bord" className="space-y-1">
              {menuTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = dashboardTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectTab(tab.id)}
                    className={`relative w-full flex items-center justify-between gap-2.5 pl-4 pr-3 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                      isActive
                        ? 'font-bold text-[#111827] bg-white shadow-[0_2px_8px_rgba(17,24,39,0.04)]'
                        : 'font-medium text-[#6B7571] hover:text-[#111827] hover:bg-black/[0.03]'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#155C3D]"
                      />
                    )}
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Icon
                        size={16}
                        className={
                          isActive ? 'text-[#155C3D] shrink-0' : 'text-[#8B9490] shrink-0'
                        }
                      />
                      <span className="truncate">{tab.label}</span>
                    </span>
                    {tab.count !== undefined && (
                      <span
                        className={`font-mono text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                          isActive
                            ? 'bg-[#155C3D] text-white'
                            : 'bg-[#E5EAE7] text-[#3F4844]'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* General Group */}
          <div className="space-y-1.5 pt-2">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8B9490]">
              Général
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => handleSelectTab('settings')}
                className={`relative w-full flex items-center gap-2.5 pl-4 pr-3 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                  dashboardTab === 'settings'
                    ? 'font-bold text-[#111827] bg-white shadow-[0_2px_8px_rgba(17,24,39,0.04)]'
                    : 'font-medium text-[#6B7571] hover:text-[#111827] hover:bg-black/[0.03]'
                }`}
              >
                {dashboardTab === 'settings' && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#155C3D]"
                  />
                )}
                <Settings
                  size={16}
                  className={
                    dashboardTab === 'settings'
                      ? 'text-[#155C3D] shrink-0'
                      : 'text-[#8B9490] shrink-0'
                  }
                />
                <span>Paramètres</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigateRoute('templates')}
                className="w-full flex items-center gap-2.5 pl-4 pr-3 py-2.5 rounded-xl text-xs font-medium text-[#6B7571] hover:text-[#111827] hover:bg-black/[0.03] transition-colors cursor-pointer"
              >
                <LayoutTemplate size={16} className="text-[#8B9490] shrink-0" />
                <span>Modèles CV (12)</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigateRoute('home')}
                className="w-full flex items-center gap-2.5 pl-4 pr-3 py-2.5 rounded-xl text-xs font-medium text-[#6B7571] hover:text-[#111827] hover:bg-black/[0.03] transition-colors cursor-pointer"
              >
                <Home size={16} className="text-[#8B9490] shrink-0" />
                <span>Accueil</span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={logoutUser}
                  className="w-full flex items-center gap-2.5 pl-4 pr-3 py-2.5 rounded-xl text-xs font-medium text-[#6B7571] hover:text-red-700 hover:bg-red-50/60 transition-colors cursor-pointer"
                >
                  <LogOut size={16} className="text-[#8B9490] shrink-0" />
                  <span>Déconnexion</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNavigateRoute('login')}
                  className="w-full flex items-center gap-2.5 pl-4 pr-3 py-2.5 rounded-xl text-xs font-medium text-[#6B7571] hover:text-[#155C3D] hover:bg-black/[0.03] transition-colors cursor-pointer"
                >
                  <LogIn size={16} className="text-[#8B9490] shrink-0" />
                  <span>Se connecter</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Dark Organic Forest-Green Feature Card */}
        <div className="pt-4">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#061810] via-[#0F3925] to-[#1A6B47] p-4 text-white">
            {/* Organic Curved Waves Background */}
            <svg
              viewBox="0 0 240 160"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
              preserveAspectRatio="none"
            >
              <path
                d="M-10 130C40 90 110 150 180 80C215 45 235 15 250 10"
                fill="none"
                stroke="#34D399"
                strokeWidth="1.5"
                opacity="0.35"
              />
              <path
                d="M-20 150C55 110 120 165 195 100C225 72 240 48 255 38"
                fill="none"
                stroke="#6EE7B7"
                strokeWidth="1.2"
                opacity="0.25"
              />
              <path
                d="M10 160C80 125 145 170 215 115"
                fill="none"
                stroke="#10B981"
                strokeWidth="1.2"
                opacity="0.25"
              />
            </svg>

            <div className="relative z-10 space-y-2.5">
              <span className="w-7 h-7 rounded-full bg-white text-[#12452F] flex items-center justify-center shadow-xs">
                <Sparkles size={14} />
              </span>
              <div>
                <div className="text-sm font-bold leading-snug text-white">
                  Import IA PDF / Word
                </div>
                <p className="text-[11px] text-white/75 leading-relaxed mt-0.5">
                  Remplissez vos 13 rubriques fidèlement en quelques secondes.
                </p>
              </div>
              <button
                type="button"
                onClick={openImportModal}
                className="w-full py-2 px-3 rounded-full bg-[#1C744D] hover:bg-[#238D5E] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Importer un CV
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar & Collapsible Drawer */}
      <div className="no-print lg:hidden bg-white text-[#111827] px-4 py-3 sticky top-0 z-40 border-b border-[#E4E8E6]">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleNavigateRoute('home')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <img
              src="/images/wemantche-logo.jpg"
              alt="Wemantche"
              className="w-8 h-8 rounded-full object-cover border border-[#DCE2DF]"
              referrerPolicy="no-referrer"
            />
            <div>
              <div className="text-sm font-extrabold text-[#111827] leading-tight">
                Wemantche
              </div>
              <div className="text-[11px] text-[#155C3D] font-semibold">
                {activeMeta.title}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            className="w-9 h-9 rounded-xl bg-[#F3F5F4] hover:bg-[#E7ECEA] flex items-center justify-center cursor-pointer"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Menu mobile du tableau de bord"
            className="mt-3 pt-3 border-t border-[#E4E8E6] grid grid-cols-2 gap-1.5"
          >
            {menuTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = dashboardTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    isActive
                      ? 'bg-[#155C3D] text-white'
                      : 'text-[#3F4844] bg-[#F3F5F4] hover:bg-[#E7ECEA]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <Icon size={14} className="shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </span>
                  {tab.count !== undefined && (
                    <span className="font-mono text-[11px] tabular-nums">
                      {tab.count}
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
                  ? 'bg-[#155C3D] text-white'
                  : 'text-[#3F4844] bg-[#F3F5F4]'
              }`}
            >
              <Settings size={14} />
              <span>Paramètres</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavigateRoute('home')}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#3F4844] bg-[#F3F5F4] cursor-pointer"
            >
              <Home size={14} />
              <span>Accueil</span>
            </button>
          </nav>
        )}
      </div>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Search & Profile Bar (Donezo top bar) */}
        <header className="no-print px-4 sm:px-7 pt-4 pb-3 flex flex-wrap items-center justify-between gap-4 border-b border-[#E7EBE9] bg-[#F7F8F7]">
          {/* Search Pill */}
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7571] pointer-events-none"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un CV ou une offre…"
              aria-label="Rechercher dans le tableau de bord"
              className="w-full pl-9 pr-14 py-2 text-xs sm:text-[13px] bg-white border border-[#E4E8E6] rounded-full text-[#111827] placeholder:text-[#8B9490] focus:outline-none focus:border-[#155C3D]"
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
              className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full bg-[#F3F5F4] border border-[#E4E8E6] text-[10px] font-mono font-semibold text-[#5E6764] cursor-pointer"
            >
              {searchQuery ? '✕' : '⌘K'}
            </button>
          </div>

          {/* Right Utility Circles + User Account Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigateRoute('templates')}
              title="Catalogue des 12 modèles"
              aria-label="Catalogue des 12 modèles"
              className="w-9 h-9 rounded-full bg-white border border-[#E4E8E6] hover:border-[#155C3D]/40 text-[#4B5563] hover:text-[#155C3D] flex items-center justify-center cursor-pointer transition-colors"
            >
              <LayoutTemplate size={15} />
            </button>

            <button
              type="button"
              onClick={() => openStudioTab('ats')}
              title="Analyseur ATS IA"
              aria-label="Analyseur ATS IA"
              className="w-9 h-9 rounded-full bg-white border border-[#E4E8E6] hover:border-[#155C3D]/40 text-[#4B5563] hover:text-[#155C3D] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Target size={15} />
            </button>

            <button
              type="button"
              onClick={() =>
                user ? handleSelectTab('settings') : handleNavigateRoute('login')
              }
              className="flex items-center gap-2.5 pl-1 pr-3 py-1 rounded-full bg-white border border-[#E4E8E6] hover:border-[#155C3D]/40 transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#12452F] to-[#1D7A52] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {userInitials || <User size={14} />}
              </span>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-bold text-[#111827] max-w-[130px] truncate">
                  {user?.fullName || 'Espace local'}
                </div>
                <div className="text-[10px] text-[#6B7571] max-w-[140px] truncate">
                  {user?.email || 'Se connecter'}
                </div>
              </div>
            </button>
          </div>
        </header>

        {/* Sub-Header Title & Primary Pill Actions */}
        <div className="no-print px-4 sm:px-7 pt-5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <h1 className="text-2xl sm:text-[28px] font-bold text-[#111827] tracking-tight truncate">
              {activeMeta.title}
            </h1>
            <p className="text-xs sm:text-[13px] text-[#6B7571]">
              {activeMeta.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => createNewCv(activeCv.templateId)}
              className="px-4 py-2.5 bg-gradient-to-r from-[#11452F] to-[#1C744D] hover:from-[#0D3524] hover:to-[#155C3D] text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors shadow-xs"
            >
              <Plus size={14} />
              <span>Nouveau CV</span>
            </button>

            <button
              type="button"
              onClick={openImportModal}
              className="px-4 py-2.5 bg-white hover:bg-[#F1F4F2] text-[#111827] border border-[#DCE2DF] text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <FileUp size={14} className="text-[#155C3D]" />
              <span>Importer un CV</span>
            </button>
          </div>
        </div>

        {/* Active Dashboard View */}
        <div className="flex-1 px-4 sm:px-7 pb-8">
          {dashboardTab === 'overview' && (
            <DashboardOverviewTab searchQuery={searchQuery} />
          )}
          {dashboardTab === 'studio' && (
            <Suspense
              fallback={
                <div className="min-h-[60vh] flex items-center justify-center">
                  <div className="w-7 h-7 rounded-full border-2 border-[#DCE2DF] border-t-[#155C3D] animate-spin" />
                </div>
              }
            >
              <CVStudioView embedded />
            </Suspense>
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
