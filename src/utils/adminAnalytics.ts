export const ANALYTICS_EVENT_TYPES = [
  'page_view',
  'template_impression',
  'template_click',
  'template_preview',
  'template_favorite',
  'template_select',
  'template_unlock_open',
  'template_unlock_complete',
  'template_export',
  'pricing_view',
  'checkout_start',
  'signup_complete',
  'login_complete',
  'cta_click',
  'ai_action',
  'online_cv_view',
] as const;

export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];

const ANALYTICS_EVENT_TYPE_SET = new Set<string>(ANALYTICS_EVENT_TYPES);

export function isValidAnalyticsEventType(value: unknown): value is AnalyticsEventType {
  return typeof value === 'string' && ANALYTICS_EVENT_TYPE_SET.has(value.trim());
}

export type AnalyticsRangeKey = '7d' | '14d' | '30d' | '90d' | 'all';

export function resolveRangeDays(range: unknown): { key: AnalyticsRangeKey; days: number | null } {
  const clean = typeof range === 'string' ? range.trim().toLowerCase() : '30d';
  if (clean === '7d' || clean === '7') return { key: '7d', days: 7 };
  if (clean === '14d' || clean === '14') return { key: '14d', days: 14 };
  if (clean === '90d' || clean === '90') return { key: '90d', days: 90 };
  if (clean === 'all') return { key: 'all', days: null };
  return { key: '30d', days: 30 };
}

export interface CountryInfo {
  code: string;
  name: string;
  flag: string;
  continent: string;
}

const COUNTRY_OVERRIDES: Record<string, { name: string; continent: string }> = {
  BJ: { name: 'Bénin', continent: 'Afrique' },
  CI: { name: 'Côte d’Ivoire', continent: 'Afrique' },
  SN: { name: 'Sénégal', continent: 'Afrique' },
  TG: { name: 'Togo', continent: 'Afrique' },
  CM: { name: 'Cameroun', continent: 'Afrique' },
  BF: { name: 'Burkina Faso', continent: 'Afrique' },
  ML: { name: 'Mali', continent: 'Afrique' },
  NE: { name: 'Niger', continent: 'Afrique' },
  GN: { name: 'Guinée', continent: 'Afrique' },
  GA: { name: 'Gabon', continent: 'Afrique' },
  CG: { name: 'Congo', continent: 'Afrique' },
  CD: { name: 'RD Congo', continent: 'Afrique' },
  TD: { name: 'Tchad', continent: 'Afrique' },
  CF: { name: 'Centrafrique', continent: 'Afrique' },
  MR: { name: 'Mauritanie', continent: 'Afrique' },
  MG: { name: 'Madagascar', continent: 'Afrique' },
  MA: { name: 'Maroc', continent: 'Afrique' },
  DZ: { name: 'Algérie', continent: 'Afrique' },
  TN: { name: 'Tunisie', continent: 'Afrique' },
  NG: { name: 'Nigeria', continent: 'Afrique' },
  GH: { name: 'Ghana', continent: 'Afrique' },
  RW: { name: 'Rwanda', continent: 'Afrique' },
  BI: { name: 'Burundi', continent: 'Afrique' },
  FR: { name: 'France', continent: 'Europe' },
  BE: { name: 'Belgique', continent: 'Europe' },
  CH: { name: 'Suisse', continent: 'Europe' },
  LU: { name: 'Luxembourg', continent: 'Europe' },
  DE: { name: 'Allemagne', continent: 'Europe' },
  GB: { name: 'Royaume-Uni', continent: 'Europe' },
  ES: { name: 'Espagne', continent: 'Europe' },
  IT: { name: 'Italie', continent: 'Europe' },
  PT: { name: 'Portugal', continent: 'Europe' },
  NL: { name: 'Pays-Bas', continent: 'Europe' },
  CA: { name: 'Canada', continent: 'Amérique' },
  US: { name: 'États-Unis', continent: 'Amérique' },
  BR: { name: 'Brésil', continent: 'Amérique' },
  HT: { name: 'Haïti', continent: 'Amérique' },
  AE: { name: 'Émirats arabes unis', continent: 'Asie' },
  SA: { name: 'Arabie saoudite', continent: 'Asie' },
  CN: { name: 'Chine', continent: 'Asie' },
  IN: { name: 'Inde', continent: 'Asie' },
  JP: { name: 'Japon', continent: 'Asie' },
  AU: { name: 'Australie', continent: 'Océanie' },
};

