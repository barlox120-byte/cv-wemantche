<?php
declare(strict_types=1);

const OAUTH_ALLOWED_REDIRECT_HOSTS = [
    'chatgpt.com',
    'chat.openai.com',
    'openai.com',
    'claude.ai',
];

function resolvePublicBaseUrlPhp(): string
{
    $explicit = rtrim(cfg('MCP_PUBLIC_BASE_URL'), '/');
    if ($explicit !== '' && preg_match('#^https?://#i', $explicit)) {
        return $explicit;
    }
    $appUrl = rtrim(cfg('APP_URL'), '/');
    if ($appUrl !== '' && preg_match('#^https?://#i', $appUrl) && stripos($appUrl, 'MY_APP_URL') === false) {
        return $appUrl;
    }

    $forwardedProto = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''))[0]);
    $isHttps = $forwardedProto === 'https'
        || (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off')
        || ((int) ($_SERVER['SERVER_PORT'] ?? 0) === 443);
    $scheme = $isHttps ? 'https' : 'http';
    $rawHost = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'cv.wemantche.com'))[0]);
    $host = preg_match('/^[a-zA-Z0-9.-]+(:\d{1,5})?$/', $rawHost) === 1 ? $rawHost : 'cv.wemantche.com';
    return $scheme . '://' . $host;
}

function isRequestHttpsPhp(): bool
{
    $forwardedProto = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''))[0]);
    return $forwardedProto === 'https'
        || (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off')
        || ((int) ($_SERVER['SERVER_PORT'] ?? 0) === 443);
}

function isAllowedOAuthRedirectUriPhp(string $uri): bool
{
    $trimmed = trim($uri);
    if ($trimmed === '' || strlen($trimmed) > 600) {
        return false;
    }
    $parts = parse_url($trimmed);
    if ($parts === false || empty($parts['scheme']) || empty($parts['host'])) {
        return false;
    }
    if (isset($parts['fragment'])) {
        return false;
    }
    $scheme = strtolower((string) $parts['scheme']);
    $host = strtolower((string) $parts['host']);

    if ($host === 'localhost' || $host === '127.0.0.1') {
        $appEnv = strtolower(cfg('APP_ENV'));
        if ($appEnv === '' || $appEnv === 'production' || $appEnv === 'prod') {
            return false;
        }
        return $scheme === 'http' || $scheme === 'https';
    }
    if ($scheme !== 'https') {
        return false;
    }
    foreach (OAUTH_ALLOWED_REDIRECT_HOSTS as $allowed) {
        if ($host === $allowed || str_ends_with($host, '.' . $allowed)) {
            return true;
        }
    }
    return false;
}

function deriveOAuthKeyPhp(string $purpose): string
{
    return hash('sha256', getSessionSecretOrFail() . ':mcp-oauth:' . $purpose, true);
}

function signOAuthClientIdPhp(string $clientName, array $redirectUris): string
{
    $payload = [
        'n' => mb_substr(trim($clientName) !== '' ? trim($clientName) : 'ChatGPT', 0, 80, 'UTF-8'),
        'r' => array_values($redirectUris),
        't' => time(),
    ];
    $encoded = base64UrlEncode(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}');
    $sig = base64UrlEncode(hash_hmac('sha256', $encoded, deriveOAuthKeyPhp('client-id'), true));
    return 'wmc_cid_' . $encoded . '.' . $sig;
}

function verifyOAuthClientIdPhp(string $clientId): ?array
{
    if (!str_starts_with($clientId, 'wmc_cid_')) {
        return null;
    }
    $raw = substr($clientId, strlen('wmc_cid_'));
    $parts = explode('.', $raw, 2);
    if (count($parts) !== 2 || $parts[0] === '' || $parts[1] === '') {
        return null;
    }
    $expected = base64UrlEncode(hash_hmac('sha256', $parts[0], deriveOAuthKeyPhp('client-id'), true));
    if (!hash_equals($expected, $parts[1])) {
        return null;
    }
    $decoded = base64UrlDecode($parts[0]);
    if ($decoded === false) {
        return null;
    }
    $data = json_decode($decoded, true);
    if (!is_array($data) || !isset($data['r']) || !is_array($data['r'])) {
        return null;
    }
    return [
        'clientName' => is_string($data['n'] ?? null) ? $data['n'] : 'ChatGPT',
        'redirectUris' => array_values(array_filter($data['r'], 'is_string')),
    ];
}

function encryptOAuthCodePhp(array $payload): string
{
    $key = deriveOAuthKeyPhp('auth-code');
    $iv = random_bytes(12);
    $tag = '';
    $plaintext = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
    $cipher = openssl_encrypt($plaintext, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, 'wemantche-mcp-oauth-v1', 16);
    if ($cipher === false || strlen($tag) !== 16) {
        throw new RuntimeException('Impossible de chiffrer le code OAuth.');
    }
    return 'wmc_code_' . base64UrlEncode($iv . $tag . $cipher);
}

function decryptOAuthCodePhp(string $code): ?array
{
    if (!str_starts_with($code, 'wmc_code_')) {
        return null;
    }
    $blob = base64UrlDecode(substr($code, strlen('wmc_code_')));
    if ($blob === false || strlen($blob) <= 28) {
        return null;
    }
    $iv = substr($blob, 0, 12);
    $tag = substr($blob, 12, 16);
    $cipher = substr($blob, 28);
    $key = deriveOAuthKeyPhp('auth-code');
    $plain = openssl_decrypt($cipher, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, 'wemantche-mcp-oauth-v1');
    if ($plain === false) {
        return null;
    }
    $data = json_decode($plain, true);
    return is_array($data) ? $data : null;
}

function encryptOAuthRefreshTokenPhp(array $payload): string
{
    $key = deriveOAuthKeyPhp('refresh-token');
    $iv = random_bytes(12);
    $tag = '';
    $plaintext = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
    $cipher = openssl_encrypt($plaintext, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, 'wemantche-mcp-oauth-rt-v1');
    if ($cipher === false || strlen($tag) !== 16) {
        throw new RuntimeException('Chiffrement refresh_token impossible.');
    }
    return 'wmc_rt_' . base64UrlEncode($iv . $tag . $cipher);
}

