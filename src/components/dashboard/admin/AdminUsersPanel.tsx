import React, { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Coins,
  Eye,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useWemantche } from '../../../context/WemantcheContext';
import type { AdminUserDetailPayload, AdminUserRow } from '../../../types/wemantche';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-1';

function formatDateFr(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function AdminUsersPanel({ onChanged }: { onChanged?: () => void }) {
  const {
    user: currentAdmin,
    listAdminUsers,
    getAdminUserDetails,
    createAdminUser,
    updateAdminUser,
    adjustAdminUserCredits,
    deleteAdminUser,
    notify,
  } = useWemantche();

  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'utilisateur' as 'utilisateur' | 'administrateur',
    initialCredits: 50,
  });
  const [saving, setSaving] = useState(false);

  const [creditTarget, setCreditTarget] = useState<AdminUserRow | null>(null);
  const [creditAmount, setCreditAmount] = useState('100');
  const [creditLabel, setCreditLabel] = useState('Bonus administrateur');

  const [pwdTarget, setPwdTarget] = useState<AdminUserRow | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [detailData, setDetailData] = useState<AdminUserDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listAdminUsers({
        search,
        role: roleFilter,
        status: statusFilter,
      });
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [search, roleFilter, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createAdminUser({
        ...createForm,
        initialCredits: Number(createForm.initialCredits) || 0,
      });
      notify('Compte créé avec succès.', 'success');
      setCreateOpen(false);
      setCreateForm({
        fullName: '',
        email: '',
        password: '',
        role: 'utilisateur',
        initialCredits: 50,
      });
      await loadUsers();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la création.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRole = async (row: AdminUserRow) => {
    const nextRole = row.role === 'administrateur' ? 'utilisateur' : 'administrateur';
    try {
      await updateAdminUser(row.id, { role: nextRole });
      notify(`Rôle mis à jour : ${nextRole}.`, 'success');
      await loadUsers();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Impossible de changer le rôle.', 'error');
    }
  };

  const handleToggleSuspend = async (row: AdminUserRow) => {
    try {
      await updateAdminUser(row.id, { isSuspended: !row.isSuspended });
      notify(row.isSuspended ? 'Compte réactivé.' : 'Compte suspendu.', 'success');
      await loadUsers();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Impossible de modifier le statut.', 'error');
    }
  };

  const handleAdjustCredits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditTarget) return;
    setSaving(true);
    try {
      const amount = Number(creditAmount);
      const res = await adjustAdminUserCredits(creditTarget.id, amount, creditLabel);
      notify(`Nouveau solde : ${res.balanceAfter} crédits.`, 'success');
      setCreditTarget(null);
      await loadUsers();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ajustement impossible.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwdTarget) return;
    setSaving(true);
    try {
      await updateAdminUser(pwdTarget.id, { newPassword });
      notify('Mot de passe réinitialisé avec succès.', 'success');
      setPwdTarget(null);
      setNewPassword('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Réinitialisation impossible.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteAdminUser(deleteTarget.id);
      notify('Compte supprimé définitivement.', 'info');
      setDeleteTarget(null);
      await loadUsers();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openDetails = async (row: AdminUserRow) => {
    setDetailLoading(true);
    setDetailData(null);
    try {
      const detail = await getAdminUserDetails(row.id);
      setDetailData(detail);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Impossible de charger le dossier.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter & Actions Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[210px] max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nom, e-mail ou identifiant…"
              aria-label="Rechercher un utilisateur"
              className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#1D4ED8] ${FOCUS_RING}`}
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filtrer par rôle"
            className={`h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] text-xs font-medium text-[#0F172A] cursor-pointer ${FOCUS_RING}`}
          >
            <option value="all">Tous les rôles</option>
            <option value="utilisateur">Utilisateurs</option>
            <option value="administrateur">Administrateurs</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filtrer par statut"
            className={`h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] text-xs font-medium text-[#0F172A] cursor-pointer ${FOCUS_RING}`}
          >
            <option value="all">Tous les statuts</option>
            <option value="active">Actifs</option>
            <option value="suspended">Suspendus</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadUsers()}
            aria-label="Actualiser la liste"
            className={`h-9 w-9 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] flex items-center justify-center text-[#334155] cursor-pointer ${FOCUS_RING}`}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className={`h-9 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING}`}
          >
            <Plus size={14} />
            <span>Créer un compte</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {error ? (
          <div className="p-8 text-center text-xs text-[#B91C1C]">{error}</div>
        ) : loading ? (
          <div className="p-10 flex items-center justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-[#E2E8F0] border-t-[#1D4ED8] animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#64748B]">
            Aucun utilisateur trouvé pour ces filtres.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Utilisateur</th>
                  <th className="py-3 px-3 font-semibold">Rôle & Statut</th>
                  <th className="py-3 px-3 font-semibold text-right">Crédits</th>
                  <th className="py-3 px-3 font-semibold text-right">Contenu</th>
                  <th className="py-3 px-3 font-semibold text-right">Dépensé</th>
                  <th className="py-3 px-3 font-semibold">Inscription</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {rows.map((row) => {
                  const isSelf = currentAdmin?.id === row.id;
                  return (
                    <tr key={row.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-[#0F172A]">
                          {row.fullName}
                          {isSelf && (
                            <span className="ml-1.5 text-[11px] font-medium text-[#1D4ED8]">
                              (vous)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#64748B]">{row.email}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-[11.5px]">
                          <span
                            className={
                              row.role === 'administrateur'
                                ? 'font-semibold text-[#1D4ED8]'
                                : 'font-medium text-[#475569]'
                            }
                          >
                            {row.role === 'administrateur' ? 'Administrateur' : 'Utilisateur'}
                          </span>
                          <span className="text-[#CBD5E1]" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`font-semibold ${
                              row.isSuspended ? 'text-[#B91C1C]' : 'text-[#15803D]'
                            }`}
                          >
                            {row.isSuspended ? 'Suspendu' : 'Actif'}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0F172A]">
                        {row.creditsBalance}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#475569]">
                        {row.cvsCount} CV · {row.onlineCvsCount} web
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0F172A]">
                        {row.totalSpentXof.toLocaleString('fr-FR')} F
                      </td>
                      <td className="py-2.5 px-3 text-[#64748B] font-mono tabular-nums whitespace-nowrap">
                        {formatDateFr(row.createdAt)}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center justify-end gap-0.5">
                          <button
                            type="button"
                            onClick={() => void openDetails(row)}
                            title="Voir le dossier complet"
                            aria-label={`Voir le dossier de ${row.fullName}`}
                            className={`w-8 h-8 rounded-lg hover:bg-[#EFF6FF] text-[#334155] hover:text-[#1D4ED8] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCreditTarget(row);
                              setCreditAmount('100');
                              setCreditLabel('Ajustement administrateur');
                            }}
                            title="Ajuster les crédits"
                            aria-label={`Ajuster les crédits de ${row.fullName}`}
                            className={`w-8 h-8 rounded-lg hover:bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                          >
                            <Coins size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPwdTarget(row);
                              setNewPassword('');
                            }}
                            title="Réinitialiser le mot de passe"
                            aria-label={`Réinitialiser le mot de passe de ${row.fullName}`}
                            className={`w-8 h-8 rounded-lg hover:bg-[#F1F5F9] text-[#334155] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                          >
                            <KeyRound size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => void handleToggleRole(row)}
                            title={
                              row.role === 'administrateur'
                                ? 'Rétrograder en utilisateur'
                                : 'Promouvoir administrateur'
                            }
                            aria-label={`Changer le rôle de ${row.fullName}`}
                            className={`w-8 h-8 rounded-lg hover:bg-[#EFF6FF] text-[#0F172A] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                          >
                            <Shield size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => void handleToggleSuspend(row)}
                            title={row.isSuspended ? 'Réactiver le compte' : 'Suspendre le compte'}
                            aria-label={`${row.isSuspended ? 'Réactiver' : 'Suspendre'} ${row.fullName}`}
                            className={`w-8 h-8 rounded-lg hover:bg-[#FEF3C7] text-[#B45309] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                          >
                            {row.isSuspended ? <UserCheck size={14} /> : <Ban size={14} />}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(row)}
                            title="Supprimer le compte"
                            aria-label={`Supprimer ${row.fullName}`}
                            className={`w-8 h-8 rounded-lg hover:bg-[#FEE2E2] text-[#B91C1C] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Créer un compte"
          className="fixed inset-0 z-50 bg-[#020617]/55 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleCreate}
            className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                Créer un compte
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Fermer"
                className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[#334155]">Nom complet</span>
                <input
                  required
                  minLength={2}
                  value={createForm.fullName}
                  onChange={(e) => setCreateForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] focus:bg-white focus:border-[#1D4ED8] outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[#334155]">Adresse e-mail</span>
                <input
                  required
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] focus:bg-white focus:border-[#1D4ED8] outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[#334155]">Mot de passe initial</span>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={createForm.password}
                  onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] focus:bg-white focus:border-[#1D4ED8] outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-[#334155]">Rôle</span>
                  <select
                    value={createForm.role}
                    onChange={(e) =>
                      setCreateForm((p) => ({
                        ...p,
                        role: e.target.value as 'utilisateur' | 'administrateur',
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] outline-none"
                  >
                    <option value="utilisateur">Utilisateur</option>
                    <option value="administrateur">Administrateur</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#334155]">Crédits initiaux</span>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={createForm.initialCredits}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, initialCredits: Number(e.target.value) }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] outline-none font-mono"
                  />
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-9 px-4 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Création…' : 'Créer le compte'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Adjust Credits Modal */}
      {creditTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ajuster les crédits"
          className="fixed inset-0 z-50 bg-[#020617]/55 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleAdjustCredits}
            className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-sm p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                Ajuster les crédits
              </h3>
              <button
                type="button"
                onClick={() => setCreditTarget(null)}
                aria-label="Fermer"
                className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-[#64748B]">
              {creditTarget.fullName} · solde actuel :{' '}
              <strong className="font-mono text-[#0F172A]">{creditTarget.creditsBalance}</strong>
            </p>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[#334155]">Montant (+ ajout / - retrait)</span>
                <input
                  required
                  type="number"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] font-mono outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[#334155]">Motif (journalisé)</span>
                <input
                  required
                  value={creditLabel}
                  onChange={(e) => setCreditLabel(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] outline-none"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreditTarget(null)}
                className="h-9 px-4 rounded-lg border border-[#CBD5E1] text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer"
              >
                Appliquer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {pwdTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Nouveau mot de passe"
          className="fixed inset-0 z-50 bg-[#020617]/55 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleResetPassword}
            className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-sm p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                Nouveau mot de passe
              </h3>
              <button
                type="button"
                onClick={() => setPwdTarget(null)}
                aria-label="Fermer"
                className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-[#64748B]">{pwdTarget.email}</p>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[#334155]">Mot de passe (min. 6 caractères)</span>
              <input
                required
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] outline-none"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPwdTarget(null)}
                className="h-9 px-4 rounded-lg border border-[#CBD5E1] text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer"
              >
                Mettre à jour
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmer la suppression"
          className="fixed inset-0 z-50 bg-[#020617]/55 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#0F172A]">
              Supprimer ce compte ?
            </h3>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Tous les CV, lettres, candidatures et CV en ligne associés à{' '}
              <strong className="text-[#0F172A]">{deleteTarget.email}</strong> seront supprimés
              définitivement.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-4 rounded-lg border border-[#CBD5E1] text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmDelete()}
                className="h-9 px-4 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Detail Modal */}
      {(detailLoading || detailData) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Dossier utilisateur"
          className="fixed inset-0 z-50 bg-[#020617]/55 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#0F172A]">
                  {detailData?.user.fullName || 'Chargement…'}
                </h3>
                <p className="text-xs text-[#64748B]">{detailData?.user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailData(null);
                  setDetailLoading(false);
                }}
                aria-label="Fermer"
                className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {detailLoading && !detailData ? (
              <div className="py-10 flex justify-center">
                <div className="w-6 h-6 rounded-full border-2 border-[#E2E8F0] border-t-[#1D4ED8] animate-spin" />
              </div>
            ) : (
              detailData && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#E2E8F0] rounded-lg divide-x divide-[#E2E8F0] bg-[#F8FAFC]">
                    <div className="p-3">
                      <div className="text-[#64748B]">Crédits</div>
                      <div className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">
                        {detailData.user.creditsBalance}
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-[#64748B]">CV A4</div>
                      <div className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">
                        {detailData.cvs.length}
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-[#64748B]">CV web</div>
                      <div className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">
                        {detailData.onlineCvs.length}
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-[#64748B]">Paiements</div>
                      <div className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">
                        {detailData.user.totalSpentXof.toLocaleString('fr-FR')} F
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold text-[#0F172A] mb-2">
                      CV publiés ({detailData.onlineCvs.length})
                    </h4>
                    {detailData.onlineCvs.length === 0 ? (
                      <p className="text-[#64748B]">Aucun CV en ligne.</p>
                    ) : (
                      <div className="divide-y divide-[#F1F5F9] border border-[#E2E8F0] rounded-lg">
                        {detailData.onlineCvs.map((o) => (
                          <div key={o.id} className="flex items-center justify-between px-3 py-2.5">
                            <span className="font-medium text-[#0F172A]">
                              /cv/{o.slug} — {o.title}
                            </span>
                            <span className="font-mono text-[#64748B] tabular-nums">
                              {o.viewsCount} vues · {o.isPublic ? 'Public' : 'Privé'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="font-semibold text-[#0F172A] mb-2">
                      Dernières transactions ({detailData.transactions.length})
                    </h4>
                    <div className="divide-y divide-[#F1F5F9] border border-[#E2E8F0] rounded-lg max-h-48 overflow-y-auto">
                      {detailData.transactions.slice(0, 12).map((tx) => (
                        <div key={tx.id} className="flex items-center justify-between px-3 py-2">
                          <span className="text-[#334155] truncate pr-2">{tx.label}</span>
                          <span
                            className={`font-mono font-semibold shrink-0 tabular-nums ${
                              tx.amount >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-[#64748B] pt-1">
                    <CheckCircle2 size={13} className="text-[#15803D]" />
                    <span>
                      Dernière connexion : {formatDateFr(detailData.user.lastLoginAt)} · Inscrit le{' '}
                      {formatDateFr(detailData.user.createdAt)}
                    </span>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
