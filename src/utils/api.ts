import {
  OFFLINE_MESSAGE,
  isBrowserOffline,
  isNetworkOfflineError,
  isTechnicalApiError,
  reportNetworkStatus,
} from './networkStatus';

const RAW_API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const USER_GROQ_KEY_STORAGE = 'wmcv.user_groq_api_key';

export class SilentApiError extends Error {
  readonly silent = true;
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'SilentApiError';
    this.status = status;
  }
}

export function getUserGroqApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(USER_GROQ_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setUserGroqApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = key.trim();
    if (clean) {
      window.localStorage.setItem(USER_GROQ_KEY_STORAGE, clean);
    } else {
      window.localStorage.removeItem(USER_GROQ_KEY_STORAGE);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function clearUserGroqApiKey(): void {
  setUserGroqApiKey('');
}

export function withUserGroqHeaders(
  init?: HeadersInit
): Headers {
  const headers = new Headers(init);
  const userKey = getUserGroqApiKey();
  if (userKey) {
    headers.set('X-Groq-Api-Key', userKey);
  }
  return headers;
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return RAW_API_BASE ? `${RAW_API_BASE}${normalized}` : normalized;
}

export function isAbortTimeoutError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { name?: string };
  return err.name === 'AbortError' || err.name === 'TimeoutError';
}

export async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  options: { timeoutMs?: number; retries?: number; retryDelayMs?: number } = {}
): Promise<Response> {
  if (isBrowserOffline()) {
    reportNetworkStatus(true);
    throw new Error(OFFLINE_MESSAGE);
  }

  const timeoutMs = options.timeoutMs ?? 12000;
  const method = String(init.method || 'GET').toUpperCase();
  const retries = Math.max(0, options.retries ?? (method === 'GET' ? 1 : 0));
  const retryDelayMs = options.retryDelayMs ?? 700;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(input, {
        ...init,
        signal: init.signal ?? controller.signal,
      });
      reportNetworkStatus(false);
      // Silent retry once on transient HTTP 429 rate-limit for idempotent requests
      if (response.status === 429 && attempt < retries) {
        const retryAfterRaw = response.headers.get('retry-after');
        const retryAfterSec = retryAfterRaw ? Number(retryAfterRaw) : NaN;
        const delay = Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? Math.min(2000, Math.round(retryAfterSec * 1000))
          : retryDelayMs;
        await new Promise((resolve) => window.setTimeout(resolve, delay));
        continue;
      }
      return response;
    } catch (error) {
      if (isNetworkOfflineError(error)) {
        reportNetworkStatus(true);
        throw new Error(OFFLINE_MESSAGE);
      }
      lastError = error;
      if (attempt < retries) {
        await new Promise((resolve) => window.setTimeout(resolve, retryDelayMs));
        continue;
      }
    } finally {
      window.clearTimeout(timer);
    }
  }
  throw lastError;
}

export interface ParseApiJsonOptions<T> {
  /** Si fourni, renvoie cette valeur sans lever d'erreur quand l'API est indisponible / HTML / HTTP 429+. */
  silentFallback?: T;
}

export async function parseApiJson<T = Record<string, unknown>>(
  res: Response,
  fallbackError: string,
  options?: ParseApiJsonOptions<T>
): Promise<T> {
  const hasFallback = Boolean(options && 'silentFallback' in options);
  const contentType = res.headers.get('content-type') || '';

  if (!contentType.includes('application/json')) {
    if (hasFallback) {
      return options!.silentFallback as T;
    }
    throw new SilentApiError(fallbackError, res.status);
  }

  let data: (T & { error?: string }) | null = null;
  try {
    data = (await res.json()) as T & { error?: string };
  } catch {
    if (hasFallback) {
      return options!.silentFallback as T;
    }
    throw new SilentApiError(fallbackError, res.status);
  }

  if (!res.ok) {
    if (hasFallback && (res.status === 429 || res.status >= 502)) {
      return options!.silentFallback as T;
    }
    const rawMsg = typeof data?.error === 'string' ? data.error.trim() : '';
    const safeMsg = rawMsg && !isTechnicalApiError(rawMsg) ? rawMsg : fallbackError;
    if (res.status === 429 || res.status >= 502) {
      throw new SilentApiError(safeMsg, res.status);
    }
    throw new Error(safeMsg);
  }

  return data as T;
}