function decryptOAuthRefreshTokenPhp(string $token): ?array
{
    if (!str_starts_with($token, 'wmc_rt_')) {
        return null;
    }
    $blob = base64UrlDecode(substr($token, strlen('wmc_rt_')));
    if ($blob === false || strlen($blob) <= 28) {
        return null;
    }
    $iv = substr($blob, 0, 12);
    $tag = substr($blob, 12, 16);
    $cipher = substr($blob, 28);
    $key = deriveOAuthKeyPhp('refresh-token');
    $plain = openssl_decrypt($cipher, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, 'wemantche-mcp-oauth-rt-v1');
    if ($plain === false) {
        return null;
    }
    $data = json_decode($plain, true);
    return is_array($data) ? $data : null;
}

function consumeOAuthJtiOncePhp(string $jti, int $exp, ?PDO $pdo = null): string
{
    if ($jti === '' || !preg_match('/^[a-f0-9]{16,64}$/i', $jti)) {
        return 'replayed';
    }
    if ($pdo instanceof PDO) {
        $jtiHash = hash('sha256', $jti);
        $expiresAt = gmdate('Y-m-d\TH:i:s\Z', max($exp, time() + 60));
        try {
            $inserted = runWithMcpSchemaRetryPhp($pdo, static function () use ($pdo, $jtiHash, $expiresAt): bool {
                $stmt = $pdo->prepare(
                    'INSERT INTO mcp_oauth_used_jtis (jti_hash, expires_at)
                     VALUES (:h, :exp)
                     ON CONFLICT (jti_hash) DO NOTHING
                     RETURNING jti_hash'
                );
                $stmt->execute([':h' => $jtiHash, ':exp' => $expiresAt]);
                return $stmt->fetch() !== false;
            });
            if (random_int(1, 20) === 1) {
                try {
                    $pdo->exec('DELETE FROM mcp_oauth_used_jtis WHERE expires_at < now()');
                } catch (Throwable) {
                    // non-blocking cleanup
                }
            }
            return $inserted ? 'ok' : 'replayed';
        } catch (Throwable $e) {
            error_log('consumeOAuthJtiOncePhp DB error: ' . $e->getMessage());
            $sqlState = function_exists('getSqlStatePhp') ? getSqlStatePhp($e) : '';
            if ($sqlState === '42P01' || $sqlState === '42501') {
                // Fall back to atomic local replay protection when PostgreSQL table/permission is unavailable
                if (function_exists('recordMcpDiagPhp')) {
                    recordMcpDiagPhp('oauth', 'jti_db', 500, 'fallback_' . $sqlState);
                }
            } else {
                return 'error';
            }
        }
    }

    $dir = rtrim(sys_get_temp_dir(), '/\\') . '/wmcv_oauth_jti';
    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }
    $file = $dir . '/' . hash('sha256', $jti) . '.used';
    $fp = @fopen($file, 'x');
    if ($fp === false) {
        return 'replayed';
    }
    fwrite($fp, (string) $exp);
    fclose($fp);

    if (random_int(1, 20) === 1) {
        $now = time();
        $entries = @glob($dir . '/*.used');
        if (is_array($entries)) {
            foreach (array_slice($entries, 0, 50) as $entry) {
                if (@filemtime($entry) !== false && (@filemtime($entry) + 600) < $now) {
                    @unlink($entry);
                }
            }
        }
    }
    return 'ok';
}

function deriveOAuthClientSecretPhp(string $clientId): string
{
    return 'wmc_cs_' . base64UrlEncode(hash_hmac('sha256', $clientId, deriveOAuthKeyPhp('client-secret'), true));
}

function extractOAuthClientCredentialsPhp(array $body): array
{
    $clientId = trim((string) ($body['client_id'] ?? ''));
    $clientSecret = trim((string) ($body['client_secret'] ?? ''));
    if ($clientId === '') {
        $candidates = [
            $_SERVER['HTTP_AUTHORIZATION'] ?? '',
            $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '',
        ];
        if (function_exists('getallheaders')) {
            foreach (getallheaders() as $name => $val) {
                if (strtolower((string) $name) === 'authorization') {
                    $candidates[] = (string) $val;
                }
            }
        }
        foreach ($candidates as $header) {
            $trimmed = trim((string) $header);
            if (stripos($trimmed, 'Basic ') === 0) {
                $decoded = base64_decode(trim(substr($trimmed, 6)), true);
                if (is_string($decoded) && str_contains($decoded, ':')) {
                    [$basicId, $basicSecret] = explode(':', $decoded, 2);
                    $clientId = trim(urldecode($basicId));
                    $clientSecret = trim(urldecode($basicSecret));
                    break;
                }
            }
        }
    }
    return ['clientId' => $clientId, 'clientSecret' => $clientSecret];
}

function readOAuthRequestParamsPhp(): array
{
    $contentType = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
    if (str_contains($contentType, 'application/json')) {
        return readJsonBody();
    }
    if (!empty($_POST)) {
        return $_POST;
    }
    $raw = file_get_contents('php://input');
    if (is_string($raw) && trim($raw) !== '') {
        if (str_starts_with(ltrim($raw), '{')) {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }
        $parsed = [];
        parse_str($raw, $parsed);
        if (is_array($parsed)) {
            return $parsed;
        }
    }
    return [];
}

function sendOAuthMetadataCorsHeadersPhp(): void
{
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Cache-Control: no-store');
}

function normalizeHostWithoutDefaultPortPhp(string $host): string
{
    $clean = strtolower(trim(explode(',', $host)[0]));
    return preg_replace('/:(443|80)$/', '', $clean) ?? $clean;
}

function verifySameOriginPostPhp(): bool
{
    $allowedHosts = [];
    foreach ([$_SERVER['HTTP_X_FORWARDED_HOST'] ?? '', $_SERVER['HTTP_HOST'] ?? ''] as $raw) {
        if (is_string($raw) && trim($raw) !== '') {
            $normalized = normalizeHostWithoutDefaultPortPhp($raw);
            if ($normalized !== '') {
                $allowedHosts[$normalized] = true;
            }
        }
    }
    if (empty($allowedHosts)) {
        return false;
    }

    $origin = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));
    if ($origin !== '' && strtolower($origin) !== 'null') {
        $originHost = strtolower((string) (parse_url($origin, PHP_URL_HOST) ?? ''));
        $originPort = parse_url($origin, PHP_URL_PORT);
        $originFull = normalizeHostWithoutDefaultPortPhp($originPort !== null ? ($originHost . ':' . $originPort) : $originHost);
        return isset($allowedHosts[$originFull]) || isset($allowedHosts[$originHost]);
    }

    $referer = trim((string) ($_SERVER['HTTP_REFERER'] ?? ''));
    if ($referer !== '') {
        $refHost = strtolower((string) (parse_url($referer, PHP_URL_HOST) ?? ''));
        $refPort = parse_url($referer, PHP_URL_PORT);
        $refFull = normalizeHostWithoutDefaultPortPhp($refPort !== null ? ($refHost . ':' . $refPort) : $refHost);
        return isset($allowedHosts[$refFull]) || isset($allowedHosts[$refHost]);
    }

    return false;
}

