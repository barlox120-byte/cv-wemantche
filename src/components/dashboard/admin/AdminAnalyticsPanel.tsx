import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  BarChart3,
  Clock,
  CreditCard,
  Download,
  FileJson,
  Filter,
  Globe,
  Info,
  Layers,
  Lightbulb,
  MapPin,
  Monitor,
  MousePointerClick,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWemantche } from '../../../context/WemantcheContext';
import { CV_GALLERY_GROUPS, CV_TEMPLATES } from '../../../data/cvTemplates';
import {
  buildCsvReport,
  buildDeterministicInsights,
  computeCtr,
  detectAnomalies,
  getCountryInfo,
  type AdminAnalyticsPayload,
  type AnalyticsRangeKey,
  type ForecastResult,
} from '../../../utils/adminAnalytics';

type AnalyticsSubTab = 'overview' | 'geo' | 'templates' | 'audience' | 'revenue';
type ForecastMetric = 'traffic' | 'revenue' | 'signups' | 'cvs';
type ForecastHorizon = 14 | 30;
type TemplateSortKey =
  | 'clicks'
  | 'impressions'
  | 'ctr'
  | 'previews'
  | 'favorites'
  | 'selects'
  | 'unlocks'
  | 'exports'
  | 'cvsInDb'
  | 'conversionRate';

const RANGE_OPTIONS: Array<{ key: AnalyticsRangeKey; label: string }> = [
  { key: '7d', label: '7 jours' },
  { key: '14d', label: '14 jours' },
  { key: '30d', label: '30 jours' },
  { key: '90d', label: '90 jours' },
  { key: 'all', label: 'Tout' },
];

const SUB_TABS: Array<{
  id: AnalyticsSubTab;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { id: 'overview', label: 'Aperçu & Prédictions', icon: TrendingUp },
  { id: 'geo', label: 'Pays & Trafic', icon: Globe },
  { id: 'templates', label: 'Modèles & CTR', icon: MousePointerClick },
  { id: 'audience', label: 'Entonnoir & Audience', icon: Filter },
  { id: 'revenue', label: 'Revenus, IA & Direct', icon: Activity },
];

const DEVICE_COLORS = ['#1D4ED8', '#0EA5E9', '#64748B', '#0F172A'];
const PIE_COLORS = ['#1D4ED8', '#0F766E', '#0284C7', '#475569', '#D97706', '#7C3AED'];
const GROUP_LABEL_MAP = new Map(CV_GALLERY_GROUPS.map((g) => [g.id, g.label]));
const TEMPLATE_MAP = new Map(CV_TEMPLATES.map((t) => [t.id, t]));

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-1';

const EVENT_TYPE_LABELS: Record<string, string> = {
  page_view: 'Page vue',
  template_impression: 'Impression modèle',
  template_click: 'Clic modèle',
  template_preview: 'Aperçu modèle',
  template_favorite: 'Ajout favori',
  template_select: 'Choix modèle Studio',
  template_unlock_open: 'Ouverture déblocage',
  template_unlock_complete: 'Modèle débloqué',
  template_export: 'Export CV',
  pricing_view: 'Vue tarifs',
  checkout_start: 'Début paiement',
  signup_complete: 'Inscription',
  login_complete: 'Connexion',
  cta_click: 'Clic CTA',
  ai_action: 'Action IA',
  online_cv_view: 'Vue CV en ligne',
};

function fmtNum(n: number): string {
  return Math.round(Number.isFinite(n) ? n : 0).toLocaleString('fr-FR');
}

function fmtShortDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

function fmtTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function DeltaBadge({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className="text-[11px] text-[#94A3B8] font-mono">—</span>;
  }
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold tabular-nums ${
        positive ? 'text-[#0F766E]' : 'text-[#B91C1C]'
      }`}
    >
      {positive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {positive ? '+' : ''}
      {value.toFixed(1)} %
    </span>
  );
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function getHeatColor(value: number, max: number): string {
  if (value <= 0 || max <= 0) return '#F1F5F9';
  const ratio = value / max;
  if (ratio >= 0.8) return '#1E3A8A';
  if (ratio >= 0.55) return '#1D4ED8';
  if (ratio >= 0.35) return '#3B82F6';
  if (ratio >= 0.15) return '#93C5FD';
  return '#DBEAFE';
}

export function AdminAnalyticsPanel() {
  const { getAdminAnalytics, notify } = useWemantche();

  const [range, setRange] = useState<AnalyticsRangeKey>('30d');
  const [subTab, setSubTab] = useState<AnalyticsSubTab>('overview');
  const [data, setData] = useState<AdminAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [forecastMetric, setForecastMetric] = useState<ForecastMetric>('traffic');
  const [forecastHorizon, setForecastHorizon] = useState<ForecastHorizon>(14);

  const [templateSearch, setTemplateSearch] = useState('');
  const [templateGroupFilter, setTemplateGroupFilter] = useState('all');
  const [templateSortKey, setTemplateSortKey] = useState<TemplateSortKey>('clicks');
  const [templateSortDir, setTemplateSortDir] = useState<'desc' | 'asc'>('desc');

  const loadAnalytics = useCallback(
    async (targetRange: AnalyticsRangeKey) => {
      setLoading(true);
      setError('');
      try {
        const res = await getAdminAnalytics(targetRange);
        setData(res);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Impossible de charger les données analytiques.'
        );
      } finally {
        setLoading(false);
      }
    },
    [getAdminAnalytics]
  );

  useEffect(() => {
    void loadAnalytics(range);
  }, [range, loadAnalytics]);

  // Enrich countries, continents, templateGroups, anomalies, and insights so PHP & Node share identical quality
  const enriched = useMemo(() => {
    if (!data) return null;

    const totalViews = data.countries.reduce((s, c) => s + c.views, 0) || data.kpis.pageViews || 0;
    const countries = data.countries.map((c) => {
      const info = getCountryInfo(c.code);
      return {
        ...c,
        code: info.code,
        name: c.name && c.name !== c.code ? c.name : info.name,
        flag: c.flag && c.flag !== '🌍' ? c.flag : info.flag,
        continent: c.continent && c.continent !== 'Autre' ? c.continent : info.continent,
        sharePct:
          c.sharePct > 0 ? c.sharePct : totalViews > 0 ? Math.round((c.views / totalViews) * 1000) / 10 : 0,
        ctr: c.ctr ?? 0,
      };
    });

    let continents = data.continents;
    if (!continents || continents.length === 0) {
      const map = new Map<string, number>();
      for (const c of countries) {
        map.set(c.continent, (map.get(c.continent) || 0) + c.views);
      }
      continents = Array.from(map.entries())
        .map(([continent, views]) => ({
          continent,
          views,
          sharePct: totalViews > 0 ? Math.round((views / totalViews) * 1000) / 10 : 0,
        }))
        .sort((a, b) => b.views - a.views);
    }

    const templates = data.templates.map((t) => {
      const meta = TEMPLATE_MAP.get(t.templateId);
      return {
        ...t,
        name: t.name || meta?.name || t.templateId,
        group: t.group || meta?.group || 'other',
        ctr: t.ctr ?? computeCtr(t.clicks, t.impressions),
      };
    });

    let templateGroups = data.templateGroups;
    if (!templateGroups || templateGroups.length === 0) {
      const grpMap = new Map<
        string,
        { group: string; label: string; impressions: number; clicks: number; cvsInDb: number }
      >();
      for (const t of templates) {
        const cur = grpMap.get(t.group) || {
          group: t.group,
          label: GROUP_LABEL_MAP.get(t.group) || t.group,
          impressions: 0,
          clicks: 0,
          cvsInDb: 0,
        };
        cur.impressions += t.impressions;
        cur.clicks += t.clicks;
        cur.cvsInDb += t.cvsInDb;
        grpMap.set(t.group, cur);
      }
      templateGroups = Array.from(grpMap.values())
        .map((g) => ({ ...g, ctr: computeCtr(g.clicks, g.impressions) }))
        .sort((a, b) => b.clicks - a.clicks || b.cvsInDb - a.cvsInDb);
    }

    const trafficAnomalies =
      data.anomalies?.traffic?.length > 0
        ? data.anomalies.traffic
        : detectAnomalies(
            data.dailySeries.map((d) => ({ date: d.date, value: d.pageViews })),
            2.0
          );
    const revenueAnomalies =
      data.anomalies?.revenue?.length > 0
        ? data.anomalies.revenue
        : detectAnomalies(
            data.dailySeries.map((d) => ({ date: d.date, value: d.revenueXof })),
            2.0
          );

    // Peak heatmap slot
    let peakSlot: { dayLabel: string; hour: number; count: number } | null = null;
    let heatMax = 0;
    for (const row of data.heatmap || []) {
      for (let hour = 0; hour < row.hours.length; hour++) {
        const count = row.hours[hour] ?? 0;
        if (count > heatMax) heatMax = count;
        if (!peakSlot || count > peakSlot.count) {
          peakSlot = { dayLabel: row.dayLabel, hour, count };
        }
      }
    }

    const topCtrTpl = [...templates]
      .filter((t) => t.impressions >= 3 && t.ctr > 0)
      .sort((a, b) => b.ctr - a.ctr)[0];
    const underexposedTpl = [...templates]
      .filter((t) => t.impressions >= 5)
      .sort((a, b) => a.ctr - b.ctr)[0];

    const insights =
      data.insights && data.insights.length > 0
        ? data.insights
        : buildDeterministicInsights({
            topCountry: countries[0] || null,
            topCtrTemplate: topCtrTpl || null,
            underexposedTemplate: underexposedTpl || null,
            peakSlot,
            trafficForecast: data.forecasts?.traffic14d || null,
            revenueForecast: data.forecasts?.revenue14d || null,
            topDevice: data.devices?.[0]
              ? { device: data.devices[0].label, sharePct: data.devices[0].sharePct }
              : null,
            anomaliesCount: trafficAnomalies.length + revenueAnomalies.length,
          });

    return {
      countries,
      continents,
      templates,
      templateGroups,
      trafficAnomalies,
      revenueAnomalies,
      peakSlot,
      heatMax,
      insights,
    };
  }, [data]);

  const activeForecast: ForecastResult | null = useMemo(() => {
    if (!data?.forecasts) return null;
    if (forecastMetric === 'traffic') {
      return forecastHorizon === 30 ? data.forecasts.traffic30d : data.forecasts.traffic14d;
    }
    if (forecastMetric === 'revenue') {
      return forecastHorizon === 30 ? data.forecasts.revenue30d : data.forecasts.revenue14d;
    }
    if (forecastMetric === 'signups') return data.forecasts.signups14d;
    return data.forecasts.cvs14d;
  }, [data, forecastMetric, forecastHorizon]);

  const forecastChartData = useMemo(() => {
    if (!data || !activeForecast) return [];
    const getHistVal = (d: AdminAnalyticsPayload['dailySeries'][number]) => {
      if (forecastMetric === 'revenue') return d.revenueXof;
      if (forecastMetric === 'signups') return d.signups;
      if (forecastMetric === 'cvs') return d.cvsCreated;
      return d.pageViews;
    };

    const hist = data.dailySeries.map((d) => ({
      date: fmtShortDate(d.date),
      rawDate: d.date,
      actual: getHistVal(d),
      predicted: null as number | null,
      bandBase: null as number | null,
      bandRange: null as number | null,
      lower: null as number | null,
      upper: null as number | null,
    }));

    // Connect last actual point to first forecast point smoothly
    const lastActual = hist[hist.length - 1];
    if (lastActual) {
      lastActual.predicted = lastActual.actual;
    }

    const future = activeForecast.points.map((p) => ({
      date: fmtShortDate(p.date),
      rawDate: p.date,
      actual: null as number | null,
      predicted: p.predicted,
      bandBase: p.lower,
      bandRange: Math.max(0, Math.round((p.upper - p.lower) * 100) / 100),
      lower: p.lower,
      upper: p.upper,
    }));

    return [...hist, ...future];
  }, [data, activeForecast, forecastMetric]);

  const filteredSortedTemplates = useMemo(() => {
    if (!enriched) return [];
    const q = templateSearch.trim().toLowerCase();
    return enriched.templates
      .filter((t) => {
        if (templateGroupFilter !== 'all' && t.group !== templateGroupFilter) return false;
        if (q && !t.name.toLowerCase().includes(q) && !t.templateId.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff = (a[templateSortKey] || 0) - (b[templateSortKey] || 0);
        return templateSortDir === 'desc' ? -diff : diff;
      });
  }, [enriched, templateSearch, templateGroupFilter, templateSortKey, templateSortDir]);

  const toggleSort = (key: TemplateSortKey) => {
    if (templateSortKey === key) {
      setTemplateSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setTemplateSortKey(key);
      setTemplateSortDir('desc');
    }
  };

  const handleExportCsv = () => {
    if (!data || !enriched) return;
    const headers = [
      'Section',
      'Libellé',
      'Code/ID',
      'Vues / Impressions',
      'Clics / Uniques',
      'CTR (%)',
      'Conversions / Inscrits',
      'Valeur / CV en base',
    ];
    const rows: Array<Array<unknown>> = [];
    for (const c of enriched.countries) {
      rows.push(['Pays', c.name, c.code, c.views, c.uniqueVisitors, c.ctr, c.signups, `${c.sharePct}%`]);
    }
    for (const t of enriched.templates) {
      rows.push(['Modèle CV', t.name, t.templateId, t.impressions, t.clicks, t.ctr, t.unlocks + t.exports, t.cvsInDb]);
    }
    for (const d of data.dailySeries) {
      rows.push(['Série quotidienne', d.date, '', d.pageViews, d.templateClicks, d.ctr, d.signups, d.revenueXof]);
    }
    const csv = buildCsvReport(headers, rows);
    downloadFile(csv, `wemantche-analytique-${range}-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
    notify('Rapport CSV analytique exporté.', 'success');
  };

  const handleExportJson = () => {
    if (!data) return;
    downloadFile(
      JSON.stringify(data, null, 2),
      `wemantche-analytique-${range}-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
    notify('Instantané analytique JSON exporté.', 'success');
  };

  const metricLabel =
    forecastMetric === 'revenue'
      ? 'Revenus (FCFA)'
      : forecastMetric === 'signups'
        ? 'Inscriptions'
        : forecastMetric === 'cvs'
          ? 'CV créés'
          : 'Pages vues';

  const topTemplatesChartData = useMemo(() => {
    if (!enriched) return [];
    return [...enriched.templates]
      .sort((a, b) => b.clicks - a.clicks || b.cvsInDb - a.cvsInDb)
      .slice(0, 10)
      .map((t) => ({
        name: t.name.length > 14 ? `${t.name.slice(0, 13)}…` : t.name,
        clics: t.clicks,
        impressions: t.impressions,
        ctr: t.ctr,
        cvs: t.cvsInDb,
      }));
  }, [enriched]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="h-[104px] bg-white border border-[#E2E8F0] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-[340px] bg-white border border-[#E2E8F0] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-[#FECACA] rounded-xl p-6 text-sm text-[#B91C1C] flex items-center justify-between gap-4">
        <span>{error}</span>
        <button
          type="button"
          onClick={() => void loadAnalytics(range)}
          className="h-8 px-3 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
        >
          Réessayer
        </button>
      </div>
    );
  }

  if (!data || !enriched) return null;

  const { kpis } = data;
  const maxCityViews = Math.max(1, ...data.cities.map((c) => c.views));
  const maxPageViews = Math.max(1, ...data.topPages.map((p) => p.views));
  const maxRefViews = Math.max(1, ...data.referrers.map((r) => r.views));
  const maxCountryViews = Math.max(1, ...enriched.countries.map((c) => c.views));

  return (
    <div className="space-y-5">
      {/* Toolbar: Range + Actions */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Période d’analyse">
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRange(opt.key)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${FOCUS_RING} ${
                  active
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono text-[#64748B] tabular-nums mr-1">
            Màj {fmtTime(data.generatedAt)}
          </span>
          <button
            type="button"
            onClick={() => void loadAnalytics(range)}
            className={`h-8 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className={`h-8 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
          >
            <Download size={13} />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className={`h-8 px-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
          >
            <FileJson size={13} />
            <span>JSON</span>
          </button>
        </div>
      </div>

      {/* Info banner when visitor event tracking has just been activated */}
      {!data.trackingActive && (
        <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-4 py-3 flex items-start gap-3 text-xs text-[#1E3A8A]">
          <Info size={16} className="shrink-0 mt-0.5 text-[#1D4ED8]" />
          <div>
            <span className="font-semibold">Suivi en direct prêt :</span> les métriques historiques (inscriptions, CV créés, revenus FedaPay, abonnements, IA) sont déjà réelles et actives. Les données de pays, appareils, CTR des modèles et heatmap s’alimenteront automatiquement à chaque visite réelle sur le site.
          </div>
        </div>
      )}

      {/* Clean Underline Sub-Navigation */}
      <div className="border-b border-[#E2E8F0] flex items-center gap-1 overflow-x-auto no-scrollbar">
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${FOCUS_RING} ${
                active
                  ? 'border-[#1D4ED8] text-[#1D4ED8]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: APERÇU & PRÉDICTIONS                                         */}
      {/* =================================================================== */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          {/* 8-KPI Grid (Features #1 - #8) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#64748B] font-medium">
                <span>Pages vues</span>
                <DeltaBadge value={kpis.pageViewsDelta} />
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A]">
                {fmtNum(kpis.pageViews)}
              </div>
              <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                {fmtNum(kpis.sessions)} sessions · {kpis.pagesPerSession.toFixed(1)} p./session
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#64748B] font-medium">
                <span>Visiteurs uniques</span>
                <DeltaBadge value={kpis.uniqueVisitorsDelta} />
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A]">
                {fmtNum(kpis.uniqueVisitors)}
              </div>
              <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                {kpis.countriesCount} pays détecté{kpis.countriesCount > 1 ? 's' : ''} · {kpis.avgActionsPerSession.toFixed(1)} actions/sess.
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#64748B] font-medium">
                <span>CTR global modèles</span>
                <DeltaBadge value={kpis.globalCtrDelta} />
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#1D4ED8]">
                {kpis.globalCtr.toFixed(2)} %
              </div>
              <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                {fmtNum(kpis.templateClicks)} clics / {fmtNum(kpis.templateImpressions)} impr.
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#64748B] font-medium">
                <span>Revenus période</span>
                <DeltaBadge value={kpis.revenueDelta} />
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A]">
                {fmtNum(kpis.revenuePeriodXof)} <span className="text-xs font-medium text-[#64748B]">FCFA</span>
              </div>
              <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                {kpis.paymentsApprovedPeriod} paiements · ARPU {fmtNum(kpis.arpuXof)} FCFA
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#64748B] font-medium">
                <span>Inscriptions</span>
                <DeltaBadge value={kpis.signupsDelta} />
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A]">
                {fmtNum(kpis.signupsPeriod)}
              </div>
              <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                Visiteur → inscrit : {kpis.visitorToSignupRate.toFixed(1)} %
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#64748B] font-medium">
                <span>CV créés</span>
                <DeltaBadge value={kpis.cvsDelta} />
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A]">
                {fmtNum(kpis.cvsPeriod)}
              </div>
              <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                {fmtNum(kpis.templateExports)} exports · {fmtNum(kpis.templatePreviews)} aperçus
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#64748B] font-medium">
                <span>MRR estimé (Pass)</span>
                <CreditCard size={14} className="text-[#94A3B8]" />
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#0F766E]">
                {fmtNum(kpis.estimatedMrrXof)} <span className="text-xs font-medium text-[#64748B]">FCFA</span>
              </div>
              <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                {kpis.activeSubscriptions} abonnement{kpis.activeSubscriptions > 1 ? 's' : ''} actif{kpis.activeSubscriptions > 1 ? 's' : ''}
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#64748B] font-medium">
                <span>Conversion payante</span>
                <Users size={14} className="text-[#94A3B8]" />
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A]">
                {kpis.signupToPaidRate.toFixed(1)} %
              </div>
              <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                {fmtNum(kpis.templateFavorites)} favoris modèles · {fmtNum(kpis.eventsTotal)} évt.
              </div>
            </div>
          </div>

          {/* Interactive Forecast Engine (Feature #9) */}
          <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                  <TrendingUp size={16} className="text-[#1D4ED8]" />
                  <span>Courbe prédictive & intervalle de confiance (régression amortie)</span>
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Projection statistique basée uniquement sur vos données PostgreSQL réelles.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-lg">
                  {([
                    ['traffic', 'Trafic'],
                    ['revenue', 'Revenus'],
                    ['signups', 'Inscriptions'],
                    ['cvs', 'CV créés'],
                  ] as Array<[ForecastMetric, string]>).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setForecastMetric(m);
                        if ((m === 'signups' || m === 'cvs') && forecastHorizon === 30) {
                          setForecastHorizon(14);
                        }
                      }}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
                        forecastMetric === m
                          ? 'bg-white text-[#0F172A] shadow-2xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {(forecastMetric === 'traffic' || forecastMetric === 'revenue') && (
                  <div className="flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-lg">
                    {([14, 30] as ForecastHorizon[]).map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setForecastHorizon(h)}
                        className={`px-2.5 py-1 text-[11px] font-mono font-semibold rounded-md cursor-pointer ${
                          forecastHorizon === h ? 'bg-[#1D4ED8] text-white' : 'text-[#64748B]'
                        }`}
                      >
                        +{h}j
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {activeForecast && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2">
                  <div className="text-[#64748B] text-[11px]">Total projeté</div>
                  <div className="font-mono font-bold text-[#0F172A] tabular-nums mt-0.5">
                    {fmtNum(activeForecast.projectedTotal)}{forecastMetric === 'revenue' ? ' FCFA' : ''}
                  </div>
                </div>
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2">
                  <div className="text-[#64748B] text-[11px]">Tendance estimée</div>
                  <div className={`font-mono font-bold tabular-nums mt-0.5 ${activeForecast.growthPct >= 0 ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
                    {activeForecast.growthPct >= 0 ? '+' : ''}
                    {activeForecast.growthPct.toFixed(1)} %
                  </div>
                </div>
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2">
                  <div className="text-[#64748B] text-[11px]">Fiabilité (R²)</div>
                  <div className="font-mono font-bold text-[#0F172A] tabular-nums mt-0.5">
                    {activeForecast.confidenceLabel} ({activeForecast.rSquared.toFixed(2)})
                  </div>
                </div>
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2">
                  <div className="text-[#64748B] text-[11px]">Moyenne historique / jour</div>
                  <div className="font-mono font-bold text-[#0F172A] tabular-nums mt-0.5">
                    {fmtNum(activeForecast.historicalAvg)}{forecastMetric === 'revenue' ? ' FCFA' : ''}
                  </div>
                </div>
              </div>
            )}

            <div className="h-[300px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={forecastChartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} minTickGap={18} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} width={56} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                    formatter={(val, name) => {
                      const key = String(name ?? '');
                      if (key === 'bandBase' || key === 'bandRange') return [null, null];
                      const num = Number(val ?? 0);
                      const label = key === 'actual' ? `${metricLabel} (réel)` : `${metricLabel} (prévu)`;
                      return [`${fmtNum(num)}${forecastMetric === 'revenue' ? ' FCFA' : ''}`, label];
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="bandBase"
                    stackId="band"
                    stroke="none"
                    fill="transparent"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="bandRange"
                    stackId="band"
                    stroke="none"
                    fill="#93C5FD"
                    fillOpacity={0.32}
                    name="bandRange"
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="actual"
                    name="actual"
                    stroke="#0F172A"
                    strokeWidth={2.2}
                    dot={false}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="predicted"
                    name="predicted"
                    stroke="#1D4ED8"
                    strokeWidth={2.2}
                    strokeDasharray="6 4"
                    dot={false}
                    connectNulls
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Dual Curve: Traffic + Moving Average 7j & Signups/CVs (Features #10 - #11) */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Trafic réel & moyenne mobile 7 jours
              </h2>
              <div className="h-[250px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data.dailySeries.map((d) => ({ ...d, label: fmtShortDate(d.date) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} minTickGap={16} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} width={40} />
                    <Tooltip contentStyle={{ backgroundColor: '#0F172A', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area type="monotone" dataKey="pageViews" name="Pages vues" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth={1.8} />
                    <Line type="monotone" dataKey="trafficMa7" name="Moyenne mobile 7j" stroke="#0F172A" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Croissance Inscriptions & CV créés
              </h2>
              <div className="h-[250px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.dailySeries.map((d) => ({ ...d, label: fmtShortDate(d.date) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} minTickGap={16} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} width={40} />
                    <Tooltip contentStyle={{ backgroundColor: '#0F172A', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area type="monotone" dataKey="signups" name="Inscriptions" fill="#CCFBF1" stroke="#0F766E" strokeWidth={2} />
                    <Area type="monotone" dataKey="cvsCreated" name="CV créés" fill="#E0E7FF" stroke="#4338CA" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Deterministic Insights + Anomalies (Features #12 - #13) */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <section className="xl:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <Lightbulb size={16} className="text-[#D97706]" />
                <span>Recommandations & insights automatiques</span>
              </h2>
              {enriched.insights.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Accumulez davantage d’événements réels pour générer des recommandations personnalisées.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {enriched.insights.map((ins) => (
                    <div
                      key={ins.id}
                      className={`border rounded-lg p-3 space-y-1 ${
                        ins.tone === 'positive'
                          ? 'bg-[#F0FDFA] border-[#99F6E4]'
                          : ins.tone === 'warning'
                            ? 'bg-[#FFFBEB] border-[#FDE68A]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[#0F172A]">{ins.title}</div>
                      <p className="text-[11px] text-[#475569] leading-relaxed">{ins.detail}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <AlertTriangle size={16} className="text-[#B45309]" />
                <span>Détection d’anomalies (z ≥ 2)</span>
              </h2>
              {enriched.trafficAnomalies.length === 0 && enriched.revenueAnomalies.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Aucun pic ou creux anormal détecté sur cette période.
                </p>
              ) : (
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {enriched.trafficAnomalies.map((a) => (
                    <div key={`t-${a.date}`} className="border border-[#E2E8F0] rounded-lg px-3 py-2 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-[#0F172A]">
                          {a.kind === 'spike' ? 'Pic trafic' : 'Creux trafic'}
                        </span>
                        <div className="text-[11px] text-[#64748B] font-mono">{fmtShortDate(a.date)}</div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="font-bold text-[#0F172A]">{fmtNum(a.value)} vues</div>
                        <div className="text-[11px] text-[#64748B]">z = {a.zScore.toFixed(2)}</div>
                      </div>
                    </div>
                  ))}
                  {enriched.revenueAnomalies.map((a) => (
                    <div key={`r-${a.date}`} className="border border-[#E2E8F0] rounded-lg px-3 py-2 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-[#0F172A]">
                          {a.kind === 'spike' ? 'Pic revenus' : 'Creux revenus'}
                        </span>
                        <div className="text-[11px] text-[#64748B] font-mono">{fmtShortDate(a.date)}</div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="font-bold text-[#0F766E]">{fmtNum(a.value)} FCFA</div>
                        <div className="text-[11px] text-[#64748B]">z = {a.zScore.toFixed(2)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: PAYS & TRAFIC                                                */}
      {/* =================================================================== */}
      {subTab === 'geo' && (
        <div className="space-y-5">
          {/* Countries Bar Chart + Continents Pie (Features #14 - #15) */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <section className="xl:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <Globe size={16} className="text-[#1D4ED8]" />
                <span>Top pays par volume de trafic</span>
              </h2>
              {enriched.countries.length === 0 ? (
                <div className="h-[260px] flex items-center justify-center text-xs text-[#64748B]">
                  Aucune donnée géographique enregistrée sur cette période.
                </div>
              ) : (
                <div className="h-[280px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={enriched.countries.slice(0, 10).map((c) => ({
                        name: `${c.flag} ${c.name}`,
                        vues: c.views,
                        visiteurs: c.uniqueVisitors,
                      }))}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: '#0F172A' }} />
                      <Tooltip contentStyle={{ backgroundColor: '#0F172A', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="vues" name="Pages vues" fill="#1D4ED8" radius={[0, 4, 4, 0]} />
                      <Bar dataKey="visiteurs" name="Visiteurs uniques" fill="#93C5FD" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Répartition par continent
              </h2>
              {enriched.continents.length === 0 ? (
                <div className="h-[260px] flex items-center justify-center text-xs text-[#64748B]">
                  En attente de trafic géolocalisé.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="h-[190px] w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={enriched.continents}
                          dataKey="views"
                          nameKey="continent"
                          innerRadius={48}
                          outerRadius={78}
                          paddingAngle={2}
                        >
                          {enriched.continents.map((_, idx) => (
                            <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ backgroundColor: '#0F172A', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5">
                    {enriched.continents.map((c, idx) => (
                      <div key={c.continent} className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-2 text-[#0F172A]">
                          <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                          <span>{c.continent}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[#64748B]">
                          {fmtNum(c.views)} ({c.sharePct.toFixed(1)} %)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Detailed Country Table (Feature #16) */}
          <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Détail complet par pays ({enriched.countries.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold">Pays</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Continent</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Vues</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Uniques</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Clics modèles</th>
                    <th className="text-right px-4 py-2.5 font-semibold">CTR</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Inscrits</th>
                    <th className="text-left px-4 py-2.5 font-semibold w-[140px]">Part trafic</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {enriched.countries.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-[#64748B]">
                        Aucun pays enregistré pour le moment. Les en-têtes CDN/GeoIP et la langue navigateur seront automatiquement agrégés.
                      </td>
                    </tr>
                  ) : (
                    enriched.countries.map((c) => (
                      <tr key={c.code} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-2.5 font-semibold text-[#0F172A] whitespace-nowrap">
                          <span className="mr-2">{c.flag}</span>
                          {c.name}
                          <span className="ml-1.5 text-[10px] font-mono text-[#94A3B8]">{c.code}</span>
                        </td>
                        <td className="px-4 py-2.5 text-[#64748B]">{c.continent}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-[#0F172A]">{fmtNum(c.views)}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#475569]">{fmtNum(c.uniqueVisitors)}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#475569]">{fmtNum(c.clicks)}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#1D4ED8] font-semibold">{c.ctr.toFixed(2)} %</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F766E]">{fmtNum(c.signups)}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                              <div className="h-full bg-[#1D4ED8]" style={{ width: `${Math.min(100, (c.views / maxCountryViews) * 100)}%` }} />
                            </div>
                            <span className="font-mono text-[11px] tabular-nums text-[#64748B] w-10 text-right">{c.sharePct.toFixed(1)}%</span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Cities, Top Pages, Referrers & UTM (Features #17 - #19) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <MapPin size={15} className="text-[#1D4ED8]" />
                <span>Top villes & régions</span>
              </h2>
              {data.cities.length === 0 ? (
                <p className="text-xs text-[#64748B]">Villes renseignées automatiquement via Cloudflare / proxy GeoIP.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.cities.slice(0, 8).map((c, idx) => (
                    <div key={`${c.city}-${idx}`} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[#0F172A] truncate">
                          {getCountryInfo(c.countryCode).flag} {c.city || c.region}
                        </span>
                        <span className="font-mono tabular-nums text-[#64748B]">{fmtNum(c.views)}</span>
                      </div>
                      <div className="h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                        <div className="h-full bg-[#0EA5E9]" style={{ width: `${(c.views / maxCityViews) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Pages les plus consultées
              </h2>
              {data.topPages.length === 0 ? (
                <p className="text-xs text-[#64748B]">Aucune page enregistrée sur cette période.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.topPages.slice(0, 8).map((p) => (
                    <div key={p.path} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[#0F172A] truncate">{p.path}</span>
                        <span className="font-mono tabular-nums text-[#64748B] shrink-0">{fmtNum(p.views)}</span>
                      </div>
                      <div className="h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                        <div className="h-full bg-[#1D4ED8]" style={{ width: `${(p.views / maxPageViews) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Sources de trafic & référents
              </h2>
              {data.referrers.length === 0 ? (
                <p className="text-xs text-[#64748B]">Aucune source enregistrée sur cette période.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.referrers.slice(0, 8).map((r) => (
                    <div key={r.source} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#0F172A] truncate">
                          {r.source === 'direct' ? 'Accès direct' : r.source}
                        </span>
                        <span className="font-mono tabular-nums text-[#64748B] shrink-0">
                          {fmtNum(r.views)} ({r.sharePct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                        <div className="h-full bg-[#0F766E]" style={{ width: `${(r.views / maxRefViews) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* UTM Campaigns Table */}
          {data.utmCampaigns.length > 0 && (
            <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-[#E2E8F0]">
                <h2 className="font-display text-sm font-bold text-[#0F172A]">Campagnes UTM</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="text-left px-4 py-2 font-semibold">Source</th>
                      <th className="text-left px-4 py-2 font-semibold">Campagne</th>
                      <th className="text-right px-4 py-2 font-semibold">Vues</th>
                      <th className="text-right px-4 py-2 font-semibold">Clics</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {data.utmCampaigns.map((u, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2 font-mono text-[#0F172A]">{u.source || '—'}</td>
                        <td className="px-4 py-2 font-medium text-[#475569]">{u.campaign || '—'}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">{fmtNum(u.views)}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">{fmtNum(u.clicks)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: MODÈLES & CTR                                                */}
      {/* =================================================================== */}
      {subTab === 'templates' && (
        <div className="space-y-5">
          {/* Top Templates Clicks vs CTR Chart + Category Breakdown (Features #20 - #21) */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <section className="xl:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Top 10 modèles : clics & courbe CTR (%)
              </h2>
              <div className="h-[290px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={topTemplatesChartData} margin={{ top: 10, right: 16, left: 0, bottom: 24 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} angle={-22} textAnchor="end" interval={0} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748B' }} width={36} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#0F766E' }} unit="%" width={44} />
                    <Tooltip contentStyle={{ backgroundColor: '#0F172A', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                    <Bar yAxisId="left" dataKey="clics" name="Clics" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                    <Bar yAxisId="left" dataKey="cvs" name="CV en base" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                    <Line yAxisId="right" type="monotone" dataKey="ctr" name="CTR (%)" stroke="#0F766E" strokeWidth={2.2} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <Layers size={15} className="text-[#1D4ED8]" />
                <span>Performance par catégorie</span>
              </h2>
              <div className="space-y-3">
                {enriched.templateGroups.map((g) => (
                  <div key={g.group} className="border border-[#E2E8F0] rounded-lg p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0F172A]">{g.label}</span>
                      <span className="font-mono font-bold text-[#1D4ED8] tabular-nums">{g.ctr.toFixed(2)} % CTR</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B] tabular-nums">
                      <span>{fmtNum(g.clicks)} clics / {fmtNum(g.impressions)} impr.</span>
                      <span>{fmtNum(g.cvsInDb)} CV</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Sortable & Searchable 27 Templates Table (Feature #22) */}
          <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Catalogue complet des modèles ({filteredSortedTemplates.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    placeholder="Rechercher un modèle…"
                    className="h-8 pl-8 pr-3 rounded-lg border border-[#CBD5E1] text-xs text-[#0F172A] bg-white w-48 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
                  />
                </div>
                <select
                  value={templateGroupFilter}
                  onChange={(e) => setTemplateGroupFilter(e.target.value)}
                  className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] text-xs text-[#0F172A] bg-white cursor-pointer"
                >
                  <option value="all">Toutes catégories</option>
                  {CV_GALLERY_GROUPS.filter((g) => g.id !== 'all').map((g) => (
                    <option key={g.id} value={g.id}>{g.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold">Modèle</th>
                    {([
                      ['impressions', 'Impr.'],
                      ['clicks', 'Clics'],
                      ['ctr', 'CTR'],
                      ['previews', 'Aperçus'],
                      ['favorites', 'Favoris'],
                      ['selects', 'Studio'],
                      ['unlocks', 'Débloc.'],
                      ['exports', 'Exports'],
                      ['cvsInDb', 'CV DB'],
                      ['conversionRate', 'Conv.'],
                    ] as Array<[TemplateSortKey, string]>).map(([key, label]) => (
                      <th key={key} className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSort(key)}
                          className={`inline-flex items-center gap-1 cursor-pointer hover:text-[#0F172A] ${
                            templateSortKey === key ? 'text-[#1D4ED8]' : ''
                          }`}
                        >
                          <span>{label}</span>
                          <ArrowUpDown size={11} />
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredSortedTemplates.map((t) => (
                    <tr key={t.templateId} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="font-semibold text-[#0F172A]">{t.name}</div>
                        <div className="text-[10px] font-mono text-[#94A3B8]">
                          {GROUP_LABEL_MAP.get(t.group) || t.group}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#475569]">{fmtNum(t.impressions)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-[#0F172A]">{fmtNum(t.clicks)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[#1D4ED8]">{t.ctr.toFixed(2)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#475569]">{fmtNum(t.previews)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#475569]">{fmtNum(t.favorites)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#475569]">{fmtNum(t.selects)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#0F766E]">{fmtNum(t.unlocks)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#475569]">{fmtNum(t.exports)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[#0F172A]">{fmtNum(t.cvsInDb)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#0F766E]">{(t.conversionRate || 0).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: ENTONNOIR & AUDIENCE                                         */}
      {/* =================================================================== */}
      {subTab === 'audience' && (
        <div className="space-y-5">
          {/* Funnel (Feature #23) */}
          <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
            <h2 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <Filter size={16} className="text-[#1D4ED8]" />
              <span>Entonnoir de conversion complet</span>
            </h2>
            {data.funnel.length === 0 ? (
              <p className="text-xs text-[#64748B]">En attente des premières interactions.</p>
            ) : (
              <div className="space-y-3">
                {data.funnel.map((step, idx) => {
                  const maxCount = Math.max(1, data.funnel[0]?.count || 1);
                  const pctWidth = Math.max(2, (step.count / maxCount) * 100);
                  return (
                    <div key={step.step} className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0F172A]">
                          <span className="font-mono text-[#94A3B8] mr-2">{idx + 1}.</span>
                          {step.label}
                        </span>
                        <div className="flex items-center gap-3 font-mono tabular-nums text-[11px]">
                          <span className="font-bold text-[#0F172A]">{fmtNum(step.count)}</span>
                          <span className="text-[#1D4ED8]">{step.rateFromPrev.toFixed(1)}% étape préc.</span>
                          <span className="text-[#64748B]">{step.rateFromStart.toFixed(1)}% global</span>
                        </div>
                      </div>
                      <div className="h-3 bg-[#F1F5F9] rounded-md overflow-hidden">
                        <div
                          className="h-full bg-[#1D4ED8] transition-all duration-300"
                          style={{ width: `${Math.min(100, pctWidth)}%`, opacity: Math.max(0.35, 1 - idx * 0.1) }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Devices, Browsers, OS (Features #24 - #25) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <Monitor size={15} className="text-[#1D4ED8]" />
                <span>Appareils & CTR</span>
              </h2>
              {data.devices.length === 0 ? (
                <p className="text-xs text-[#64748B]">Aucune donnée appareil enregistrée.</p>
              ) : (
                <>
                  <div className="h-[180px] w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={data.devices} dataKey="views" nameKey="label" innerRadius={46} outerRadius={72} paddingAngle={2}>
                          {data.devices.map((_, idx) => (
                            <Cell key={idx} fill={DEVICE_COLORS[idx % DEVICE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ backgroundColor: '#0F172A', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2">
                    {data.devices.map((d, idx) => (
                      <div key={d.device} className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-2 font-medium text-[#0F172A]">
                          <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: DEVICE_COLORS[idx % DEVICE_COLORS.length] }} />
                          <span>{d.label}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
                          {d.sharePct.toFixed(0)}% · CTR <strong className="text-[#1D4ED8]">{d.ctr.toFixed(1)}%</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">Navigateurs</h2>
              {data.browsers.length === 0 ? (
                <p className="text-xs text-[#64748B]">En attente de données.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.browsers.map((b) => (
                    <div key={b.name} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[#0F172A]">{b.name}</span>
                        <span className="font-mono tabular-nums text-[#64748B]">{fmtNum(b.count)} ({b.sharePct.toFixed(1)}%)</span>
                      </div>
                      <div className="h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                        <div className="h-full bg-[#0EA5E9]" style={{ width: `${Math.min(100, b.sharePct)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">Systèmes d’exploitation</h2>
              {data.operatingSystems.length === 0 ? (
                <p className="text-xs text-[#64748B]">En attente de données.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.operatingSystems.map((o) => (
                    <div key={o.name} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[#0F172A]">{o.name}</span>
                        <span className="font-mono tabular-nums text-[#64748B]">{fmtNum(o.count)} ({o.sharePct.toFixed(1)}%)</span>
                      </div>
                      <div className="h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                        <div className="h-full bg-[#0F766E]" style={{ width: `${Math.min(100, o.sharePct)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* 7x24 Activity Heatmap (Feature #26) */}
          <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <Clock size={15} className="text-[#1D4ED8]" />
                <span>Heatmap d’activité (Jour × Heure UTC)</span>
              </h2>
              {enriched.peakSlot && enriched.peakSlot.count > 0 && (
                <span className="text-xs font-mono text-[#1D4ED8] font-semibold">
                  Pic : {enriched.peakSlot.dayLabel} à {String(enriched.peakSlot.hour).padStart(2, '0')}h ({enriched.peakSlot.count} évt.)
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[640px] space-y-1">
                <div className="grid grid-cols-[44px_repeat(24,1fr)] gap-1 text-[9px] font-mono text-[#94A3B8] text-center">
                  <span />
                  {Array.from({ length: 24 }, (_, h) => (
                    <span key={h}>{h % 2 === 0 ? `${h}h` : ''}</span>
                  ))}
                </div>
                {(data.heatmap || []).map((row) => (
                  <div key={row.dayOfWeek} className="grid grid-cols-[44px_repeat(24,1fr)] gap-1 items-center">
                    <span className="text-[11px] font-semibold text-[#475569]">{row.dayLabel}</span>
                    {row.hours.map((count, h) => (
                      <div
                        key={h}
                        title={`${row.dayLabel} ${String(h).padStart(2, '0')}h : ${count} événement${count > 1 ? 's' : ''}`}
                        className="h-5 rounded-[3px] transition-transform hover:scale-110"
                        style={{ backgroundColor: getHeatColor(count, enriched.heatMax) }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: REVENUS, IA & TEMPS RÉEL                                     */}
      {/* =================================================================== */}
      {subTab === 'revenue' && (
        <div className="space-y-5">
          {/* Revenue Curve + Moving Average */}
          <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <BarChart3 size={16} className="text-[#0F766E]" />
              <span>Revenus FedaPay quotidiens & moyenne mobile 7 jours</span>
            </h2>
            <div className="h-[260px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data.dailySeries.map((d) => ({ ...d, label: fmtShortDate(d.date) }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} minTickGap={16} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} width={58} />
                  <Tooltip contentStyle={{ backgroundColor: '#0F172A', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="revenueXof" name="Revenus (FCFA)" fill="#0F766E" radius={[3, 3, 0, 0]} />
                  <Line type="monotone" dataKey="revenueMa7" name="Moyenne mobile 7j" stroke="#0F172A" strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Plans & AI Actions Breakdown (Features #27 - #28) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Performance par formule d’abonnement
              </h2>
              {data.planBreakdown.length === 0 ? (
                <p className="text-xs text-[#64748B]">Aucun abonnement actif enregistré.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.planBreakdown.map((p) => (
                    <div key={p.planKey} className="border border-[#E2E8F0] rounded-lg px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-[#0F172A]">{p.planName}</div>
                        <div className="text-[11px] text-[#64748B] font-mono">{p.activeCount} actif{p.activeCount > 1 ? 's' : ''}</div>
                      </div>
                      <div className="font-mono font-bold text-[#0F766E] tabular-nums">
                        {fmtNum(p.revenueXof)} FCFA
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <Sparkles size={15} className="text-[#1D4ED8]" />
                <span>Utilisation IA par action</span>
              </h2>
              {data.aiActions.length === 0 ? (
                <p className="text-xs text-[#64748B]">Aucune action IA enregistrée sur cette période.</p>
              ) : (
                <div className="space-y-2">
                  {data.aiActions.map((a) => (
                    <div key={a.actionKey} className="border border-[#E2E8F0] rounded-lg px-3.5 py-2 flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-[#0F172A]">{a.actionKey}</span>
                      <span className="font-mono tabular-nums text-[#475569]">
                        {fmtNum(a.count)} app. · <span className="text-[#1D4ED8]">{fmtNum(a.credits)} cr.</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Live Event Log (Feature #29) */}
          <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Journal des 25 derniers événements en direct
              </h2>
              <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                {data.recentEvents.length} affichés
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="text-left px-4 py-2 font-semibold">Date</th>
                    <th className="text-left px-4 py-2 font-semibold">Événement</th>
                    <th className="text-left px-4 py-2 font-semibold">Page</th>
                    <th className="text-left px-4 py-2 font-semibold">Pays</th>
                    <th className="text-left px-4 py-2 font-semibold">Appareil</th>
                    <th className="text-left px-4 py-2 font-semibold">Modèle</th>
                    <th className="text-left px-4 py-2 font-semibold">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {data.recentEvents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#64748B]">
                        Aucun événement enregistré pour l’instant. Naviguez sur le site pour voir le flux en direct.
                      </td>
                    </tr>
                  ) : (
                    data.recentEvents.map((ev) => {
                      const c = getCountryInfo(ev.countryCode);
                      return (
                        <tr key={ev.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-2 font-mono text-[11px] text-[#64748B] whitespace-nowrap">{fmtTime(ev.createdAt)}</td>
                          <td className="px-4 py-2 font-semibold text-[#0F172A] whitespace-nowrap">
                            {EVENT_TYPE_LABELS[ev.eventType] || ev.eventType}
                          </td>
                          <td className="px-4 py-2 font-mono text-[11px] text-[#475569]">{ev.path}</td>
                          <td className="px-4 py-2 whitespace-nowrap">{c.flag} {c.name}</td>
                          <td className="px-4 py-2 text-[#475569] capitalize">{ev.deviceType}</td>
                          <td className="px-4 py-2 font-mono text-[11px] text-[#1D4ED8]">{ev.templateId || '—'}</td>
                          <td className="px-4 py-2 text-[#64748B]">{ev.referrerHost === 'direct' ? 'Direct' : ev.referrerHost}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
