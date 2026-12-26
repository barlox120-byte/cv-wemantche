import {
  OFFLINE_MESSAGE,
  isBrowserOffline,
  isNetworkOfflineError,
  reportNetworkStatus,
} from './networkStatus';

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const USER_GROQ_KEY_STORAGE = 'wmcv.user_groq_api_key';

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
  const retries = Math.max(0, options.retries ?? 0);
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

export async function parseApiJson<T = Record<string, unknown>>(
  res: Response,
  fallbackError: string
): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (
      res.status === 200 ||
      res.status === 404 ||
      res.status === 405 ||
      res.status === 502 ||
      contentType.includes('text/html')
    ) {
      throw new Error(
        `Le serveur API (/api) n'est pas actif sur cet hébergement (réponse HTML au lieu de JSON, HTTP ${res.status}). Ce site statique nécessite l'exécution de server.ts (Node.js) ou la configuration de VITE_API_BASE_URL.`
      );
    }
    throw new Error(`${fallbackError} (HTTP ${res.status})`);
  }

  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || fallbackError);
  }
  return data;
}
