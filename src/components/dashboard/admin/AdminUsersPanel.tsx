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
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#175C3B]/35 focus-visible:ring-offset-1';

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

  // Modals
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
      <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7C8B83]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nom, e-mail ou identifiant…"
              className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F4F6F5] rounded-full border border-transparent focus:bg-white focus:border-[#145335]/40 ${FOCUS_RING}`}
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filtrer par rôle"
            className={`h-9 px-3 rounded-full bg-[#F4F6F5] text-xs font-medium text-[#2A3B32] cursor-pointer ${FOCUS_RING}`}
          >
            <option value="all">Tous les rôles</option>
            <option value="utilisateur">Utilisateurs</option>
            <option value="administrateur">Administrateurs</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filtrer par statut"
            className={`h-9 px-3 rounded-full bg-[#F4F6F5] text-xs font-medium text-[#2A3B32] cursor-pointer ${FOCUS_RING}`}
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
            className={`h-9 w-9 rounded-full border border-[#DCE5DF] hover:bg-[#F4F6F5] flex items-center justify-center text-[#3B5246] cursor-pointer ${FOCUS_RING}`}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className={`h-9 px-4 rounded-full bg-[#145335] hover:bg-[#0E3B25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <Plus size={14} />
            <span>Créer un compte</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E6ECE8] rounded-[22px] overflow-hidden">
        {error ? (
          <div className="p-8 text-center text-xs text-red-700">{error}</div>
        ) : loading ? (
          <div className="p-10 flex items-center justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-[#DCE5DF] border-t-[#145335] animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#7C8B83]">
            Aucun utilisateur trouvé pour ces filtres.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8F7] text-[#64736B] border-b border-[#E6ECE8]">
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
              <tbody className="divide-y divide-[#F0F4F1]">
                {rows.map((row) => {
                  const isSelf = currentAdmin?.id === row.id;
                  return (
                    <tr key={row.id} className="hover:bg-[#F9FBFA] transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#11221A]">
                          {row.fullName}
                          {isSelf && (
                            <span className="ml-1.5 text-[10px] font-medium text-[#145335]">
                              (vous)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#7C8B83]">{row.email}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                              row.role === 'administrateur'
                                ? 'bg-[#145335] text-white'
                                : 'bg-[#EEF5F1] text-[#2B4B3B]'
                            }`}
                          >
                            {row.role === 'administrateur' ? 'Admin' : 'Utilisateur'}
                          </span>
                          {row.isSuspended ? (
                            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#FDECEC] text-[#B42318]">
                              Suspendu
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#E6F4EC] text-[#145335]">
                              Actif
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#11221A]">
                        {row.creditsBalance}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#52655B]">
                        {row.cvsCount} CV · {row.onlineCvsCount} web
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#11221A]">
                        {row.totalSpentXof.toLocaleString('fr-FR')} F
                      </td>
                      <td className="py-3 px-3 text-[#6E7E75] whitespace-nowrap">
                        {formatDateFr(row.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => void openDetails(row)}
                            title="Voir le dossier complet"
                            aria-label={`Voir le dossier de ${row.fullName}`}
                            className={`w-8 h-8 rounded-lg hover:bg-[#EEF5F1] text-[#3B5246] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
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
                            className={`w-8 h-8 rounded-lg hover:bg-[#EEF5F1] text-[#145335] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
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
                            className={`w-8 h-8 rounded-lg hover:bg-[#EEF5F1] text-[#3B5246] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                          >
                            <KeyRound size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => void handleToggleRole(row)}
                            title={row.role === 'administrateur' ? 'Rétrograder en utilisateur' : 'Promouvoir administrateur'}
                            aria-label={`Changer le rôle de ${row.fullName}`}
                            className={`w-8 h-8 rounded-lg hover:bg-[#EEF5F1] text-[#145335] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                          >
                            <Shield size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => void handleToggleSuspend(row)}
                            title={row.isSuspended ? 'Réactiver le compte' : 'Suspendre le compte'}
                            aria-label={`${row.isSuspended ? 'Réactiver' : 'Suspendre'} ${row.fullName}`}
                            className={`w-8 h-8 rounded-lg hover:bg-amber-50 text-amber-700 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                          >
                            {row.isSuspended ? <UserCheck size={14} /> : <Ban size={14} />}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(row)}
                            title="Supprimer le compte"
                            aria-label={`Supprimer ${row.fullName}`}
                            className={`w-8 h-8 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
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
        <div className="fixed inset-0 z-50 bg-[#0B2B1C]/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white border border-[#E6ECE8] rounded-[24px] w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#11221A]">
                Créer un compte
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-[#F4F6F5] flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[#2A3B32]">Nom complet</span>
                <input
                  required
                  minLength={2}
                  value={createForm.fullName}
                  onChange={(e) => setCreateForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl bg-[#F4F6F5] border border-transparent focus:bg-white focus:border-[#145335]/50 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[#2A3B32]">Adresse e-mail</span>
                <input
                  required
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl bg-[#F4F6F5] border border-transparent focus:bg-white focus:border-[#145335]/50 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[#2A3B32]">Mot de passe initial</span>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={createForm.password}
                  onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl bg-[#F4F6F5] border border-transparent focus:bg-white focus:border-[#145335]/50 outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-[#2A3B32]">Rôle</span>
                  <select
                    value={createForm.role}
                    onChange={(e) =>
                      setCreateForm((p) => ({
                        ...p,
                        role: e.target.value as 'utilisateur' | 'administrateur',
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#F4F6F5] outline-none"
                  >
                    <option value="utilisateur">Utilisateur</option>
                    <option value="administrateur">Administrateur</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#2A3B32]">Crédits initiaux</span>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={createForm.initialCredits}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, initialCredits: Number(e.target.value) }))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#F4F6F5] outline-none font-mono"
                  />
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-9 px-4 rounded-full border border-[#DCE5DF] text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-5 rounded-full bg-[#145335] hover:bg-[#0E3B25] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Création…' : 'Créer le compte'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Adjust Credits Modal */}
      {creditTarget && (
        <div className="fixed inset-0 z-50 bg-[#0B2B1C]/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleAdjustCredits}
            className="bg-white border border-[#E6ECE8] rounded-[24px] w-full max-w-sm p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#11221A]">
                Ajuster les crédits
              </h3>
              <button
                type="button"
                onClick={() => setCreditTarget(null)}
                className="w-8 h-8 rounded-full hover:bg-[#F4F6F5] flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-[#6E7E75]">
              {creditTarget.fullName} — solde actuel :{' '}
              <strong className="font-mono text-[#11221A]">{creditTarget.creditsBalance}</strong>
            </p>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[#2A3B32]">Montant (+ ajout / - retrait)</span>
                <input
                  required
                  type="number"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F4F6F5] font-mono outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[#2A3B32]">Motif (journalisé)</span>
                <input
                  required
                  value={creditLabel}
                  onChange={(e) => setCreditLabel(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F4F6F5] outline-none"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreditTarget(null)}
                className="h-9 px-4 rounded-full border border-[#DCE5DF] text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-5 rounded-full bg-[#145335] text-white text-xs font-semibold cursor-pointer"
              >
                Appliquer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {pwdTarget && (
        <div className="fixed inset-0 z-50 bg-[#0B2B1C]/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleResetPassword}
            className="bg-white border border-[#E6ECE8] rounded-[24px] w-full max-w-sm p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#11221A]">
                Nouveau mot de passe
              </h3>
              <button
                type="button"
                onClick={() => setPwdTarget(null)}
                className="w-8 h-8 rounded-full hover:bg-[#F4F6F5] flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-[#6E7E75]">{pwdTarget.email}</p>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[#2A3B32]">Mot de passe (min. 6 caractères)</span>
              <input
                required
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#F4F6F5] outline-none"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPwdTarget(null)}
                className="h-9 px-4 rounded-full border border-[#DCE5DF] text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-5 rounded-full bg-[#145335] text-white text-xs font-semibold cursor-pointer"
              >
                Mettre à jour
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-[#0B2B1C]/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E6ECE8] rounded-[24px] w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#11221A]">
              Supprimer ce compte ?
            </h3>
            <p className="text-xs text-[#6E7E75] leading-relaxed">
              Tous les CV, lettres, candidatures et CV en ligne associés à{' '}
              <strong className="text-[#11221A]">{deleteTarget.email}</strong> seront supprimés
              définitivement.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-4 rounded-full border border-[#DCE5DF] text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmDelete()}
                className="h-9 px-5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Detail Modal */}
      {(detailLoading || detailData) && (
        <div className="fixed inset-0 z-50 bg-[#0B2B1C]/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E6ECE8] rounded-[24px] w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#11221A]">
                  {detailData?.user.fullName || 'Chargement…'}
                </h3>
                <p className="text-xs text-[#6E7E75]">{detailData?.user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailData(null);
                  setDetailLoading(false);
                }}
                className="w-8 h-8 rounded-full hover:bg-[#F4F6F5] flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {detailLoading && !detailData ? (
              <div className="py-10 flex justify-center">
                <div className="w-6 h-6 rounded-full border-2 border-[#DCE5DF] border-t-[#145335] animate-spin" />
              </div>
            ) : (
              detailData && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="bg-[#F4F6F5] rounded-2xl p-3">
                      <div className="text-[#6E7E75]">Crédits</div>
                      <div className="font-mono text-lg font-bold text-[#11221A]">
                        {detailData.user.creditsBalance}
                      </div>
                    </div>
                    <div className="bg-[#F4F6F5] rounded-2xl p-3">
                      <div className="text-[#6E7E75]">CV A4</div>
                      <div className="font-mono text-lg font-bold text-[#11221A]">
                        {detailData.cvs.length}
                      </div>
                    </div>
                    <div className="bg-[#F4F6F5] rounded-2xl p-3">
                      <div className="text-[#6E7E75]">CV web</div>
                      <div className="font-mono text-lg font-bold text-[#11221A]">
                        {detailData.onlineCvs.length}
                      </div>
                    </div>
                    <div className="bg-[#F4F6F5] rounded-2xl p-3">
                      <div className="text-[#6E7E75]">Paiements</div>
                      <div className="font-mono text-lg font-bold text-[#11221A]">
                        {detailData.user.totalSpentXof.toLocaleString('fr-FR')} F
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold text-[#11221A] mb-2">
                      CV publiés ({detailData.onlineCvs.length})
                    </h4>
                    {detailData.onlineCvs.length === 0 ? (
                      <p className="text-[#7C8B83]">Aucun CV en ligne.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {detailData.onlineCvs.map((o) => (
                          <div
                            key={o.id}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-[#F6F8F7]"
                          >
                            <span className="font-medium text-[#11221A]">
                              /cv/{o.slug} — {o.title}
                            </span>
                            <span className="font-mono text-[#52655B]">
                              {o.viewsCount} vues · {o.isPublic ? 'Public' : 'Privé'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="font-semibold text-[#11221A] mb-2">
                      Dernières transactions ({detailData.transactions.length})
                    </h4>
                    <div className="space-y-1 max-h-48 overflow-y-auto">
                      {detailData.transactions.slice(0, 12).map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between p-2 rounded-lg bg-[#F9FBFA]"
                        >
                          <span className="text-[#2A3B32] truncate pr-2">{tx.label}</span>
                          <span
                            className={`font-mono font-semibold shrink-0 ${
                              tx.amount >= 0 ? 'text-[#145335]' : 'text-red-600'
                            }`}
                          >
                            {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-[#6E7E75]">
                    <CheckCircle2 size={13} className="text-[#145335]" />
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
