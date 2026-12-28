import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Briefcase,
  Coins,
  Crown,
  FileEdit,
  FileText,
  FileUp,
  FolderOpen,
  Globe,
  Home,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  LayoutTemplate,
  Lock,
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
  Users,
  X,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { DashboardTab } from '../../types/wemantche';
import { DashboardOverviewTab } from '../dashboard/DashboardOverviewTab';
import { DashboardDocumentsTab } from '../dashboard/DashboardDocumentsTab';
import { DashboardApplicationsTab } from '../dashboard/DashboardApplicationsTab';
import { DashboardOnlineCVTab } from '../dashboard/DashboardOnlineCVTab';
import { DashboardOnlineCvStatsTab } from '../dashboard/DashboardOnlineCvStatsTab';
import { DashboardOnlineCvMessagesTab } from '../dashboard/DashboardOnlineCvMessagesTab';
import { DashboardCreditsTab } from '../dashboard/DashboardCreditsTab';
import { DashboardSettingsTab } from '../dashboard/DashboardSettingsTab';
import { SilentErrorBoundary, lazyWithRetry } from '../SilentErrorBoundary';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { LETTER_LAYOUT_CONFIGS } from '../../data/letterheads';
import { summarizeActiveSubscriptions } from '../../utils/subscriptions';
import { PurchaseGateTarget, canAccessGateTarget } from '../../utils/accessGates';
import { getEffectiveTemplatePriceCredits } from '../../utils/templatePricing';
import { StudioDocumentsHub } from '../studio/StudioDocumentsHub';
import { CreateCvTemplateModal } from '../modals/CreateCvTemplateModal';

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
  isActiveBadge?: boolean;
  locked?: boolean;
  isActive: boolean;
  onSelect: () => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/35 focus-visible:ring-offset-1';