const CONTINENT_BY_PREFIX: Array<[string[], string]> = [
  [['DZ', 'AO', 'BJ', 'BW', 'BF', 'BI', 'CM', 'CV', 'CF', 'TD', 'KM', 'CG', 'CD', 'CI', 'DJ', 'EG', 'GQ', 'ER', 'SZ', 'ET', 'GA', 'GM', 'GH', 'GN', 'GW', 'KE', 'LS', 'LR', 'LY', 'MG', 'MW', 'ML', 'MR', 'MU', 'MA', 'MZ', 'NA', 'NE', 'NG', 'RW', 'ST', 'SN', 'SC', 'SL', 'SO', 'ZA', 'SS', 'SD', 'TZ', 'TG', 'TN', 'UG', 'ZM', 'ZW'], 'Afrique'],
  [['FR', 'BE', 'CH', 'LU', 'MC', 'DE', 'GB', 'IE', 'ES', 'PT', 'IT', 'NL', 'AT', 'SE', 'NO', 'DK', 'FI', 'PL', 'CZ', 'RO', 'HU', 'GR', 'UA', 'RU'], 'Europe'],
  [['US', 'CA', 'MX', 'BR', 'AR', 'CL', 'CO', 'PE', 'HT', 'MQ', 'GP', 'GF'], 'Amérique'],
  [['CN', 'JP', 'KR', 'IN', 'SG', 'MY', 'ID', 'TH', 'VN', 'PH', 'AE', 'SA', 'QA', 'TR', 'LB', 'IL'], 'Asie'],
  [['AU', 'NZ', 'NC', 'PF'], 'Océanie'],
];

export function countryCodeToFlag(code: string): string {
  const clean = (code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean) || clean === 'XX' || clean === 'ZZ') return '🌍';
  const offset = 0x1f1e6 - 65;
  return String.fromCodePoint(clean.charCodeAt(0) + offset, clean.charCodeAt(1) + offset);
}

let cachedRegionDisplay: Intl.DisplayNames | null | undefined;
function getRegionDisplayName(code: string): string | null {
  try {
    if (cachedRegionDisplay === undefined) {
      cachedRegionDisplay =
        typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
          ? new Intl.DisplayNames(['fr'], { type: 'region' })
          : null;
    }
    if (!cachedRegionDisplay) return null;
    const label = cachedRegionDisplay.of(code);
    return label && label !== code ? label : null;
  } catch {
    return null;
  }
}

export function getCountryInfo(rawCode: string | null | undefined): CountryInfo {
  const code = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : 'XX';
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1' || code === 'ZZ') {
    return { code: 'XX', name: 'Inconnu / Local', flag: '🌍', continent: 'Autre' };
  }
  const override = COUNTRY_OVERRIDES[code];
  if (override) {
    return { code, name: override.name, flag: countryCodeToFlag(code), continent: override.continent };
  }
  let continent = 'Autre';
  for (const [codes, label] of CONTINENT_BY_PREFIX) {
    if (codes.includes(code)) {
      continent = label;
      break;
    }
  }
  return {
    code,
    name: getRegionDisplayName(code) || code,
    flag: countryCodeToFlag(code),
    continent,
  };
}

export function normalizeCountryCode(raw: unknown): string {
  if (typeof raw !== 'string') return 'XX';
  const clean = raw.trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(clean) && clean !== 'ZZ' && clean !== 'T1') return clean;
  return 'XX';
}

export function extractCountryFromAcceptLanguage(header: unknown): string {
  if (typeof header !== 'string' || !header.trim()) return 'XX';
  const parts = header.split(',');
  for (const part of parts) {
    const langTag = part.split(';')[0]?.trim() || '';
    const match = langTag.match(/^[a-z]{2,3}[-_]([A-Za-z]{2})\b/);
    if (match && match[1]) {
      return normalizeCountryCode(match[1]);
    }
  }
  return 'XX';
}

export function sanitizeAnalyticsPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim().slice(0, 180);
  if (!trimmed) return '/';
  const withoutQuery = trimmed.split('#')[0]?.slice(0, 180) || '/';
  return withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
}