function issueOAuthCsrfTokenPhp(string $clientId, string $redirectUri, string $codeChallenge, int $ttlSeconds = 900): string
{
    $payload = [
        'n' => bin2hex(random_bytes(12)),
        'exp' => time() + $ttlSeconds,
        'h' => hash('sha256', $clientId . "\n" . $redirectUri . "\n" . $codeChallenge),
    ];
    $encoded = base64UrlEncode(json_encode($payload, JSON_UNESCAPED_SLASHES) ?: '{}');
    $sig = base64UrlEncode(hash_hmac('sha256', $encoded, deriveOAuthKeyPhp('csrf'), true));
    return 'wmc_csrf_' . $encoded . '.' . $sig;
}

function verifyOAuthCsrfTokenPhp(string $token, string $clientId, string $redirectUri, string $codeChallenge): string
{
    if (!str_starts_with($token, 'wmc_csrf_')) {
        return 'invalid';
    }
    $parts = explode('.', substr($token, strlen('wmc_csrf_')), 2);
    if (count($parts) !== 2 || $parts[0] === '' || $parts[1] === '') {
        return 'invalid';
    }
    $expectedSig = base64UrlEncode(hash_hmac('sha256', $parts[0], deriveOAuthKeyPhp('csrf'), true));
    if (!hash_equals($expectedSig, $parts[1])) {
        return 'invalid';
    }
    $decoded = base64UrlDecode($parts[0]);
    if ($decoded === false) {
        return 'invalid';
    }
    $data = json_decode($decoded, true);
    if (!is_array($data) || !isset($data['exp'], $data['h']) || !is_int($data['exp']) || !is_string($data['h'])) {
        return 'invalid';
    }
    $expectedHash = hash('sha256', $clientId . "\n" . $redirectUri . "\n" . $codeChallenge);
    if (!hash_equals($expectedHash, $data['h'])) {
        return 'invalid';
    }
    if ($data['exp'] < time()) {
        return 'expired';
    }
    return 'ok';
}

