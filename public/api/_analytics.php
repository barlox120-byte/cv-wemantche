<?php
declare(strict_types=1);

function ensureSiteAnalyticsSchemaPhp(PDO $pdo): void
{
    static $ready = false;
    if ($ready) {
        return;
    }
    $ready = true;
    try {
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS site_analytics_events (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                event_type TEXT NOT NULL,
                visitor_id TEXT NOT NULL,
                session_id TEXT NOT NULL,
                user_id UUID REFERENCES users(id) ON DELETE SET NULL,
                path TEXT NOT NULL DEFAULT \'/\',
                referrer_host TEXT NOT NULL DEFAULT \'direct\',
                utm_source TEXT NOT NULL DEFAULT \'\',
                utm_campaign TEXT NOT NULL DEFAULT \'\',
                country_code TEXT NOT NULL DEFAULT \'XX\',
                region TEXT NOT NULL DEFAULT \'\',
                city TEXT NOT NULL DEFAULT \'\',
                device_type TEXT NOT NULL DEFAULT \'desktop\',
                browser TEXT NOT NULL DEFAULT \'Autre\',
                os TEXT NOT NULL DEFAULT \'Autre\',
                template_id TEXT,
                template_group TEXT,
                meta JSONB NOT NULL DEFAULT \'{}\'::jsonb,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )'
        );
        $pdo->exec('CREATE INDEX IF NOT EXISTS site_analytics_created_idx ON site_analytics_events (created_at DESC)');
        $pdo->exec('CREATE INDEX IF NOT EXISTS site_analytics_type_created_idx ON site_analytics_events (event_type, created_at DESC)');
        $pdo->exec('CREATE INDEX IF NOT EXISTS site_analytics_country_created_idx ON site_analytics_events (country_code, created_at DESC)');
        $pdo->exec('CREATE INDEX IF NOT EXISTS site_analytics_template_idx ON site_analytics_events (template_id, event_type, created_at DESC) WHERE template_id IS NOT NULL');
        $pdo->exec('CREATE INDEX IF NOT EXISTS site_analytics_visitor_idx ON site_analytics_events (visitor_id, created_at DESC)');
    } catch (Throwable $e) {
        error_log('Site analytics schema bootstrap skipped: ' . $e->getMessage());
    }
}

function analyticsAllowedEventTypesPhp(): array
{
    return [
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
    ];
}

function analyticsResolveCountryFromHeadersPhp(mixed $clientHint = null): array
{
    $candidates = [
        $_SERVER['HTTP_CF_IPCOUNTRY'] ?? '',
        $_SERVER['HTTP_X_VERCEL_IP_COUNTRY'] ?? '',
        $_SERVER['HTTP_X_COUNTRY_CODE'] ?? '',
        $_SERVER['HTTP_GEOIP_COUNTRY_CODE'] ?? '',
        $_SERVER['HTTP_CLOUDFRONT_VIEWER_COUNTRY'] ?? '',
    ];
    $code = 'XX';
    foreach ($candidates as $cand) {
        $clean = strtoupper(trim((string) $cand));
        if (preg_match('/^[A-Z]{2}$/', $clean) === 1 && $clean !== 'XX' && $clean !== 'ZZ' && $clean !== 'T1') {
            $code = $clean;
            break;
        }
    }
    if ($code === 'XX' && is_string($clientHint)) {
        $clean = strtoupper(trim($clientHint));
        if (preg_match('/^[A-Z]{2}$/', $clean) === 1 && $clean !== 'XX' && $clean !== 'ZZ' && $clean !== 'T1') {
            $code = $clean;
        }
    }
    if ($code === 'XX') {
        $lang = (string) ($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '');
        if (preg_match('/[a-z]{2,3}[-_]([A-Za-z]{2})\b/', $lang, $m)) {
            $code = strtoupper($m[1]);
        }
    }
    $region = mb_substr(trim((string) ($_SERVER['HTTP_X_VERCEL_IP_COUNTRY_REGION'] ?? ($_SERVER['HTTP_CF_REGION'] ?? ''))), 0, 64);
    $city = mb_substr(trim(rawurldecode((string) ($_SERVER['HTTP_X_VERCEL_IP_CITY'] ?? ($_SERVER['HTTP_CF_IPCITY'] ?? '')))), 0, 64);
    return ['code' => $code, 'region' => $region, 'city' => $city];
}

function analyticsDetectDevicePhp(string $ua): string
{
    $l = strtolower($ua);
    if ($l === '') return 'desktop';
    if (preg_match('/ipad|tablet|playbook|silk|(android(?!.*mobile))/', $l) === 1) return 'tablet';
    if (preg_match('/mobile|iphone|ipod|android|blackberry|opera mini|iemobile|wpdesktop/', $l) === 1) return 'mobile';
    return 'desktop';
}

function analyticsDetectBrowserPhp(string $ua): string
{
    if (preg_match('/Edg\//i', $ua) === 1) return 'Edge';
    if (preg_match('/OPR\/|Opera/i', $ua) === 1) return 'Opera';
    if (preg_match('/SamsungBrowser/i', $ua) === 1) return 'Samsung Internet';
    if (preg_match('/Chrome\//i', $ua) === 1 && preg_match('/Chromium/i', $ua) !== 1) return 'Chrome';
    if (preg_match('/Firefox\//i', $ua) === 1) return 'Firefox';
    if (preg_match('/Safari\//i', $ua) === 1 && preg_match('/Chrome\//i', $ua) !== 1) return 'Safari';
    return 'Autre';
}

