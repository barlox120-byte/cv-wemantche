import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Inbox,
  Loader2,
  Mail,
  MailOpen,
  RefreshCw,
  Reply,
  Trash2,
} from 'lucide-react';
import { OnlineCvMessageRecord } from '../../types/wemantche';
import { formatSourceLabel } from '../../utils/portfolioNavbar';

interface OnlineCvMessagesPanelProps {
  onlineCvId: string;
  fetchMessages: (
    onlineCvId: string,
    unreadOnly?: boolean
  ) => Promise<{ messages: OnlineCvMessageRecord[]; unreadCount: number }>;
  onToggleRead: (onlineCvId: string, messageId: string, isRead: boolean) => Promise<void>;
  onDelete: (onlineCvId: string, messageId: string) => Promise<void>;
  onUnreadCountChange?: (count: number) => void;
  onNotify?: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export function OnlineCvMessagesPanel({
  onlineCvId,
  fetchMessages,
  onToggleRead,
  onDelete,
  onUnreadCountChange,
  onNotify,
}: OnlineCvMessagesPanelProps) {
  const [messages, setMessages] = useState<OnlineCvMessageRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterUnread, setFilterUnread] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMessages(onlineCvId, filterUnread);
      setMessages(data.messages);
      setUnreadCount(data.unreadCount);
      onUnreadCountChange?.(data.unreadCount);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Impossible de charger les messages.'
      );
    } finally {
      setLoading(false);
    }
  }, [onlineCvId, filterUnread, fetchMessages, onUnreadCountChange]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExpand = async (msg: OnlineCvMessageRecord) => {
    const nextExpanded = expandedId === msg.id ? null : msg.id;
    setExpandedId(nextExpanded);
    if (nextExpanded && !msg.isRead) {
      try {
        await onToggleRead(onlineCvId, msg.id, true);
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, isRead: true } : m))
        );
        const nextUnread = Math.max(0, unreadCount - 1);
        setUnreadCount(nextUnread);
        onUnreadCountChange?.(nextUnread);
      } catch (err: unknown) {
        onNotify?.(
          err instanceof Error
            ? err.message
            : 'Impossible de marquer ce message comme lu.',
          'error'
        );
      }
    }
  };

  const handleToggleRead = async (msg: OnlineCvMessageRecord) => {
    setBusyId(msg.id);
    try {
      const nextRead = !msg.isRead;
      await onToggleRead(onlineCvId, msg.id, nextRead);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, isRead: nextRead } : m))
      );
      const nextUnread = nextRead ? Math.max(0, unreadCount - 1) : unreadCount + 1;
      setUnreadCount(nextUnread);
      onUnreadCountChange?.(nextUnread);
    } catch (err: unknown) {
      onNotify?.(
        err instanceof Error ? err.message : 'Action impossible.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (msg: OnlineCvMessageRecord) => {
    setBusyId(msg.id);
    try {
      await onDelete(onlineCvId, msg.id);
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      if (expandedId === msg.id) setExpandedId(null);
      setConfirmDeleteId(null);
      if (!msg.isRead) {
        const nextUnread = Math.max(0, unreadCount - 1);
        setUnreadCount(nextUnread);
        onUnreadCountChange?.(nextUnread);
      }
      onNotify?.('Message supprimé.', 'success');
    } catch (err: unknown) {
      onNotify?.(
        err instanceof Error ? err.message : 'Suppression impossible.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
          <Inbox size={14} className="text-[#0057B8]" />
          <span>Messages recruteurs</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#0057B8] text-white text-[9.5px] font-bold">
              {unreadCount}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          aria-label="Actualiser les messages"
          className="h-6 w-6 rounded-md bg-[#F4F8FC] hover:bg-[#EAF2F8] text-[#5B7083] flex items-center justify-center cursor-pointer"
        >
          <RefreshCw size={11} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFilterUnread(false)}
          className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
            !filterUnread
              ? 'bg-[#0057B8] text-white'
              : 'bg-[#F4F8FC] text-[#5B7083] hover:bg-[#EAF2F8]'
          }`}
        >
          Tous
        </button>
        <button
          type="button"
          onClick={() => setFilterUnread(true)}
          className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
            filterUnread
              ? 'bg-[#0057B8] text-white'
              : 'bg-[#F4F8FC] text-[#5B7083] hover:bg-[#EAF2F8]'
          }`}
        >
          Non lus ({unreadCount})
        </button>
      </div>

      {loading && messages.length === 0 ? (
        <div className="py-10 flex flex-col items-center gap-2 text-xs text-[#64748B]">
          <Loader2 size={20} className="animate-spin text-[#0057B8]" />
          <span>Chargement des messages…</span>
        </div>
      ) : error ? (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
          {error}
        </div>
      ) : messages.length === 0 ? (
        <div className="p-5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-center space-y-1.5">
          <Mail size={20} className="mx-auto text-[#94A3B8]" />
          <div className="text-xs font-bold text-[#0B1F33]">
            {filterUnread ? 'Aucun message non lu' : 'Aucun message reçu pour le moment'}
          </div>
          <p className="text-[11px] text-[#5B7083] leading-relaxed">
            Les messages envoyés via le formulaire de contact de votre CV en ligne apparaîtront ici.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {messages.map((msg) => {
            const expanded = expandedId === msg.id;
            const busy = busyId === msg.id;
            return (
              <li
                key={msg.id}
                className={`rounded-xl border transition-colors overflow-hidden ${
                  msg.isRead
                    ? 'border-[#DCE7F0] bg-white'
                    : 'border-[#0057B8]/40 bg-[#F4F8FF]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleExpand(msg)}
                  className="w-full text-left p-3 cursor-pointer flex items-start gap-2.5"
                >
                  <div className="mt-0.5 shrink-0">
                    {msg.isRead ? (
                      <MailOpen size={14} className="text-[#94A3B8]" />
                    ) : (
                      <Mail size={14} className="text-[#0057B8]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0B1F33] truncate">
                        {msg.senderName}
                      </span>
                      <span className="text-[9.5px] text-[#64748B] shrink-0">
                        {Number.isNaN(new Date(msg.createdAt).getTime())
                          ? '—'
                          : new Date(msg.createdAt).toLocaleDateString('fr-FR', {
                              day: '2-digit',
                              month: 'short',
                            })}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[#0057B8] truncate">
                      {msg.company ? `${msg.company} · ` : ''}
                      {msg.senderEmail}
                    </div>
                    {msg.subject && (
                      <div className="text-[11px] font-semibold text-[#0B1F33] truncate">
                        {msg.subject}
                      </div>
                    )}
                    {!expanded && (
                      <p className="text-[11px] text-[#5B7083] line-clamp-2">{msg.message}</p>
                    )}
                  </div>
                </button>

                {expanded && (
                  <div className="px-3 pb-3 pt-1 border-t border-[#E6EEF5] space-y-2.5">
                    <p className="text-xs text-[#1E293B] whitespace-pre-line leading-relaxed bg-white/80 p-2.5 rounded-lg border border-[#E2E8F0]">
                      {msg.message}
                    </p>
                    <div className="text-[9.5px] text-[#64748B]">
                      Source : {formatSourceLabel(msg.source)} ·{' '}
                      {Number.isNaN(new Date(msg.createdAt).getTime())
                        ? '—'
                        : new Date(msg.createdAt).toLocaleString('fr-FR')}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={`mailto:${encodeURIComponent(msg.senderEmail)}?subject=${encodeURIComponent(
                          `Re: ${msg.subject || 'Votre message sur mon CV en ligne'}`
                        )}`}
                        className="h-7 px-2.5 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Reply size={11} />
                        <span>Répondre</span>
                      </a>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleRead(msg)}
                        className="h-7 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <Check size={11} />
                        <span>{msg.isRead ? 'Marquer non lu' : 'Marquer lu'}</span>
                      </button>
                      {confirmDeleteId === msg.id ? (
                        <div className="inline-flex items-center gap-1 ml-auto">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDelete(msg)}
                            className="h-7 px-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10.5px] font-semibold cursor-pointer disabled:opacity-60"
                          >
                            Confirmer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-7 px-2 rounded-lg bg-[#F4F8FC] text-[#5B7083] text-[10.5px] font-semibold cursor-pointer"
                          >
                            Non
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmDeleteId(msg.id)}
                          aria-label="Supprimer ce message"
                          className="h-7 w-7 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 flex items-center justify-center cursor-pointer disabled:opacity-60 ml-auto"
                        >
                          {busy ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
