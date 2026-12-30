<?php
declare(strict_types=1);

function loadDotEnvIfPresent(string $path): array
{
    if (!is_file($path) || !is_readable($path)) {
        return [];
    }
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return [];
    }
    $vars = [];
    foreach ($lines as $line) {
        $trimmed = trim((string) preg_replace('/^\xEF\xBB\xBF/', '', $line));
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        if (str_starts_with($trimmed, 'export ')) {
            $trimmed = trim(substr($trimmed, 7));
        }
        $eqPos = strpos($trimmed, '=');
        if ($eqPos === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $eqPos));
        $val = trim(substr($trimmed, $eqPos + 1));
        if (
            strlen($val) >= 2 &&
            (
                (str_starts_with($val, '"') && str_ends_with($val, '"')) ||
                (str_starts_with($val, "'") && str_ends_with($val, "'"))
            )
        ) {
            $val = substr($val, 1, -1);
        }
        if ($key !== '') {
            $vars[$key] = $val;
        }
    }
    return $vars;
}

function getAppConfig(): array
{
    static $config = null;
    if ($config !== null) {
        return $config;
    }

    $merged = [];

    // 1. Optional .env files ordered least-specific -> most-specific (parent/.env < webroot/.env < api/.env)
    foreach ([dirname(__DIR__, 2) . '/.env', dirname(__DIR__) . '/.env', __DIR__ . '/.env'] as $envFile) {
        $parsed = loadDotEnvIfPresent($envFile);
        foreach ($parsed as $k => $v) {
            if ($v !== '' || !array_key_exists($k, $merged)) {
                $merged[$k] = $v;
            }
        }
    }

    // 2. Optional config.php inside /api/ (ignore empty placeholder values so .env credentials are preserved)
    $configFile = __DIR__ . '/config.php';
    if (is_file($configFile) && is_readable($configFile)) {
        $fileCfg = require $configFile;
        if (is_array($fileCfg)) {
            foreach ($fileCfg as $k => $v) {
                $strVal = is_string($v) ? trim($v) : (string) $v;
                if ($strVal !== '' || !array_key_exists((string) $k, $merged)) {
                    $merged[(string) $k] = $v;
                }
            }
        }
    }

    // 3. Process environment variables take precedence if non-empty
    $keys = [
        'SESSION_SECRET',
        'PGHOST',
        'PGPORT',
        'PGDATABASE',
        'PGUSER',
        'PGPASSWORD',
        'PGSSL',
        'DATABASE_URL',
        'SMTP_HOST',
        'SMTP_PORT',
        'SMTP_SECURE',
        'SMTP_USER',
        'SMTP_PASSWORD',
        'SMTP_FROM',
        'FEDAPAY_SECRET_KEY',
        'FEDAPAY_ENV',
        'FEDAPAY_WEBHOOK_SECRET',
        'APP_URL',
        'CORS_ORIGIN',
        'MCP_PUBLIC_BASE_URL',
        'GROQ_API_KEY',
        'GROQ_API',
        'GROQ_MODEL',
        'GEMINI_API_KEY',
        'GEMINI_API_KEY_2',
        'GEMINI_API_KEY_3',
        'GEMINI_MODEL',
    ];
    foreach ($keys as $key) {
        $envVal = getenv($key);
        if ($envVal === false || $envVal === '') {
            if (isset($_ENV[$key]) && is_string($_ENV[$key]) && $_ENV[$key] !== '') {
                $envVal = $_ENV[$key];
            } elseif (isset($_SERVER[$key]) && is_string($_SERVER[$key]) && $_SERVER[$key] !== '') {
                $envVal = $_SERVER[$key];
            }
        }
        if (is_string($envVal) && trim($envVal) !== '') {
            $merged[$key] = $envVal;
        } elseif (!array_key_exists($key, $merged)) {
            $merged[$key] = '';
        }
    }

    $config = $merged;
    return $config;
}

function cfg(string $key, string $default = ''): string
{
    $config = getAppConfig();
    $val = $config[$key] ?? '';
    if (!is_string($val)) {
        return (string) $val;
    }
    $trimmed = trim($val);
    return $trimmed !== '' ? $trimmed : $default;
}

function sendJson(int $status, array $payload): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function applyCorsHeaders(): void
{
    $originHeader = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($originHeader === '') {
        return;
    }
    $origin = rtrim(trim($originHeader), '/');

    $allowed = ['https://cv.wemantche.com'];
    $appUrl = cfg('APP_URL');
    if ($appUrl !== '' && preg_match('#^https?://#i', $appUrl)) {
        $allowed[] = rtrim($appUrl, '/');
    }
    $corsRaw = cfg('CORS_ORIGIN');
    if ($corsRaw !== '') {
        foreach (explode(',', $corsRaw) as $item) {
            $clean = rtrim(trim($item), '/');
            if ($clean !== '') {
                $allowed[] = $clean;
            }
        }
    }

    if (in_array($origin, $allowed, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: GET,POST,PUT,PATCH,DELETE,OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type,Authorization,X-Groq-Api-Key,X-Gemini-Api-Keys,X-AI-Model,X-MCP-API-Key,Mcp-Session-Id,MCP-Protocol-Version,Accept');
        header('Access-Control-Expose-Headers: Mcp-Session-Id,MCP-Protocol-Version');
    }
}

function readJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        sendJson(400, ['error' => 'Corps JSON invalide.']);
    }
    return $decoded;
}

function base64UrlEncode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string|false
{
    $pad = strlen($data) % 4;
    if ($pad > 0) {
        $data .= str_repeat('=', 4 - $pad);
    }
    return base64_decode(strtr($data, '-_', '+/'), true);
}