function analyticsDetectOsPhp(string $ua): string
{
    if (preg_match('/Windows NT/i', $ua) === 1) return 'Windows';
    if (preg_match('/Android/i', $ua) === 1) return 'Android';
    if (preg_match('/iPhone|iPad|iPod/i', $ua) === 1) return 'iOS';
    if (preg_match('/Mac OS X|Macintosh/i', $ua) === 1) return 'macOS';
    if (preg_match('/Linux/i', $ua) === 1) return 'Linux';
    if (preg_match('/CrOS/i', $ua) === 1) return 'ChromeOS';
    return 'Autre';
}

function analyticsExtractRefHostPhp(string $referrer): string
{
    $clean = trim($referrer);
    if ($clean === '') return 'direct';
    $host = parse_url($clean, PHP_URL_HOST);
    if (!is_string($host) || $host === '') return 'direct';
    $host = strtolower(preg_replace('/^www\./', '', $host) ?? $host);
    $own = strtolower(preg_replace('/^www\./', '', explode(':', (string) ($_SERVER['HTTP_HOST'] ?? ''))[0]) ?? '');
    if ($own !== '' && ($host === $own || str_ends_with($host, '.' . $own))) {
        return 'direct';
    }
    return mb_substr($host, 0, 80);
}

function handleRecordAnalyticsEventsPhp(PDO $pdo): never
{
    ensureSiteAnalyticsSchemaPhp($pdo);
    $body = readJsonBody();
    $rawEvents = [];
    if (isset($body['events']) && is_array($body['events'])) {
        $rawEvents = array_slice($body['events'], 0, 50);
    } elseif (isset($body['eventType']) && is_string($body['eventType'])) {
        $rawEvents = [$body];
    }
    if (count($rawEvents) === 0) {
        sendJson(200, ['ok' => true, 'recorded' => 0]);
    }

    $ua = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
    $device = analyticsDetectDevicePhp($ua);
    $browser = analyticsDetectBrowserPhp($ua);
    $os = analyticsDetectOsPhp($ua);
    $allowed = analyticsAllowedEventTypesPhp();

    $session = null;
    if (function_exists('getOptionalSession')) {
        $session = getOptionalSession();
    }
    $sessionUid = is_array($session) && !empty($session['uid']) ? (string) $session['uid'] : null;

    $stmt = $pdo->prepare(
        'INSERT INTO site_analytics_events (
            event_type, visitor_id, session_id, user_id, path, referrer_host,
            utm_source, utm_campaign, country_code, region, city,
            device_type, browser, os, template_id, template_group, meta
        ) VALUES (
            :event_type, :visitor_id, :session_id, :user_id, :path, :ref,
            :utm_source, :utm_campaign, :country, :region, :city,
            :device, :browser, :os, :tpl_id, :tpl_group, CAST(:meta AS jsonb)
        )'
    );

    $recorded = 0;
    foreach ($rawEvents as $ev) {
        if (!is_array($ev)) continue;
        $eventType = trim((string) ($ev['eventType'] ?? ''));
        if (!in_array($eventType, $allowed, true)) continue;
        $visitorId = mb_substr(trim((string) ($ev['visitorId'] ?? '')), 0, 80);
        if ($visitorId === '') $visitorId = generateAdminUuidPhp();
        $sessionId = mb_substr(trim((string) ($ev['sessionId'] ?? '')), 0, 80);
        if ($sessionId === '') $sessionId = $visitorId;
        $path = mb_substr(trim((string) ($ev['path'] ?? '/')), 0, 180);
        if ($path === '') $path = '/';
        if (!str_starts_with($path, '/')) $path = '/' . $path;
        $ref = analyticsExtractRefHostPhp((string) ($ev['referrer'] ?? ''));
        $geo = analyticsResolveCountryFromHeadersPhp($ev['countryHint'] ?? null);
        $tplId = isset($ev['templateId']) && is_string($ev['templateId']) && trim($ev['templateId']) !== ''
            ? mb_substr(trim($ev['templateId']), 0, 64)
            : null;
        $tplGroup = isset($ev['templateGroup']) && is_string($ev['templateGroup']) && trim($ev['templateGroup']) !== ''
            ? mb_substr(trim($ev['templateGroup']), 0, 32)
            : null;
        $meta = isset($ev['meta']) && is_array($ev['meta']) ? json_encode($ev['meta'], JSON_UNESCAPED_UNICODE) : '{}';

        try {
            $stmt->execute([
                ':event_type' => $eventType,
                ':visitor_id' => $visitorId,
                ':session_id' => $sessionId,
                ':user_id' => $sessionUid,
                ':path' => $path,
                ':ref' => $ref,
                ':utm_source' => mb_substr(trim((string) ($ev['utmSource'] ?? '')), 0, 60),
                ':utm_campaign' => mb_substr(trim((string) ($ev['utmCampaign'] ?? '')), 0, 80),
                ':country' => $geo['code'],
                ':region' => $geo['region'],
                ':city' => $geo['city'],
                ':device' => $device,
                ':browser' => $browser,
                ':os' => $os,
                ':tpl_id' => $tplId,
                ':tpl_group' => $tplGroup,
                ':meta' => is_string($meta) ? mb_substr($meta, 0, 1024) : '{}',
            ]);
            $recorded++;
        } catch (Throwable) {}
    }

    sendJson(200, ['ok' => true, 'recorded' => $recorded]);
}