function renderOAuthConsentPagePhp(array $ctx, string $csrfToken, string $error = '', int $statusCode = 200): never
{
    $esc = static fn(string $v): string => htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $clientName = $esc((string) ($ctx['clientName'] ?? 'ChatGPT'));
    $redirectHost = $esc((string) (parse_url((string) ($ctx['redirectUri'] ?? ''), PHP_URL_HOST) ?? 'chatgpt.com'));
    $rawScopeStr = (string) ($ctx['scope'] ?? 'suite:read suite:write portfolio:read portfolio:write');
    $scopeDefault = (str_contains($rawScopeStr, 'suite:write') || str_contains($rawScopeStr, 'portfolio:write'))
        ? 'read_write'
        : 'read';

    http_response_code($statusCode);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    header('Surrogate-Control: no-store');
    header('X-LiteSpeed-Cache-Control: no-cache');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; script-src 'none'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'");
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');

    $errorHtml = '';
    if ($error !== '') {
        $errorHtml = '<div class="alert" role="alert">' . $esc($error) . '</div>';
    }

    $checkedRw = $scopeDefault === 'read_write' ? 'selected' : '';
    $checkedRo = $scopeDefault === 'read' ? 'selected' : '';

    $hiddenFields = '';
    foreach (['client_id', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method', 'scope', 'resource'] as $field) {
        $val = (string) ($ctx[$field] ?? '');
        if ($val !== '') {
            $hiddenFields .= '<input type="hidden" name="' . $esc($field) . '" value="' . $esc($val) . '">' . "\n";
        }
    }
    $hiddenFields .= '<input type="hidden" name="csrf_token" value="' . $esc($csrfToken) . '">' . "\n";

    echo <<<HTML
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Autoriser {$clientName} — Wemantche CV Go</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #F4F8FF;
      color: #050A38;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: #FFFFFF;
      border: 1px solid #DCE7F0;
      border-radius: 16px;
      padding: 28px;
      box-shadow: 0 12px 32px rgba(5, 10, 56, 0.08);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 18px;
    }
    .brand-badge {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: #0B56A4;
      color: #FFFFFF;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
    }
    .brand-name { font-weight: 800; font-size: 15px; color: #050A38; }
    h1 { font-size: 20px; line-height: 1.25; margin: 0 0 8px; }
    p.lead { font-size: 13px; color: #475569; margin: 0 0 18px; line-height: 1.5; }
    .alert {
      background: #FEF2F2;
      border: 1px solid #FECACA;
      color: #991B1B;
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 13px;
      margin-bottom: 16px;
    }
    label { display: block; font-size: 12px; font-weight: 600; color: #0B1F33; margin: 0 0 6px; }
    input[type="email"], input[type="password"], select {
      width: 100%;
      height: 42px;
      border: 1px solid #CBD5E1;
      border-radius: 10px;
      padding: 0 12px;
      font-size: 14px;
      color: #050A38;
      background: #FFFFFF;
      margin-bottom: 14px;
    }
    input:focus, select:focus { outline: 2px solid rgba(11, 86, 164, 0.25); border-color: #0B56A4; }
    .note {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 12px;
      color: #475569;
      margin-bottom: 18px;
      line-height: 1.45;
    }
    .actions { display: flex; gap: 10px; }
    button {
      flex: 1;
      height: 42px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      border: 1px solid transparent;
    }
    .btn-primary { background: #0B56A4; color: #FFFFFF; }
    .btn-primary:hover { background: #082A73; }
    .btn-secondary { background: #F8FAFC; color: #334155; border-color: #CBD5E1; }
    .footer { margin-top: 16px; font-size: 11px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <main class="card">
    <div class="brand">
      <div class="brand-badge">W</div>
      <div class="brand-name">Wemantche CV Go</div>
    </div>
    <h1>Connecter {$clientName}</h1>
    <p class="lead">
      Connectez-vous avec votre compte Wemantche CV Go pour autoriser <strong>{$clientName}</strong> ({$redirectHost}) à accéder à votre espace Wemantche selon vos offres actives :
    </p>
    <ul class="note" style="padding:10px 12px 10px 28px;margin:0 0 16px;line-height:1.55;">
      <li><strong>CV A4 (PDF)</strong> — lecture, création, modification, duplication, suppression</li>
      <li><strong>Lettres de motivation</strong> — lecture, rédaction et mise à jour</li>
      <li><strong>Suivi des candidatures</strong> — ajout, statuts et gestion</li>
      <li><strong>Analyse ATS</strong> — compatibilité CV / offre d’emploi</li>
      <li><strong>CV en ligne &amp; Portfolios</strong> — design, sections, médias, SEO, stats, messages</li>
    </ul>
    {$errorHtml}
    <form method="post" action="/oauth/authorize" autocomplete="off">
      {$hiddenFields}
      <label for="oauth-email">Adresse e-mail</label>
      <input id="oauth-email" type="email" name="email" required placeholder="vous@exemple.com">

      <label for="oauth-password">Mot de passe</label>
      <input id="oauth-password" type="password" name="password" required placeholder="Votre mot de passe">

      <label for="oauth-mode">Permissions accordées</label>
      <select id="oauth-mode" name="mode">
        <option value="read_write" {$checkedRw}>Lecture et modification (CV, lettres, candidatures, ATS, CV en ligne)</option>
        <option value="read" {$checkedRo}>Lecture seule (consultation et analyse ATS)</option>
      </select>

      <div class="note">
        Une clé dédiée sera ajoutée dans <strong>Paramètres → Connexion ChatGPT</strong>. Vous pourrez la révoquer à tout moment en un clic.
      </div>

      <div class="actions">
        <button type="submit" name="decision" value="deny" class="btn-secondary" formnovalidate>Annuler</button>
        <button type="submit" name="decision" value="approve" class="btn-primary">Autoriser</button>
      </div>
    </form>
    <div class="footer">Connexion sécurisée OAuth 2.1 + PKCE (S256) · Session valable 15 minutes</div>
  </main>
</body>
</html>
HTML;
    exit;
}

function renderOAuthErrorPagePhp(string $message, int $statusCode = 400): never
{
    $esc = static fn(string $v): string => htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    http_response_code($statusCode);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; base-uri 'none'; frame-ancestors 'none'");
    echo '<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Erreur OAuth — Wemantche CV Go</title></head>'
        . '<body style="font-family:system-ui,sans-serif;background:#F4F8FF;color:#050A38;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;">'
        . '<div style="max-width:440px;background:#fff;border:1px solid #DCE7F0;border-radius:14px;padding:24px;">'
        . '<h1 style="margin:0 0 8px;font-size:18px;">Connexion OAuth impossible</h1>'
        . '<p style="margin:0;color:#475569;font-size:14px;line-height:1.5;">' . $esc($message) . '</p>'
        . '</div></body></html>';
    exit;
}

function handleOAuthProtectedResourceMetadataPhp(): never
{
    sendOAuthMetadataCorsHeadersPhp();
    $base = resolvePublicBaseUrlPhp();
    sendJson(200, [
        'resource' => $base . '/mcp',
        'authorization_servers' => [$base],
        'scopes_supported' => ['suite:read', 'suite:write', 'portfolio:read', 'portfolio:write', 'offline_access'],
        'bearer_methods_supported' => ['header'],
        'resource_documentation' => $base,
    ]);
}

function handleOAuthAuthorizationServerMetadataPhp(): never
{
    sendOAuthMetadataCorsHeadersPhp();
    $base = resolvePublicBaseUrlPhp();
    sendJson(200, [
        'issuer' => $base,
        'authorization_endpoint' => $base . '/oauth/authorize',
        'token_endpoint' => $base . '/oauth/token',
        'registration_endpoint' => $base . '/oauth/register',
        'revocation_endpoint' => $base . '/oauth/revoke',
        'response_types_supported' => ['code'],
        'response_modes_supported' => ['query'],
        'grant_types_supported' => ['authorization_code', 'refresh_token'],
        'token_endpoint_auth_methods_supported' => ['none', 'client_secret_post', 'client_secret_basic'],
        'code_challenge_methods_supported' => ['S256'],
        'scopes_supported' => ['suite:read', 'suite:write', 'portfolio:read', 'portfolio:write', 'offline_access'],
        'service_documentation' => $base,
    ]);
}

function handleOAuthRegisterPhp(): never
{
    sendOAuthMetadataCorsHeadersPhp();
    $ip = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? 'unknown'))[0]);
    if (!checkMcpRateLimitPhp('oauth-reg:' . $ip, 30)) {
        sendJson(429, ['error' => 'too_many_requests', 'error_description' => 'Trop de demandes d’enregistrement.']);
    }

    $body = readOAuthRequestParamsPhp();
    $rawRedirects = $body['redirect_uris'] ?? [];
    if (!is_array($rawRedirects) || count($rawRedirects) === 0 || count($rawRedirects) > 10) {
        sendJson(400, ['error' => 'invalid_redirect_uri', 'error_description' => 'redirect_uris doit contenir entre 1 et 10 URL valides.']);
    }

    $validated = [];
    foreach ($rawRedirects as $uri) {
        if (!is_string($uri) || !isAllowedOAuthRedirectUriPhp($uri)) {
            sendJson(400, ['error' => 'invalid_redirect_uri', 'error_description' => 'URL de redirection non autorisée pour OAuth MCP.']);
        }
        $validated[] = trim($uri);
    }

    $clientName = isset($body['client_name']) && is_string($body['client_name'])
        ? mb_substr(trim($body['client_name']), 0, 80, 'UTF-8')
        : 'ChatGPT';
    $clientId = signOAuthClientIdPhp($clientName, $validated);

    $requestedAuthMethod = is_string($body['token_endpoint_auth_method'] ?? null)
        ? trim((string) $body['token_endpoint_auth_method'])
        : 'none';
    $authMethod = in_array($requestedAuthMethod, ['client_secret_post', 'client_secret_basic'], true)
        ? $requestedAuthMethod
        : 'none';

    $response = [
        'client_id' => $clientId,
        'client_name' => $clientName,
        'client_id_issued_at' => time(),
        'redirect_uris' => $validated,
        'grant_types' => ['authorization_code', 'refresh_token'],
        'response_types' => ['code'],
        'token_endpoint_auth_method' => $authMethod,
        'scope' => 'suite:read suite:write portfolio:read portfolio:write offline_access',
    ];
    if ($authMethod !== 'none') {
        $response['client_secret'] = deriveOAuthClientSecretPhp($clientId);
        $response['client_secret_expires_at'] = 0;
    }

    if (function_exists('recordMcpDiagPhp')) {
        recordMcpDiagPhp('oauth', 'register', 201, 'auth_' . $authMethod);
    }
    sendJson(201, $response);
}

function appendQueryParamsPhp(string $url, array $params): string
{
    $sep = str_contains($url, '?') ? '&' : '?';
    return $url . $sep . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
}

function setOAuthCsrfCookiePhp(string $csrfToken, int $maxAge = 900): void
{
    $isHttps = isRequestHttpsPhp();
    $secure = $isHttps ? '; Secure' : '';
    header(
        'Set-Cookie: wmcv_oauth_csrf_v2=' . rawurlencode($csrfToken)
        . '; Path=/; Max-Age=' . $maxAge . '; HttpOnly' . $secure . '; SameSite=Lax',
        false
    );
    header('Set-Cookie: wmcv_oauth_csrf=; Path=/oauth/authorize; Max-Age=0; HttpOnly' . $secure . '; SameSite=Lax', false);
}

function clearOAuthCsrfCookiePhp(): void
{
    $secure = isRequestHttpsPhp() ? '; Secure' : '';
    header('Set-Cookie: wmcv_oauth_csrf_v2=; Path=/; Max-Age=0; HttpOnly' . $secure . '; SameSite=Lax', false);
    header('Set-Cookie: wmcv_oauth_csrf=; Path=/oauth/authorize; Max-Age=0; HttpOnly' . $secure . '; SameSite=Lax', false);
}

function handleOAuthAuthorizePhp(string $method): never
{
    if ($method === 'GET') {
        $responseType = trim((string) ($_GET['response_type'] ?? ''));
        $clientId = trim((string) ($_GET['client_id'] ?? ''));
        $redirectUri = trim((string) ($_GET['redirect_uri'] ?? ''));
        $state = (string) ($_GET['state'] ?? '');
        $codeChallenge = trim((string) ($_GET['code_challenge'] ?? ''));
        $codeChallengeMethod = strtoupper(trim((string) ($_GET['code_challenge_method'] ?? 'S256')));
        $scope = trim((string) ($_GET['scope'] ?? 'suite:read suite:write portfolio:read portfolio:write'));
        $resource = trim((string) ($_GET['resource'] ?? ''));

        if ($responseType !== 'code') {
            renderOAuthErrorPagePhp('Paramètre response_type=code requis.');
        }
        if (!isAllowedOAuthRedirectUriPhp($redirectUri)) {
            renderOAuthErrorPagePhp('Adresse de redirection (redirect_uri) non autorisée.');
        }
        if ($codeChallenge === '' || $codeChallengeMethod !== 'S256') {
            renderOAuthErrorPagePhp('PKCE S256 requis (code_challenge et code_challenge_method=S256).');
        }

        $clientName = 'ChatGPT';
        if (str_starts_with($clientId, 'wmc_cid_')) {
            $verified = verifyOAuthClientIdPhp($clientId);
            if ($verified === null || !in_array($redirectUri, $verified['redirectUris'], true)) {
                renderOAuthErrorPagePhp('Identifiant client OAuth ou redirect_uri invalide.');
            }
            $clientName = $verified['clientName'];
        } elseif ($clientId === '') {
            renderOAuthErrorPagePhp('Paramètre client_id requis.');
        }

        $csrf = issueOAuthCsrfTokenPhp($clientId, $redirectUri, $codeChallenge, 900);
        setOAuthCsrfCookiePhp($csrf, 900);

        renderOAuthConsentPagePhp([
            'clientName' => $clientName,
            'client_id' => $clientId,
            'redirect_uri' => $redirectUri,
            'redirectUri' => $redirectUri,
            'state' => $state,
            'code_challenge' => $codeChallenge,
            'code_challenge_method' => 'S256',
            'scope' => $scope,
            'resource' => $resource,
        ], $csrf);
    }

    if ($method === 'POST') {
        $ip = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? 'unknown'))[0]);
        if (!checkMcpRateLimitPhp('oauth-auth:' . $ip, 20)) {
            renderOAuthErrorPagePhp('Trop de tentatives. Veuillez réessayer dans une minute.', 429);
        }

        $body = readOAuthRequestParamsPhp();
        $clientId = trim((string) ($body['client_id'] ?? ''));
        $redirectUri = trim((string) ($body['redirect_uri'] ?? ''));
        $state = (string) ($body['state'] ?? '');
        $codeChallenge = trim((string) ($body['code_challenge'] ?? ''));
        $codeChallengeMethod = strtoupper(trim((string) ($body['code_challenge_method'] ?? 'S256')));
        $scope = trim((string) ($body['scope'] ?? 'suite:read suite:write portfolio:read portfolio:write'));
        $resource = trim((string) ($body['resource'] ?? ''));
        $decision = trim((string) ($body['decision'] ?? ''));
        $csrfField = trim((string) ($body['csrf_token'] ?? ''));
        $csrfCookie = trim((string) ($_COOKIE['wmcv_oauth_csrf_v2'] ?? ''));

        if (!isAllowedOAuthRedirectUriPhp($redirectUri)) {
            renderOAuthErrorPagePhp('Adresse de redirection (redirect_uri) non autorisée.');
        }
        $clientName = 'ChatGPT';
        if (str_starts_with($clientId, 'wmc_cid_')) {
            $verified = verifyOAuthClientIdPhp($clientId);
            if ($verified === null || !in_array($redirectUri, $verified['redirectUris'], true)) {
                renderOAuthErrorPagePhp('Identifiant client OAuth ou redirect_uri invalide.');
            }
            $clientName = $verified['clientName'];
        } elseif ($clientId === '') {
            renderOAuthErrorPagePhp('Paramètre client_id requis.');
        }
        if ($codeChallenge === '' || $codeChallengeMethod !== 'S256') {
            renderOAuthErrorPagePhp('PKCE S256 requis.');
        }

        $ctx = [
            'clientName' => $clientName,
            'client_id' => $clientId,
            'redirect_uri' => $redirectUri,
            'redirectUri' => $redirectUri,
            'state' => $state,
            'code_challenge' => $codeChallenge,
            'code_challenge_method' => 'S256',
            'scope' => $scope,
            'resource' => $resource,
        ];

        if (!verifySameOriginPostPhp()) {
            $newCsrf = issueOAuthCsrfTokenPhp($clientId, $redirectUri, $codeChallenge, 900);
            setOAuthCsrfCookiePhp($newCsrf, 900);
            renderOAuthConsentPagePhp($ctx, $newCsrf, 'Requête refusée (origine invalide). Veuillez relancer la connexion depuis ChatGPT.', 403);
        }

        $csrfStatus = verifyOAuthCsrfTokenPhp($csrfField, $clientId, $redirectUri, $codeChallenge);
        if ($csrfStatus === 'expired') {
            $newCsrf = issueOAuthCsrfTokenPhp($clientId, $redirectUri, $codeChallenge, 900);
            setOAuthCsrfCookiePhp($newCsrf, 900);
            renderOAuthConsentPagePhp($ctx, $newCsrf, 'Session de confirmation expirée (15 min dépassées). Veuillez valider à nouveau.', 403);
        }
        if ($csrfStatus !== 'ok' || $csrfCookie === '' || !hash_equals($csrfCookie, $csrfField)) {
            $newCsrf = issueOAuthCsrfTokenPhp($clientId, $redirectUri, $codeChallenge, 900);
            setOAuthCsrfCookiePhp($newCsrf, 900);
            $msg = $csrfCookie === ''
                ? 'Le cookie de sécurité n’a pas été transmis par votre navigateur. Veuillez réessayer ou autoriser les cookies pour cv.wemantche.com.'
                : 'Session de confirmation invalide. Veuillez valider à nouveau.';
            renderOAuthConsentPagePhp($ctx, $newCsrf, $msg, 403);
        }

        if ($decision === 'deny') {
            $denyParams = ['error' => 'access_denied', 'error_description' => 'Autorisation refusée par l’utilisateur.'];
            if ($state !== '') {
                $denyParams['state'] = $state;
            }
            header('Location: ' . appendQueryParamsPhp($redirectUri, $denyParams), true, 302);
            exit;
        }

        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $mode = ($body['mode'] ?? 'read_write') === 'read' ? 'read' : 'read_write';
        $scopes = $mode === 'read'
            ? ['suite:read', 'portfolio:read']
            : ['suite:read', 'suite:write', 'portfolio:read', 'portfolio:write'];

        if ($email === '' || $password === '') {
            renderOAuthConsentPagePhp($ctx, $csrfCookie, 'Veuillez renseigner votre adresse e-mail et votre mot de passe.', 400);
        }

        $pdo = requireDatabase();
        $userRow = findUserByEmail($pdo, $email);
        if (!$userRow || !verifyUserPassword($password, (string) ($userRow['password_hash'] ?? ''))) {
            renderOAuthConsentPagePhp($ctx, $csrfCookie, 'E-mail ou mot de passe incorrect.', 401);
        }

        $userId = (string) $userRow['id'];
        if (function_exists('getUserMcpEntitlementsPhp')) {
            $entCheck = getUserMcpEntitlementsPhp($pdo, $userId);
            if (empty($entCheck['canUseMcp'])) {
                renderOAuthConsentPagePhp($ctx, $csrfCookie, MCP_ACCESS_BLOCKED_MESSAGE_PHP, 402);
            }
        }
        $tokenId = generateUuidV4Php();
        $rawToken = 'wmc_mcp_' . base64UrlEncode(random_bytes(32));
        $prefix = substr($rawToken, 0, 14);
        $hash = hashMcpTokenPhp($rawToken);
        $scopesJson = json_encode($scopes, JSON_UNESCAPED_SLASHES) ?: '["suite:read","portfolio:read"]';
        $expiresAt = gmdate('Y-m-d\TH:i:s\Z', time() + (90 * 86400));
        $tokenName = mb_substr($clientName . ' (OAuth)', 0, 80, 'UTF-8');

        try {
            runWithMcpSchemaRetryPhp($pdo, static function () use ($pdo, $tokenId, $userId, $tokenName, $prefix, $hash, $scopesJson, $expiresAt): void {
                $stmt = $pdo->prepare(
                    'INSERT INTO mcp_api_tokens (id, user_id, name, token_prefix, token_hash, scopes, expires_at)
                     VALUES (:id, :uid, :name, :prefix, :hash, CAST(:scopes AS jsonb), :expires_at)'
                );
                $stmt->bindValue(':id', $tokenId, PDO::PARAM_STR);
                $stmt->bindValue(':uid', $userId, PDO::PARAM_STR);
                $stmt->bindValue(':name', $tokenName, PDO::PARAM_STR);
                $stmt->bindValue(':prefix', $prefix, PDO::PARAM_STR);
                $stmt->bindValue(':hash', $hash, PDO::PARAM_STR);
                $stmt->bindValue(':scopes', $scopesJson, PDO::PARAM_STR);
                $stmt->bindValue(':expires_at', $expiresAt, PDO::PARAM_STR);
                $stmt->execute();
            });
        } catch (Throwable $e) {
            error_log('OAuth MCP token insert error: ' . $e->getMessage());
            renderOAuthConsentPagePhp($ctx, $csrfCookie, formatMcpDbErrorPhp($e, 'Impossible de créer le jeton OAuth.'), 500);
        }

        $code = encryptOAuthCodePhp([
            'jti' => bin2hex(random_bytes(16)),
            'uid' => $userId,
            'tid' => $tokenId,
            'tok' => $rawToken,
            'cid' => $clientId,
            'ruri' => $redirectUri,
            'chal' => $codeChallenge,
            'scope' => implode(' ', $scopes),
            'exp' => time() + 300,
        ]);

        // Clear CSRF cookie
        clearOAuthCsrfCookiePhp();

        $redirectParams = ['code' => $code];
        if ($state !== '') {
            $redirectParams['state'] = $state;
        }
        header('Location: ' . appendQueryParamsPhp($redirectUri, $redirectParams), true, 302);
        exit;
    }

    sendJson(405, ['error' => 'method_not_allowed']);
}

function handleOAuthTokenPhp(): never
{
    sendOAuthMetadataCorsHeadersPhp();
    $ip = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? 'unknown'))[0]);
    if (!checkMcpRateLimitPhp('oauth-tok:' . $ip, 60)) {
        sendJson(429, ['error' => 'too_many_requests', 'error_description' => 'Trop de requêtes de jeton.']);
    }
    $body = readOAuthRequestParamsPhp();

    $grantType = trim((string) ($body['grant_type'] ?? ''));

    $creds = extractOAuthClientCredentialsPhp($body);

    if ($grantType === 'refresh_token') {
        $refreshToken = trim((string) ($body['refresh_token'] ?? ''));
        $clientId = $creds['clientId'];
        if ($refreshToken === '' || $clientId === '') {
            sendJson(400, ['error' => 'invalid_request', 'error_description' => 'refresh_token et client_id requis.']);
        }
        $rtPayload = decryptOAuthRefreshTokenPhp($refreshToken);
        if ($rtPayload === null || !isset($rtPayload['exp']) || !is_int($rtPayload['exp']) || $rtPayload['exp'] < time()) {
            sendJson(400, ['error' => 'invalid_grant', 'error_description' => 'refresh_token invalide ou expiré.']);
        }
        if (!hash_equals((string) ($rtPayload['cid'] ?? ''), $clientId)) {
            sendJson(400, ['error' => 'invalid_client', 'error_description' => 'client_id incompatible.']);
        }
        if ($creds['clientSecret'] !== '' && str_starts_with($clientId, 'wmc_cid_')) {
            if (!hash_equals(deriveOAuthClientSecretPhp($clientId), $creds['clientSecret'])) {
                sendJson(401, ['error' => 'invalid_client', 'error_description' => 'client_secret invalide.']);
            }
        }
        $pdo = requireDatabase();
        $jtiStatus = consumeOAuthJtiOncePhp((string) ($rtPayload['jti'] ?? ''), (int) $rtPayload['exp'], $pdo);
        if ($jtiStatus === 'error') {
            sendJson(500, ['error' => 'server_error', 'error_description' => 'Table mcp_oauth_used_jtis indisponible dans PostgreSQL.']);
        }
        if ($jtiStatus !== 'ok') {
            sendJson(400, ['error' => 'invalid_grant', 'error_description' => 'Ce refresh_token a déjà été utilisé.']);
        }
        $oldTid = (string) ($rtPayload['tid'] ?? '');
        $uid = (string) ($rtPayload['uid'] ?? '');
        if (!isValidUuidPhp($oldTid) || $uid === '') {
            sendJson(400, ['error' => 'invalid_grant', 'error_description' => 'refresh_token invalide.']);
        }
        $stmt = $pdo->prepare('SELECT id, user_id, name, revoked_at, expires_at FROM mcp_api_tokens WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $oldTid]);
        $existing = $stmt->fetch();
        if (
            !$existing
            || !empty($existing['revoked_at'])
            || (string) $existing['user_id'] !== $uid
            || (!empty($existing['expires_at']) && strtotime((string) $existing['expires_at']) <= time())
        ) {
            sendJson(400, ['error' => 'invalid_grant', 'error_description' => 'Ce jeton a été révoqué ou a expiré.']);
        }
        $rawScopes = explode(' ', (string) ($rtPayload['scope'] ?? 'suite:read portfolio:read'));
        $validScopes = ['suite:read', 'suite:write', 'portfolio:read', 'portfolio:write'];
        $scopes = array_values(array_unique(array_filter(
            $rawScopes,
            static fn(string $s): bool => in_array($s, $validScopes, true)
        )));
        if (in_array('suite:write', $scopes, true) && !in_array('suite:read', $scopes, true)) {
            array_unshift($scopes, 'suite:read');
        }
        if (in_array('portfolio:write', $scopes, true) && !in_array('portfolio:read', $scopes, true)) {
            array_unshift($scopes, 'portfolio:read');
        }
        if (empty($scopes)) {
            $scopes = ['suite:read', 'portfolio:read'];
        }
        $newTokenId = generateUuidV4Php();
        $newRawToken = 'wmc_mcp_' . base64UrlEncode(random_bytes(32));
        $newPrefix = substr($newRawToken, 0, 14);
        $newHash = hashMcpTokenPhp($newRawToken);
        $scopesJson = json_encode($scopes, JSON_UNESCAPED_SLASHES) ?: '["suite:read","portfolio:read"]';
        $newExpires = gmdate('Y-m-d\TH:i:s\Z', time() + (90 * 86400));

        $pdo->beginTransaction();
        try {
            $ins = $pdo->prepare(
                'INSERT INTO mcp_api_tokens (id, user_id, name, token_prefix, token_hash, scopes, expires_at)
                 VALUES (:id, :uid, :name, :prefix, :hash, CAST(:scopes AS jsonb), :expires_at)'
            );
            $ins->execute([
                ':id' => $newTokenId,
                ':uid' => $uid,
                ':name' => (string) $existing['name'],
                ':prefix' => $newPrefix,
                ':hash' => $newHash,
                ':scopes' => $scopesJson,
                ':expires_at' => $newExpires,
            ]);
            $rev = $pdo->prepare('UPDATE mcp_api_tokens SET revoked_at = now() WHERE id = :id AND revoked_at IS NULL');
            $rev->execute([':id' => $oldTid]);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            error_log('OAuth PHP refresh_token rotation error: ' . $e->getMessage());
            sendJson(500, ['error' => 'server_error']);
        }
        $scopeStr = implode(' ', $scopes);
        $nextRt = encryptOAuthRefreshTokenPhp([
            'jti' => bin2hex(random_bytes(16)),
            'uid' => $uid,
            'tid' => $newTokenId,
            'cid' => $clientId,
            'scope' => $scopeStr,
            'exp' => time() + (180 * 86400),
        ]);
        sendJson(200, [
            'access_token' => $newRawToken,
            'refresh_token' => $nextRt,
            'token_type' => 'Bearer',
            'expires_in' => 90 * 86400,
            'scope' => $scopeStr,
        ]);
    }

    if ($grantType !== 'authorization_code') {
        if (function_exists('recordMcpDiagPhp')) {
            recordMcpDiagPhp('oauth', 'token', 400, 'unsupported_grant_type');
        }
        sendJson(400, ['error' => 'unsupported_grant_type', 'error_description' => 'Seuls authorization_code et refresh_token sont supportés.']);
    }

    $code = trim((string) ($body['code'] ?? ''));
    $redirectUri = trim((string) ($body['redirect_uri'] ?? ''));
    $codeVerifier = trim((string) ($body['code_verifier'] ?? ''));
    $clientId = $creds['clientId'];

    if ($code === '' || $codeVerifier === '') {
        if (function_exists('recordMcpDiagPhp')) {
            recordMcpDiagPhp('oauth', 'token', 400, 'missing_code_or_verifier');
        }
        sendJson(400, ['error' => 'invalid_request', 'error_description' => 'code et code_verifier requis.']);
    }

    $payload = decryptOAuthCodePhp($code);
    if ($payload === null) {
        if (function_exists('recordMcpDiagPhp')) {
            recordMcpDiagPhp('oauth', 'token', 400, 'code_decrypt_failed');
        }
        sendJson(400, ['error' => 'invalid_grant', 'error_description' => 'Code d’autorisation invalide.']);
    }
    if (!isset($payload['exp']) || !is_int($payload['exp']) || $payload['exp'] < time()) {
        if (function_exists('recordMcpDiagPhp')) {
            recordMcpDiagPhp('oauth', 'token', 400, 'code_expired');
        }
        sendJson(400, ['error' => 'invalid_grant', 'error_description' => 'Code d’autorisation expiré.']);
    }
    if ($redirectUri === '' || !hash_equals((string) ($payload['ruri'] ?? ''), $redirectUri)) {
        if (function_exists('recordMcpDiagPhp')) {
            recordMcpDiagPhp('oauth', 'token', 400, $redirectUri === '' ? 'redirect_missing' : 'redirect_mismatch');
        }
        sendJson(400, ['error' => 'invalid_grant', 'error_description' => 'redirect_uri incompatible ou manquant.']);
    }
    if ($clientId === '' || !hash_equals((string) ($payload['cid'] ?? ''), $clientId)) {
        if (function_exists('recordMcpDiagPhp')) {
            recordMcpDiagPhp('oauth', 'token', 400, $clientId === '' ? 'client_id_missing' : 'client_id_mismatch');
        }
        sendJson(400, ['error' => 'invalid_client', 'error_description' => 'client_id incompatible ou manquant.']);
    }
    if ($creds['clientSecret'] !== '' && str_starts_with($clientId, 'wmc_cid_')) {
        if (!hash_equals(deriveOAuthClientSecretPhp($clientId), $creds['clientSecret'])) {
            if (function_exists('recordMcpDiagPhp')) {
                recordMcpDiagPhp('oauth', 'token', 401, 'client_secret_mismatch');
            }
            sendJson(401, ['error' => 'invalid_client', 'error_description' => 'client_secret invalide.']);
        }
    }

    $expectedChallenge = (string) ($payload['chal'] ?? '');
    $computedChallenge = base64UrlEncode(hash('sha256', $codeVerifier, true));
    if ($expectedChallenge === '' || !hash_equals($expectedChallenge, $computedChallenge)) {
        if (function_exists('recordMcpDiagPhp')) {
            recordMcpDiagPhp('oauth', 'token', 400, 'pkce_mismatch');
        }
        sendJson(400, ['error' => 'invalid_grant', 'error_description' => 'Vérification PKCE S256 échouée.']);
    }

    $pdo = requireDatabase();
    $jtiStatus = consumeOAuthJtiOncePhp((string) ($payload['jti'] ?? ''), (int) $payload['exp'], $pdo);
    if ($jtiStatus === 'error') {
        if (function_exists('recordMcpDiagPhp')) {
            recordMcpDiagPhp('oauth', 'token', 500, 'jti_db_error');
        }
        sendJson(500, ['error' => 'server_error', 'error_description' => 'Table mcp_oauth_used_jtis indisponible dans PostgreSQL.']);
    }
    if ($jtiStatus !== 'ok') {
        if (function_exists('recordMcpDiagPhp')) {
            recordMcpDiagPhp('oauth', 'token', 400, 'jti_replayed');
        }
        sendJson(400, ['error' => 'invalid_grant', 'error_description' => 'Ce code d’autorisation a déjà été utilisé.']);
    }

    $rawToken = (string) ($payload['tok'] ?? '');
    $tokenId = (string) ($payload['tid'] ?? '');
    if ($rawToken === '' || !isValidUuidPhp($tokenId)) {
        if (function_exists('recordMcpDiagPhp')) {
            recordMcpDiagPhp('oauth', 'token', 400, 'bad_token_payload');
        }
        sendJson(400, ['error' => 'invalid_grant', 'error_description' => 'Jeton OAuth invalide.']);
    }

    $stmt = $pdo->prepare('SELECT id, revoked_at FROM mcp_api_tokens WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $tokenId]);
    $row = $stmt->fetch();
    if (!$row || !empty($row['revoked_at'])) {
        if (function_exists('recordMcpDiagPhp')) {
            recordMcpDiagPhp('oauth', 'token', 400, !$row ? 'token_not_found' : 'token_revoked');
        }
        sendJson(400, ['error' => 'invalid_grant', 'error_description' => 'Ce jeton a été révoqué.']);
    }

    $scopeStr = (string) ($payload['scope'] ?? 'suite:read suite:write portfolio:read portfolio:write');
    $refreshToken = encryptOAuthRefreshTokenPhp([
        'jti' => bin2hex(random_bytes(16)),
        'uid' => (string) ($payload['uid'] ?? ''),
        'tid' => $tokenId,
        'cid' => (string) ($payload['cid'] ?? ''),
        'scope' => $scopeStr,
        'exp' => time() + (180 * 86400),
    ]);

    if (function_exists('recordMcpDiagPhp')) {
        recordMcpDiagPhp('oauth', 'token', 200, 'ok');
    }
    sendJson(200, [
        'access_token' => $rawToken,
        'refresh_token' => $refreshToken,
        'token_type' => 'Bearer',
        'expires_in' => 90 * 86400,
        'scope' => $scopeStr,
    ]);
}

function handleOAuthRevokePhp(): never
{
    sendOAuthMetadataCorsHeadersPhp();
    $body = readOAuthRequestParamsPhp();
    $rawToken = trim((string) ($body['token'] ?? ''));
    if ($rawToken !== '' && str_starts_with($rawToken, 'wmc_mcp_')) {
        try {
            $pdo = requireDatabase();
            $hash = hashMcpTokenPhp($rawToken);
            $stmt = $pdo->prepare('UPDATE mcp_api_tokens SET revoked_at = now() WHERE token_hash = :hash AND revoked_at IS NULL');
            $stmt->execute([':hash' => $hash]);
        } catch (Throwable) {
            // RFC 7009: always respond 200
        }
    }
    sendJson(200, ['ok' => true]);
}