export function DashboardView() {
  const {
    dashboardTab,
    setDashboardTab,
    studioSubTab,
    cvEditorOpen,
    setCvEditorOpen,
    letterEditorOpen,
    setLetterEditorOpen,
    user,
    creditsBalance,
    cvList,
    coverLetters,
    applications,
    selectCv,
    selectLetter,
    createNewCv,
    openCreateCvPicker,
    isCreateCvPickerOpen,
    closeCreateCvPicker,
    openImportModal,
    openStudioTab,
    templatePrices,
    hasAnyPaidAccess,
    hasActiveAiSubscription,
    hasActiveOnlineCvSubscription,
    openPurchaseGate,
    userSubscriptions,
    subscriptionPlans,
    subscriptionEntitlements,
    logoutUser,
    setRoute,
  } = useWemantche();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeSearchIndex, setActiveSearchIndex] = useState<number>(-1);
  const [highlightedApplicationId, setHighlightedApplicationId] = useState<string | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = user?.role === 'administrateur';

  const minUnitTemplateCredits = useMemo(() => {
    const prices = CV_TEMPLATES.map((t) => getEffectiveTemplatePriceCredits(t.id, templatePrices));
    return prices.length > 0 ? Math.min(...prices) : 100;
  }, [templatePrices]);

  const accessFlags = useMemo(
    () => ({
      isAdmin,
      hasActiveAiSubscription,
      hasActiveOnlineCvSubscription,
      hasAnyPaidAccess,
    }),
    [isAdmin, hasActiveAiSubscription, hasActiveOnlineCvSubscription, hasAnyPaidAccess]
  );

  const canOnlineCv = canAccessGateTarget('online-cv', accessFlags);
  const canAiStudio = canAccessGateTarget('ai-studio', accessFlags);
  const canAts = canAccessGateTarget('ats', accessFlags);
  const canInterview = canAccessGateTarget('interview', accessFlags);
  const canCvStudio = canAccessGateTarget('cv', accessFlags);
  const canLetterStudio = canAccessGateTarget('letter', accessFlags);

  const activeSubSummary = useMemo(
    () => summarizeActiveSubscriptions(userSubscriptions, subscriptionPlans),
    [userSubscriptions, subscriptionPlans]
  );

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

  const workspaceItems: SidebarNavItem[] = [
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
      meta: subscriptionEntitlements.hasOnlineCv ? 'Actif' : undefined,
      isActiveBadge: subscriptionEntitlements.hasOnlineCv,
      locked: !canOnlineCv,
      isActive: dashboardTab === 'online-cv',
      onSelect: () => {
        if (!canOnlineCv) {
          openPurchaseGate('online-cv');
          closeMobile();
          return;
        }
        setDashboardTab('online-cv');
        closeMobile();
      },
    },
    {
      id: 'online-cv-stats',
      label: 'Statistiques CV',
      icon: BarChart3,
      locked: !canOnlineCv,
      isActive: dashboardTab === 'online-cv-stats',
      onSelect: () => {
        if (!canOnlineCv) {
          openPurchaseGate('online-cv');
          closeMobile();
          return;
        }
        setDashboardTab('online-cv-stats');
        closeMobile();
      },
    },
    {
      id: 'online-cv-messages',
      label: 'Messages reçus',
      icon: Inbox,
      locked: !canOnlineCv,
      isActive: dashboardTab === 'online-cv-messages',
      onSelect: () => {
        if (!canOnlineCv) {
          openPurchaseGate('online-cv');
          closeMobile();
          return;
        }
        setDashboardTab('online-cv-messages');
        closeMobile();
      },
    },
  ];

  const studioItems: SidebarNavItem[] = [
    {
      id: 'ai-studio',
      label: 'Studio AI',
      icon: Sparkles,
      locked: !canAiStudio,
      isActive: dashboardTab === 'ai-studio',
      onSelect: () => {
        if (!canAiStudio) {
          openPurchaseGate('ai-studio');
          closeMobile();
          return;
        }
        setDashboardTab('ai-studio');
        closeMobile();
      },
    },
    {
      id: 'studio-editor',
      label: 'Studio CV A4',
      icon: FileEdit,
      locked: !canCvStudio,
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
      meta: canLetterStudio ? coverLetters.length : undefined,
      locked: !canLetterStudio,
      isActive: dashboardTab === 'letter',
      onSelect: () => {
        if (!canLetterStudio) {
          openPurchaseGate('letter');
          closeMobile();
          return;
        }
        setDashboardTab('letter');
        closeMobile();
      },
    },
    {
      id: 'ats',
      label: 'Analyseur ATS',
      icon: Target,
      locked: !canAts,
      isActive: dashboardTab === 'ats',
      onSelect: () => {
        if (!canAts) {
          openPurchaseGate('ats');
          closeMobile();
          return;
        }
        setDashboardTab('ats');
        closeMobile();
      },
    },
    {
      id: 'studio-interview',
      label: 'Entretien IA',
      icon: MessageSquare,
      locked: !canInterview,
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
      label: 'Pass & Crédits',
      icon: Coins,
      meta: activeSubSummary.hasAny ? 'Actif' : creditsBalance,
      isActiveBadge: activeSubSummary.hasAny,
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

  const externalItems: SidebarNavItem[] = [
    {
      id: 'templates',
      label: `Modèles A4 (${CV_TEMPLATES.length})`,
      icon: LayoutTemplate,
      isActive: false,
      onSelect: () => {
        closeMobile();
        setRoute('templates');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      id: 'talents',
      label: 'Annuaire Talents',
      icon: Users,
      isActive: false,
      onSelect: () => {
        closeMobile();
        setRoute('talents');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      id: 'home',
      label: 'Accueil du site',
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
        subtitle: 'Studio simple manuel ou assisté par JSON avec aperçu A4 en direct.',
      };
    }

    const map: Record<Exclude<DashboardTab, 'studio'>, { title: string; subtitle: string }> = {
      overview: {
        title: 'Tableau de bord',
        subtitle: 'Pilotez vos CV A4, lettres de motivation, candidatures et crédits.',
      },
      'ai-studio': {
        title: 'Studio AI',
        subtitle: 'Assistant complet avec les 87 outils Wemantche (CV, lettres, candidatures, ATS et CV en ligne).',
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
        subtitle: 'Vue liste rapide de tous vos fichiers (CV et lettres) — ouvrez le Studio pour l’aperçu A4.',
      },
      'online-cv': {
        title: 'CV en ligne',
        subtitle: 'Publiez un lien personnalisé partageable et suivez les visites.',
      },
      'online-cv-stats': {
        title: 'Statistiques CV',
        subtitle: 'Analysez les vues, clics, sources et appareils de vos visiteurs en temps réel.',
      },
      'online-cv-messages': {
        title: 'Messages reçus',
        subtitle: 'Consultez et répondez aux messages envoyés par les recruteurs sur vos CV en ligne.',
      },
      applications: {
        title: 'Candidatures',
        subtitle: 'Suivez chaque offre envoyée, associez un CV et préparez vos entretiens.',
      },
      credits: {
        title: 'Pass & Crédits',
        subtitle:
          'Activez vos Pass, suivez vos crédits modèles et consultez vos paiements FedaPay.',
      },
      settings: {
        title: 'Paramètres',
        subtitle: 'Profil, visibilité annuaire, sauvegarde et intégration ChatGPT.',
      },
      admin: {
        title: 'Administration',
        subtitle: 'Pilotage complet des comptes, crédits, tarifs, CV en ligne et paiements.',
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

  const quickResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchedCvs = cvList
      .filter((doc) =>
        !q
          ? true
          : `${doc.docTitle || ''} ${doc.personal?.fullName || ''} ${doc.personal?.title || ''}`
              .toLowerCase()
              .includes(q)
      )
      .slice(0, 4);
    const matchedLetters = coverLetters
      .filter((l) =>
        !q
          ? true
          : `${l.docTitle || ''} ${l.recipient?.company || ''} ${l.meta?.objectLine || ''}`
              .toLowerCase()
              .includes(q)
      )
      .slice(0, 3);
    const matchedApps = applications
      .filter((a) =>
        !q
          ? true
          : `${a.company || ''} ${a.role || ''} ${a.location || ''}`.toLowerCase().includes(q)
      )
      .slice(0, 3);
    return { matchedCvs, matchedLetters, matchedApps };
  }, [searchQuery, cvList, coverLetters, applications]);

  const hasSearchResults =
    quickResults.matchedCvs.length > 0 ||
    quickResults.matchedLetters.length > 0 ||
    quickResults.matchedApps.length > 0;

  const flatSearchItems = useMemo(
    () => [
      ...quickResults.matchedCvs.map((doc) => ({
        kind: 'cv' as const,
        id: doc.id,
        key: `cv-${doc.id}`,
      })),
      ...quickResults.matchedLetters.map((letter) => ({
        kind: 'letter' as const,
        id: letter.id,
        key: `letter-${letter.id}`,
      })),
      ...quickResults.matchedApps.map((app) => ({
        kind: 'app' as const,
        id: app.id,
        key: `app-${app.id}`,
      })),
    ],
    [quickResults]
  );

  useEffect(() => {
    setActiveSearchIndex(-1);
  }, [searchQuery, searchOpen]);

  const handleSelectQuickResult = (kind: 'cv' | 'letter' | 'app', id: string) => {
    if (kind === 'cv') {
      selectCv(id);
    } else if (kind === 'letter') {
      selectLetter(id);
    } else {
      setHighlightedApplicationId(id);
      setDashboardTab('applications');
      window.setTimeout(() => {
        setHighlightedApplicationId((curr) => (curr === id ? null : curr));
      }, 4000);
    }
    setSearchOpen(false);
    setActiveSearchIndex(-1);
  };

  const isMacShortcut = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    const platformHint = nav.userAgentData?.platform || navigator.userAgent || '';
    return /Mac|iPod|iPhone|iPad/i.test(platformHint);
  }, []);

  const renderBrandLockup = (collapsed: boolean, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      title="Wemantche — Tableau de bord"
      className={`flex items-center gap-2.5 text-left rounded-xl cursor-pointer ${FOCUS_RING}`}
    >
      <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0B56A4] via-[#1D4ED8] to-[#082A73] p-0.5 flex items-center justify-center shrink-0">
        <img
          src="/images/wemantche-logo.jpg"
          alt="Wemantche"
          width={32}
          height={32}
          className="w-full h-full rounded-[10px] object-cover"
          referrerPolicy="no-referrer"
        />
      </span>
      {!collapsed && (
        <div className="min-w-0">
          <span className="block font-display text-[17px] font-bold tracking-[-0.02em] text-[#050A38] leading-none">
            Wemantche
          </span>
          {isAdmin && (
            <span className="block text-[11px] font-medium text-[#0B56A4] mt-0.5">
              Vue administrateur
            </span>
          )}
        </div>
      )}
    </button>
  );

  const renderNavSection = (
    heading: string,
    items: SidebarNavItem[],
    collapsed: boolean
  ) => (
    <div className="space-y-0.5">
      {!collapsed && (
        <div className="px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#94A3B8]">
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
              collapsed ? 'justify-center px-0' : 'justify-between px-3'
            } h-9.5 rounded-xl text-[13px] transition-colors cursor-pointer whitespace-nowrap ${FOCUS_RING} ${
              item.isActive
                ? 'bg-[#E7F0FF] text-[#0B56A4] font-semibold'
                : 'text-[#475569] hover:text-[#050A38] hover:bg-[#F4F8FF] font-medium'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <Icon
                size={16}
                className={
                  item.isActive
                    ? 'text-[#0B56A4] shrink-0'
                    : item.locked
                      ? 'text-[#94A3B8] shrink-0'
                      : 'text-[#64748B] shrink-0'
                }
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </span>
            {!collapsed && (item.meta !== undefined || item.locked) && (
              <span className="inline-flex items-center shrink-0 ml-2">
                {item.locked ? (
                  <Lock
                    size={12.5}
                    aria-label="Pass requis"
                    className="text-[#94A3B8] shrink-0"
                  />
                ) : item.meta !== undefined ? (
                  <span
                    className={`text-[11px] tabular-nums shrink-0 ${
                      item.isActiveBadge && item.meta === 'Actif'
                        ? 'font-semibold text-[#0B56A4]'
                        : item.isActive
                          ? 'font-mono text-[#0B56A4] font-semibold'
                          : 'font-mono text-[#64748B]'
                    }`}
                  >
                    {item.meta}
                  </span>
                ) : null}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const renderActiveSubscriptionCard = (collapsed: boolean) => {
    if (!activeSubSummary.hasAny || !activeSubSummary.primary) return null;
    const primary = activeSubSummary.primary;
    const extraCount = activeSubSummary.totalCount - 1;
    const tooltip = `${primary.name}${extraCount > 0 ? ` (+${extraCount})` : ''} — valide jusqu'au ${primary.expiryDateLabel} (${primary.remainingDays} j restant${primary.remainingDays > 1 ? 's' : ''})`;

    if (collapsed) {
      return (
        <button
          type="button"
          onClick={() => {
            setDashboardTab('credits');
            closeMobile();
          }}
          title={tooltip}
          aria-label={tooltip}
          className={`w-full h-10 rounded-xl bg-[#050A38] hover:bg-[#0B56A4] text-white flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          <Crown size={15} />
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => {
          setDashboardTab('credits');
          closeMobile();
        }}
        className={`w-full text-left rounded-xl border border-[#DCE9FD] bg-[#F4F8FF] hover:bg-[#E7F0FF] p-3 transition-colors cursor-pointer space-y-1 ${FOCUS_RING}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#0B56A4]">
            Pass actif
          </span>
          <Crown size={13} className="text-[#0B56A4] shrink-0" />
        </div>
        <div className="text-[12.5px] font-bold text-[#050A38] leading-tight truncate">
          {primary.name}
          {extraCount > 0 ? ` +${extraCount}` : ''}
        </div>
        <div className="text-[11px] font-medium text-[#64748B] tabular-nums">
          {primary.remainingDays} j restant{primary.remainingDays > 1 ? 's' : ''} · {primary.expiryDateLabel}
        </div>
      </button>
    );
  };

  // Dedicated full-viewport Admin Console
  if (dashboardTab === 'admin' && isAdmin) {
    return (
      <SilentErrorBoundary>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#0F172A] flex items-center justify-center">
              <div className="w-7 h-7 rounded-full border-2 border-[#334155] border-t-[#60A5FA] animate-spin" />
            </div>
          }
        >
          <AdminDashboardTab />
        </Suspense>
      </SilentErrorBoundary>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F4F8FF] text-[#050A38] p-0 lg:p-3 lg:gap-3">
      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Navigation principale de l'espace"
        className={`no-print hidden lg:flex shrink-0 flex-col justify-between bg-white border border-[#E1EAF8] rounded-2xl sticky top-3 h-[calc(100vh-24px)] overflow-y-auto transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px] px-2.5 py-4' : 'w-[252px] px-3.5 py-4'
        }`}
      >
        <div className="space-y-5">
          <div
            className={`flex items-center ${
              sidebarCollapsed ? 'flex-col gap-3' : 'justify-between px-1'
            }`}
          >
            {renderBrandLockup(sidebarCollapsed, () => setDashboardTab('overview'))}

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? 'Déplier le menu' : 'Réduire le menu'}
              aria-label={sidebarCollapsed ? 'Déplier le menu' : 'Réduire le menu'}
              aria-expanded={!sidebarCollapsed}
              className={`w-8 h-8 rounded-lg text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF] flex items-center justify-center cursor-pointer transition-colors shrink-0 ${FOCUS_RING}`}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          </div>

          <nav aria-label="Sections du tableau de bord" className="space-y-4">
            {renderNavSection('Espace', workspaceItems, sidebarCollapsed)}
            <div className="border-t border-[#E1EAF8] pt-3.5">
              {renderNavSection('Studios & IA', studioItems, sidebarCollapsed)}
            </div>
            <div className="border-t border-[#E1EAF8] pt-3.5">
              {renderNavSection('Compte', accountItems, sidebarCollapsed)}
            </div>
          </nav>
        </div>

        <div className="pt-3.5 mt-4 border-t border-[#E1EAF8] space-y-2.5">
          {renderActiveSubscriptionCard(sidebarCollapsed)}
          <div className="space-y-0.5">
            {externalItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onSelect}
                  title={sidebarCollapsed ? item.label : undefined}
                  aria-label={sidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
                  } h-8.5 rounded-lg text-[12.5px] font-medium text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF] cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING}`}
                >
                  <Icon size={15} className="shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
          <div className="border-t border-[#E1EAF8] pt-2">
            <button
              type="button"
              onClick={logoutUser}
              title={sidebarCollapsed ? 'Déconnexion' : undefined}
              aria-label={sidebarCollapsed ? 'Déconnexion' : undefined}
              className={`w-full flex items-center ${
                sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
              } h-9 rounded-xl text-[13px] font-medium text-[#475569] hover:text-red-700 hover:bg-red-50 cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING}`}
            >
              <LogOut size={15} className="shrink-0" />
              {!sidebarCollapsed && <span>Déconnexion</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="no-print lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={closeMobile}
              className="fixed inset-0 bg-[#050A38]/40 backdrop-blur-[1px]"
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
              className="relative z-10 w-[280px] max-w-[86vw] bg-white h-full border-r border-[#E1EAF8] flex flex-col justify-between p-4 overflow-y-auto"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between px-1">
                  {renderBrandLockup(false, () => {
                    setDashboardTab('overview');
                    closeMobile();
                  })}
                  <button
                    type="button"
                    onClick={closeMobile}
                    aria-label="Fermer le menu"
                    className={`w-10 h-10 rounded-xl text-[#475569] hover:bg-[#F4F8FF] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                  >
                    <X size={18} />
                  </button>
                </div>

                <nav className="space-y-4">
                  {renderNavSection('Espace', workspaceItems, false)}
                  <div className="border-t border-[#E1EAF8] pt-3.5">
                    {renderNavSection('Studios & IA', studioItems, false)}
                  </div>
                  <div className="border-t border-[#E1EAF8] pt-3.5">
                    {renderNavSection('Compte', accountItems, false)}
                  </div>
                </nav>
              </div>

              <div className="pt-3.5 mt-4 border-t border-[#E1EAF8] space-y-2.5">
                {renderActiveSubscriptionCard(false)}
                <div className="space-y-0.5">
                  {externalItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.onSelect}
                        className={`w-full h-9 px-3 rounded-lg text-[12.5px] font-medium text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF] flex items-center gap-2.5 cursor-pointer ${FOCUS_RING}`}
                      >
                        <Icon size={15} className="shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="border-t border-[#E1EAF8] pt-2">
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
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col gap-3">
        {/* Mobile-only navigation trigger (desktop top bar removed) */}
        <header className="no-print lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E1EAF8] px-4 h-12 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Ouvrir le menu de navigation"
            className={`w-9 h-9 -ml-1.5 rounded-xl text-[#050A38] hover:bg-[#F4F8FF] flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
          >
            <Menu size={19} />
          </button>
          <span className="text-sm font-semibold text-[#050A38] truncate">
            {activeMeta.title}
          </span>
        </header>

        {/* Main Workspace Surface */}
        <div
          className={`flex-1 min-w-0 ${
            isEmbeddedStudio
              ? 'bg-white lg:rounded-2xl lg:border lg:border-[#E1EAF8] overflow-hidden'
              : 'w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-2 py-4 lg:py-3 space-y-5'
          }`}
        >
          {isEmbeddedStudio ? (
            <h1 className="sr-only">{activeMeta.title}</h1>
          ) : (
            <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-0.5 pb-1">
              <div className="space-y-1 min-w-0">
                <h1 className="font-display text-2xl sm:text-[26px] font-bold text-[#050A38] tracking-[-0.02em] leading-tight">
                  {activeMeta.title}
                </h1>
                <p className="text-[13.5px] text-[#64748B]">{activeMeta.subtitle}</p>
              </div>

              {(dashboardTab === 'overview' || dashboardTab === 'documents' || dashboardTab === 'ats') && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={openImportModal}
                    className={`h-10 px-4 rounded-xl border border-[#E1EAF8] bg-white hover:bg-[#E7F0FF] text-[#050A38] text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <FileUp size={14} className="text-[#0B56A4]" />
                    <span>Importer un CV</span>
                  </button>

                  <button
                    type="button"
                    onClick={openCreateCvPicker}
                    className={`h-10 px-4 rounded-xl bg-[#050A38] hover:bg-[#0B56A4] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <Plus size={15} />
                    <span>Nouveau CV</span>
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
              {dashboardTab === 'ai-studio' &&
                (!canAiStudio ? (
                  <LockedTabFallback
                    target="ai-studio"
                    title="Pass requis pour le Studio AI"
                    description="Activez le Pass Sprint 30j ou le Pass Recherche 90j pour générer, importer et améliorer vos CV avec l’IA."
                    onOpenGate={openPurchaseGate}
                    onGoCredits={() => setDashboardTab('credits')}
                  />
                ) : (
                  <SilentErrorBoundary>
                    <Suspense
                      fallback={
                        <div className="min-h-[calc(100vh-112px)] bg-white flex items-center justify-center">
                          <div className="w-7 h-7 rounded-full border-2 border-[#E1EAF8] border-t-[#0B56A4] animate-spin" />
                        </div>
                      }
                    >
                      <StudioAIView />
                    </Suspense>
                  </SilentErrorBoundary>
                ))}
              {dashboardTab === 'studio' &&
                ((studioSubTab === 'interview' ? !canInterview : !canCvStudio) ? (
                  <LockedTabFallback
                    target={studioSubTab === 'interview' ? 'interview' : 'cv'}
                    title={
                      studioSubTab === 'interview'
                        ? 'Pass requis pour Entretien IA'
                        : 'Activez un accès pour créer votre premier CV'
                    }
                    description={
                      studioSubTab === 'interview'
                        ? 'Activez le Pass Sprint 30j ou le Pass Recherche 90j pour préparer vos entretiens avec l’IA.'
                        : `Achetez un modèle de CV (dès ${minUnitTemplateCredits} crédit${minUnitTemplateCredits > 1 ? 's' : ''}, avec 1 modèle de lettre au choix inclus) ou activez un Pass 30j / 90j.`
                    }
                    onOpenGate={openPurchaseGate}
                    onGoCredits={() => setDashboardTab('credits')}
                    onGoTemplates={
                      studioSubTab === 'interview'
                        ? undefined
                        : () => {
                            setRoute('templates');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }
                    }
                  />
                ) : (
                  <SilentErrorBoundary>
                    <Suspense
                      fallback={
                        <div className="min-h-[60vh] flex items-center justify-center">
                          <div className="w-7 h-7 rounded-full border-2 border-[#E1EAF8] border-t-[#0B56A4] animate-spin" />
                        </div>
                      }
                    >
                      {studioSubTab !== 'interview' && !cvEditorOpen ? (
                        <StudioDocumentsHub
                          mode="cv"
                          onOpenEditor={() => setCvEditorOpen(true)}
                        />
                      ) : (
                        <CVStudioView
                          embedded
                          onBackToHub={
                            studioSubTab === 'interview'
                              ? undefined
                              : () => setCvEditorOpen(false)
                          }
                        />
                      )}
                    </Suspense>
                  </SilentErrorBoundary>
                ))}
              {dashboardTab === 'letter' &&
                (!canLetterStudio ? (
                  <LockedTabFallback
                    target="letter"
                    title="Pass requis pour le Studio Lettre"
                    description={`Achetez un modèle de CV (dès ${minUnitTemplateCredits} crédit${minUnitTemplateCredits > 1 ? 's' : ''}, avec 1 en-tête inclus) ou activez un Pass 30j / 90j pour débloquer les ${LETTER_LAYOUT_CONFIGS.length} en-têtes.`}
                    onOpenGate={openPurchaseGate}
                    onGoCredits={() => setDashboardTab('credits')}
                    onGoTemplates={() => {
                      setRoute('templates');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                ) : (
                  <SilentErrorBoundary>
                    <Suspense
                      fallback={
                        <div className="min-h-[60vh] flex items-center justify-center">
                          <div className="w-7 h-7 rounded-full border-2 border-[#E1EAF8] border-t-[#0B56A4] animate-spin" />
                        </div>
                      }
                    >
                      {!letterEditorOpen ? (
                        <StudioDocumentsHub
                          mode="letter"
                          onOpenEditor={() => setLetterEditorOpen(true)}
                        />
                      ) : (
                        <CoverLetterView
                          embedded
                          onBackToHub={() => setLetterEditorOpen(false)}
                        />
                      )}
                    </Suspense>
                  </SilentErrorBoundary>
                ))}
              {dashboardTab === 'ats' &&
                (!canAts ? (
                  <LockedTabFallback
                    target="ats"
                    title="Pass requis pour l’Analyseur ATS"
                    description="Activez le Pass Sprint 30j ou le Pass Recherche 90j pour analyser votre CV et votre lettre face à une offre d’emploi."
                    onOpenGate={openPurchaseGate}
                    onGoCredits={() => setDashboardTab('credits')}
                  />
                ) : (
                  <SilentErrorBoundary>
                    <Suspense
                      fallback={
                        <div className="min-h-[60vh] flex items-center justify-center">
                          <div className="w-7 h-7 rounded-full border-2 border-[#E1EAF8] border-t-[#0B56A4] animate-spin" />
                        </div>
                      }
                    >
                      <ATSAnalyzerView />
                    </Suspense>
                  </SilentErrorBoundary>
                ))}
              {dashboardTab === 'documents' && (
                <DashboardDocumentsTab
                  searchQuery={searchQuery}
                  onClearGlobalSearch={() => setSearchQuery('')}
                />
              )}
              {dashboardTab === 'online-cv' &&
                (!canOnlineCv ? (
                  <LockedTabFallback
                    target="online-cv"
                    title="Pass requis pour le CV en ligne"
                    description="Activez Portfolio 30j ou Pass Recherche 90j pour publier votre CV en ligne, copier votre lien et recevoir des contacts recruteurs."
                    onOpenGate={openPurchaseGate}
                    onGoCredits={() => setDashboardTab('credits')}
                  />
                ) : (
                  <DashboardOnlineCVTab />
                ))}
              {dashboardTab === 'online-cv-stats' &&
                (!canOnlineCv ? (
                  <LockedTabFallback
                    target="online-cv"
                    title="Pass requis pour les Statistiques"
                    description="Activez Portfolio 30j ou Pass Recherche 90j pour accéder aux statistiques détaillées de vos CV en ligne."
                    onOpenGate={openPurchaseGate}
                    onGoCredits={() => setDashboardTab('credits')}
                  />
                ) : (
                  <DashboardOnlineCvStatsTab />
                ))}
              {dashboardTab === 'online-cv-messages' &&
                (!canOnlineCv ? (
                  <LockedTabFallback
                    target="online-cv"
                    title="Pass requis pour les Messages"
                    description="Activez Portfolio 30j ou Pass Recherche 90j pour consulter et répondre aux messages reçus sur vos CV en ligne."
                    onOpenGate={openPurchaseGate}
                    onGoCredits={() => setDashboardTab('credits')}
                  />
                ) : (
                  <DashboardOnlineCvMessagesTab />
                ))}
              {dashboardTab === 'applications' && (
                <DashboardApplicationsTab
                  searchQuery={searchQuery}
                  onClearGlobalSearch={() => setSearchQuery('')}
                  highlightedApplicationId={highlightedApplicationId}
                />
              )}
              {dashboardTab === 'credits' && <DashboardCreditsTab />}
              {dashboardTab === 'settings' && <DashboardSettingsTab />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <CreateCvTemplateModal
        open={isCreateCvPickerOpen}
        onClose={closeCreateCvPicker}
        onSelectTemplate={(templateId, opts) => {
          closeCreateCvPicker();
          createNewCv(templateId, opts);
        }}
      />
    </div>
  );
}

interface LockedTabFallbackProps {
  target: PurchaseGateTarget;
  title: string;
  description: string;
  onOpenGate: (target: PurchaseGateTarget) => void;
  onGoCredits: () => void;
  onGoTemplates?: () => void;
}

function LockedTabFallback({
  target,
  title,
  description,
  onOpenGate,
  onGoCredits,
  onGoTemplates,
}: LockedTabFallbackProps) {
  return (
    <div className="min-h-[55vh] flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-2xl border border-[#E1EAF8] bg-white p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center mx-auto">
          <Lock size={22} />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-xl font-bold text-[#050A38]">{title}</h2>
          <p className="text-xs sm:text-[13px] text-[#64748B] leading-relaxed">
            {description}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
          {onGoTemplates ? (
            <button
              type="button"
              onClick={onGoTemplates}
              className={`h-10 px-4 rounded-xl bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] text-[#050A38] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <LayoutGrid size={14} className="text-[#0B56A4]" />
              <span>Choisir un modèle</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenGate(target)}
              className={`h-10 px-4 rounded-xl bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] text-[#050A38] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Sparkles size={14} className="text-[#0B56A4]" />
              <span>Voir les formules adaptées</span>
            </button>
          )}
          <button
            type="button"
            onClick={onGoCredits}
            className={`h-10 px-4 rounded-xl bg-[#050A38] hover:bg-[#0B56A4] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <Crown size={14} />
            <span>Voir les Pass</span>
          </button>
        </div>
        <p className="text-[11.5px] text-[#64748B]">
          Astuce : l’aperçu gratuit des {CV_TEMPLATES.length} modèles reste accessible à tout moment dans « Modèles A4 ».
        </p>
      </div>
    </div>
  );
}

