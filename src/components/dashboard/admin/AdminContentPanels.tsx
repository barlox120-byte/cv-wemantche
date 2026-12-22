import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  Globe,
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
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#175C3B]/35 focus-visible:ring-offset-1';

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
      notify(`CV /cv/${row.slug} dépublié et supprimé.`, 'info');
      await load();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-4 flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7C8B83]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Slug, titre ou propriétaire…"
            className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F4F6F5] rounded-full ${FOCUS_RING}`}
          />
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className={`w-9 h-9 rounded-full border border-[#DCE5DF] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="bg-white border border-[#E6ECE8] rounded-[22px] overflow-hidden">
        {loading ? (
          <div className="p-10 flex justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-[#DCE5DF] border-t-[#145335] animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#7C8B83]">Aucun CV en ligne.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8F7] text-[#64736B] border-b border-[#E6ECE8]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Portfolio / Lien</th>
                  <th className="py-3 px-3 font-semibold">Propriétaire</th>
                  <th className="py-3 px-3 font-semibold text-right">Vues</th>
                  <th className="py-3 px-3 font-semibold text-right">Messages</th>
                  <th className="py-3 px-3 font-semibold">Contrôles</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F1]">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F9FBFA]">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#11221A]">{r.title}</div>
                      <div className="text-[11px] font-mono text-[#145335]">/cv/{r.slug}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[#11221A]">{r.ownerName}</div>
                      <div className="text-[11px] text-[#7C8B83]">{r.ownerEmail}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                      {r.viewsCount}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {r.messagesCount}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => void toggleFlag(r, 'isPublic')}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold cursor-pointer ${
                            r.isPublic
                              ? 'bg-[#E6F4EC] text-[#145335]'
                              : 'bg-[#F0F4F1] text-[#64736B]'
                          }`}
                        >
                          {r.isPublic ? 'Public' : 'Privé'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleFlag(r, 'showContact')}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold cursor-pointer ${
                            r.showContact
                              ? 'bg-[#EEF5F1] text-[#145335]'
                              : 'bg-[#F0F4F1] text-[#64736B]'
                          }`}
                        >
                          Contact {r.showContact ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleFlag(r, 'allowPdfDownload')}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold cursor-pointer ${
                            r.allowPdfDownload
                              ? 'bg-[#EEF5F1] text-[#145335]'
                              : 'bg-[#F0F4F1] text-[#64736B]'
                          }`}
                        >
                          PDF {r.allowPdfDownload ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <a
                          href={`/cv/${encodeURIComponent(r.slug)}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Ouvrir le lien public"
                          className={`w-8 h-8 rounded-lg hover:bg-[#EEF5F1] text-[#145335] flex items-center justify-center ${FOCUS_RING}`}
                        >
                          <ExternalLink size={14} />
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleDelete(r)}
                          title="Supprimer ce CV en ligne"
                          className={`w-8 h-8 rounded-lg hover:bg-red-50 text-red-600 flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                        >
                          <Trash2 size={14} />
                        </button>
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
      <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7C8B83]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ID transaction, pack ou e-mail…"
              className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F4F6F5] rounded-full ${FOCUS_RING}`}
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-9 px-3 rounded-full bg-[#F4F6F5] text-xs font-medium text-[#2A3B32]"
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
          className="w-9 h-9 rounded-full border border-[#DCE5DF] flex items-center justify-center cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="bg-white border border-[#E6ECE8] rounded-[22px] overflow-hidden">
        {loading ? (
          <div className="p-10 flex justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-[#DCE5DF] border-t-[#145335] animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#7C8B83]">Aucun paiement trouvé.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8F7] text-[#64736B] border-b border-[#E6ECE8]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Transaction FedaPay</th>
                  <th className="py-3 px-3 font-semibold">Client</th>
                  <th className="py-3 px-3 font-semibold">Pack / Crédits</th>
                  <th className="py-3 px-3 font-semibold text-right">Montant</th>
                  <th className="py-3 px-3 font-semibold">Statut</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F1]">
                {rows.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F9FBFA]">
                    <td className="py-3 px-4 font-mono text-[11px] text-[#11221A]">
                      #{p.fedapayTxId}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[#11221A]">{p.userName}</div>
                      <div className="text-[11px] text-[#7C8B83]">{p.userEmail}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[#52655B]">
                      {p.packId} · +{p.credits}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-[#11221A]">
                      {p.amountXof.toLocaleString('fr-FR')} {p.currency}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                          p.status === 'approved'
                            ? 'bg-[#E6F4EC] text-[#145335]'
                            : p.status === 'pending'
                              ? 'bg-[#FEF7E6] text-[#9A6700]'
                              : 'bg-[#FDECEC] text-[#B42318]'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#6E7E75] whitespace-nowrap">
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
      notify('Message supprimé.', 'info');
      await load();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7C8B83]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Expéditeur, entreprise, slug…"
              className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F4F6F5] rounded-full ${FOCUS_RING}`}
            />
          </div>
          <button
            type="button"
            onClick={() => setUnreadOnly((v) => !v)}
            className={`h-9 px-3.5 rounded-full text-xs font-semibold cursor-pointer ${
              unreadOnly ? 'bg-[#145335] text-white' : 'bg-[#F4F6F5] text-[#2A3B32]'
            }`}
          >
            Non lus uniquement
          </button>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="w-9 h-9 rounded-full border border-[#DCE5DF] flex items-center justify-center cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-10 flex justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-[#DCE5DF] border-t-[#145335] animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-10 text-center text-xs text-[#7C8B83]">
            Aucun message recruteur.
          </div>
        ) : (
          rows.map((m) => (
            <div
              key={m.id}
              className={`bg-white border rounded-[20px] p-4 space-y-2 ${
                m.isRead ? 'border-[#E6ECE8]' : 'border-[#145335]/40 bg-[#F9FCFA]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-bold text-[#11221A]">{m.senderName}</span>
                    {!m.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#145335]" aria-label="Non lu" />
                    )}
                    <span className="text-[11px] text-[#7C8B83]">{m.senderEmail}</span>
                  </div>
                  <div className="text-[11px] text-[#5C6E64]">
                    Pour <strong>{m.ownerName}</strong> (/cv/{m.onlineCvSlug}) · {fmtDate(m.createdAt)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleRead(m)}
                    title={m.isRead ? 'Marquer non lu' : 'Marquer lu'}
                    className="h-8 px-2.5 rounded-full border border-[#DCE5DF] hover:bg-[#EEF5F1] text-[11px] font-semibold text-[#11221A] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {m.isRead ? <Mail size={12} /> : <MailOpen size={12} />}
                    <span>{m.isRead ? 'Non lu' : 'Lu'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(m)}
                    title="Supprimer"
                    className="w-8 h-8 rounded-full hover:bg-red-50 text-red-600 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              {m.subject && (
                <div className="text-xs font-semibold text-[#145335]">{m.subject}</div>
              )}
              <p className="text-xs text-[#2A3B32] leading-relaxed whitespace-pre-wrap">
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
  const [exporting, setExporting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await getAdminAuditLogs();
      setAuditLogs(data.auditLogs);
      setAiUsage(data.aiUsage);
      setStatus(data.platformStatus);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur chargement audit.', 'error');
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
      const users = Array.isArray(snapshot.users) ? (snapshot.users as Array<Record<string, unknown>>) : [];
      const headers = ['id', 'email', 'fullName', 'role', 'isSuspended', 'creditsBalance', 'cvsCount', 'onlineCvsCount', 'totalSpentXof', 'createdAt'];
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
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
      {/* Platform Integrations & Export Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-7 bg-white border border-[#E6ECE8] rounded-[22px] p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-[#11221A]">
            État des services (lecture seule)
          </h3>
          {status ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {[
                { label: 'PostgreSQL', ok: status.databaseConnected },
                { label: 'E-mail SMTP', ok: status.smtpConfigured },
                { label: `FedaPay (${status.fedapayEnv})`, ok: status.fedapayConfigured },
                { label: 'Groq IA', ok: status.groqConfigured },
                { label: 'Gemini OCR', ok: status.geminiConfigured },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl bg-[#F6F8F7] px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-[#2A3B32] truncate">{s.label}</span>
                  {s.ok ? (
                    <CheckCircle2 size={15} className="text-[#145335] shrink-0" />
                  ) : (
                    <XCircle size={15} className="text-[#B42318] shrink-0" />
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#7C8B83]">Chargement…</p>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#0B2B1C] text-white rounded-[22px] p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-[15px] font-semibold">Exports sécurisés</h3>
            <p className="text-xs text-white/75 mt-1 leading-relaxed">
              Téléchargez un instantané JSON ou CSV. Les mots de passe, jetons et clés API sont
              strictement exclus côté serveur.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportJson()}
              className="h-9 px-4 rounded-full bg-white text-[#0E3B25] hover:bg-[#EEF5F1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Download size={13} />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportUsersCsv()}
              className="h-9 px-4 rounded-full bg-[#175C3B] hover:bg-[#1E754B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <FileDown size={13} />
              <span>Utilisateurs CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Audit & AI Usage Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-[#11221A]">
              Journal d’audit administrateur
            </h3>
            <button
              type="button"
              onClick={() => void load()}
              className="w-8 h-8 rounded-full hover:bg-[#F4F6F5] flex items-center justify-center cursor-pointer"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#7C8B83] py-6 text-center">
              Aucune action administrateur enregistrée.
            </p>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-xl bg-[#F6F8F7] text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#145335]">{log.action}</span>
                    <span className="text-[11px] text-[#7C8B83]">{fmtDate(log.createdAt)}</span>
                  </div>
                  <div className="text-[11px] text-[#52655B]">
                    Par <strong>{log.adminName}</strong> · cible : {log.targetType}
                    {log.targetId ? ` (${log.targetId.slice(0, 8)}…)` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E6ECE8] rounded-[22px] p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-[#11221A]">
            Activité IA récente
          </h3>
          {aiUsage.length === 0 ? (
            <p className="text-xs text-[#7C8B83] py-6 text-center">
              Aucune génération IA enregistrée.
            </p>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {aiUsage.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-[#F6F8F7] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#11221A] truncate">{item.label}</div>
                    <div className="text-[11px] text-[#6E7E75] truncate">
                      {item.userName} · {item.studio} · {fmtDate(item.createdAt)}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#145335] shrink-0">
                    -{item.creditsSpent} cr
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Unused icon safeguards */}
      <span className="sr-only" aria-hidden="true">
        <Eye size={1} />
        <EyeOff size={1} />
        <Globe size={1} />
      </span>
    </div>
  );
}
