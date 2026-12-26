export const OFFLINE_MESSAGE = 'Environnement déconnecté';
export const NETWORK_STATUS_EVENT = 'wmcv:network-status';
export const NETWORK_RETRY_EVENT = 'wmcv:network-retry';

const NETWORK_ERROR_PATTERN =
  /err_internet_disconnected|net::err_(?:internet_disconnected|network_changed|connection_refused|name_not_resolved|address_unreachable)|failed to fetch|networkerror|network request failed|load failed|environnement d[ée]connect[ée]/i;

const TECHNICAL_API_ERROR_PATTERN =
  /serveur api|r[ée]ponse html|au lieu de json|vite_api_base_url|server\.ts|http\s*(?:429|502|503|504)|too many requests|base postgresql|postgresql non configur|non configur[ée]e? sur le serveur|unexpected token\s+['"]?<|is not valid json|site statique n[ée]cessite/i;

export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function isNetworkOfflineError(error: unknown): boolean {
  if (isBrowserOffline()) return true;
  if (!error) return false;
  if (typeof error === 'string') {
    return NETWORK_ERROR_PATTERN.test(error);
  }
  if (error instanceof Error) {
    if (NETWORK_ERROR_PATTERN.test(error.message)) return true;
    if (error.name === 'TypeError' && /fetch|network|load/i.test(error.message)) {
      return true;
    }
    return false;
  }
  if (typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && NETWORK_ERROR_PATTERN.test(msg)) return true;
  }
  return false;
}

export function isTechnicalApiError(error: unknown): boolean {
  if (!error) return false;
  if (typeof error === 'string') {
    return TECHNICAL_API_ERROR_PATTERN.test(error);
  }
  if (typeof error === 'object') {
    const obj = error as { silent?: unknown; message?: unknown };
    if (obj.silent === true) return true;
    if (typeof obj.message === 'string' && TECHNICAL_API_ERROR_PATTERN.test(obj.message)) {
      return true;
    }
  }
  return false;
}

export function formatApiErrorMessage(error: unknown, fallback: string): string {
  if (isNetworkOfflineError(error)) return OFFLINE_MESSAGE;
  if (isTechnicalApiError(error)) return fallback;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

export function reportNetworkStatus(offline: boolean): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') {
    return;
  }
  window.dispatchEvent(
    new CustomEvent<{ offline: boolean }>(NETWORK_STATUS_EVENT, {
      detail: { offline },
    })
  );
}

export function triggerNetworkRetry(): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') {
    return;
  }
  window.dispatchEvent(new CustomEvent(NETWORK_RETRY_EVENT));
}
