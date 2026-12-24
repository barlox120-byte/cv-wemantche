export const MAX_DOWNLOADS_PER_TEMPLATE = 4;
export const MAX_DISTINCT_TEMPLATES = 4;
export const MAX_TOTAL_CV_DOWNLOADS = 16;

export type CvDownloadQuotaMap = Record<string, number>;

export type CvDownloadBlockReason = 'template_limit' | 'model_limit' | 'total_limit';

export interface CvDownloadQuotaStatus {
  ok: boolean;
  reason?: CvDownloadBlockReason;
  bypassed: boolean;
  templateUsed: number;
  templateRemaining: number;
  distinctUsed: number;
  maxModels: number;
  totalUsed: number;
  totalRemaining: number;
  maxPerTemplate: number;
  maxTotal: number;
}

const STORAGE_PREFIX = 'wmcv.cv_download_quotas';

export function getDownloadQuotaStorageKey(userId?: string | null): string {
  const cleanId = typeof userId === 'string' && userId.trim() ? userId.trim() : 'guest';
  return `${STORAGE_PREFIX}.${cleanId}`;
}

export function sanitizeDownloadQuotas(raw: unknown): CvDownloadQuotaMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: CvDownloadQuotaMap = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!key.trim()) continue;
    const num = typeof value === 'number' ? value : Number(value);
    if (Number.isFinite(num) && num > 0) {
      result[key] = Math.floor(num);
    }
  }
  return result;
}

export function getTemplateDownloadsUsed(
  quotas: CvDownloadQuotaMap,
  templateId: string
): number {
  const raw = quotas[templateId];
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return 0;
  return Math.floor(raw);
}

export function getTemplateDownloadsRemaining(
  quotas: CvDownloadQuotaMap,
  templateId: string
): number {
  return Math.max(0, MAX_DOWNLOADS_PER_TEMPLATE - getTemplateDownloadsUsed(quotas, templateId));
}

export function getDistinctTemplatesUsed(quotas: CvDownloadQuotaMap): number {
  let count = 0;
  for (const value of Object.values(quotas)) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      count += 1;
    }
  }
  return count;
}

export function getTotalDownloadsUsed(quotas: CvDownloadQuotaMap): number {
  let total = 0;
  for (const value of Object.values(quotas)) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      total += Math.floor(value);
    }
  }
  return total;
}

export function getTotalDownloadsRemaining(quotas: CvDownloadQuotaMap): number {
  return Math.max(0, MAX_TOTAL_CV_DOWNLOADS - getTotalDownloadsUsed(quotas));
}

export function canDownloadWithQuota(params: {
  templateId: string;
  quotas: CvDownloadQuotaMap;
  isAdmin?: boolean;
}): CvDownloadQuotaStatus {
  const { templateId, quotas, isAdmin = false } = params;
  const templateUsed = getTemplateDownloadsUsed(quotas, templateId);
  const templateRemaining = Math.max(0, MAX_DOWNLOADS_PER_TEMPLATE - templateUsed);
  const distinctUsed = getDistinctTemplatesUsed(quotas);
  const totalUsed = getTotalDownloadsUsed(quotas);
  const totalRemaining = Math.max(0, MAX_TOTAL_CV_DOWNLOADS - totalUsed);

  if (isAdmin) {
    return {
      ok: true,
      bypassed: true,
      templateUsed,
      templateRemaining,
      distinctUsed,
      maxModels: MAX_DISTINCT_TEMPLATES,
      totalUsed,
      totalRemaining,
      maxPerTemplate: MAX_DOWNLOADS_PER_TEMPLATE,
      maxTotal: MAX_TOTAL_CV_DOWNLOADS,
    };
  }

  if (totalUsed >= MAX_TOTAL_CV_DOWNLOADS) {
    return {
      ok: false,
      reason: 'total_limit',
      bypassed: false,
      templateUsed,
      templateRemaining,
      distinctUsed,
      maxModels: MAX_DISTINCT_TEMPLATES,
      totalUsed,
      totalRemaining: 0,
      maxPerTemplate: MAX_DOWNLOADS_PER_TEMPLATE,
      maxTotal: MAX_TOTAL_CV_DOWNLOADS,
    };
  }

  if (templateUsed >= MAX_DOWNLOADS_PER_TEMPLATE) {
    return {
      ok: false,
      reason: 'template_limit',
      bypassed: false,
      templateUsed,
      templateRemaining: 0,
      distinctUsed,
      maxModels: MAX_DISTINCT_TEMPLATES,
      totalUsed,
      totalRemaining,
      maxPerTemplate: MAX_DOWNLOADS_PER_TEMPLATE,
      maxTotal: MAX_TOTAL_CV_DOWNLOADS,
    };
  }

  if (templateUsed === 0 && distinctUsed >= MAX_DISTINCT_TEMPLATES) {
    return {
      ok: false,
      reason: 'model_limit',
      bypassed: false,
      templateUsed,
      templateRemaining,
      distinctUsed,
      maxModels: MAX_DISTINCT_TEMPLATES,
      totalUsed,
      totalRemaining,
      maxPerTemplate: MAX_DOWNLOADS_PER_TEMPLATE,
      maxTotal: MAX_TOTAL_CV_DOWNLOADS,
    };
  }

  return {
    ok: true,
    bypassed: false,
    templateUsed,
    templateRemaining,
    distinctUsed,
    maxModels: MAX_DISTINCT_TEMPLATES,
    totalUsed,
    totalRemaining,
    maxPerTemplate: MAX_DOWNLOADS_PER_TEMPLATE,
    maxTotal: MAX_TOTAL_CV_DOWNLOADS,
  };
}

export function incrementTemplateDownload(
  quotas: CvDownloadQuotaMap,
  templateId: string
): CvDownloadQuotaMap {
  const next = sanitizeDownloadQuotas(quotas);
  const current = getTemplateDownloadsUsed(next, templateId);
  next[templateId] = current + 1;
  return next;
}

export function resetTemplateDownloads(
  quotas: CvDownloadQuotaMap,
  templateId: string
): CvDownloadQuotaMap {
  const next = sanitizeDownloadQuotas(quotas);
  delete next[templateId];
  return next;
}

export function loadDownloadQuotas(userId?: string | null): CvDownloadQuotaMap {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(getDownloadQuotaStorageKey(userId));
    if (!raw) return {};
    return sanitizeDownloadQuotas(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveDownloadQuotas(
  userId: string | null | undefined,
  quotas: CvDownloadQuotaMap
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      getDownloadQuotaStorageKey(userId),
      JSON.stringify(sanitizeDownloadQuotas(quotas))
    );
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

export function clearAllDownloadQuotaStorage(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(`${STORAGE_PREFIX}.`)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors.
  }
}
