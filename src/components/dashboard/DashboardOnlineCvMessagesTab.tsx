import React, { useCallback, useEffect, useState } from 'react';
import { Inbox, Globe } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { OnlineCVRecord } from '../../types/wemantche';
import { OnlineCvMessagesPanel } from './OnlineCvMessagesPanel';
import { dedupeOnlineCvsByCvId } from '../../utils/portfolioUnified';
import { NETWORK_RETRY_EVENT } from '../../utils/networkStatus';

export function DashboardOnlineCvMessagesTab() {
  const {
    listOnlineCvs,
    listOnlineCvMessages,
    updateOnlineCvMessageRead,
    deleteOnlineCvMessage,
    cvList,
    notify,
  } = useWemantche();

  const [onlineCvs, setOnlineCvs] = useState<OnlineCVRecord[]>([]);
  const [selectedOnlineCvId, setSelectedOnlineCvId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const items = await listOnlineCvs();
      const deduped = dedupeOnlineCvsByCvId(items);
      setOnlineCvs(deduped);
      if (deduped.length > 0 && !selectedOnlineCvId) {
        setSelectedOnlineCvId(deduped[0].id);
      }
    } catch {
      // Ignored
    } finally {
      setLoading(false);
    }
  }, [listOnlineCvs, selectedOnlineCvId]);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  useEffect(() => {
    const handleRetry = () => {
      void fetchList();
    };
    window.addEventListener(NETWORK_RETRY_EVENT, handleRetry);
    return () => {
      window.removeEventListener(NETWORK_RETRY_EVENT, handleRetry);
    };
  }, [fetchList]);

  const selectedRecord = onlineCvs.find((item) => item.id === selectedOnlineCvId) || onlineCvs[0];
  const cvDoc = cvList.find((c) => c.id === selectedRecord?.cvId);
  const cvTitle = cvDoc?.docTitle || cvDoc?.personal.fullName || 'Mon CV en ligne';

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-8 space-y-6">
      <div className="bg-white rounded-xl border border-[#E1EAF8] p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center font-bold relative">
              <Inbox size={18} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-0.5 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </div>
            <h1 className="font-display text-xl font-bold text-[#050A38]">Messages des recruteurs</h1>
          </div>
          <p className="text-xs text-[#64748B]">
            Consultez et gérez les messages reçus via le formulaire de contact de votre CV en ligne.
          </p>
        </div>

        {onlineCvs.length > 1 && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs font-medium text-[#64748B] shrink-0">CV :</span>
            <select
              value={selectedOnlineCvId}
              onChange={(e) => setSelectedOnlineCvId(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#E1EAF8] bg-[#F4F8FF] text-xs font-medium text-[#050A38] focus:outline-none focus:border-[#0B56A4]"
            >
              {onlineCvs.map((item) => {
                const doc = cvList.find((c) => c.id === item.cvId);
                const title = doc?.docTitle || doc?.personal.fullName || item.slug;
                return (
                  <option key={item.id} value={item.id}>
                    {title} ({item.slug})
                  </option>
                );
              })}
            </select>
          </div>
        )}
      </div>

      {loading && onlineCvs.length === 0 ? (
        <div className="min-h-[40vh] flex items-center justify-center bg-white rounded-xl border border-[#E1EAF8]">
          <div className="w-7 h-7 rounded-full border-2 border-[#E1EAF8] border-t-[#0B56A4] animate-spin" />
        </div>
      ) : onlineCvs.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E1EAF8] p-12 text-center space-y-3">
          <Globe size={32} className="mx-auto text-[#64748B]" />
          <h3 className="font-display text-base font-bold text-[#050A38]">Aucun CV en ligne publié</h3>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            Publiez d’abord un CV pour activer le formulaire de contact et recevoir des messages de recruteurs.
          </p>
        </div>
      ) : selectedRecord ? (
        <div className="space-y-4">
          <div className="text-xs font-semibold text-[#64748B] flex items-center gap-2">
            <span>CV affiché : <strong className="text-[#050A38]">{cvTitle}</strong></span>
            <span>(/{selectedRecord.slug})</span>
          </div>
          <OnlineCvMessagesPanel
            onlineCvId={selectedRecord.id}
            fetchMessages={listOnlineCvMessages}
            onToggleRead={updateOnlineCvMessageRead}
            onDelete={deleteOnlineCvMessage}
            onUnreadCountChange={setUnreadCount}
            onNotify={(msg, tone) => notify(msg, tone)}
          />
        </div>
      ) : null}
    </div>
  );
}
