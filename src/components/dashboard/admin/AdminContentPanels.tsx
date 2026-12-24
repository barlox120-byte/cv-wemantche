import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileDown,
  Mail,
  MailOpen,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useWemantche } from '../../../context/WemantcheContext';
import type {
  AdminAiUsageRow,
  AdminAuditLogRow,
  AdminMessageRow,
  AdminOnlineCvRow,
  AdminPaymentRow,
  AdminPlatformStatus,
} from '../../../types/wemantche';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-1';

function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminOnlineCvsPanel({ onChanged }: { onChanged?: () => void }) {
  const { listAdminOnlineCvs, updateAdminOnlineCv, deleteAdminOnlineCv, notify } = useWemantche();
  const [rows, setRows] = useState<AdminOnlineCvRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setRows(await listAdminOnlineCvs(search));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur chargement CV en ligne.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(t);
  }, [search]);

  const toggleFlag = async (
    row: AdminOnlineCvRow,
    field: 'isPublic' | 'showContact' | 'allowPdfDownload'
  ) => {
    try {
      await updateAdminOnlineCv(row.id, { [field]: !row[field] });
      notify('Visibilité mise à jour.', 'success');
      await load();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Modification impossible.', 'error');
    }
  };

  const handleDelete = async (row: AdminOnlineCvRow) => {
    try {
      await deleteAdminOnlineCv(row.id);
      setConfirmDeleteId(null);
      notify(`CV /?cv=${row.slug} dépublié et supprimé.`, 'info');
      await load();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5 flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Slug, titre ou propriétaire…"
            aria-label="Rechercher un CV en ligne"
            className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:bg-white focus:border-[#1D4ED8] ${FOCUS_RING}`}
          />
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Actualiser les CV en ligne"
          className={`w-9 h-9 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] flex items-center justify-center text-[#334155] cursor-pointer ${FOCUS_RING}`}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-10 flex justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-[#E2E8F0] border-t-[#1D4ED8] animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#64748B]">Aucun CV en ligne.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Portfolio / Lien</th>
                  <th className="py-3 px-3 font-semibold">Propriétaire</th>
                  <th className="py-3 px-3 font-semibold text-right">Vues</th>
                  <th className="py-3 px-3 font-semibold text-right">Messages</th>
                  <th className="py-3 px-3 font-semibold">Contrôles</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-[#0F172A]">{r.title}</div>
                      <a
                        href={`/?cv=${encodeURIComponent(r.slug)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-mono text-[#1D4ED8] hover:underline"
                      >
                        /?cv={r.slug}
                      </a>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-[#0F172A]">{r.ownerName}</div>
                      <div className="text-[11px] text-[#64748B]">{r.ownerEmail}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0F172A]">
                      {r.viewsCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#475569]">
                      {r.messagesCount}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => void toggleFlag(r, 'isPublic')}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer transition-colors ${FOCUS_RING} ${
                            r.isPublic
                              ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                              : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#475569]'
                          }`}
                        >
                          {r.isPublic ? 'Public' : 'Privé'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleFlag(r, 'showContact')}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer transition-colors ${FOCUS_RING} ${
                            r.showContact
                              ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                              : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#475569]'
                          }`}
                        >
                          Contact {r.showContact ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleFlag(r, 'allowPdfDownload')}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer transition-colors ${FOCUS_RING} ${
                            r.allowPdfDownload
                              ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                              : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#475569]'
                          }`}
                        >
                          PDF {r.allowPdfDownload ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <a
                          href={`/?cv=${encodeURIComponent(r.slug)}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Ouvrir le lien public"
                          aria-label={`Ouvrir /?cv=${r.slug}`}
                          className={`w-8 h-8 rounded-lg hover:bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center ${FOCUS_RING}`}
                        >
                          <ExternalLink size={14} />
                        </a>
                        {confirmDeleteId === r.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDelete(r)}
                              className={`h-7 px-2 rounded-md bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[11px] font-semibold cursor-pointer ${FOCUS_RING}`}
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className={`h-7 px-2 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#334155] text-[11px] font-medium cursor-pointer ${FOCUS_RING}`}
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(r.id)}
                            title="Supprimer ce CV en ligne"
                            aria-label={`Supprimer /?cv=${r.slug}`}
                            className={`w-8 h-8 rounded-lg hover:bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminPaymentsPanel() {
  const { listAdminPayments, notify } = useWemantche();
  const [rows, setRows] = useState<AdminPaymentRow[]>([]);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setRows(await listAdminPayments({ status, search }));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur chargement paiements.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(t);
  }, [status, search]);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ID transaction, pack ou e-mail…"
              aria-label="Rechercher un paiement"
              className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:bg-white focus:border-[#1D4ED8] ${FOCUS_RING}`}
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filtrer par statut de paiement"
            className={`h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] text-xs font-medium text-[#0F172A] cursor-pointer ${FOCUS_RING}`}
          >
            <option value="all">Tous les statuts</option>
            <option value="approved">Approuvés</option>
            <option value="pending">En attente</option>
            <option value="declined">Refusés</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Actualiser les paiements"
          className={`w-9 h-9 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-10 flex justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-[#E2E8F0] border-t-[#1D4ED8] animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#64748B]">Aucun paiement trouvé.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Transaction FedaPay</th>
                  <th className="py-3 px-3 font-semibold">Client</th>
                  <th className="py-3 px-3 font-semibold">Pack / Crédits</th>
                  <th className="py-3 px-3 font-semibold text-right">Montant</th>
                  <th className="py-3 px-3 font-semibold">Statut</th>
                  <th className="py-3 px-4 font-semibold text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {rows.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#0F172A]">
                      #{p.fedapayTxId}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-[#0F172A]">{p.userName}</div>
                      <div className="text-[11px] text-[#64748B]">{p.userEmail}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#475569] tabular-nums">
                      {p.credits > 0 ? `${p.packId} · +${p.credits} cr.` : p.packId}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {p.amountXof.toLocaleString('fr-FR')} {p.currency === 'XOF' ? 'FCFA' : p.currency}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[11.5px] font-semibold ${
                          p.status === 'approved'
                            ? 'text-[#1D4ED8]'
                            : p.status === 'pending'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {p.status === 'approved'
                          ? 'Approuvé'
                          : p.status === 'pending'
                            ? 'En attente'
                            : 'Refusé'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                      {fmtDate(p.paidAt || p.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminMessagesPanel({ onChanged }: { onChanged?: () => void }) {
  const { listAdminMessages, updateAdminMessageRead, deleteAdminMessage, notify } = useWemantche();
  const [rows, setRows] = useState<AdminMessageRow[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setRows(await listAdminMessages({ unreadOnly, search }));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur chargement messages.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(t);
  }, [unreadOnly, search]);

  const toggleRead = async (m: AdminMessageRow) => {
    try {
      await updateAdminMessageRead(m.id, !m.isRead);
      await load();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Mise à jour impossible.', 'error');
    }
  };

  const remove = async (m: AdminMessageRow) => {
    try {
      await deleteAdminMessage(m.id);
      setConfirmDeleteId(null);
      notify('Message supprimé.', 'info');
      await load();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Expéditeur, entreprise, slug…"
              aria-label="Rechercher un message"
              className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:bg-white focus:border-[#1D4ED8] ${FOCUS_RING}`}
            />
          </div>
          <button
            type="button"
            onClick={() => setUnreadOnly((v) => !v)}
            className={`h-9 px-3.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${FOCUS_RING} ${
              unreadOnly
                ? 'bg-[#0F172A] border-[#0F172A] text-white'
                : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
            }`}
          >
            Non lus uniquement
          </button>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Actualiser les messages"
          className={`w-9 h-9 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden divide-y divide-[#E2E8F0]">
        {loading ? (
          <div className="p-10 flex justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-[#E2E8F0] border-t-[#1D4ED8] animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#64748B]">Aucun message recruteur.</div>
        ) : (
          rows.map((m) => (
            <div
              key={m.id}
              className={`p-4 space-y-2 ${m.isRead ? 'bg-white' : 'bg-[#F8FAFF]'}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-bold text-[#0F172A]">{m.senderName}</span>
                    <span className="text-[#CBD5E1]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#64748B]">{m.senderEmail}</span>
                    {!m.isRead && (
                      <>
                        <span className="text-[#CBD5E1]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-semibold text-[#1D4ED8]">Non lu</span>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-0.5">
                    Pour <strong className="text-[#334155]">{m.ownerName}</strong> (/?cv=
                    {m.onlineCvSlug}) · {fmtDate(m.createdAt)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleRead(m)}
                    title={m.isRead ? 'Marquer non lu' : 'Marquer lu'}
                    className={`h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[11px] font-medium text-[#0F172A] inline-flex items-center gap-1 cursor-pointer ${FOCUS_RING}`}
                  >
                    {m.isRead ? <Mail size={12} /> : <MailOpen size={12} />}
                    <span>{m.isRead ? 'Marquer non lu' : 'Marquer lu'}</span>
                  </button>
                  {confirmDeleteId === m.id ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void remove(m)}
                        className={`h-8 px-2.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[11px] font-semibold cursor-pointer ${FOCUS_RING}`}
                      >
                        Confirmer
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className={`h-8 px-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#334155] text-[11px] font-medium cursor-pointer ${FOCUS_RING}`}
                      >
                        Annuler
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(m.id)}
                      title="Supprimer"
                      aria-label={`Supprimer le message de ${m.senderName}`}
                      className={`w-8 h-8 rounded-lg hover:bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
              {m.subject && <div className="text-xs font-semibold text-[#1D4ED8]">{m.subject}</div>}
              <p className="text-xs text-[#334155] leading-relaxed whitespace-pre-wrap">
                {m.message}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminAuditPanel() {
  const { getAdminAuditLogs, exportAdminSnapshot, notify } = useWemantche();
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRow[]>([]);
  const [aiUsage, setAiUsage] = useState<AdminAiUsageRow[]>([]);
  const [status, setStatus] = useState<AdminPlatformStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAdminAuditLogs();
      setAuditLogs(data.auditLogs);
      setAiUsage(data.aiUsage);
      setStatus(data.platformStatus);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur chargement audit.';
      setError(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const snapshot = await exportAdminSnapshot();
      downloadFile(
        `wemantche-admin-export-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(snapshot, null, 2),
        'application/json'
      );
      notify('Export JSON généré sans aucun mot de passe ni clé secrète.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export impossible.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleExportUsersCsv = async () => {
    setExporting(true);
    try {
      const snapshot = await exportAdminSnapshot();
      const users = Array.isArray(snapshot.users)
        ? (snapshot.users as Array<Record<string, unknown>>)
        : [];
      const headers = [
        'id',
        'email',
        'fullName',
        'role',
        'isSuspended',
        'creditsBalance',
        'cvsCount',
        'onlineCvsCount',
        'totalSpentXof',
        'createdAt',
      ];
      const esc = (v: unknown) => {
        const raw = String(v ?? '');
        const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
        return `"${safe.replace(/"/g, '""')}"`;
      };
      const csv = [
        headers.join(','),
        ...users.map((u) => headers.map((h) => esc(u[h])).join(',')),
      ].join('\n');
      downloadFile(
        `wemantche-users-${new Date().toISOString().slice(0, 10)}.csv`,
        csv,
        'text/csv;charset=utf-8'
      );
      notify('Export CSV des utilisateurs téléchargé.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export CSV impossible.', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <h3 className="font-display text-[15px] font-semibold text-[#0F172A]">
            État des services (lecture seule)
          </h3>
          {status ? (
            <div className="divide-y divide-[#F1F5F9] border border-[#E2E8F0] rounded-lg text-xs">
              {[
                { label: 'Base de données PostgreSQL', ok: status.databaseConnected },
                { label: 'Envoi e-mail SMTP', ok: status.smtpConfigured },
                { label: `Paiements FedaPay (${status.fedapayEnv})`, ok: status.fedapayConfigured },
                { label: 'Fournisseur Groq IA', ok: status.groqConfigured },
                { label: 'Fournisseur Gemini OCR', ok: status.geminiConfigured },
              ].map((s) => (
                <div key={s.label} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-medium text-[#334155] truncate">{s.label}</span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold shrink-0 ${
                      s.ok ? 'text-[#1D4ED8]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {s.ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    <span>{s.ok ? 'Configuré' : 'Non configuré'}</span>
                  </span>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#B91C1C]">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void load()}
                className="h-7 px-3 rounded-md bg-white border border-[#FCA5A5] text-[#B91C1C] font-semibold hover:bg-[#FEE2E2] cursor-pointer"
              >
                Réessayer
              </button>
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">Chargement…</p>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#0F172A] text-white rounded-xl p-5 flex flex-col justify-between gap-4 border border-[#1E293B]">
          <div>
            <h3 className="font-display text-[15px] font-semibold">Exports sécurisés</h3>
            <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">
              Téléchargez un instantané JSON ou CSV. Les mots de passe, jetons et clés API sont
              strictement exclus côté serveur.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportJson()}
              className="h-9 px-4 rounded-lg bg-white text-[#0F172A] hover:bg-[#E2E8F0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Download size={13} />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportUsersCsv()}
              className="h-9 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <FileDown size={13} />
              <span>Utilisateurs CSV</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <h3 className="font-display text-[15px] font-semibold text-[#0F172A]">
              Journal d’audit administrateur
            </h3>
            <button
              type="button"
              onClick={() => void load()}
              aria-label="Actualiser le journal d’audit"
              className={`w-8 h-8 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#64748B] py-8 text-center">
              Aucune action administrateur enregistrée.
            </p>
          ) : (
            <div className="divide-y divide-[#F1F5F9] max-h-[380px] overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.id} className="px-5 py-3 text-xs space-y-0.5 hover:bg-[#F8FAFC]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#0F172A]">{log.action}</span>
                    <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                      {fmtDate(log.createdAt)}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    {log.adminName} · {log.targetType}
                    {log.targetId ? ` (${log.targetId.slice(0, 8)}…)` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E2E8F0]">
            <h3 className="font-display text-[15px] font-semibold text-[#0F172A]">
              Activité IA récente
            </h3>
          </div>
          {aiUsage.length === 0 ? (
            <p className="text-xs text-[#64748B] py-8 text-center">
              Aucune génération IA enregistrée.
            </p>
          ) : (
            <div className="divide-y divide-[#F1F5F9] max-h-[380px] overflow-y-auto">
              {aiUsage.map((item) => (
                <div
                  key={item.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-[#F8FAFC]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0F172A] truncate">{item.label}</div>
                    <div className="text-[11px] text-[#64748B] truncate">
                      {item.userName} · {item.studio} · {fmtDate(item.createdAt)}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#1D4ED8] tabular-nums shrink-0">
                    -{item.creditsSpent} cr
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
