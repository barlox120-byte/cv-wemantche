export async function parseApiJson<T = Record<string, unknown>>(
  res: Response,
  fallbackError: string
): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (res.status === 404 || res.status === 405 || res.status === 502) {
      throw new Error(
        "Ce service d'assistance IA nécessite un serveur Node.js actif (non disponible en hébergement statique pur)."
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