function resolveSessionSecret(): string
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $configured = cfg('SESSION_SECRET');
    if (strlen($configured) >= 16) {
        $cached = $configured;
        return $cached;
    }

    $candidates = [
        __DIR__ . '/_session_secret.php',
        rtrim(sys_get_temp_dir(), '/\\') . '/wemantche_session_secret_' . hash('sha256', __DIR__) . '.php',
    ];

    foreach ($candidates as $secretFile) {
        if (is_file($secretFile) && is_readable($secretFile) && ((int) @filesize($secretFile)) > 0) {
            $loaded = include $secretFile;
            if (is_string($loaded) && strlen($loaded) >= 16) {
                $cached = $loaded;
                return $cached;
            }
        }
    }

    foreach ($candidates as $secretFile) {
        $dir = dirname($secretFile);
        if (!is_dir($dir) || !is_writable($dir)) {
            continue;
        }
        $fp = @fopen($secretFile, 'c+b');
        if ($fp === false) {
            continue;
        }
        try {
            if (@flock($fp, LOCK_EX)) {
                clearstatcache(true, $secretFile);
                $existingSize = filesize($secretFile);
                if ($existingSize !== false && $existingSize > 0) {
                    if (function_exists('opcache_invalidate')) {
                        @opcache_invalidate($secretFile, true);
                    }
                    $loaded = include $secretFile;
                    if (is_string($loaded) && strlen($loaded) >= 16) {
                        @flock($fp, LOCK_UN);
                        @fclose($fp);
                        $cached = $loaded;
                        return $cached;
                    }
                }
                $generated = bin2hex(random_bytes(32));
                $phpPayload = "<?php\ndeclare(strict_types=1);\nreturn " . var_export($generated, true) . ";\n";
                ftruncate($fp, 0);
                rewind($fp);
                $written = fwrite($fp, $phpPayload);
                fflush($fp);
                @flock($fp, LOCK_UN);
                @fclose($fp);
                if ($written !== false && $written > 0) {
                    @chmod($secretFile, 0600);
                    if (function_exists('opcache_invalidate')) {
                        @opcache_invalidate($secretFile, true);
                    }
                    $cached = $generated;
                    return $cached;
                }
            } else {
                @fclose($fp);
            }
        } catch (Throwable) {
            @flock($fp, LOCK_UN);
            @fclose($fp);
        }
    }

    return '';
}

function getSessionSecretOrFail(): string
{
    $secret = resolveSessionSecret();
    if (strlen($secret) < 16) {
        sendJson(503, [
            'error' => 'SESSION_SECRET manquant ou trop court (minimum 16 caractères) dans .env ou /api/config.php.',
        ]);
    }
    return $secret;
}

function signSessionToken(array $payload, ?int $ttlSeconds = null): string
{
    $secret = getSessionSecretOrFail();
    $now = time();
    $fullPayload = [
        'uid' => (string) ($payload['uid'] ?? ''),
        'email' => (string) ($payload['email'] ?? ''),
        'role' => (string) ($payload['role'] ?? 'utilisateur'),
        'iat' => $now,
    ];
    if ($ttlSeconds !== null && $ttlSeconds > 0) {
        $fullPayload['exp'] = $now + $ttlSeconds;
    }
    $encoded = base64UrlEncode(json_encode($fullPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    $signature = base64UrlEncode(hash_hmac('sha256', $encoded, $secret, true));
    return $encoded . '.' . $signature;
}

function verifySessionToken(string $token): ?array
{
    $secret = resolveSessionSecret();
    if (strlen($secret) < 16) {
        return null;
    }

    $parts = explode('.', $token);
    if (count($parts) !== 2) {
        return null;
    }
    [$encoded, $signature] = $parts;
    if ($encoded === '' || $signature === '') {
        return null;
    }

    $expectedSig = base64UrlEncode(hash_hmac('sha256', $encoded, $secret, true));
    if (!hash_equals($expectedSig, $signature)) {
        return null;
    }

    $json = base64UrlDecode($encoded);
    if ($json === false) {
        return null;
    }
    $parsed = json_decode($json, true);
    if (!is_array($parsed)) {
        return null;
    }
    if (empty($parsed['uid']) || empty($parsed['email'])) {
        return null;
    }
    if (array_key_exists('exp', $parsed) && $parsed['exp'] !== null) {
        if (!is_int($parsed['exp']) || $parsed['exp'] < time()) {
            return null;
        }
    }
    return $parsed;
}

function getBearerToken(): string
{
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
        if (stripos($trimmed, 'Bearer ') === 0) {
            return trim(substr($trimmed, 7));
        }
    }
    return '';
}

function requireSession(): array
{
    $token = getBearerToken();
    if ($token === '') {
        sendJson(401, ['error' => 'Authentification requise.']);
    }
    $payload = verifySessionToken($token);
    if ($payload === null) {
        sendJson(401, ['error' => 'Session expirée ou jeton invalide.']);
    }
    return $payload;
}

function generateNumericOtp(): string
{
    return (string) random_int(100000, 999999);
}

function hashOtpCode(string $email, string $purpose, string $code): string
{
    $secret = getSessionSecretOrFail();
    $normalized = $purpose . ':' . strtolower(trim($email)) . ':' . trim($code);
    return hash_hmac('sha256', $normalized, $secret);
}

function verifyOtpHash(string $email, string $purpose, string $code, string $expectedHash): bool
{
    $candidate = hashOtpCode($email, $purpose, $code);
    if ($candidate === '' || strlen($candidate) !== strlen($expectedHash)) {
        return false;
    }
    return hash_equals($expectedHash, $candidate);
}
