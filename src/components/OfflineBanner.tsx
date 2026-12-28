import React, { useEffect, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import {
  NETWORK_STATUS_EVENT,
  OFFLINE_MESSAGE,
  isBrowserOffline,
  reportNetworkStatus,
  triggerNetworkRetry,
} from '../utils/networkStatus';

export function OfflineBanner() {
  const [offline, setOffline] = useState<boolean>(() => isBrowserOffline());

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => {
      setOffline(false);
      triggerNetworkRetry();
    };
    const onCustomStatus = (event: Event) => {
      const custom = event as CustomEvent<{ offline?: boolean }>;
      if (typeof custom.detail?.offline === 'boolean') {
        setOffline(custom.detail.offline);
      }
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    window.addEventListener(NETWORK_STATUS_EVENT, onCustomStatus);

    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      window.removeEventListener(NETWORK_STATUS_EVENT, onCustomStatus);
    };
  }, []);

  if (!offline) return null;

  const handleRetry = () => {
    const stillOffline = isBrowserOffline();
    setOffline(stillOffline);
    reportNetworkStatus(stillOffline);
    triggerNetworkRetry();
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-1.5rem)] max-w-xl rounded-xl border border-[#FCA5A5] bg-[#1E1E1E] text-white shadow-2xl px-4 py-3 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="shrink-0 w-9 h-9 rounded-lg bg-[#DC2626]/20 border border-[#F87171]/40 flex items-center justify-center text-[#FCA5A5]">
          <WifiOff size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight text-white">
            {OFFLINE_MESSAGE}
          </p>
          <p className="text-xs text-[#E5E7EB] leading-snug mt-0.5">
            Vérifiez votre connexion internet.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleRetry}
        className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-white text-[#1E1E1E] hover:bg-[#F3F4F6] text-xs font-semibold px-3 py-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
      >
        <RefreshCw size={13} aria-hidden="true" />
        Réessayer
      </button>
    </div>
  );
}
