import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  CalendarCheck,
  Coins,
  CreditCard,
  Download,
  FileText,
  Globe,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import type { AdminOverviewPayload, AdminUserRow } from '../../types/wemantche';
import { AdminUsersPanel } from './admin/AdminUsersPanel';
import { AdminPricingPanel } from './admin/AdminPricingPanel';
import { AdminAiPricingPanel } from './admin/AdminAiPricingPanel';
import { AdminSubscriptionsPanel } from './admin/AdminSubscriptionsPanel';
import { AdminAnalyticsPanel } from './admin/AdminAnalyticsPanel';
import { GrantCreditsModal } from './admin/GrantCreditsModal';
import {
  AdminAuditPanel,
  AdminMessagesPanel,
  AdminOnlineCvsPanel,
  AdminPaymentsPanel,
} from './admin/AdminContentPanels';

type AdminSection =
  | 'overview'
  | 'analytics'
  | 'users'
  | 'subscriptions'
  | 'pricing'
  | 'ai-pricing'
  | 'online-cvs'
  | 'payments'
  | 'messages'
  | 'audit';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-1';

const DARK_FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]/60 focus-visible:ring-offset-1 focus-visible:ring-offset-[#0F172A]';

const SECTION_META: Record<AdminSection, { label: string; subtitle: string }> = {
  overview: {
    label: 'Vue d’ensemble',
    subtitle: 'Indicateurs clés, activité de la plateforme et dernières opérations.',
  },
  analytics: {
    label: 'Analytique & Prédictions',
    subtitle: 'Pays de visite, trafic, clics et CTR par modèle CV, entonnoir, heatmap, anomalies et prévisions.',
  },
  users: {
    label: 'Utilisateurs',
    subtitle: 'Création, modération, crédits, rôles et réinitialisation de mots de passe.',
  },
  subscriptions: {
    label: 'Abonnements',
    subtitle: 'Gérez les Pass 30j / 90j (IA & CV en ligne) et les abonnements actifs des utilisateurs.',
  },
  pricing: {
    label: 'Tarifs CV',
    subtitle: 'Définissez un prix fixe par modèle de CV ou un tarif unique pour tout le catalogue.',
  },
  'ai-pricing': {
    label: 'Crédits IA',
    subtitle: 'Barème de référence des fonctionnalités IA (incluses dans les Pass Sprint 30j & Pass Recherche 90j).',
  },
  'online-cvs': {
    label: 'CV en ligne',
    subtitle: 'Modération des pages publiques, contact recruteur et téléchargements PDF.',
  },
  payments: {
    label: 'Paiements FedaPay',
    subtitle: 'Suivi du grand livre des transactions et statuts de règlement.',
  },
  messages: {
    label: 'Messages recruteurs',
    subtitle: 'Supervision des messages reçus via les CV en ligne publiés.',
  },
  audit: {
    label: 'Journal & Exports',
    subtitle: 'État des intégrations, consommation IA, journal d’audit et exports sécurisés.',
  },
};

function fmtShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

export function AdminDashboardTab() {
  const {
    user,
    getAdminOverview,
    exportAdminSnapshot,
    setDashboardTab,
    logoutUser,
    notify,
  } = useWemantche();

  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [error, setError] = useState('');
  const [grantModalOpen, setGrantModalOpen] = useState(false);
  const [grantTargetUser, setGrantTargetUser] = useState<AdminUserRow | null>(null);
  const [usersRefreshKey, setUsersRefreshKey] = useState(0);

  const loadOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAdminOverview();
      setOverview(data);
      setLastUpdatedAt(new Date());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger la console administrateur.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'administrateur') {
      void loadOverview();
    }
  }, [user?.role]);

  const handleQuickExport = async () => {
    setExporting(true);
    try {
      const snapshot = await exportAdminSnapshot();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wemantche-admin-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Instantané JSON téléchargé sans mot de passe ni clé secrète.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export impossible.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const navGroups: Array<{
    title: string;
    items: Array<{
      id: AdminSection;
      label: string;
      icon: React.ComponentType<{ size?: number; className?: string }>;
      count?: number;
    }>;
  }> = [
    {
      title: 'Pilotage',
      items: [
        { id: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
        { id: 'analytics', label: 'Analytique & Prédictions', icon: BarChart3 },
        { id: 'users', label: 'Utilisateurs', icon: Users, count: overview?.stats.totalUsers },
      ],
    },
    {
      title: 'Contenu & Flux',
      items: [
        {
          id: 'subscriptions',
          label: 'Abonnements',
          icon: CalendarCheck,
        },
        {
          id: 'pricing',
          label: 'Tarifs CV',
          icon: Tag,
        },
        {
          id: 'ai-pricing',
          label: 'Crédits IA',
          icon: Sparkles,
        },
        {
          id: 'online-cvs',
          label: 'CV en ligne',
          icon: Globe,
          count: overview?.stats.totalOnlineCvs,
        },
        {
          id: 'payments',
          label: 'Paiements',
          icon: CreditCard,
          count: overview?.stats.totalPaymentsApproved,
        },
        {
          id: 'messages',
          label: 'Messages',
          icon: Mail,
          count: overview?.stats.unreadMessages,
        },
      ],
    },
    {
      title: 'Sécurité',
      items: [{ id: 'audit', label: 'Journal & Exports', icon: ScrollText }],
    },
  ];

  const stats = overview?.stats;
  const maxSeriesVal = useMemo(() => {
    const vals = overview?.activityByDay.flatMap((d) => [d.users, d.cvs]) || [1];
    return Math.max(1, ...vals);
  }, [overview]);

  const adminInitials = user?.fullName
    ? user.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('')
    : 'AD';

  if (user?.role !== 'administrateur') {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E2E8F0] rounded-xl max-w-md w-full p-8 text-center space-y-3">
          <ShieldCheck size={28} className="mx-auto text-[#B91C1C]" />
          <h1 className="font-display text-lg font-bold text-[#0F172A]">
            Accès réservé aux administrateurs
          </h1>
          <p className="text-xs text-[#64748B] leading-relaxed">
            Votre compte ne dispose pas des privilèges requis pour ouvrir cette console.
          </p>
          <button
            type="button"
            onClick={() => setDashboardTab('overview')}
            className={`mt-2 h-9 px-4 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
          >
            Retourner à mon espace
          </button>
        </div>
      </div>
    );
  }

  const renderSidebarBody = (onNavigate?: () => void) => (
    <div className="flex flex-col justify-between h-full">
      <div className="space-y-6">
        {/* Console Brand */}
        <div className="px-4 pt-5 pb-4 border-b border-[#1E293B] flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setSection('overview');
              onNavigate?.();
            }}
            className={`flex items-center gap-2.5 text-left rounded-lg cursor-pointer ${DARK_FOCUS_RING}`}
          >
            <div className="w-8 h-8 rounded-lg bg-[#1D4ED8] flex items-center justify-center shrink-0">
              <ShieldCheck size={17} className="text-white" />
            </div>
            <div className="min-w-0">
              <span className="block font-display text-[15px] font-bold tracking-tight text-white leading-none">
                Wemantche
              </span>
              <span className="block text-[11px] font-medium text-[#94A3B8] mt-1 leading-none">
                Administration
              </span>
            </div>
          </button>

          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              aria-label="Fermer le menu"
              className={`lg:hidden w-8 h-8 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#1E293B] flex items-center justify-center cursor-pointer ${DARK_FOCUS_RING}`}
            >
              <X size={17} />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav aria-label="Sections de la console administrateur" className="px-3 space-y-5">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-2.5 pb-1 text-[11px] font-medium text-[#64748B]">
                {group.title}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      setSection(item.id);
                      onNavigate?.();
                    }}
                    className={`w-full h-9 px-2.5 rounded-lg flex items-center justify-between text-[13px] transition-colors cursor-pointer whitespace-nowrap ${DARK_FOCUS_RING} ${
                      active
                        ? 'bg-[#1E293B] text-white font-semibold'
                        : 'text-[#94A3B8] hover:text-white hover:bg-[#1E293B]/60 font-medium'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Icon
                        size={15}
                        className={active ? 'text-[#60A5FA] shrink-0' : 'text-[#64748B] shrink-0'}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.count !== undefined && item.count > 0 && (
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? 'text-[#93C5FD]' : 'text-[#64748B]'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="p-3 border-t border-[#1E293B] space-y-2">
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            setDashboardTab('overview');
          }}
          className={`w-full h-9 px-2.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#E2E8F0] text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${DARK_FOCUS_RING}`}
        >
          <ArrowLeft size={14} className="text-[#94A3B8] shrink-0" />
          <span className="truncate">Espace utilisateur</span>
        </button>

        <div className="flex items-center justify-between gap-2 px-2 py-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-md bg-[#1D4ED8]/25 text-[#93C5FD] text-[11px] font-bold flex items-center justify-center shrink-0">
              {adminInitials}
            </span>
            <div className="min-w-0 leading-tight">
              <div className="text-xs font-semibold text-white truncate">{user.fullName}</div>
              <div className="text-[11px] text-[#64748B] truncate">{user.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={logoutUser}
            title="Déconnexion"
            aria-label="Se déconnecter"
            className={`w-7 h-7 rounded-md text-[#94A3B8] hover:text-[#FCA5A5] hover:bg-[#1E293B] flex items-center justify-center shrink-0 cursor-pointer ${DARK_FOCUS_RING}`}
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </div>
  );

  const activeInfo = SECTION_META[section];

  return (
    <div className="min-h-screen flex bg-[#F1F5F9] text-[#0F172A]">
      {/* Fixed Dark Obsidian Sidebar (Desktop) */}
      <aside
        aria-label="Navigation administration"
        className="hidden lg:block w-[248px] shrink-0 bg-[#0F172A] border-r border-[#1E293B] sticky top-0 h-screen overflow-y-auto"
      >
        {renderSidebarBody()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 bg-[#020617]/60"
              aria-hidden="true"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Menu administration"
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[264px] max-w-[85vw] bg-[#0F172A] border-r border-[#1E293B] h-full overflow-y-auto"
            >
              {renderSidebarBody(() => setMobileNavOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Enterprise Breadcrumb Header */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Ouvrir le menu d’administration"
              className={`lg:hidden w-9 h-9 -ml-1.5 rounded-lg text-[#0F172A] hover:bg-[#F1F5F9] flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
            >
              <Menu size={18} />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] font-medium hidden sm:inline whitespace-nowrap">
                Administration
              </span>
              <span className="text-[#CBD5E1] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-display font-semibold text-[#0F172A] truncate">
                {activeInfo.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setGrantTargetUser(null);
                setGrantModalOpen(true);
              }}
              className={`h-8 px-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${FOCUS_RING}`}
            >
              <Coins size={13} />
              <span>Créditer un compte</span>
            </button>

            <button
              type="button"
              onClick={() => void loadOverview()}
              aria-label="Actualiser les données"
              className={`h-8 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${FOCUS_RING}`}
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleQuickExport()}
              className={`h-8 px-3 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap ${FOCUS_RING}`}
            >
              <Download size={13} />
              <span className="hidden sm:inline">Export JSON</span>
            </button>
          </div>
        </header>

        {/* Workspace Canvas */}
        <main className="flex-1 px-4 sm:px-6 py-6 max-w-[1400px] w-full mx-auto space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-1">
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
                {activeInfo.label}
              </h1>
              <p className="text-[13px] text-[#64748B] mt-0.5">{activeInfo.subtitle}</p>
            </div>
            {lastUpdatedAt && section === 'overview' && (
              <div className="text-xs font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                Mis à jour :{' '}
                {lastUpdatedAt.toLocaleTimeString('fr-FR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </div>
            )}
          </div>

          {section === 'overview' && (
            <div className="space-y-5">
              {error ? (
                <div className="bg-white border border-[#FECACA] rounded-xl p-5 text-xs text-[#B91C1C]">
                  {error}
                </div>
              ) : loading && !overview ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-[116px] bg-white border border-[#E2E8F0] rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                stats &&
                overview && (
                  <>
                    {/* Quick Link to Full Analytics & Predictions */}
                    <div className="bg-[#0F172A] text-white rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-sm font-bold flex items-center gap-2">
                          <BarChart3 size={16} className="text-[#60A5FA]" />
                          <span>Analytique avancée, pays, CTR des modèles & prédictions</span>
                        </div>
                        <p className="text-xs text-[#94A3B8]">
                          Explorez plus de 25 indicateurs en direct : trafic par pays, classement CTR des 27 modèles, heatmap, entonnoir et prévisions +14j/+30j.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('analytics')}
                        className="h-9 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <span>Ouvrir l’analytique</span>
                        <ArrowUpRight size={14} />
                      </button>
                    </div>

                    {/* 4-Column Flat Enterprise KPI Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                      <button
                        type="button"
                        onClick={() => setSection('users')}
                        className={`bg-white border border-[#E2E8F0] hover:border-[#1D4ED8]/50 rounded-xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${FOCUS_RING}`}
                      >
                        <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
                          <span>Utilisateurs inscrits</span>
                          <ArrowUpRight size={14} className="text-[#94A3B8]" />
                        </div>
                        <div className="font-mono text-3xl font-bold tabular-nums text-[#0F172A] leading-none">
                          {stats.totalUsers}
                        </div>
                        <div className="text-xs text-[#64748B] tabular-nums">
                          {stats.adminUsers} {stats.adminUsers > 1 ? 'admins' : 'admin'} · {stats.suspendedUsers} {stats.suspendedUsers > 1 ? 'suspendus' : 'suspendu'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSection('payments')}
                        className={`bg-white border border-[#E2E8F0] hover:border-[#1D4ED8]/50 rounded-xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${FOCUS_RING}`}
                      >
                        <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
                          <span>Revenus FedaPay</span>
                          <CreditCard size={14} className="text-[#94A3B8]" />
                        </div>
                        <div className="font-mono text-3xl font-bold tabular-nums text-[#0F172A] leading-none">
                          {stats.totalRevenueXof.toLocaleString('fr-FR')}
                          <span className="text-sm font-medium text-[#64748B] ml-1.5">FCFA</span>
                        </div>
                        <div className="text-xs text-[#64748B] tabular-nums">
                          {stats.totalPaymentsApproved} validés · {stats.totalPaymentsPending} en attente
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSection('online-cvs')}
                        className={`bg-white border border-[#E2E8F0] hover:border-[#1D4ED8]/50 rounded-xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${FOCUS_RING}`}
                      >
                        <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
                          <span>CV en ligne</span>
                          <Globe size={14} className="text-[#94A3B8]" />
                        </div>
                        <div className="font-mono text-3xl font-bold tabular-nums text-[#0F172A] leading-none">
                          {stats.totalOnlineCvs}
                        </div>
                        <div className="text-xs text-[#64748B] tabular-nums">
                          {stats.publicOnlineCvs} publics · {stats.totalOnlineViews} vues
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSection('messages')}
                        className={`bg-white border border-[#E2E8F0] hover:border-[#1D4ED8]/50 rounded-xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${FOCUS_RING}`}
                      >
                        <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
                          <span>Messages recruteurs</span>
                          <Mail size={14} className="text-[#94A3B8]" />
                        </div>
                        <div className="font-mono text-3xl font-bold tabular-nums text-[#0F172A] leading-none">
                          {stats.totalMessages}
                        </div>
                        <div className="text-xs text-[#64748B] tabular-nums">
                          {stats.unreadMessages} non lus · {stats.totalAiActions} actions IA
                        </div>
                      </button>
                    </div>

                    {/* Asymmetric 8/4 Dual-Series Chart + Inventory Ledger */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                      <section className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between gap-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
                              Activité des 7 derniers jours
                            </h2>
                            <p className="text-xs text-[#64748B] mt-0.5">
                              Volume quotidien de nouveaux comptes et CV générés.
                            </p>
                          </div>
                          <div className="flex items-center gap-4 text-xs text-[#475569]">
                            <span className="inline-flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-xs bg-[#0F172A]" aria-hidden="true" />
                              Inscrits
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-xs bg-[#1D4ED8]" aria-hidden="true" />
                              CV créés
                            </span>
                          </div>
                        </div>

                        <div className="relative h-[196px] pt-4 flex flex-col justify-end">
                          {/* Hairline horizontal gridlines */}
                          <div className="absolute inset-x-0 top-4 bottom-7 flex flex-col justify-between pointer-events-none">
                            {[0, 1, 2, 3].map((line) => (
                              <div key={line} className="w-full border-t border-[#F1F5F9]" />
                            ))}
                          </div>

                          <div className="relative grid grid-cols-7 gap-3 items-end h-[148px]">
                            {overview.activityByDay.map((d) => {
                              const usersPct =
                                d.users === 0 ? 0 : Math.max(6, Math.round((d.users / maxSeriesVal) * 100));
                              const cvsPct =
                                d.cvs === 0 ? 0 : Math.max(6, Math.round((d.cvs / maxSeriesVal) * 100));
                              const dateLabel = new Date(`${d.date}T00:00:00Z`).toLocaleDateString('fr-FR', {
                                day: '2-digit',
                                month: 'short',
                                timeZone: 'UTC',
                              });
                              return (
                                <div
                                  key={d.date}
                                  title={`${dateLabel} : ${d.users} ${d.users > 1 ? 'inscrits' : 'inscrit'} · ${d.cvs} CV`}
                                  className="h-full flex items-end justify-center gap-1.5 border-b border-[#E2E8F0]"
                                >
                                  <div
                                    className="w-3 sm:w-4 bg-[#0F172A] rounded-t-xs transition-all"
                                    style={{ height: `${usersPct}%` }}
                                  />
                                  <div
                                    className="w-3 sm:w-4 bg-[#1D4ED8] rounded-t-xs transition-all"
                                    style={{ height: `${cvsPct}%` }}
                                  />
                                </div>
                              );
                            })}
                          </div>

                          <div className="grid grid-cols-7 gap-3 pt-2 text-center">
                            {overview.activityByDay.map((d) => {
                              const dateLabel = new Date(`${d.date}T00:00:00Z`).toLocaleDateString('fr-FR', {
                                day: '2-digit',
                                month: 'short',
                                timeZone: 'UTC',
                              });
                              return (
                                <span
                                  key={d.date}
                                  className="font-mono text-[11px] text-[#64748B] tabular-nums"
                                >
                                  {dateLabel}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      </section>

                      <section className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between gap-4">
                        <div>
                          <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
                            Inventaire plateforme
                          </h2>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            Ressources totales enregistrées.
                          </p>
                        </div>

                        <dl className="divide-y divide-[#F1F5F9] text-sm">
                          {[
                            { label: 'CV A4 créés', value: stats.totalCvs },
                            { label: 'Lettres de motivation', value: stats.totalCoverLetters },
                            { label: 'Candidatures suivies', value: stats.totalApplications },
                            { label: 'Crédits en circulation', value: stats.totalCreditsInCirculation },
                            { label: 'Actions IA cumulées', value: stats.totalAiActions },
                          ].map((row) => (
                            <div
                              key={row.label}
                              className="py-2.5 flex items-center justify-between gap-2"
                            >
                              <dt className="text-xs text-[#475569]">{row.label}</dt>
                              <dd className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                                {row.value.toLocaleString('fr-FR')}
                              </dd>
                            </div>
                          ))}
                        </dl>

                        <button
                          type="button"
                          onClick={() => setSection('audit')}
                          className={`h-9 w-full rounded-lg border border-[#CBD5E1] hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                        >
                          <FileText size={13} className="text-[#1D4ED8]" />
                          <span>Ouvrir le journal & exports</span>
                        </button>
                      </section>
                    </div>

                    {/* Recent Users & Recent Audit Split */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
                        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                          <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
                            Derniers comptes inscrits
                          </h2>
                          <button
                            type="button"
                            onClick={() => setSection('users')}
                            className={`text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer ${FOCUS_RING}`}
                          >
                            Gérer tout
                          </button>
                        </div>

                        {overview.recentUsers.length === 0 ? (
                          <div className="p-8 text-center text-xs text-[#64748B]">
                            Aucun utilisateur enregistré.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                                <tr>
                                  <th className="py-2.5 px-5 font-medium">Compte</th>
                                  <th className="py-2.5 px-3 font-medium">Rôle</th>
                                  <th className="py-2.5 px-3 font-medium text-right">Crédits</th>
                                  <th className="py-2.5 px-5 font-medium text-right">Date</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#F1F5F9]">
                                {overview.recentUsers.slice(0, 6).map((u) => (
                                  <tr key={u.id} className="hover:bg-[#F8FAFC]">
                                    <td className="py-2.5 px-5 max-w-[220px]">
                                      <div className="font-semibold text-[#0F172A] truncate">
                                        {u.fullName}
                                      </div>
                                      <div className="text-[11px] text-[#64748B] truncate">
                                        {u.email}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-[#475569] whitespace-nowrap">
                                      {u.role === 'administrateur' ? 'Admin' : 'Utilisateur'}
                                    </td>
                                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setGrantTargetUser(u);
                                          setGrantModalOpen(true);
                                        }}
                                        title={`Créditer ${u.fullName}`}
                                        className={`font-mono font-semibold text-[#1D4ED8] hover:underline tabular-nums cursor-pointer ${FOCUS_RING}`}
                                      >
                                        {u.creditsBalance} cr
                                      </button>
                                    </td>
                                    <td className="py-2.5 px-5 text-right font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                                      {fmtShortDate(u.createdAt)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </section>

                      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
                        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                          <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
                            Journal d’audit récent
                          </h2>
                          <button
                            type="button"
                            onClick={() => setSection('audit')}
                            className={`text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer ${FOCUS_RING}`}
                          >
                            Tout voir
                          </button>
                        </div>

                        {overview.recentAuditLogs.length === 0 ? (
                          <div className="p-8 text-center text-xs text-[#64748B]">
                            Aucune action administrateur enregistrée pour le moment.
                          </div>
                        ) : (
                          <div className="divide-y divide-[#F1F5F9]">
                            {overview.recentAuditLogs.slice(0, 6).map((log) => (
                              <div
                                key={log.id}
                                className="px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-[#F8FAFC]"
                              >
                                <div className="min-w-0">
                                  <div className="font-mono font-semibold text-[#0F172A] truncate">
                                    {log.action}
                                  </div>
                                  <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                                    {log.adminName} · {log.targetType}
                                  </div>
                                </div>
                                <span className="font-mono text-[11px] text-[#64748B] tabular-nums whitespace-nowrap shrink-0">
                                  {fmtShortDate(log.createdAt)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    </div>
                  </>
                )
              )}
            </div>
          )}

          {section === 'analytics' && <AdminAnalyticsPanel />}
          {section === 'users' && (
            <AdminUsersPanel refreshKey={usersRefreshKey} onChanged={() => void loadOverview()} />
          )}
          {section === 'subscriptions' && <AdminSubscriptionsPanel />}
          {section === 'pricing' && <AdminPricingPanel />}
          {section === 'ai-pricing' && <AdminAiPricingPanel />}
          {section === 'online-cvs' && <AdminOnlineCvsPanel onChanged={() => void loadOverview()} />}
          {section === 'payments' && <AdminPaymentsPanel />}
          {section === 'messages' && <AdminMessagesPanel onChanged={() => void loadOverview()} />}
          {section === 'audit' && <AdminAuditPanel />}
        </main>
      </div>

      {grantModalOpen && (
        <GrantCreditsModal
          targetUser={grantTargetUser}
          onClose={() => {
            setGrantModalOpen(false);
            setGrantTargetUser(null);
          }}
          onSuccess={() => {
            setGrantModalOpen(false);
            setGrantTargetUser(null);
            setUsersRefreshKey((k) => k + 1);
            void loadOverview();
          }}
        />
      )}
    </div>
  );
}