export function extractReferrerHost(referrer: unknown, ownHost?: string): string {
  if (typeof referrer !== 'string' || !referrer.trim()) return 'direct';
  try {
    const url = new URL(referrer.trim());
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (!host) return 'direct';
    if (ownHost) {
      const cleanOwn = ownHost.toLowerCase().replace(/^www\./, '').split(':')[0];
      if (cleanOwn && (host === cleanOwn || host.endsWith(`.${cleanOwn}`))) {
        return 'direct';
      }
    }
    return host.slice(0, 80);
  } catch {
    return 'direct';
  }
}

export function detectDeviceType(userAgent: unknown): 'mobile' | 'tablet' | 'desktop' {
  const ua = typeof userAgent === 'string' ? userAgent.toLowerCase() : '';
  if (!ua) return 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile|wpdesktop/i.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

export function detectBrowser(userAgent: unknown): string {
  const ua = typeof userAgent === 'string' ? userAgent : '';
  if (!ua) return 'Autre';
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/OPR\/|Opera/i.test(ua)) return 'Opera';
  if (/SamsungBrowser/i.test(ua)) return 'Samsung Internet';
  if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) return 'Chrome';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari';
  return 'Autre';
}

export function detectOs(userAgent: unknown): string {
  const ua = typeof userAgent === 'string' ? userAgent : '';
  if (!ua) return 'Autre';
  if (/Windows NT/i.test(ua)) return 'Windows';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua)) return 'Linux';
  if (/CrOS/i.test(ua)) return 'ChromeOS';
  return 'Autre';
}

export function computeCtr(clicks: number, impressions: number): number {
  if (!Number.isFinite(clicks) || !Number.isFinite(impressions) || impressions <= 0 || clicks <= 0) {
    return 0;
  }
  return Math.round(Math.min(100, (clicks / impressions) * 100) * 100) / 100;
}

export function computeRatePct(numerator: number, denominator: number): number {
  if (
    !Number.isFinite(numerator) ||
    !Number.isFinite(denominator) ||
    denominator <= 0 ||
    numerator <= 0
  ) {
    return 0;
  }
  return Math.round((numerator / denominator) * 10000) / 100;
}

export function computeDeltaPct(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function computeMovingAverage(values: number[], windowSize = 7): number[] {
  const safeWindow = Math.max(1, Math.floor(windowSize));
  return values.map((_, idx) => {
    const start = Math.max(0, idx - safeWindow + 1);
    const slice = values.slice(start, idx + 1);
    const sum = slice.reduce((acc, v) => acc + (Number.isFinite(v) ? v : 0), 0);
    return Math.round((sum / slice.length) * 100) / 100;
  });
}

export interface ForecastPoint {
  date: string;
  predicted: number;
  lower: number;
  upper: number;
}

export interface ForecastResult {
  slope: number;
  intercept: number;
  rSquared: number;
  growthPct: number;
  projectedTotal: number;
  historicalAvg: number;
  confidenceLabel: 'Élevée' | 'Moyenne' | 'Faible';
  points: ForecastPoint[];
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const base = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setUTCDate(fallback.getUTCDate() + deltaDays);
    return fallback.toISOString().slice(0, 10);
  }
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return base.toISOString().slice(0, 10);
}

/**
 * Computes damped OLS linear regression forecast with 95% residual confidence bounds.
 */
