import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Eye,
  Loader2,
  Mail,
  MousePointerClick,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { OnlineCvAnalytics } from '../../types/wemantche';
import { formatEventTypeLabel, formatSourceLabel } from '../../utils/portfolioNavbar';

interface OnlineCvAnalyticsPanelProps {
  onlineCvId: string;
  fetchAnalytics: (onlineCvId: string, days: number) => Promise<OnlineCvAnalytics | null>;
}

const DEVICE_LABELS: Record<string, string> = {
  desktop: 'Ordinateur',
  mobile: 'Mobile',
  tablet: 'Tablette',
};

export function OnlineCvAnalyticsPanel({
  onlineCvId,
  fetchAnalytics,
}: OnlineCvAnalyticsPanelProps) {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<OnlineCvAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAnalytics(onlineCvId, days);
      setData(res);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Impossible de charger les statistiques.'
      );
    } finally {
      setLoading(false);
    }
  }, [onlineCvId, days, fetchAnalytics]);

  useEffect(() => {
    void load();
  }, [load]);

  const maxDayVal = Math.max(
    1,
    ...(data?.viewsByDay || []).map((d) => Math.max(d.views, d.clicks))
  );
  const totalSources = Math.max(
    1,
    (data?.sources || []).reduce((acc, s) => acc + s.count, 0)
  );
  const totalDevices = Math.max(
    1,
    (data?.devices || []).reduce((acc, s) => acc + s.count, 0)
  );
  const engagementRate =
    data && data.periodViews > 0
      ? Math.round((data.totalClicks / data.periodViews) * 100)
      : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
          <BarChart3 size={14} className="text-[#0057B8]" />
          <span>Statistiques détaillées</span>
        </div>
        <div className="flex items-center gap-1">
          {([7, 30, 90] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`h-6 px-2 rounded-md text-[10.5px] font-semibold cursor-pointer transition-colors ${
                days === d
                  ? 'bg-[#0057B8] text-white'
                  : 'bg-[#F4F8FC] text-[#5B7083] hover:bg-[#EAF2F8]'
              }`}
            >
              {d}j
            </button>
          ))}
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            aria-label="Actualiser les statistiques"
            className="h-6 w-6 rounded-md bg-[#F4F8FC] hover:bg-[#EAF2F8] text-[#5B7083] flex items-center justify-center cursor-pointer"
          >
            <RefreshCw size={11} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-[#64748B]">
          <Loader2 size={20} className="animate-spin text-[#0057B8]" />
          <span>Chargement des statistiques…</span>
        </div>
      ) : error ? (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
          {error}
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0]">
              <div className="text-[10px] font-semibold text-[#5B7083] flex items-center gap-1">
                <Eye size={11} className="text-[#0057B8]" />
                <span>Vues ({days}j)</span>
              </div>
              <div className="text-lg font-extrabold text-[#0B1F33] tabular-nums mt-0.5">
                {data.periodViews}
              </div>
              <div className="text-[9.5px] text-[#64748B]">Total : {data.totalViews}</div>
            </div>

            <div className="p-2.5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0]">
              <div className="text-[10px] font-semibold text-[#5B7083] flex items-center gap-1">
                <MousePointerClick size={11} className="text-[#0057B8]" />
                <span>Clics ({days}j)</span>
              </div>
              <div className="text-lg font-extrabold text-[#0B1F33] tabular-nums mt-0.5">
                {data.totalClicks}
              </div>
              <div className="text-[9.5px] text-[#64748B]">PDF, liens, contact</div>
            </div>

            <div className="p-2.5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0]">
              <div className="text-[10px] font-semibold text-[#5B7083] flex items-center gap-1">
                <Mail size={11} strokeWidth={1.75} className="text-[#0B56A4]" />
                <span>Messages reçus</span>
              </div>
              <div className="text-lg font-extrabold text-[#0B1F33] tabular-nums mt-0.5">
                {data.totalMessages}
              </div>
              <div className="text-[9.5px] text-[#64748B]">
                {data.unreadMessages > 0
                  ? `${data.unreadMessages} non lu${data.unreadMessages > 1 ? 's' : ''}`
                  : 'Tous lus'}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0]">
              <div className="text-[10px] font-semibold text-[#5B7083] flex items-center gap-1">
                <TrendingUp size={11} className="text-amber-600" />
                <span>Engagement</span>
              </div>
              <div className="text-lg font-extrabold text-[#0B1F33] tabular-nums mt-0.5">
                {engagementRate}&nbsp;%
              </div>
              <div className="text-[9.5px] text-[#64748B]">Clics / vues</div>
            </div>
          </div>

          {/* Daily Views & Clicks Bar Chart */}
          <div className="p-3 rounded-xl border border-[#DCE7F0] bg-white space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#0B1F33]">
              <span>Évolution quotidienne</span>
              <div className="flex items-center gap-2.5 text-[9.5px] font-medium text-[#64748B]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-sm bg-[#0057B8]" />
                  Vues
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-sm bg-[#60A5FA]" />
                  Clics
                </span>
              </div>
            </div>

            <div className="h-28 flex items-end gap-[2px] pt-2">
              {data.viewsByDay.map((day) => {
                const vPct = Math.round((day.views / maxDayVal) * 100);
                const cPct = Math.round((day.clicks / maxDayVal) * 100);
                const dateLabel = new Date(`${day.date}T00:00:00Z`).toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: '2-digit',
                  timeZone: 'UTC',
                });
                const viewsLabel = `${day.views} vue${day.views > 1 ? 's' : ''}`;
                const clicksLabel = `${day.clicks} clic${day.clicks > 1 ? 's' : ''}`;
                return (
                  <div
                    key={day.date}
                    title={`${dateLabel} : ${viewsLabel}, ${clicksLabel}`}
                    className="flex-1 h-full flex items-end justify-center gap-[1px] min-w-[2px] group"
                  >
                    <div
                      className="w-full rounded-t-[2px] bg-[#0057B8]/85 group-hover:bg-[#0057B8] transition-all"
                      style={{ height: `${day.views > 0 ? Math.max(6, vPct) : 0}%` }}
                    />
                    {day.clicks > 0 && (
                      <div
                        className="w-full rounded-t-[2px] bg-[#60A5FA]"
                        style={{ height: `${Math.max(6, cPct)}%` }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-[9.5px] font-mono text-[#64748B]">
              <span>
                {data.viewsByDay[0]?.date.slice(5).replace('-', '/') || ''}
              </span>
              <span>
                {data.viewsByDay[data.viewsByDay.length - 1]?.date.slice(5).replace('-', '/') || ''}
              </span>
            </div>
          </div>

          {/* Sources breakdown */}
          <div className="p-3 rounded-xl border border-[#DCE7F0] bg-white space-y-2">
            <div className="text-[11px] font-bold text-[#0B1F33]">Sources de trafic</div>
            {data.sources.length === 0 ? (
              <p className="text-[11px] text-[#64748B]">Aucune visite enregistrée sur cette période.</p>
            ) : (
              <div className="space-y-2">
                {data.sources.map((s) => {
                  const pct = Math.round((s.count / totalSources) * 100);
                  return (
                    <div key={s.source} className="space-y-0.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-medium text-[#0B1F33]">
                          {formatSourceLabel(s.source)}
                        </span>
                        <span className="text-[#64748B] tabular-nums">
                          {s.count} ({pct}&nbsp;%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#EAF2F8] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0057B8]"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[9.5px] text-[#64748B] pt-1">
              Astuce : ajoutez <code className="font-mono">?src=linkedin</code>,{' '}
              <code className="font-mono">?src=email</code> ou{' '}
              <code className="font-mono">?src=qr</code> à votre lien pour suivre chaque canal.
            </p>
          </div>

          {/* Click types */}
          <div className="p-3 rounded-xl border border-[#DCE7F0] bg-white space-y-2">
            <div className="text-[11px] font-bold text-[#0B1F33]">Actions des visiteurs</div>
            {data.clicksByType.length === 0 ? (
              <p className="text-[11px] text-[#64748B]">
                Aucun clic enregistré (PDF, e-mail, projets, réseaux).
              </p>
            ) : (
              <ul className="divide-y divide-[#EEF3F8]">
                {data.clicksByType.map((c) => (
                  <li key={c.type} className="py-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-[#0B1F33] font-medium">
                      {formatEventTypeLabel(c.type)}
                    </span>
                    <span className="font-bold text-[#0057B8] tabular-nums">{c.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Top clicked targets */}
          {data.topTargets.length > 0 && (
            <div className="p-3 rounded-xl border border-[#DCE7F0] bg-white space-y-2">
              <div className="text-[11px] font-bold text-[#0B1F33]">Éléments les plus cliqués</div>
              <ul className="divide-y divide-[#EEF3F8]">
                {data.topTargets.map((t, idx) => (
                  <li key={`${t.type}-${t.label}-${idx}`} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                    <div className="min-w-0">
                      <div className="font-medium text-[#0B1F33] truncate">{t.label}</div>
                      <div className="text-[9.5px] text-[#64748B]">
                        {formatEventTypeLabel(t.type)}
                      </div>
                    </div>
                    <span className="font-bold text-[#0B1F33] tabular-nums shrink-0">{t.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Devices */}
          {data.devices.length > 0 && (
            <div className="p-3 rounded-xl border border-[#DCE7F0] bg-white space-y-2">
              <div className="text-[11px] font-bold text-[#0B1F33]">Appareils</div>
              <div className="flex flex-wrap gap-2">
                {data.devices.map((d) => (
                  <div
                    key={d.device}
                    className="px-2.5 py-1.5 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0] text-[10.5px] font-medium text-[#0B1F33]"
                  >
                    {DEVICE_LABELS[d.device] || d.device} :{' '}
                    <strong>{Math.round((d.count / totalDevices) * 100)}&nbsp;%</strong> ({d.count})
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