function analyticsCtrPhp(int $clicks, int $impressions): float
{
    if ($impressions <= 0 || $clicks <= 0) return 0.0;
    return round(min(100.0, ($clicks / $impressions) * 100.0), 2);
}

function analyticsRatePctPhp(float $num, float $den): float
{
    if ($den <= 0 || $num <= 0) return 0.0;
    return round(($num / $den) * 100.0, 2);
}

function analyticsDeltaPctPhp(float $curr, float $prev): ?float
{
    if ($prev <= 0) return $curr > 0 ? 100.0 : 0.0;
    return round((($curr - $prev) / $prev) * 100.0, 1);
}

function analyticsForecastPhp(array $history, int $horizonDays = 14): array
{
    $n = count($history);
    if ($n === 0) {
        return [
            'slope' => 0, 'intercept' => 0, 'rSquared' => 0, 'growthPct' => 0,
            'projectedTotal' => 0, 'historicalAvg' => 0, 'confidenceLabel' => 'Faible', 'points' => [],
        ];
    }
    $ys = array_map(static fn ($h) => max(0.0, (float) ($h['value'] ?? 0)), $history);
    $meanY = array_sum($ys) / $n;
    $lastDate = (string) $history[$n - 1]['date'];
    $meanX = ($n - 1) / 2.0;
    $num = 0.0;
    $den = 0.0;
    for ($i = 0; $i < $n; $i++) {
        $dx = $i - $meanX;
        $num += $dx * ($ys[$i] - $meanY);
        $den += $dx * $dx;
    }
    $slope = $den > 0 ? $num / $den : 0.0;
    $intercept = $meanY - $slope * $meanX;
    $ssRes = 0.0;
    $ssTot = 0.0;
    for ($i = 0; $i < $n; $i++) {
        $diff = $ys[$i] - ($intercept + $slope * $i);
        $ssRes += $diff * $diff;
        $td = $ys[$i] - $meanY;
        $ssTot += $td * $td;
    }
    $r2 = $ssTot > 0 ? max(0.0, min(1.0, 1.0 - ($ssRes / $ssTot))) : 0.0;
    $stdErr = $n > 2 ? sqrt($ssRes / ($n - 2)) : 0.0;
    $damping = 0.96;
    $lastFit = max(0.0, $intercept + $slope * ($n - 1));
    $points = [];
    $projectedTotal = 0.0;
    $baseTs = strtotime($lastDate . ' 00:00:00 UTC') ?: time();

    for ($h = 1; $h <= $horizonDays; $h++) {
        $dampSum = ((1.0 - pow($damping, $h)) / (1.0 - $damping)) * $damping;
        $pred = max(0.0, round($lastFit + $slope * $dampSum, 2));
        $spread = 1.645 * $stdErr * sqrt(1.0 + ($h / max(7, $n)));
        $points[] = [
            'date' => gmdate('Y-m-d', $baseTs + ($h * 86400)),
            'predicted' => $pred,
            'lower' => max(0.0, round($pred - $spread, 2)),
            'upper' => round($pred + $spread, 2),
        ];
        $projectedTotal += $pred;
    }
    $endPred = count($points) > 0 ? (float) $points[count($points) - 1]['predicted'] : 0.0;
    $growthPct = $meanY > 0 ? round((($endPred - $meanY) / $meanY) * 100.0, 1) : ($endPred > 0 ? 100.0 : 0.0);
    $conf = ($n >= 14 && $r2 >= 0.55) ? 'Élevée' : (($n >= 7 && $r2 >= 0.25) ? 'Moyenne' : 'Faible');
    return [
        'slope' => round($slope, 3),
        'intercept' => round($intercept, 2),
        'rSquared' => round($r2, 3),
        'growthPct' => $growthPct,
        'projectedTotal' => (int) round($projectedTotal),
        'historicalAvg' => round($meanY, 2),
        'confidenceLabel' => $conf,
        'points' => $points,
    ];
}