export function forecastSeries(
  history: Array<{ date: string; value: number }>,
  horizonDays: number = 14
): ForecastResult {
  const cleanHorizon = Math.max(1, Math.min(90, Math.floor(horizonDays)));
  if (history.length === 0) {
    return {
      slope: 0,
      intercept: 0,
      rSquared: 0,
      growthPct: 0,
      projectedTotal: 0,
      historicalAvg: 0,
      confidenceLabel: 'Faible',
      points: [],
    };
  }

  const ys = history.map((h) => (Number.isFinite(h.value) && h.value >= 0 ? h.value : 0));
  const n = ys.length;
  const meanY = ys.reduce((s, v) => s + v, 0) / n;
  const lastDate = history[n - 1]!.date;

  if (n === 1) {
    const base = Math.round(ys[0]! * 100) / 100;
    const points: ForecastPoint[] = Array.from({ length: cleanHorizon }, (_, idx) => ({
      date: addDaysIso(lastDate, idx + 1),
      predicted: base,
      lower: Math.max(0, Math.round(base * 0.7 * 100) / 100),
      upper: Math.round(base * 1.3 * 100) / 100,
    }));
    return {
      slope: 0,
      intercept: base,
      rSquared: 0,
      growthPct: 0,
      projectedTotal: Math.round(points.reduce((s, p) => s + p.predicted, 0)),
      historicalAvg: Math.round(meanY * 100) / 100,
      confidenceLabel: 'Faible',
      points,
    };
  }

  const meanX = (n - 1) / 2;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = i - meanX;
    num += dx * (ys[i]! - meanY);
    den += dx * dx;
  }
  const slope = den > 0 ? num / den : 0;
  const intercept = meanY - slope * meanX;

  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const fit = intercept + slope * i;
    const diff = ys[i]! - fit;
    ssRes += diff * diff;
    const totDiff = ys[i]! - meanY;
    ssTot += totDiff * totDiff;
  }
  const rSquared = ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;
  const stdErr = n > 2 ? Math.sqrt(ssRes / (n - 2)) : 0;

  // Slightly damp extreme slopes for long-horizon stability
  const damping = 0.96;
  const lastFit = Math.max(0, intercept + slope * (n - 1));
  const points: ForecastPoint[] = [];
  let projectedTotal = 0;

  for (let h = 1; h <= cleanHorizon; h++) {
    const dampSum = ((1 - Math.pow(damping, h)) / (1 - damping)) * damping;
    const rawPred = lastFit + slope * dampSum;
    const predicted = Math.max(0, Math.round(rawPred * 100) / 100);
    const spread = 1.645 * stdErr * Math.sqrt(1 + h / Math.max(7, n));
    const lower = Math.max(0, Math.round((predicted - spread) * 100) / 100);
    const upper = Math.round((predicted + spread) * 100) / 100;
    projectedTotal += predicted;
    points.push({
      date: addDaysIso(lastDate, h),
      predicted,
      lower,
      upper,
    });
  }

  const endPred = points[points.length - 1]?.predicted ?? 0;
  const growthPct =
    meanY > 0
      ? Math.round(((endPred - meanY) / meanY) * 1000) / 10
      : endPred > 0
        ? 100
        : 0;

  const confidenceLabel: ForecastResult['confidenceLabel'] =
    n >= 14 && rSquared >= 0.55 ? 'Élevée' : n >= 7 && rSquared >= 0.25 ? 'Moyenne' : 'Faible';

  return {
    slope: Math.round(slope * 1000) / 1000,
    intercept: Math.round(intercept * 100) / 100,
    rSquared: Math.round(rSquared * 1000) / 1000,
    growthPct,
    projectedTotal: Math.round(projectedTotal),
    historicalAvg: Math.round(meanY * 100) / 100,
    confidenceLabel,
    points,
  };
}

export interface AnomalyPoint {
  date: string;
  value: number;
  zScore: number;
  kind: 'spike' | 'drop';
}

export function detectAnomalies(
  series: Array<{ date: string; value: number }>,
  zThreshold = 2.0
): AnomalyPoint[] {
  if (series.length < 5) return [];
  const vals = series.map((s) => (Number.isFinite(s.value) ? s.value : 0));
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const variance = vals.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / vals.length;
  const std = Math.sqrt(variance);
  if (std <= 0) return [];

  const anomalies: AnomalyPoint[] = [];
  for (const point of series) {
    const z = (point.value - mean) / std;
    if (Math.abs(z) >= zThreshold) {
      anomalies.push({
        date: point.date,
        value: point.value,
        zScore: Math.round(z * 100) / 100,
        kind: z > 0 ? 'spike' : 'drop',
      });
    }
  }
  return anomalies.sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));
}

export interface AnalyticsInsight {
  id: string;
  tone: 'positive' | 'warning' | 'info';
  title: string;
  detail: string;
}

