import { apiUrl, getApiAuthToken } from './api';
import type { AnalyticsEventType } from './adminAnalytics';

const VISITOR_ID_KEY = 'wm_analytics_vid_v1';
const SESSION_ID_KEY = 'wm_analytics_sid_v1';
const FLUSH_DELAY_MS = 1800;
const MAX_BATCH_SIZE = 20;

interface QueuedEvent {
  eventType: AnalyticsEventType;
  visitorId: string;
  sessionId: string;
  path: string;
  referrer: string;
  utmSource: string;
  utmCampaign: string;
  countryHint: string;
  templateId?: string;
  templateGroup?: string;
  meta?: Record<string, unknown>;
}

const queue: QueuedEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let listenersBound = false;

function generateId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // ignore
  }
  return `wm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function getVisitorId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    let vid = window.localStorage.getItem(VISITOR_ID_KEY);
    if (!vid) {
      vid = generateId();
      window.localStorage.setItem(VISITOR_ID_KEY, vid);
    }
    return vid;
  } catch {
    return generateId();
  }
}

function getSessionId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    let sid = window.sessionStorage.getItem(SESSION_ID_KEY);
    if (!sid) {
      sid = generateId();
      window.sessionStorage.setItem(SESSION_ID_KEY, sid);
    }
    return sid;
  } catch {
    return generateId();
  }
}

function getCountryHint(): string {
  if (typeof navigator === 'undefined') return 'XX';
  try {
    const langs = Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language || ''];
    for (const lang of langs) {
      const m = String(lang).match(/^[a-z]{2,3}[-_]([A-Za-z]{2})\b/);
      if (m && m[1]) return m[1].toUpperCase();
    }
  } catch {
    // ignore
  }
  return 'XX';
}

function getUtmParams(): { source: string; campaign: string } {
  if (typeof window === 'undefined') return { source: '', campaign: '' };
  try {
    const params = new URLSearchParams(window.location.search);
    return {
      source: (params.get('utm_source') || '').slice(0, 60),
      campaign: (params.get('utm_campaign') || '').slice(0, 80),
    };
  } catch {
    return { source: '', campaign: '' };
  }
}

export function flushAnalyticsEvents(): void {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (typeof window === 'undefined' || queue.length === 0) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    queue.splice(0, Math.max(0, queue.length - MAX_BATCH_SIZE));
    return;
  }

  const batch = queue.splice(0, 50);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  try {
    const token = getApiAuthToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // ignore
  }

  try {
    void fetch(apiUrl('/api/analytics/event'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ events: batch }),
      keepalive: true,
    }).catch(() => {
      // Analytics must never interrupt user flow
    });
  } catch {
    // ignore
  }
}

function bindFlushListeners(): void {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  window.addEventListener('pagehide', flushAnalyticsEvents);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushAnalyticsEvents();
    }
  });
}

export interface TrackEventOptions {
  path?: string;
  templateId?: string;
  templateGroup?: string;
  meta?: Record<string, unknown>;
  immediate?: boolean;
}

export function trackAnalyticsEvent(
  eventType: AnalyticsEventType,
  options: TrackEventOptions = {}
): void {
  if (typeof window === 'undefined') return;
  bindFlushListeners();

  const utm = getUtmParams();
  const safePath =
    options.path ||
    `${window.location.pathname || '/'}${window.location.search ? window.location.search.slice(0, 80) : ''}`;

  queue.push({
    eventType,
    visitorId: getVisitorId(),
    sessionId: getSessionId(),
    path: safePath.slice(0, 180),
    referrer: (document.referrer || '').slice(0, 240),
    utmSource: utm.source,
    utmCampaign: utm.campaign,
    countryHint: getCountryHint(),
    templateId: options.templateId,
    templateGroup: options.templateGroup,
    meta: options.meta,
  });

  if (options.immediate || queue.length >= MAX_BATCH_SIZE) {
    flushAnalyticsEvents();
    return;
  }

  if (!flushTimer) {
    flushTimer = setTimeout(flushAnalyticsEvents, FLUSH_DELAY_MS);
  }
}
