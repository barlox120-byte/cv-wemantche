import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvReport,
  buildDeterministicInsights,
  computeCtr,
  computeDeltaPct,
  computeMovingAverage,
  computeRatePct,
  countryCodeToFlag,
  detectAnomalies,
  detectBrowser,
  detectDeviceType,
  detectOs,
  extractCountryFromAcceptLanguage,
  extractReferrerHost,
  forecastSeries,
  getCountryInfo,
  isValidAnalyticsEventType,
  normalizeCountryCode,
  resolveRangeDays,
  sanitizeAnalyticsPath,
} from './adminAnalytics.ts';

test('event type and range validation', () => {
  assert.equal(isValidAnalyticsEventType('page_view'), true);
  assert.equal(isValidAnalyticsEventType('template_click'), true);
  assert.equal(isValidAnalyticsEventType('template_impression'), true);
  assert.equal(isValidAnalyticsEventType('invalid_event'), false);
  assert.deepEqual(resolveRangeDays('7d'), { key: '7d', days: 7 });
  assert.deepEqual(resolveRangeDays('90d'), { key: '90d', days: 90 });
  assert.deepEqual(resolveRangeDays('all'), { key: 'all', days: null });
  assert.deepEqual(resolveRangeDays('unknown'), { key: '30d', days: 30 });
});

test('country lookup, flags, and Accept-Language fallback', () => {
  const bj = getCountryInfo('bj');
  assert.equal(bj.code, 'BJ');
  assert.equal(bj.name, 'Bénin');
  assert.equal(bj.continent, 'Afrique');
  assert.equal(countryCodeToFlag('BJ'), '🇧🇯');
  assert.equal(normalizeCountryCode('ci'), 'CI');
  assert.equal(normalizeCountryCode('bad'), 'XX');
  assert.equal(extractCountryFromAcceptLanguage('fr-BJ,fr;q=0.9,en-US;q=0.8'), 'BJ');
  assert.equal(extractCountryFromAcceptLanguage('fr;q=0.9'), 'XX');
  assert.equal(getCountryInfo('XX').name, 'Inconnu / Local');
});

test('device, browser, OS, path, and referrer parsers', () => {
  assert.equal(detectDeviceType('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile'), 'mobile');
  assert.equal(detectDeviceType('Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)'), 'tablet');
  assert.equal(detectDeviceType('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0'), 'desktop');
  assert.equal(detectBrowser('Mozilla/5.0 Edg/126.0'), 'Edge');
  assert.equal(detectBrowser('Mozilla/5.0 Chrome/126.0 Safari/537.36'), 'Chrome');
  assert.equal(detectBrowser('Mozilla/5.0 Version/17.0 Safari/605.1.15'), 'Safari');
  assert.equal(detectOs('Mozilla/5.0 (Linux; Android 14)'), 'Android');
  assert.equal(detectOs('Mozilla/5.0 (Windows NT 10.0)'), 'Windows');
  assert.equal(sanitizeAnalyticsPath('templates'), '/templates');
  assert.equal(extractReferrerHost('https://www.google.com/search?q=cv'), 'google.com');
  assert.equal(extractReferrerHost('https://cv.wemantche.com/templates', 'cv.wemantche.com'), 'direct');
});

test('CTR, rates, deltas, and moving averages handle zeros cleanly', () => {
  assert.equal(computeCtr(15, 100), 15);
  assert.equal(computeCtr(0, 100), 0);
  assert.equal(computeCtr(10, 0), 0);
  assert.equal(computeCtr(150, 100), 100);
  assert.equal(computeRatePct(3, 12), 25);
  assert.equal(computeDeltaPct(120, 100), 20);
  assert.equal(computeDeltaPct(50, 100), -50);
  assert.equal(computeDeltaPct(10, 0), 100);
  assert.deepEqual(computeMovingAverage([10, 20, 30], 2), [10, 15, 25]);
});

test('forecastSeries predicts upward trend with positive R² and bounds', () => {
  const history = Array.from({ length: 14 }, (_, i) => ({
    date: `2026-12-${String(i + 1).padStart(2, '0')}`,
    value: 10 + i * 2,
  }));
  const res = forecastSeries(history, 7);
  assert.equal(res.points.length, 7);
  assert.ok(res.slope > 1.8 && res.slope < 2.2);
  assert.ok(res.rSquared > 0.99);
  assert.equal(res.confidenceLabel, 'Élevée');
  assert.ok(res.points[6]!.predicted > res.points[0]!.predicted);
  assert.ok(res.points[0]!.lower <= res.points[0]!.predicted);
  assert.ok(res.points[0]!.upper >= res.points[0]!.predicted);
  assert.equal(res.points[0]!.date, '2026-12-15');
});

test('detectAnomalies catches statistical spikes', () => {
  const series = [
    { date: '2026-12-01', value: 10 },
    { date: '2026-12-02', value: 11 },
    { date: '2026-12-03', value: 10 },
    { date: '2026-12-04', value: 12 },
    { date: '2026-12-05', value: 11 },
    { date: '2026-12-06', value: 10 },
    { date: '2026-12-07', value: 95 },
  ];
  const anomalies = detectAnomalies(series, 1.8);
  assert.equal(anomalies.length, 1);
  assert.equal(anomalies[0]?.date, '2026-12-07');
  assert.equal(anomalies[0]?.kind, 'spike');
});

test('insights and CSV export produce clean output', () => {
  const insights = buildDeterministicInsights({
    topCountry: { name: 'Bénin', flag: '🇧🇯', views: 250, sharePct: 62.5 },
    topCtrTemplate: { name: 'Mathew Gold', ctr: 24.5, clicks: 49, impressions: 200 },
  });
  assert.equal(insights.length, 2);
  const csv = buildCsvReport(['Pays', 'Vues'], [['Bénin', 250], ['Côte d’Ivoire', 120]]);
  assert.ok(csv.startsWith('\uFEFFPays;Vues'));
  assert.ok(csv.includes('Bénin;250'));
});