export function buildDeterministicInsights(params: {
  topCountry?: { name: string; flag: string; views: number; sharePct: number } | null;
  topCtrTemplate?: { name: string; ctr: number; clicks: number; impressions: number } | null;
  underexposedTemplate?: { name: string; ctr: number; impressions: number } | null;
  peakSlot?: { dayLabel: string; hour: number; count: number } | null;
  trafficForecast?: ForecastResult | null;
  revenueForecast?: ForecastResult | null;
  topDevice?: { device: string; sharePct: number } | null;
  anomaliesCount?: number;
}): AnalyticsInsight[] {
  const insights: AnalyticsInsight[] = [];

  if (params.topCountry && params.topCountry.views > 0) {
    insights.push({
      id: 'top-country',
      tone: 'info',
      title: `Marché leader : ${params.topCountry.flag} ${params.topCountry.name}`,
      detail: `${params.topCountry.sharePct.toFixed(1)} % du trafic suivi (${params.topCountry.views.toLocaleString('fr-FR')} vues). Priorisez vos campagnes et moyens de paiement sur cette zone.`,
    });
  }

  if (params.topCtrTemplate && params.topCtrTemplate.impressions >= 3 && params.topCtrTemplate.ctr > 0) {
    insights.push({
      id: 'top-ctr',
      tone: 'positive',
      title: `Meilleur CTR : ${params.topCtrTemplate.name}`,
      detail: `${params.topCtrTemplate.ctr.toFixed(2)} % de taux de clic (${params.topCtrTemplate.clicks} clics sur ${params.topCtrTemplate.impressions} impressions). Mettez-le en avant dans les Pass.`,
    });
  }

  if (params.underexposedTemplate && params.underexposedTemplate.impressions >= 5) {
    insights.push({
      id: 'underexposed',
      tone: 'warning',
      title: `Modèle à optimiser : ${params.underexposedTemplate.name}`,
      detail: `CTR faible (${params.underexposedTemplate.ctr.toFixed(2)} %) malgré ${params.underexposedTemplate.impressions} impressions. Testez un autre aperçu ou ajustez son tarif.`,
    });
  }

  if (params.trafficForecast && params.trafficForecast.projectedTotal > 0) {
    const sign = params.trafficForecast.growthPct >= 0 ? '+' : '';
    insights.push({
      id: 'traffic-forecast',
      tone: params.trafficForecast.growthPct >= 0 ? 'positive' : 'warning',
      title: `Prévision trafic (+14j) : ${params.trafficForecast.projectedTotal.toLocaleString('fr-FR')} vues`,
      detail: `Tendance estimée de ${sign}${params.trafficForecast.growthPct.toFixed(1)} % (fiabilité ${params.trafficForecast.confidenceLabel}, R² = ${params.trafficForecast.rSquared.toFixed(2)}).`,
    });
  }

  if (params.revenueForecast && params.revenueForecast.projectedTotal > 0) {
    insights.push({
      id: 'revenue-forecast',
      tone: 'positive',
      title: `Revenus projetés (+14j) : ${params.revenueForecast.projectedTotal.toLocaleString('fr-FR')} FCFA`,
      detail: `Basé sur l’historique FedaPay réel (moyenne ${Math.round(params.revenueForecast.historicalAvg).toLocaleString('fr-FR')} FCFA/jour).`,
    });
  }

  if (params.peakSlot && params.peakSlot.count > 0) {
    insights.push({
      id: 'peak-slot',
      tone: 'info',
      title: `Pic d’activité : ${params.peakSlot.dayLabel} à ${String(params.peakSlot.hour).padStart(2, '0')}h`,
      detail: `Créneau le plus actif (${params.peakSlot.count} événements). Idéal pour vos relances email ou annonces.`,
    });
  }

  if (params.topDevice && params.topDevice.sharePct > 0) {
    insights.push({
      id: 'top-device',
      tone: 'info',
      title: `Usage dominant : ${params.topDevice.device}`,
      detail: `${params.topDevice.sharePct.toFixed(1)} % des sessions enregistrées proviennent de ce type d’appareil.`,
    });
  }

  if (params.anomaliesCount && params.anomaliesCount > 0) {
    insights.push({
      id: 'anomalies',
      tone: 'warning',
      title: `${params.anomaliesCount} variation${params.anomaliesCount > 1 ? 's' : ''} inhabituelle${params.anomaliesCount > 1 ? 's' : ''} détectée${params.anomaliesCount > 1 ? 's' : ''}`,
      detail: 'Des pics ou creux significatifs (z-score ≥ 2) ont été repérés sur la courbe de trafic.',
    });
  }

  return insights;
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",;\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvReport(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((r) => r.map(escapeCsvCell).join(';')),
  ];
  return '\uFEFF' + lines.join('\r\n');
}

