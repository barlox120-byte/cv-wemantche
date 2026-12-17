const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return RAW_API_BASE ? `${RAW_API_BASE}${normalized}` : normalized;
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