function handleAdminAnalyticsPhp(PDO $pdo): never
{
    requireAdminPhp($pdo);
    ensureSiteAnalyticsSchemaPhp($pdo);

    $rawRange = strtolower(trim((string) ($_GET['range'] ?? '30d')));
    $days = match ($rawRange) {
        '7d', '7' => 7,
        '14d', '14' => 14,
        '90d', '90' => 90,
        'all' => null,
        default => 30,
    };
    $rangeKey = $days === null ? 'all' : ($days . 'd');
    $effectiveDays = $days ?? 90;
    $periodIso = gmdate('c', time() - (($days ?? 365) * 86400));
    $prevIso = gmdate('c', time() - ((($days ?? 365) * 2) * 86400));
    $seriesStartIso = gmdate('c', time() - ($effectiveDays * 86400));

    $safeFetch = static function (PDO $pdo, string $sql, array $params = []): array {
        try {
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            return $stmt->fetchAll();
        } catch (Throwable) {
            return [];
        }
    };

    $evTotals = ($safeFetch($pdo,
        "SELECT
            COUNT(*)::int AS total_events,
            COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
            COUNT(DISTINCT visitor_id)::int AS unique_visitors,
            COUNT(DISTINCT session_id)::int AS sessions,
            COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS tpl_impressions,
            COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS tpl_clicks,
            COUNT(*) FILTER (WHERE event_type = 'template_preview')::int AS tpl_previews,
            COUNT(*) FILTER (WHERE event_type = 'template_favorite')::int AS tpl_favorites,
            COUNT(*) FILTER (WHERE event_type = 'template_export')::int AS tpl_exports,
            COUNT(DISTINCT country_code) FILTER (WHERE country_code <> 'XX')::int AS countries_cnt
         FROM site_analytics_events
         WHERE created_at >= :start",
        [':start' => $periodIso]
    )[0] ?? []);

    $prevEv = $days !== null ? ($safeFetch($pdo,
        "SELECT
            COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
            COUNT(DISTINCT visitor_id)::int AS unique_visitors,
            COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS tpl_impressions,
            COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS tpl_clicks
         FROM site_analytics_events
         WHERE created_at >= :prev AND created_at < :start",
        [':prev' => $prevIso, ':start' => $periodIso]
    )[0] ?? []) : [];

    $dailyEvRows = $safeFetch($pdo,
        "SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day,
                COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
                COUNT(DISTINCT visitor_id)::int AS unique_visitors,
                COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS tpl_impressions,
                COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS tpl_clicks
         FROM site_analytics_events WHERE created_at >= :start GROUP BY 1 ORDER BY 1 ASC",
        [':start' => $seriesStartIso]
    );
    $evByDay = [];
    foreach ($dailyEvRows as $r) $evByDay[(string) $r['day']] = $r;

    $dailySignupsRows = $safeFetch($pdo,
        "SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day, COUNT(*)::int AS cnt
         FROM users WHERE created_at >= :start GROUP BY 1",
        [':start' => $seriesStartIso]
    );
    $signupsByDay = [];
    foreach ($dailySignupsRows as $r) $signupsByDay[(string) $r['day']] = (int) $r['cnt'];

    $dailyCvsRows = $safeFetch($pdo,
        "SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day, COUNT(*)::int AS cnt
         FROM cv_documents WHERE created_at >= :start GROUP BY 1",
        [':start' => $seriesStartIso]
    );
    $cvsByDay = [];
    foreach ($dailyCvsRows as $r) $cvsByDay[(string) $r['day']] = (int) $r['cnt'];

    $dailyPayRows = $safeFetch($pdo,
        "SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day,
                COALESCE(SUM(amount_xof), 0)::int AS rev, COUNT(*)::int AS cnt
         FROM fedapay_payments WHERE status = 'approved' AND created_at >= :start GROUP BY 1",
        [':start' => $seriesStartIso]
    );
    $payByDay = [];
    foreach ($dailyPayRows as $r) $payByDay[(string) $r['day']] = ['rev' => (int) $r['rev'], 'cnt' => (int) $r['cnt']];

    $dailyAiRows = $safeFetch($pdo,
        "SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day, COUNT(*)::int AS cnt
         FROM ai_usage_logs WHERE created_at >= :start GROUP BY 1",
        [':start' => $seriesStartIso]
    );
    $aiByDay = [];
    foreach ($dailyAiRows as $r) $aiByDay[(string) $r['day']] = (int) $r['cnt'];

    $buckets = [];
    $todayTs = strtotime(gmdate('Y-m-d') . ' 00:00:00 UTC') ?: time();
    for ($i = $effectiveDays - 1; $i >= 0; $i--) {
        $buckets[] = gmdate('Y-m-d', $todayTs - ($i * 86400));
    }

    $dailySeries = [];
    $rawViews = [];
    $rawRevs = [];
    foreach ($buckets as $d) {
        $ev = $evByDay[$d] ?? [];
        $pv = (int) ($ev['page_views'] ?? 0);
        $rv = (int) (($payByDay[$d]['rev'] ?? 0));
        $rawViews[] = $pv;
        $rawRevs[] = $rv;
        $imp = (int) ($ev['tpl_impressions'] ?? 0);
        $clk = (int) ($ev['tpl_clicks'] ?? 0);
        $dailySeries[] = [
            'date' => $d,
            'pageViews' => $pv,
            'uniqueVisitors' => (int) ($ev['unique_visitors'] ?? 0),
            'templateImpressions' => $imp,
            'templateClicks' => $clk,
            'ctr' => analyticsCtrPhp($clk, $imp),
            'signups' => (int) ($signupsByDay[$d] ?? 0),
            'cvsCreated' => (int) ($cvsByDay[$d] ?? 0),
            'revenueXof' => $rv,
            'paymentsCount' => (int) (($payByDay[$d]['cnt'] ?? 0)),
            'aiActions' => (int) ($aiByDay[$d] ?? 0),
            'trafficMa7' => 0.0,
            'revenueMa7' => 0.0,
        ];
    }
    foreach ($dailySeries as $idx => &$row) {
        $startIdx = max(0, $idx - 6);
        $len = $idx - $startIdx + 1;
        $row['trafficMa7'] = round(array_sum(array_slice($rawViews, $startIdx, $len)) / $len, 2);
        $row['revenueMa7'] = round(array_sum(array_slice($rawRevs, $startIdx, $len)) / $len, 2);
    }
    unset($row);

    $countriesRaw = $safeFetch($pdo,
        "SELECT country_code,
                COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS views,
                COUNT(DISTINCT visitor_id)::int AS unique_visitors,
                COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS clicks,
                COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS impressions,
                COUNT(*) FILTER (WHERE event_type = 'signup_complete')::int AS signups
         FROM site_analytics_events WHERE created_at >= :start
         GROUP BY country_code ORDER BY views DESC LIMIT 40",
        [':start' => $periodIso]
    );
    $totalCViews = max(1, array_sum(array_map(static fn ($r) => (int) ($r['views'] ?? 0), $countriesRaw)));
    $countries = array_map(static function ($r) use ($totalCViews) {
        $code = strtoupper((string) ($r['country_code'] ?? 'XX'));
        $views = (int) ($r['views'] ?? 0);
        return [
            'code' => $code,
            'name' => $code === 'XX' ? 'Inconnu / Local' : $code,
            'flag' => '🌍',
            'continent' => 'Autre',
            'views' => $views,
            'uniqueVisitors' => (int) ($r['unique_visitors'] ?? 0),
            'clicks' => (int) ($r['clicks'] ?? 0),
            'signups' => (int) ($r['signups'] ?? 0),
            'sharePct' => analyticsRatePctPhp($views, $totalCViews),
            'ctr' => analyticsCtrPhp((int) ($r['clicks'] ?? 0), (int) ($r['impressions'] ?? 0)),
        ];
    }, $countriesRaw);

    $citiesRaw = $safeFetch($pdo,
        "SELECT city, region, country_code, COUNT(*)::int AS views
         FROM site_analytics_events WHERE created_at >= :start AND city <> ''
         GROUP BY city, region, country_code ORDER BY views DESC LIMIT 15",
        [':start' => $periodIso]
    );
    $cities = array_map(static fn ($r) => [
        'city' => (string) $r['city'],
        'region' => (string) $r['region'],
        'countryCode' => (string) $r['country_code'],
        'views' => (int) $r['views'],
    ], $citiesRaw);

    $tplEvRows = $safeFetch($pdo,
        "SELECT template_id,
                COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS impressions,
                COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS clicks,
                COUNT(*) FILTER (WHERE event_type = 'template_preview')::int AS previews,
                COUNT(*) FILTER (WHERE event_type = 'template_favorite')::int AS favorites,
                COUNT(*) FILTER (WHERE event_type = 'template_select')::int AS selects,
                COUNT(*) FILTER (WHERE event_type = 'template_export')::int AS exports
         FROM site_analytics_events WHERE created_at >= :start AND template_id IS NOT NULL
         GROUP BY template_id",
        [':start' => $periodIso]
    );
    $cvTplRows = $safeFetch($pdo,
        "SELECT template_id, COUNT(*)::int AS cnt FROM cv_documents WHERE created_at >= :start GROUP BY template_id",
        [':start' => $periodIso]
    );
    $unlockTplRows = $safeFetch($pdo,
        "SELECT template_id, COUNT(*)::int AS cnt FROM user_unlocked_templates WHERE unlocked_at >= :start GROUP BY template_id",
        [':start' => $periodIso]
    );
    $tplEvMap = [];
    foreach ($tplEvRows as $r) $tplEvMap[(string) $r['template_id']] = $r;
    $cvTplMap = [];
    foreach ($cvTplRows as $r) $cvTplMap[(string) $r['template_id']] = (int) $r['cnt'];
    $unlockTplMap = [];
    foreach ($unlockTplRows as $r) $unlockTplMap[(string) $r['template_id']] = (int) $r['cnt'];

    $allTplIds = array_unique(array_merge(array_keys($tplEvMap), array_keys($cvTplMap), array_keys($unlockTplMap)));
    $templates = [];
    foreach ($allTplIds as $tid) {
        $ev = $tplEvMap[$tid] ?? [];
        $imp = (int) ($ev['impressions'] ?? 0);
        $clk = (int) ($ev['clicks'] ?? 0);
        $sel = (int) ($ev['selects'] ?? 0);
        $unl = (int) ($unlockTplMap[$tid] ?? 0);
        $templates[] = [
            'templateId' => $tid,
            'name' => $tid,
            'group' => 'all',
            'impressions' => $imp,
            'clicks' => $clk,
            'previews' => (int) ($ev['previews'] ?? 0),
            'favorites' => (int) ($ev['favorites'] ?? 0),
            'selects' => $sel,
            'unlocks' => $unl,
            'exports' => (int) ($ev['exports'] ?? 0),
            'cvsInDb' => (int) ($cvTplMap[$tid] ?? 0),
            'ctr' => analyticsCtrPhp($clk, $imp),
            'conversionRate' => analyticsRatePctPhp($sel + $unl, max($clk, $imp, 0)),
        ];
    }

    $devRows = $safeFetch($pdo,
        "SELECT device_type,
                COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS views,
                COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS clicks,
                COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS impressions
         FROM site_analytics_events WHERE created_at >= :start GROUP BY device_type ORDER BY views DESC",
        [':start' => $periodIso]
    );
    $totalDev = max(1, array_sum(array_map(static fn ($r) => (int) ($r['views'] ?? 0), $devRows)));
    $devices = array_map(static function ($r) use ($totalDev) {
        $d = (string) ($r['device_type'] ?? 'desktop');
        $v = (int) ($r['views'] ?? 0);
        return [
            'device' => $d,
            'label' => $d === 'mobile' ? 'Mobile' : ($d === 'tablet' ? 'Tablette' : 'Ordinateur'),
            'views' => $v,
            'clicks' => (int) ($r['clicks'] ?? 0),
            'impressions' => (int) ($r['impressions'] ?? 0),
            'ctr' => analyticsCtrPhp((int) ($r['clicks'] ?? 0), (int) ($r['impressions'] ?? 0)),
            'sharePct' => analyticsRatePctPhp($v, $totalDev),
        ];
    }, $devRows);

    $browserRows = $safeFetch($pdo, "SELECT browser, COUNT(*)::int AS cnt FROM site_analytics_events WHERE created_at >= :start GROUP BY browser ORDER BY cnt DESC LIMIT 8", [':start' => $periodIso]);
    $totalBr = max(1, array_sum(array_map(static fn ($r) => (int) $r['cnt'], $browserRows)));
    $browsers = array_map(static fn ($r) => ['name' => (string) $r['browser'], 'count' => (int) $r['cnt'], 'sharePct' => analyticsRatePctPhp((int) $r['cnt'], $totalBr)], $browserRows);

    $osRows = $safeFetch($pdo, "SELECT os, COUNT(*)::int AS cnt FROM site_analytics_events WHERE created_at >= :start GROUP BY os ORDER BY cnt DESC LIMIT 8", [':start' => $periodIso]);
    $totalOs = max(1, array_sum(array_map(static fn ($r) => (int) $r['cnt'], $osRows)));
    $operatingSystems = array_map(static fn ($r) => ['name' => (string) $r['os'], 'count' => (int) $r['cnt'], 'sharePct' => analyticsRatePctPhp((int) $r['cnt'], $totalOs)], $osRows);

    $refRows = $safeFetch($pdo, "SELECT referrer_host, COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS views, COUNT(DISTINCT visitor_id)::int AS visitors FROM site_analytics_events WHERE created_at >= :start GROUP BY referrer_host ORDER BY views DESC LIMIT 12", [':start' => $periodIso]);
    $totalRef = max(1, array_sum(array_map(static fn ($r) => (int) $r['views'], $refRows)));
    $referrers = array_map(static fn ($r) => ['source' => (string) $r['referrer_host'], 'views' => (int) $r['views'], 'visitors' => (int) $r['visitors'], 'sharePct' => analyticsRatePctPhp((int) $r['views'], $totalRef)], $refRows);

    $utmRows = $safeFetch($pdo, "SELECT COALESCE(NULLIF(utm_source, ''), 'direct') AS source, utm_campaign AS campaign, COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS views, COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS clicks FROM site_analytics_events WHERE created_at >= :start AND (utm_source <> '' OR utm_campaign <> '') GROUP BY 1, 2 ORDER BY views DESC LIMIT 12", [':start' => $periodIso]);
    $utmCampaigns = array_map(static fn ($r) => ['source' => (string) $r['source'], 'campaign' => (string) $r['campaign'], 'views' => (int) $r['views'], 'clicks' => (int) $r['clicks']], $utmRows);

    $pageViews = (int) ($evTotals['page_views'] ?? 0);
    $uniqueVisitors = (int) ($evTotals['unique_visitors'] ?? 0);
    $sessions = (int) ($evTotals['sessions'] ?? 0);
    $eventsTotal = (int) ($evTotals['total_events'] ?? 0);
    $tplImpressions = (int) ($evTotals['tpl_impressions'] ?? 0);
    $tplClicks = (int) ($evTotals['tpl_clicks'] ?? 0);
    $globalCtr = analyticsCtrPhp($tplClicks, $tplImpressions);

    $pageRows = $safeFetch($pdo, "SELECT path, COUNT(*)::int AS views, COUNT(DISTINCT visitor_id)::int AS visitors FROM site_analytics_events WHERE created_at >= :start AND event_type = 'page_view' GROUP BY path ORDER BY views DESC LIMIT 15", [':start' => $periodIso]);
    $topPages = array_map(static fn ($r) => ['path' => (string) $r['path'], 'views' => (int) $r['views'], 'visitors' => (int) $r['visitors'], 'sharePct' => analyticsRatePctPhp((int) $r['views'], max(1, $pageViews))], $pageRows);

    $dayLabels = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
    $grid = array_fill(0, 7, array_fill(0, 24, 0));
    foreach ($safeFetch($pdo, "SELECT EXTRACT(DOW FROM created_at AT TIME ZONE 'UTC')::int AS dow, EXTRACT(HOUR FROM created_at AT TIME ZONE 'UTC')::int AS hr, COUNT(*)::int AS cnt FROM site_analytics_events WHERE created_at >= :start GROUP BY 1, 2", [':start' => $periodIso]) as $r) {
        $d = max(0, min(6, (int) $r['dow']));
        $h = max(0, min(23, (int) $r['hr']));
        $grid[$d][$h] = (int) $r['cnt'];
    }
    $heatmap = [];
    foreach ($grid as $dow => $hours) {
        $heatmap[] = ['dayOfWeek' => $dow, 'dayLabel' => $dayLabels[$dow], 'hours' => $hours];
    }

    $signupsPeriod = (int) (($safeFetch($pdo, "SELECT COUNT(*)::int AS cnt FROM users WHERE created_at >= :start", [':start' => $periodIso])[0]['cnt'] ?? 0));
    $prevSignups = $days !== null ? (int) (($safeFetch($pdo, "SELECT COUNT(*)::int AS cnt FROM users WHERE created_at >= :prev AND created_at < :start", [':prev' => $prevIso, ':start' => $periodIso])[0]['cnt'] ?? 0)) : 0;
    $cvsPeriod = (int) (($safeFetch($pdo, "SELECT COUNT(*)::int AS cnt FROM cv_documents WHERE created_at >= :start", [':start' => $periodIso])[0]['cnt'] ?? 0));
    $prevCvs = $days !== null ? (int) (($safeFetch($pdo, "SELECT COUNT(*)::int AS cnt FROM cv_documents WHERE created_at >= :prev AND created_at < :start", [':prev' => $prevIso, ':start' => $periodIso])[0]['cnt'] ?? 0)) : 0;

    $payRow = ($safeFetch($pdo, "SELECT COUNT(*) FILTER (WHERE status = 'approved')::int AS approved_cnt, COALESCE(SUM(amount_xof) FILTER (WHERE status = 'approved'), 0)::int AS rev, COUNT(DISTINCT user_id) FILTER (WHERE status = 'approved')::int AS payers FROM fedapay_payments WHERE created_at >= :start", [':start' => $periodIso])[0] ?? []);
    $prevPayRev = $days !== null ? (int) (($safeFetch($pdo, "SELECT COALESCE(SUM(amount_xof), 0)::int AS rev FROM fedapay_payments WHERE status = 'approved' AND created_at >= :prev AND created_at < :start", [':prev' => $prevIso, ':start' => $periodIso])[0]['rev'] ?? 0)) : 0;
    $revenuePeriodXof = (int) ($payRow['rev'] ?? 0);
    $paymentsApprovedPeriod = (int) ($payRow['approved_cnt'] ?? 0);
    $payers = (int) ($payRow['payers'] ?? 0);

    $activeSubRow = ($safeFetch($pdo, "SELECT COUNT(*)::int AS active_cnt, COALESCE(SUM(ROUND(sp.price_xof::numeric * 30.0 / GREATEST(1, sp.duration_days))), 0)::int AS mrr_xof FROM user_subscriptions us JOIN subscription_plans sp ON sp.plan_key = us.plan_key WHERE us.status = 'active' AND us.expires_at > now()")[0] ?? []);

    $aiRows = $safeFetch($pdo, "SELECT action_type, COUNT(*)::int AS cnt, COALESCE(SUM(credits_spent), 0)::int AS credits FROM ai_usage_logs WHERE created_at >= :start GROUP BY action_type ORDER BY cnt DESC LIMIT 12", [':start' => $periodIso]);
    $aiActions = array_map(static fn ($r) => ['actionKey' => (string) $r['action_type'], 'count' => (int) $r['cnt'], 'credits' => (int) $r['credits']], $aiRows);

    $planRows = $safeFetch($pdo, "SELECT sp.plan_key, sp.name AS plan_name, COUNT(us.id) FILTER (WHERE us.status = 'active' AND us.expires_at > now())::int AS active_cnt, COALESCE(SUM(us.price_xof) FILTER (WHERE us.created_at >= :start), 0)::int AS rev FROM subscription_plans sp LEFT JOIN user_subscriptions us ON us.plan_key = sp.plan_key GROUP BY sp.plan_key, sp.name ORDER BY rev DESC", [':start' => $periodIso]);
    $planBreakdown = array_map(static fn ($r) => ['planKey' => (string) $r['plan_key'], 'planName' => (string) $r['plan_name'], 'activeCount' => (int) $r['active_cnt'], 'revenueXof' => (int) $r['rev']], $planRows);

    $recentRows = $safeFetch($pdo, "SELECT id, event_type, path, country_code, device_type, template_id, referrer_host, created_at FROM site_analytics_events ORDER BY created_at DESC LIMIT 25");
    $recentEvents = array_map(static fn ($r) => [
        'id' => (string) $r['id'],
        'eventType' => (string) $r['event_type'],
        'path' => (string) $r['path'],
        'countryCode' => (string) $r['country_code'],
        'deviceType' => (string) $r['device_type'],
        'templateId' => $r['template_id'] ? (string) $r['template_id'] : null,
        'referrerHost' => (string) $r['referrer_host'],
        'createdAt' => toIsoString($r['created_at']),
    ], $recentRows);

    $funnelRaw = [
        ['step' => 'visit', 'label' => 'Visiteurs / Sessions', 'count' => max($uniqueVisitors, $signupsPeriod)],
        ['step' => 'tpl_view', 'label' => 'Impressions modèles', 'count' => $tplImpressions],
        ['step' => 'tpl_click', 'label' => 'Clics modèles', 'count' => $tplClicks],
        ['step' => 'tpl_preview', 'label' => 'Aperçus ouverts', 'count' => (int) ($evTotals['tpl_previews'] ?? 0)],
        ['step' => 'signup', 'label' => 'Comptes inscrits', 'count' => $signupsPeriod],
        ['step' => 'cv_created', 'label' => 'CV créés en base', 'count' => $cvsPeriod],
        ['step' => 'paid', 'label' => 'Paiements validés', 'count' => $paymentsApprovedPeriod],
    ];
    $fStart = max(1, (int) $funnelRaw[0]['count']);
    $funnel = [];
    foreach ($funnelRaw as $i => $s) {
        $prevCnt = $i === 0 ? (int) $s['count'] : max(1, (int) $funnelRaw[$i - 1]['count']);
        $funnel[] = [
            'step' => $s['step'],
            'label' => $s['label'],
            'count' => (int) $s['count'],
            'rateFromPrev' => $i === 0 ? 100.0 : analyticsRatePctPhp((int) $s['count'], $prevCnt),
            'rateFromStart' => analyticsRatePctPhp((int) $s['count'], $fStart),
        ];
    }

    $trafficHist = array_map(static fn ($d) => ['date' => $d['date'], 'value' => $d['pageViews']], $dailySeries);
    $signupHist = array_map(static fn ($d) => ['date' => $d['date'], 'value' => $d['signups']], $dailySeries);
    $revHist = array_map(static fn ($d) => ['date' => $d['date'], 'value' => $d['revenueXof']], $dailySeries);
    $cvHist = array_map(static fn ($d) => ['date' => $d['date'], 'value' => $d['cvsCreated']], $dailySeries);

    sendJson(200, [
        'range' => $rangeKey,
        'generatedAt' => gmdate('c'),
        'trackingActive' => $eventsTotal > 0,
        'kpis' => [
            'pageViews' => $pageViews,
            'pageViewsDelta' => $days !== null ? analyticsDeltaPctPhp($pageViews, (float) ($prevEv['page_views'] ?? 0)) : null,
            'uniqueVisitors' => $uniqueVisitors,
            'uniqueVisitorsDelta' => $days !== null ? analyticsDeltaPctPhp($uniqueVisitors, (float) ($prevEv['unique_visitors'] ?? 0)) : null,
            'sessions' => $sessions,
            'eventsTotal' => $eventsTotal,
            'templateImpressions' => $tplImpressions,
            'templateClicks' => $tplClicks,
            'templatePreviews' => (int) ($evTotals['tpl_previews'] ?? 0),
            'templateFavorites' => (int) ($evTotals['tpl_favorites'] ?? 0),
            'templateExports' => (int) ($evTotals['tpl_exports'] ?? 0),
            'globalCtr' => $globalCtr,
            'globalCtrDelta' => $days !== null ? analyticsDeltaPctPhp($globalCtr, analyticsCtrPhp((int) ($prevEv['tpl_clicks'] ?? 0), (int) ($prevEv['tpl_impressions'] ?? 0))) : null,
            'avgActionsPerSession' => $sessions > 0 ? round($eventsTotal / $sessions, 2) : 0.0,
            'pagesPerSession' => $sessions > 0 ? round($pageViews / $sessions, 2) : 0.0,
            'signupsPeriod' => $signupsPeriod,
            'signupsDelta' => $days !== null ? analyticsDeltaPctPhp($signupsPeriod, $prevSignups) : null,
            'cvsPeriod' => $cvsPeriod,
            'cvsDelta' => $days !== null ? analyticsDeltaPctPhp($cvsPeriod, $prevCvs) : null,
            'revenuePeriodXof' => $revenuePeriodXof,
            'revenueDelta' => $days !== null ? analyticsDeltaPctPhp($revenuePeriodXof, $prevPayRev) : null,
            'paymentsApprovedPeriod' => $paymentsApprovedPeriod,
            'visitorToSignupRate' => analyticsRatePctPhp($signupsPeriod, $uniqueVisitors),
            'signupToPaidRate' => analyticsRatePctPhp($payers, $signupsPeriod),
            'arpuXof' => $payers > 0 ? (int) round($revenuePeriodXof / $payers) : 0,
            'activeSubscriptions' => (int) ($activeSubRow['active_cnt'] ?? 0),
            'estimatedMrrXof' => (int) ($activeSubRow['mrr_xof'] ?? 0),
            'countriesCount' => (int) ($evTotals['countries_cnt'] ?? 0),
        ],
        'dailySeries' => $dailySeries,
        'forecasts' => [
            'traffic14d' => analyticsForecastPhp($trafficHist, 14),
            'traffic30d' => analyticsForecastPhp($trafficHist, 30),
            'signups14d' => analyticsForecastPhp($signupHist, 14),
            'revenue14d' => analyticsForecastPhp($revHist, 14),
            'revenue30d' => analyticsForecastPhp($revHist, 30),
            'cvs14d' => analyticsForecastPhp($cvHist, 14),
        ],
        'countries' => $countries,
        'continents' => [],
        'cities' => $cities,
        'templates' => $templates,
        'templateGroups' => [],
        'devices' => $devices,
        'browsers' => $browsers,
        'operatingSystems' => $operatingSystems,
        'referrers' => $referrers,
        'utmCampaigns' => $utmCampaigns,
        'topPages' => $topPages,
        'funnel' => $funnel,
        'heatmap' => $heatmap,
        'aiActions' => $aiActions,
        'planBreakdown' => $planBreakdown,
        'anomalies' => ['traffic' => [], 'revenue' => []],
        'insights' => [],
        'recentEvents' => $recentEvents,
    ]);
}
