import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  CreditCard,
  Globe,
  Mail,
  RefreshCw,
  Shield,
  Users,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import type { AdminOverviewPayload } from '../../types/wemantche';
import { AdminUsersPanel } from './admin/AdminUsersPanel';
import {
  AdminAuditPanel,
  AdminMessagesPanel,
  AdminOnlineCvsPanel,
  AdminPaymentsPanel,
} from './admin/AdminContentPanels';

type AdminSection = 'overview' | 'users' | 'online-cvs' | 'payments' | 'messages' | 'audit';

const HATCH_PATTERN_BG =
  'repeating-linear-gradient(-45deg, #D5DFDA 0px, #D5DFDA 2px, transparent 2px, transparent 7px)';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#175C3B]/35 focus-visible:ring-offset-1';

export function AdminDashboardTab() {
  const { user, getAdminOverview } = useWemantche();
  const [section, setSection] = useState<AdminSection>('overview');
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAdminOverview();
      setOverview(data);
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

  if (user?.role !== 'administrateur') {
    return (
      <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-10 text-center space-y-2">
        <Shield size={28} className="mx-auto text-[#B42318]" />
        <h2 className="font-display text-lg font-bold text-[#11221A]">
          Accès réservé aux administrateurs
        </h2>
        <p className="text-xs text-[#6E7E75]">
          Votre compte ne dispose pas des droits requis pour accéder à cette console.
        </p>
      </div>
    );
  }

  const tabs: Array<{ id: AdminSection; label: string; badge?: number }> = [
    { id: 'overview', label: 'Vue d’ensemble' },
    { id: 'users', label: 'Utilisateurs', badge: overview?.stats.totalUsers },
    { id: 'online-cvs', label: 'CV en ligne', badge: overview?.stats.totalOnlineCvs },
    { id: 'payments', label: 'Paiements', badge: overview?.stats.totalPaymentsApproved },
    { id: 'messages', label: 'Messages', badge: overview?.stats.unreadMessages },
    { id: 'audit', label: 'Journal & Export' },
  ];

  const stats = overview?.stats;
  const maxBar = Math.max(
    1,
    ...(overview?.activityByDay.map((d) => Math.max(d.users, d.cvs)) || [1])
  );

  return (
    <div className="space-y-4">
      {/* Admin Sub-Navigation Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Sections d'administration"
          className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-[#E6ECE8] rounded-full"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={section === tab.id}
              onClick={() => setSection(tab.id)}
              className={`h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING} ${
                section === tab.id
                  ? 'bg-[#145335] text-white'
                  : 'text-[#52655B] hover:bg-[#F4F6F5] hover:text-[#11221A]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                    section === tab.id
                      ? 'bg-white/20 text-white'
                      : 'bg-[#EEF5F1] text-[#145335]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          className={`h-9 px-3.5 rounded-full border border-[#DCE5DF] bg-white hover:bg-[#EEF5F1] text-xs font-semibold text-[#11221A] inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Actualiser</span>
        </button>
      </div>

      {/* Overview Section */}
      {section === 'overview' && (
        <div className="space-y-4">
          {error ? (
            <div className="bg-white border border-red-200 rounded-[22px] p-6 text-xs text-red-700">
              {error}
            </div>
          ) : loading && !overview ? (
            <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-12 flex justify-center">
              <div className="w-7 h-7 rounded-full border-2 border-[#DCE5DF] border-t-[#145335] animate-spin" />
            </div>
          ) : (
            stats &&
            overview && (
              <>
                {/* 4 Admin KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                  <button
                    type="button"
                    onClick={() => setSection('users')}
                    className={`rounded-[22px] p-5 text-left text-white cursor-pointer flex flex-col justify-between gap-4 bg-gradient-to-br from-[#0F3F28] via-[#175C3B] to-[#278556] transition-transform hover:-translate-y-0.5 ${FOCUS_RING}`}
                  >
                    <div className="flex items-start justify-between">
                      <span className="text-[14px] font-medium text-white/90">Utilisateurs</span>
                      <span className="w-8 h-8 rounded-full bg-white text-[#11221A] flex items-center justify-center">
                        <ArrowUpRight size={15} />
                      </span>
                    </div>
                    <div className="font-display text-4xl font-bold tabular-nums leading-none">
                      {stats.totalUsers}
                    </div>
                    <div className="text-[11px] text-white/85 tabular-nums">
                      {stats.adminUsers} admin · {stats.suspendedUsers} suspendu(s)
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('payments')}
                    className={`bg-white border border-[#E6ECE8] hover:border-[#175C3B]/40 rounded-[22px] p-5 text-left cursor-pointer flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 ${FOCUS_RING}`}
                  >
                    <div className="flex items-start justify-between">
                      <span className="text-[14px] font-medium text-[#2A3B32]">Revenus FedaPay</span>
                      <span className="w-8 h-8 rounded-full border border-[#DCE5DF] flex items-center justify-center">
                        <CreditCard size={14} className="text-[#145335]" />
                      </span>
                    </div>
                    <div className="font-display text-3xl sm:text-4xl font-bold tabular-nums text-[#11221A] leading-none">
                      {stats.totalRevenueXof.toLocaleString('fr-FR')}
                      <span className="text-base font-medium text-[#6E7E75] ml-1">F</span>
                    </div>
                    <div className="text-[11px] text-[#5C6E64] tabular-nums">
                      {stats.totalPaymentsApproved} validés · {stats.totalPaymentsPending} en attente
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('online-cvs')}
                    className={`bg-white border border-[#E6ECE8] hover:border-[#175C3B]/40 rounded-[22px] p-5 text-left cursor-pointer flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 ${FOCUS_RING}`}
                  >
                    <div className="flex items-start justify-between">
                      <span className="text-[14px] font-medium text-[#2A3B32]">CV en ligne</span>
                      <span className="w-8 h-8 rounded-full border border-[#DCE5DF] flex items-center justify-center">
                        <Globe size={14} className="text-[#145335]" />
                      </span>
                    </div>
                    <div className="font-display text-4xl font-bold tabular-nums text-[#11221A] leading-none">
                      {stats.totalOnlineCvs}
                    </div>
                    <div className="text-[11px] text-[#5C6E64] tabular-nums">
                      {stats.publicOnlineCvs} publics · {stats.totalOnlineViews} vues totales
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('messages')}
                    className={`bg-white border border-[#E6ECE8] hover:border-[#175C3B]/40 rounded-[22px] p-5 text-left cursor-pointer flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 ${FOCUS_RING}`}
                  >
                    <div className="flex items-start justify-between">
                      <span className="text-[14px] font-medium text-[#2A3B32]">Messages & IA</span>
                      <span className="w-8 h-8 rounded-full border border-[#DCE5DF] flex items-center justify-center">
                        <Mail size={14} className="text-[#145335]" />
                      </span>
                    </div>
                    <div className="font-display text-4xl font-bold tabular-nums text-[#11221A] leading-none">
                      {stats.totalMessages}
                    </div>
                    <div className="text-[11px] text-[#5C6E64] tabular-nums">
                      {stats.unreadMessages} non lus · {stats.totalAiActions} actions IA
                    </div>
                  </button>
                </div>

                {/* Activity Bar Chart + Quick Totals */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                  <section className="lg:col-span-7 bg-white border border-[#E6ECE8] rounded-[22px] p-5 flex flex-col justify-between gap-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[15px] font-semibold text-[#11221A]">
                        Activité des 7 derniers jours (CV créés & inscrits)
                      </h3>
                      <Activity size={16} className="text-[#145335]" />
                    </div>
                    <div className="grid grid-cols-7 gap-2.5 items-end h-[168px]">
                      {overview.activityByDay.map((d) => {
                        const value = d.cvs + d.users;
                        const hPct = value === 0 ? 22 : Math.max(28, Math.round((value / maxBar) * 100));
                        const dayLabel = d.date.slice(5);
                        return (
                          <div key={d.date} className="flex flex-col items-center gap-2 h-full justify-end">
                            <div
                              title={`${d.date} : ${d.users} inscrit(s), ${d.cvs} CV`}
                              className={`w-full max-w-[42px] rounded-full transition-all ${
                                value === 0 ? 'border border-[#DDE5E0]' : 'bg-[#175C3B]'
                              }`}
                              style={{
                                height: `${hPct}%`,
                                backgroundImage: value === 0 ? HATCH_PATTERN_BG : undefined,
                              }}
                            />
                            <span className="text-[10.5px] font-mono text-[#7C8B83]">
                              {dayLabel}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <section className="lg:col-span-5 bg-[#0A261A] text-white rounded-[22px] p-5 flex flex-col justify-between gap-4">
                    <h3 className="text-[15px] font-semibold">Synthèse plateforme</h3>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-2xl bg-white/10 p-3">
                        <div className="text-white/70">Total CV A4</div>
                        <div className="font-display text-2xl font-bold tabular-nums mt-0.5">
                          {stats.totalCvs}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-white/10 p-3">
                        <div className="text-white/70">Lettres</div>
                        <div className="font-display text-2xl font-bold tabular-nums mt-0.5">
                          {stats.totalCoverLetters}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-white/10 p-3">
                        <div className="text-white/70">Candidatures</div>
                        <div className="font-display text-2xl font-bold tabular-nums mt-0.5">
                          {stats.totalApplications}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-white/10 p-3">
                        <div className="text-white/70">Crédits actifs</div>
                        <div className="font-display text-2xl font-bold tabular-nums mt-0.5">
                          {stats.totalCreditsInCirculation}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('audit')}
                      className="h-10 rounded-full bg-white text-[#0E3B25] hover:bg-[#EEF5F1] text-xs font-semibold cursor-pointer"
                    >
                      Journal d’audit & Exports
                    </button>
                  </section>
                </div>

                {/* Recent Users & Recent Audit */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  <section className="bg-white border border-[#E6ECE8] rounded-[22px] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[15px] font-semibold text-[#11221A]">
                        Derniers inscrits
                      </h3>
                      <button
                        type="button"
                        onClick={() => setSection('users')}
                        className="text-xs font-semibold text-[#145335] hover:underline cursor-pointer inline-flex items-center gap-1"
                      >
                        <Users size={12} />
                        <span>Gérer</span>
                      </button>
                    </div>
                    <div className="space-y-2">
                      {overview.recentUsers.map((u) => (
                        <div
                          key={u.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F6F8F7] text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#11221A] truncate">{u.fullName}</div>
                            <div className="text-[11px] text-[#7C8B83] truncate">{u.email}</div>
                          </div>
                          <span className="font-mono text-[11px] text-[#145335] font-semibold shrink-0">
                            {u.creditsBalance} cr
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="bg-white border border-[#E6ECE8] rounded-[22px] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[15px] font-semibold text-[#11221A]">
                        Dernières actions admin
                      </h3>
                      <button
                        type="button"
                        onClick={() => setSection('audit')}
                        className="text-xs font-semibold text-[#145335] hover:underline cursor-pointer"
                      >
                        Tout voir
                      </button>
                    </div>
                    {overview.recentAuditLogs.length === 0 ? (
                      <p className="text-xs text-[#7C8B83] py-6 text-center">
                        Aucune action enregistrée pour le moment.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {overview.recentAuditLogs.slice(0, 6).map((log) => (
                          <div
                            key={log.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F6F8F7] text-xs"
                          >
                            <span className="font-mono font-semibold text-[#145335] truncate">
                              {log.action}
                            </span>
                            <span className="text-[11px] text-[#6E7E75] truncate">
                              {log.adminName}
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

      {section === 'users' && <AdminUsersPanel onChanged={() => void loadOverview()} />}
      {section === 'online-cvs' && <AdminOnlineCvsPanel onChanged={() => void loadOverview()} />}
      {section === 'payments' && <AdminPaymentsPanel />}
      {section === 'messages' && <AdminMessagesPanel onChanged={() => void loadOverview()} />}
      {section === 'audit' && <AdminAuditPanel />}
    </div>
  );
}
