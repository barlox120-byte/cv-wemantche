import {
  OFFLINE_MESSAGE,
  isBrowserOffline,
  isNetworkOfflineError,
  isTechnicalApiError,
  reportNetworkStatus,
} from './networkStatus';

const RAW_API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const USER_GROQ_KEY_STORAGE = 'wmcv.user_groq_api_key';
const USER_GEMINI_KEYS_STORAGE = 'wmcv.user_gemini_api_keys';
const PREFERRED_AI_MODEL_STORAGE = 'wmcv.preferred_ai_model';

let activeApiAuthToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  const clean = typeof token === 'string' ? token.trim() : '';
  activeApiAuthToken = clean || null;
}

export function getApiAuthToken(): string | null {
  return activeApiAuthToken;
}

function readSecretStorage(key: string): string {
  if (typeof window === 'undefined') return '';
  try {
    const sessionVal = window.sessionStorage.getItem(key);
    if (sessionVal && sessionVal.trim()) return sessionVal.trim();
    // One-time migration: move any legacy plaintext key out of localStorage into sessionStorage
    const legacyVal = window.localStorage.getItem(key);
    if (legacyVal && legacyVal.trim()) {
      window.sessionStorage.setItem(key, legacyVal.trim());
      window.localStorage.removeItem(key);
      return legacyVal.trim();
    }
    return '';
  } catch {
    return '';
  }
}

function writeSecretStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    // Always purge legacy persistent copy
    window.localStorage.removeItem(key);
    if (value) {
      window.sessionStorage.setItem(key, value);
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // ignore storage quota errors
  }
}

export type PreferredAiModel =
  | ''
  | 'gemini-helium'
  | 'gemini-3.5-flash-lite'
  | 'gemini-4-hydrogen'
  | 'groq';

export const AI_MODEL_OPTIONS: ReadonlyArray<{
  id: PreferredAiModel;
  label: string;
  shortLabel: string;
}> = [
  { id: '', label: 'Auto (Gemini Flash Lite)', shortLabel: 'Auto' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite (gratuit)', shortLabel: 'Flash Lite' },
  { id: 'gemini-helium', label: 'Gemini Helium (gratuit)', shortLabel: 'Gemini Helium' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (gratuit)', shortLabel: 'Gemini Hydrogen' },
  { id: 'groq', label: 'Groq Qwen 3.8 27B', shortLabel: 'Groq Qwen' },
];

const VALID_PREFERRED_AI_MODELS = new Set<string>(
  AI_MODEL_OPTIONS.map((opt) => opt.id).filter(Boolean)
);

export function getPreferredAiModel(): PreferredAiModel {
  if (typeof window === 'undefined') return '';
  try {
    const raw = (window.localStorage.getItem(PREFERRED_AI_MODEL_STORAGE) || '').trim();
    return VALID_PREFERRED_AI_MODELS.has(raw) ? (raw as PreferredAiModel) : '';
  } catch {
    return '';
  }
}

export function setPreferredAiModel(model: PreferredAiModel): void {
  if (typeof window === 'undefined') return;
  try {
    if (model && VALID_PREFERRED_AI_MODELS.has(model)) {
      window.localStorage.setItem(PREFERRED_AI_MODEL_STORAGE, model);
    } else {
      window.localStorage.removeItem(PREFERRED_AI_MODEL_STORAGE);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getUserGeminiApiKeys(): string[] {
  try {
    const raw = readSecretStorage(USER_GEMINI_KEYS_STORAGE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((k) => String(k || '').trim()).filter(Boolean).slice(0, 3);
    }
    return [];
  } catch {
    return [];
  }
}

export function setUserGeminiApiKeys(keys: string[]): void {
  const clean = keys.map((k) => String(k || '').trim()).filter(Boolean).slice(0, 3);
  writeSecretStorage(
    USER_GEMINI_KEYS_STORAGE,
    clean.length > 0 ? JSON.stringify(clean) : ''
  );
}

export function clearUserGeminiApiKeys(): void {
  setUserGeminiApiKeys([]);
}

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
  return readSecretStorage(USER_GROQ_KEY_STORAGE);
}

export function setUserGroqApiKey(key: string): void {
  writeSecretStorage(USER_GROQ_KEY_STORAGE, key.trim());
}

export function clearUserGroqApiKey(): void {
  setUserGroqApiKey('');
}

export function withUserGroqHeaders(
  init?: HeadersInit
): Headers {
  const headers = new Headers(init);
  if (!headers.has('Authorization') && activeApiAuthToken) {
    headers.set('Authorization', `Bearer ${activeApiAuthToken}`);
  }
  const userKey = getUserGroqApiKey();
  if (userKey) {
    headers.set('X-Groq-Api-Key', userKey);
  }
  const geminiKeys = getUserGeminiApiKeys();
  if (geminiKeys.length > 0) {
    headers.set('X-Gemini-Api-Keys', JSON.stringify(geminiKeys));
  }
  const modelPref = getPreferredAiModel();
  if (modelPref) {
    headers.set('X-AI-Model', modelPref);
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