export interface AdminAnalyticsPayload {
  range: AnalyticsRangeKey;
  generatedAt: string;
  trackingActive: boolean;
  kpis: {
    pageViews: number;
    pageViewsDelta: number | null;
    uniqueVisitors: number;
    uniqueVisitorsDelta: number | null;
    sessions: number;
    eventsTotal: number;
    templateImpressions: number;
    templateClicks: number;
    templatePreviews: number;
    templateFavorites: number;
    templateExports: number;
    globalCtr: number;
    globalCtrDelta: number | null;
    avgActionsPerSession: number;
    pagesPerSession: number;
    signupsPeriod: number;
    signupsDelta: number | null;
    cvsPeriod: number;
    cvsDelta: number | null;
    revenuePeriodXof: number;
    revenueDelta: number | null;
    paymentsApprovedPeriod: number;
    visitorToSignupRate: number;
    signupToPaidRate: number;
    arpuXof: number;
    activeSubscriptions: number;
    estimatedMrrXof: number;
    countriesCount: number;
  };
  dailySeries: Array<{
    date: string;
    pageViews: number;
    uniqueVisitors: number;
    templateImpressions: number;
    templateClicks: number;
    ctr: number;
    signups: number;
    cvsCreated: number;
    revenueXof: number;
    paymentsCount: number;
    aiActions: number;
    trafficMa7: number;
    revenueMa7: number;
  }>;
  forecasts: {
    traffic14d: ForecastResult;
    traffic30d: ForecastResult;
    signups14d: ForecastResult;
    revenue14d: ForecastResult;
    revenue30d: ForecastResult;
    cvs14d: ForecastResult;
  };
  countries: Array<{
    code: string;
    name: string;
    flag: string;
    continent: string;
    views: number;
    uniqueVisitors: number;
    clicks: number;
    signups: number;
    sharePct: number;
    ctr: number;
  }>;
  continents: Array<{
    continent: string;
    views: number;
    sharePct: number;
  }>;
  cities: Array<{
    city: string;
    region: string;
    countryCode: string;
    views: number;
  }>;
  templates: Array<{
    templateId: string;
    name: string;
    group: string;
    impressions: number;
    clicks: number;
    previews: number;
    favorites: number;
    selects: number;
    unlocks: number;
    exports: number;
    cvsInDb: number;
    ctr: number;
    conversionRate: number;
  }>;
  templateGroups: Array<{
    group: string;
    label: string;
    impressions: number;
    clicks: number;
    cvsInDb: number;
    ctr: number;
  }>;
  devices: Array<{
    device: string;
    label: string;
    views: number;
    clicks: number;
    impressions: number;
    ctr: number;
    sharePct: number;
  }>;
  browsers: Array<{ name: string; count: number; sharePct: number }>;
  operatingSystems: Array<{ name: string; count: number; sharePct: number }>;
  referrers: Array<{ source: string; views: number; visitors: number; sharePct: number }>;
  utmCampaigns: Array<{ source: string; campaign: string; views: number; clicks: number }>;
  topPages: Array<{ path: string; views: number; visitors: number; sharePct: number }>;
  funnel: Array<{
    step: string;
    label: string;
    count: number;
    rateFromPrev: number;
    rateFromStart: number;
  }>;
  heatmap: Array<{
    dayOfWeek: number; // 0 = Dim ... 6 = Sam
    dayLabel: string;
    hours: number[]; // length 24
  }>;
  aiActions: Array<{ actionKey: string; count: number; credits: number }>;
  planBreakdown: Array<{
    planKey: string;
    planName: string;
    activeCount: number;
    revenueXof: number;
  }>;
  anomalies: {
    traffic: AnomalyPoint[];
    revenue: AnomalyPoint[];
  };
  insights: AnalyticsInsight[];
  recentEvents: Array<{
    id: string;
    eventType: string;
    path: string;
    countryCode: string;
    deviceType: string;
    templateId: string | null;
    referrerHost: string;
    createdAt: string;
  }>;
}
