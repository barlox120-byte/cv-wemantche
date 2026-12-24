<?php
declare(strict_types=1);

class ConflictException extends RuntimeException {}
class OtpException extends RuntimeException
{
    public int $statusCode;
    public function __construct(string $message, int $statusCode = 400)
    {
        parent::__construct($message);
        $this->statusCode = $statusCode;
    }
}
class InsufficientCreditsException extends RuntimeException {}

function isDatabaseConfigured(): bool
{
    if (cfg('DATABASE_URL') !== '') {
        return true;
    }
    return cfg('PGHOST') !== '' && cfg('PGDATABASE') !== '' && cfg('PGUSER') !== '';
}

function sanitizeDbErrorMessage(string $raw, string $password = '', string $user = '', string $dbName = ''): string
{
    $clean = $raw;
    foreach ([$password, $user, $dbName] as $secret) {
        if ($secret !== '') {
            $clean = str_replace($secret, '***', $clean);
        }
    }
    if (stripos($clean, 'no pg_hba.conf entry') !== false) {
        return 'Accès refusé par pg_hba.conf : dans cPanel/LWS > Bases de données PostgreSQL, associez l’utilisateur à la base (Ajouter un utilisateur à la base) ou vérifiez PGHOST.';
    }
    if (stripos($clean, 'server does not support SSL') !== false) {
        return 'Le serveur PostgreSQL local n’accepte pas SSL (PGSSL=false requis).';
    }
    if (stripos($clean, 'password authentication failed') !== false || stripos($clean, 'authentification par mot de passe') !== false) {
        return 'Authentification PostgreSQL refusée (vérifiez PGUSER et PGPASSWORD).';
    }
    if (stripos($clean, 'does not exist') !== false && stripos($clean, 'database') !== false) {
        return 'Base de données PostgreSQL introuvable (vérifiez PGDATABASE).';
    }
    if (stripos($clean, 'Connection refused') !== false || stripos($clean, 'could not connect') !== false) {
        return 'Serveur PostgreSQL injoignable sur l’hôte/port configuré (vérifiez PGHOST et PGPORT).';
    }
    if (stripos($clean, 'could not find driver') !== false) {
        return 'Pilote PHP pdo_pgsql introuvable sur le serveur.';
    }
    return mb_substr(preg_replace('/\s+/', ' ', trim($clean)) ?: 'Erreur de connexion PostgreSQL.', 0, 220, 'UTF-8');
}

function getDatabaseDiagnostics(): array
{
    global $WEMANTCHE_DB_DIAG;
    if (!is_array($WEMANTCHE_DB_DIAG)) {
        $WEMANTCHE_DB_DIAG = [
            'phpVersion' => PHP_VERSION,
            'pdoPgsqlLoaded' => extension_loaded('pdo_pgsql'),
            'pgsqlLoaded' => extension_loaded('pgsql'),
            'summary' => '',
            'attempts' => [],
        ];
    }
    return $WEMANTCHE_DB_DIAG;
}

function getPdo(): ?PDO
{
    static $pdo = null;
    static $attempted = false;
    global $WEMANTCHE_DB_DIAG;

    if ($attempted) {
        return $pdo;
    }
    $attempted = true;

    $WEMANTCHE_DB_DIAG = [
        'phpVersion' => PHP_VERSION,
        'pdoPgsqlLoaded' => extension_loaded('pdo_pgsql'),
        'pgsqlLoaded' => extension_loaded('pgsql'),
        'summary' => '',
        'attempts' => [],
    ];

    if (!extension_loaded('pdo_pgsql')) {
        $WEMANTCHE_DB_DIAG['summary'] = 'Extension PHP pdo_pgsql désactivée ou absente sur l’hébergement.';
        return null;
    }

    $databaseUrl = cfg('DATABASE_URL');
    $host = cfg('PGHOST', 'localhost');
    $port = cfg('PGPORT', '5432');
    $dbName = cfg('PGDATABASE');
    $user = cfg('PGUSER');
    $pass = cfg('PGPASSWORD');
    $sslMode = strtolower(cfg('PGSSL', 'false'));

    if ($databaseUrl !== '') {
        $parts = parse_url($databaseUrl);
        if ($parts !== false) {
            $host = $parts['host'] ?? $host;
            $port = isset($parts['port']) ? (string) $parts['port'] : $port;
            $dbName = isset($parts['path']) ? ltrim($parts['path'], '/') : $dbName;
            $user = isset($parts['user']) ? urldecode($parts['user']) : $user;
            $pass = isset($parts['pass']) ? urldecode($parts['pass']) : $pass;
        }
    }

    if ($host === '' || $dbName === '' || $user === '') {
        $WEMANTCHE_DB_DIAG['summary'] = 'Paramètres PGHOST, PGDATABASE ou PGUSER manquants dans /api/config.php.';
        return null;
    }

    $sslSuffix = '';
    if ($sslMode === 'true' || $sslMode === '1' || $sslMode === 'require' || $sslMode === 'verify-full') {
        $sslSuffix = ';sslmode=require';
    } elseif ($sslMode === 'prefer' || $sslMode === 'allow') {
        $sslSuffix = ';sslmode=prefer';
    } elseif ($sslMode === 'false' || $sslMode === '0' || $sslMode === 'disable') {
        $sslSuffix = ';sslmode=disable';
    }

    $candidates = [];
    $seenDsn = [];
    $addCandidate = static function (string $label, string $dsn) use (&$candidates, &$seenDsn): void {
        if (!isset($seenDsn[$dsn])) {
            $seenDsn[$dsn] = true;
            $candidates[] = ['label' => $label, 'dsn' => $dsn];
        }
    };

    $isLoopbackHost = in_array(strtolower($host), ['localhost', '::1', '127.0.0.1'], true);

    if ($isLoopbackHost) {
        // Prefer IPv4 loopback & Unix sockets first so Linux glibc IPv6 ::1 does not hit missing pg_hba.conf entries
        $addCandidate('127.0.0.1', sprintf('pgsql:host=127.0.0.1;port=%s;dbname=%s%s', $port, $dbName, $sslSuffix));
        if ($sslSuffix !== ';sslmode=require') {
            $addCandidate('127.0.0.1+ssl', sprintf('pgsql:host=127.0.0.1;port=%s;dbname=%s;sslmode=require', $port, $dbName));
        }
        if ($sslSuffix !== ';sslmode=prefer') {
            $addCandidate('127.0.0.1+prefer', sprintf('pgsql:host=127.0.0.1;port=%s;dbname=%s;sslmode=prefer', $port, $dbName));
        }

        // Local Unix domain sockets (default libpq + Debian/Ubuntu /var/run/postgresql + /tmp)
        $addCandidate('unix-socket', sprintf('pgsql:dbname=%s;port=%s', $dbName, $port));
        $addCandidate('unix-var-run', sprintf('pgsql:host=/var/run/postgresql;port=%s;dbname=%s', $port, $dbName));
        $addCandidate('unix-tmp', sprintf('pgsql:host=/tmp;port=%s;dbname=%s', $port, $dbName));

        // Shared hosting server IPv4 fallbacks (SERVER_ADDR, hostname, SERVER_NAME / HTTP_HOST)
        $extraHosts = [];
        $serverAddr = trim((string) ($_SERVER['SERVER_ADDR'] ?? ''));
        if ($serverAddr !== '' && $serverAddr !== '127.0.0.1' && $serverAddr !== '::1' && filter_var($serverAddr, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            $extraHosts['server-addr'] = $serverAddr;
        }
        $hostName = gethostname();
        if (is_string($hostName) && $hostName !== '') {
            $resolved = gethostbyname($hostName);
            if ($resolved !== $hostName && $resolved !== '127.0.0.1' && !in_array($resolved, $extraHosts, true) && filter_var($resolved, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
                $extraHosts['hostname-ip'] = $resolved;
            }
        }
        foreach ([$_SERVER['SERVER_NAME'] ?? '', $_SERVER['HTTP_HOST'] ?? ''] as $rawSrvName) {
            $srvDomain = strtolower(trim((string) preg_replace('/:\d+$/', '', trim((string) $rawSrvName))));
            if ($srvDomain !== '' && $srvDomain !== 'localhost' && !filter_var($srvDomain, FILTER_VALIDATE_IP)) {
                $resolvedSrv = gethostbyname($srvDomain);
                if ($resolvedSrv !== $srvDomain && $resolvedSrv !== '127.0.0.1' && !in_array($resolvedSrv, $extraHosts, true) && filter_var($resolvedSrv, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
                    $extraHosts['domain-ip'] = $resolvedSrv;
                }
            }
        }
        foreach ($extraHosts as $lbl => $ipHost) {
            $addCandidate($lbl, sprintf('pgsql:host=%s;port=%s;dbname=%s%s', $ipHost, $port, $dbName, $sslSuffix));
            if ($sslSuffix !== ';sslmode=require') {
                $addCandidate($lbl . '+ssl', sprintf('pgsql:host=%s;port=%s;dbname=%s;sslmode=require', $ipHost, $port, $dbName));
            }
        }

        // Finally try literal configured host if different from 127.0.0.1
        if (strtolower($host) !== '127.0.0.1') {
            $addCandidate('configured', sprintf('pgsql:host=%s;port=%s;dbname=%s%s', $host, $port, $dbName, $sslSuffix));
        }
    } else {
        $addCandidate('configured', sprintf('pgsql:host=%s;port=%s;dbname=%s%s', $host, $port, $dbName, $sslSuffix));
        if ($sslSuffix !== ';sslmode=require') {
            $addCandidate('configured+ssl', sprintf('pgsql:host=%s;port=%s;dbname=%s;sslmode=require', $host, $port, $dbName));
        }
        if ($sslSuffix !== ';sslmode=prefer') {
            $addCandidate('configured+prefer', sprintf('pgsql:host=%s;port=%s;dbname=%s;sslmode=prefer', $host, $port, $dbName));
        }
    }

    $attemptsSummary = [];
    $distinctMessages = [];
    foreach ($candidates as $cand) {
        try {
            $pdo = new PDO($cand['dsn'], $user, $pass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_TIMEOUT => 2,
            ]);
            ensurePostgreSqlSchema($pdo);
            $WEMANTCHE_DB_DIAG['summary'] = 'Connecté (' . $cand['label'] . ')';
            return $pdo;
        } catch (Throwable $e) {
            $sanitized = sanitizeDbErrorMessage($e->getMessage(), $pass, $user, $dbName);
            $attemptsSummary[] = $cand['label'] . ': ' . $sanitized;
            if (!in_array($sanitized, $distinctMessages, true)) {
                $distinctMessages[] = $sanitized;
            }
            error_log('PostgreSQL connection attempt (' . $cand['label'] . ') failed: ' . $e->getMessage());
        }
    }

    $WEMANTCHE_DB_DIAG['attempts'] = $attemptsSummary;
    $WEMANTCHE_DB_DIAG['summary'] = $distinctMessages !== []
        ? implode(' | ', array_slice($distinctMessages, 0, 2))
        : 'Erreur de connexion PostgreSQL.';
    $pdo = null;
    return null;
}

function ensurePostgreSqlSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;

    try {
        $existingUsers = $pdo->query("SELECT to_regclass('users')")->fetchColumn();
        $existingCvDocs = $pdo->query("SELECT to_regclass('cv_documents')")->fetchColumn();
        $existingLetters = $pdo->query("SELECT to_regclass('cover_letters')")->fetchColumn();
        $existingPayments = $pdo->query("SELECT to_regclass('fedapay_payments')")->fetchColumn();
        $existingOnlineCvs = $pdo->query("SELECT to_regclass('online_cvs')")->fetchColumn();
        if (
            is_string($existingUsers) && $existingUsers !== '' &&
            is_string($existingCvDocs) && $existingCvDocs !== '' &&
            is_string($existingLetters) && $existingLetters !== '' &&
            is_string($existingPayments) && $existingPayments !== '' &&
            is_string($existingOnlineCvs) && $existingOnlineCvs !== ''
        ) {
            return;
        }

        if (!is_string($existingUsers) || $existingUsers === '') {
            $pdo->exec("
            CREATE TABLE IF NOT EXISTS users (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                email TEXT NOT NULL,
                username TEXT,
                full_name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                email_verified BOOLEAN NOT NULL DEFAULT false,
                role TEXT NOT NULL DEFAULT 'utilisateur',
                favorite_template_ids JSONB NOT NULL DEFAULT '[\"mathew-gold\",\"jonathan-navy\",\"crimson-tabs\"]'::jsonb,
                active_cv_id TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
            );
            CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique_idx ON users (email);
            CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique_idx ON users (username);

            CREATE TABLE IF NOT EXISTS email_otp_codes (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                email TEXT NOT NULL,
                purpose TEXT NOT NULL DEFAULT 'signup',
                code_hash TEXT NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                expires_at TIMESTAMPTZ NOT NULL,
                consumed_at TIMESTAMPTZ,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            );
            CREATE INDEX IF NOT EXISTS email_otp_lookup_idx ON email_otp_codes (email, purpose, created_at);

            CREATE TABLE IF NOT EXISTS cv_documents (
                id TEXT PRIMARY KEY,
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                doc_title TEXT NOT NULL,
                template_id TEXT NOT NULL,
                accent_override TEXT,
                personal JSONB NOT NULL,
                experiences JSONB NOT NULL DEFAULT '[]'::jsonb,
                education JSONB NOT NULL DEFAULT '[]'::jsonb,
                skills JSONB NOT NULL DEFAULT '[]'::jsonb,
                languages JSONB NOT NULL DEFAULT '[]'::jsonb,
                certifications JSONB NOT NULL DEFAULT '[]'::jsonb,
                projects JSONB NOT NULL DEFAULT '[]'::jsonb,
                internships JSONB NOT NULL DEFAULT '[]'::jsonb,
                volunteering JSONB NOT NULL DEFAULT '[]'::jsonb,
                publications JSONB NOT NULL DEFAULT '[]'::jsonb,
                achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
                interests JSONB NOT NULL DEFAULT '[]'::jsonb,
                references_text TEXT NOT NULL DEFAULT '',
                section_order JSONB NOT NULL,
                hidden_sections JSONB NOT NULL DEFAULT '[]'::jsonb,
                search_text TEXT NOT NULL DEFAULT '',
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            );
            CREATE INDEX IF NOT EXISTS cv_docs_user_updated_idx ON cv_documents (user_id, updated_at);

            CREATE TABLE IF NOT EXISTS credit_transactions (
                id TEXT PRIMARY KEY,
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                type TEXT NOT NULL,
                amount INTEGER NOT NULL,
                label TEXT NOT NULL,
                balance_after INTEGER NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            );
            CREATE INDEX IF NOT EXISTS credit_tx_user_created_idx ON credit_transactions (user_id, created_at);

            CREATE TABLE IF NOT EXISTS job_applications (
                id TEXT PRIMARY KEY,
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                cv_id TEXT NOT NULL,
                company TEXT NOT NULL,
                role TEXT NOT NULL,
                location TEXT,
                salary TEXT,
                status TEXT NOT NULL DEFAULT 'todo',
                applied_at TEXT NOT NULL,
                job_url TEXT,
                notes TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            );
            CREATE INDEX IF NOT EXISTS job_apps_user_status_idx ON job_applications (user_id, status);

            CREATE TABLE IF NOT EXISTS ats_analyses (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                cv_id TEXT NOT NULL,
                ats_score INTEGER NOT NULL,
                job_excerpt TEXT NOT NULL,
                result JSONB NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            );
            CREATE INDEX IF NOT EXISTS ats_analyses_user_created_idx ON ats_analyses (user_id, created_at);
        ");
        }

        $detectColType = static function (string $table, string $column, string $fallback) use ($pdo): string {
            $stmt = $pdo->prepare("
                SELECT format_type(a.atttypid, a.atttypmod)
                FROM pg_attribute a
                JOIN pg_class c ON c.oid = a.attrelid
                JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE n.nspname = current_schema()
                  AND c.relname = :tbl
                  AND a.attname = :col
                  AND a.attnum > 0
                  AND NOT a.attisdropped
                LIMIT 1
            ");
            $stmt->execute([':tbl' => $table, ':col' => $column]);
            $type = $stmt->fetchColumn();
            if (is_string($type) && (
                in_array(strtolower($type), ['uuid', 'text', 'bigint', 'integer'], true)
                || preg_match('/^character varying(\(\d+\))?$/i', $type)
            )) {
                return strtoupper($type);
            }
            return $fallback;
        };

        $userIdType = $detectColType('users', 'id', 'UUID');
        $hasCvDocs = is_string($pdo->query("SELECT to_regclass('cv_documents')")->fetchColumn());

        if (!$hasCvDocs) {
            $pdo->exec("
                CREATE TABLE IF NOT EXISTS email_otp_codes (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    email TEXT NOT NULL,
                    purpose TEXT NOT NULL DEFAULT 'signup',
                    code_hash TEXT NOT NULL,
                    attempts INTEGER NOT NULL DEFAULT 0,
                    expires_at TIMESTAMPTZ NOT NULL,
                    consumed_at TIMESTAMPTZ,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                );
                CREATE INDEX IF NOT EXISTS email_otp_lookup_idx ON email_otp_codes (email, purpose, created_at);

                CREATE TABLE IF NOT EXISTS cv_documents (
                    id TEXT PRIMARY KEY,
                    user_id {$userIdType} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    doc_title TEXT NOT NULL,
                    template_id TEXT NOT NULL,
                    accent_override TEXT,
                    personal JSONB NOT NULL,
                    experiences JSONB NOT NULL DEFAULT '[]'::jsonb,
                    education JSONB NOT NULL DEFAULT '[]'::jsonb,
                    skills JSONB NOT NULL DEFAULT '[]'::jsonb,
                    languages JSONB NOT NULL DEFAULT '[]'::jsonb,
                    certifications JSONB NOT NULL DEFAULT '[]'::jsonb,
                    projects JSONB NOT NULL DEFAULT '[]'::jsonb,
                    internships JSONB NOT NULL DEFAULT '[]'::jsonb,
                    volunteering JSONB NOT NULL DEFAULT '[]'::jsonb,
                    publications JSONB NOT NULL DEFAULT '[]'::jsonb,
                    achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
                    interests JSONB NOT NULL DEFAULT '[]'::jsonb,
                    references_text TEXT NOT NULL DEFAULT '',
                    section_order JSONB NOT NULL,
                    hidden_sections JSONB NOT NULL DEFAULT '[]'::jsonb,
                    search_text TEXT NOT NULL DEFAULT '',
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                );
                CREATE INDEX IF NOT EXISTS cv_docs_user_updated_idx ON cv_documents (user_id, updated_at);

                CREATE TABLE IF NOT EXISTS credit_transactions (
                    id TEXT PRIMARY KEY,
                    user_id {$userIdType} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    type TEXT NOT NULL,
                    amount INTEGER NOT NULL,
                    label TEXT NOT NULL,
                    balance_after INTEGER NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                );
                CREATE INDEX IF NOT EXISTS credit_tx_user_created_idx ON credit_transactions (user_id, created_at);

                CREATE TABLE IF NOT EXISTS job_applications (
                    id TEXT PRIMARY KEY,
                    user_id {$userIdType} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    cv_id TEXT NOT NULL,
                    company TEXT NOT NULL,
                    role TEXT NOT NULL,
                    location TEXT,
                    salary TEXT,
                    status TEXT NOT NULL DEFAULT 'todo',
                    applied_at TEXT NOT NULL,
                    job_url TEXT,
                    notes TEXT,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                );
                CREATE INDEX IF NOT EXISTS job_apps_user_status_idx ON job_applications (user_id, status);

                CREATE TABLE IF NOT EXISTS ats_analyses (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    user_id {$userIdType} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    cv_id TEXT NOT NULL,
                    ats_score INTEGER NOT NULL,
                    job_excerpt TEXT NOT NULL,
                    result JSONB NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                );
                CREATE INDEX IF NOT EXISTS ats_analyses_user_created_idx ON ats_analyses (user_id, created_at);
            ");
        }

        if (!is_string($existingLetters) || $existingLetters === '') {
            $pdo->exec("
                CREATE TABLE IF NOT EXISTS cover_letters (
                    id TEXT PRIMARY KEY,
                    user_id {$userIdType} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    doc_title TEXT NOT NULL,
                    linked_cv_id TEXT NOT NULL DEFAULT '',
                    template_id TEXT NOT NULL DEFAULT 'mathew-gold',
                    accent_override TEXT,
                    layout_style TEXT NOT NULL DEFAULT 'mathew-gold',
                    tone TEXT NOT NULL DEFAULT 'moderne',
                    sender JSONB NOT NULL,
                    recipient JSONB NOT NULL,
                    meta JSONB NOT NULL,
                    content JSONB NOT NULL,
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                );
                CREATE INDEX IF NOT EXISTS cover_letters_user_updated_idx ON cover_letters (user_id, updated_at);
            ");
        }

        $cvIdType = $detectColType('cv_documents', 'id', 'TEXT');
        $cvFkClause = is_string($pdo->query("SELECT to_regclass('cv_documents')")->fetchColumn())
            ? 'REFERENCES cv_documents(id) ON DELETE CASCADE'
            : '';

        if (!is_string($existingPayments) || $existingPayments === '') {
            $pdo->exec("
                CREATE TABLE IF NOT EXISTS fedapay_payments (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    user_id {$userIdType} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    fedapay_tx_id TEXT NOT NULL,
                    pack_id TEXT NOT NULL,
                    credits INTEGER NOT NULL,
                    amount_xof INTEGER NOT NULL,
                    currency TEXT NOT NULL DEFAULT 'XOF',
                    status TEXT NOT NULL DEFAULT 'pending',
                    payment_mode TEXT,
                    checkout_url TEXT,
                    credited_tx_id TEXT,
                    failure_reason TEXT,
                    raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
                    paid_at TIMESTAMPTZ,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
                );
                CREATE UNIQUE INDEX IF NOT EXISTS fedapay_payments_tx_id_unique_idx ON fedapay_payments (fedapay_tx_id);
                CREATE INDEX IF NOT EXISTS fedapay_payments_user_created_idx ON fedapay_payments (user_id, created_at DESC);
                CREATE INDEX IF NOT EXISTS fedapay_payments_status_idx ON fedapay_payments (status);

                CREATE TABLE IF NOT EXISTS ai_usage_logs (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    user_id {$userIdType} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    action_type TEXT NOT NULL,
                    studio TEXT NOT NULL DEFAULT 'Studio',
                    credits_spent INTEGER NOT NULL DEFAULT 0,
                    label TEXT NOT NULL,
                    cv_id {$cvIdType},
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                );
                CREATE INDEX IF NOT EXISTS ai_usage_logs_user_created_idx ON ai_usage_logs (user_id, created_at DESC);
            ");
        }

        if (!is_string($existingOnlineCvs) || $existingOnlineCvs === '') {
            $pdo->exec("
                CREATE TABLE IF NOT EXISTS online_cvs (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    user_id {$userIdType} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    cv_id {$cvIdType} NOT NULL {$cvFkClause},
                    slug TEXT NOT NULL,
                    title TEXT NOT NULL,
                    is_public BOOLEAN NOT NULL DEFAULT true,
                    show_contact BOOLEAN NOT NULL DEFAULT true,
                    allow_pdf_download BOOLEAN NOT NULL DEFAULT true,
                    snapshot JSONB NOT NULL,
                    views_count INTEGER NOT NULL DEFAULT 0,
                    last_viewed_at TIMESTAMPTZ,
                    published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                );
                CREATE UNIQUE INDEX IF NOT EXISTS online_cvs_slug_unique_idx ON online_cvs (slug);
                CREATE UNIQUE INDEX IF NOT EXISTS online_cvs_cv_id_unique_idx ON online_cvs (cv_id);
                CREATE INDEX IF NOT EXISTS online_cvs_user_updated_idx ON online_cvs (user_id, updated_at DESC);
            ");
            $onlineCvIdType = $detectColType('online_cvs', 'id', 'UUID');
            $pdo->exec("
                CREATE TABLE IF NOT EXISTS online_cv_views (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    online_cv_id {$onlineCvIdType} NOT NULL REFERENCES online_cvs(id) ON DELETE CASCADE,
                    referrer TEXT,
                    device_type TEXT NOT NULL DEFAULT 'desktop',
                    viewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
                );
                CREATE INDEX IF NOT EXISTS online_cv_views_cv_viewed_idx ON online_cv_views (online_cv_id, viewed_at DESC);
            ");
        }
    } catch (Throwable $e) {
        error_log('PostgreSQL schema bootstrap error: ' . $e->getMessage());
    }
}

function toIsoString(?string $pgTimestamp): string
{
    if ($pgTimestamp === null || $pgTimestamp === '') {
        return gmdate('c');
    }
    try {
        return (new DateTimeImmutable($pgTimestamp))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.v\Z');
    } catch (Throwable) {
        return gmdate('c');
    }
}

function buildCvSearchText(array $doc): string
{
    $parts = [
        (string) ($doc['docTitle'] ?? ''),
        (string) ($doc['personal']['fullName'] ?? ''),
        (string) ($doc['personal']['title'] ?? ''),
        (string) ($doc['personal']['location'] ?? ''),
        (string) ($doc['personal']['summary'] ?? ''),
    ];
    foreach ((array) ($doc['skills'] ?? []) as $s) {
        if (is_array($s) && !empty($s['name'])) {
            $parts[] = (string) $s['name'];
        }
    }
    foreach ((array) ($doc['experiences'] ?? []) as $e) {
        if (is_array($e)) {
            $parts[] = trim(($e['role'] ?? '') . ' ' . ($e['company'] ?? '') . ' ' . ($e['description'] ?? ''));
        }
    }
    foreach ((array) ($doc['education'] ?? []) as $ed) {
        if (is_array($ed)) {
            $parts[] = trim(($ed['degree'] ?? '') . ' ' . ($ed['school'] ?? ''));
        }
    }
    foreach ((array) ($doc['certifications'] ?? []) as $c) {
        if (is_array($c)) {
            $parts[] = trim(($c['title'] ?? '') . ' ' . ($c['issuer'] ?? ''));
        }
    }
    foreach ((array) ($doc['projects'] ?? []) as $p) {
        if (is_array($p)) {
            $parts[] = trim(($p['title'] ?? '') . ' ' . ($p['description'] ?? ''));
        }
    }

    $filtered = array_filter(array_map('trim', $parts), static fn(string $v): bool => $v !== '');
    return mb_substr(implode(' ', $filtered), 0, 12000, 'UTF-8');
}

function decodeJsonColumn(mixed $val, array $fallback = []): array
{
    if (is_array($val)) {
        return $val;
    }
    if (is_string($val) && $val !== '') {
        $decoded = json_decode($val, true);
        if (is_array($decoded)) {
            return $decoded;
        }
    }
    return $fallback;
}

function mapRowToCvDocument(array $row): array
{
    $rawPersonal = decodeJsonColumn($row['personal'] ?? null, []);
    if (!is_array($rawPersonal)) {
        $rawPersonal = [];
    }
    $personal = [
        'fullName' => isset($rawPersonal['fullName']) && is_string($rawPersonal['fullName']) ? $rawPersonal['fullName'] : '',
        'title' => isset($rawPersonal['title']) && is_string($rawPersonal['title']) ? $rawPersonal['title'] : '',
        'email' => isset($rawPersonal['email']) && is_string($rawPersonal['email']) ? $rawPersonal['email'] : '',
        'phone' => isset($rawPersonal['phone']) && is_string($rawPersonal['phone']) ? $rawPersonal['phone'] : '',
        'location' => isset($rawPersonal['location']) && is_string($rawPersonal['location']) ? $rawPersonal['location'] : '',
        'linkedin' => isset($rawPersonal['linkedin']) && is_string($rawPersonal['linkedin']) ? $rawPersonal['linkedin'] : '',
        'website' => isset($rawPersonal['website']) && is_string($rawPersonal['website']) ? $rawPersonal['website'] : '',
        'summary' => isset($rawPersonal['summary']) && is_string($rawPersonal['summary']) ? $rawPersonal['summary'] : '',
    ];
    if (isset($rawPersonal['photoUrl']) && is_string($rawPersonal['photoUrl']) && $rawPersonal['photoUrl'] !== '') {
        $personal['photoUrl'] = $rawPersonal['photoUrl'];
    }
    $doc = [
        'id' => (string) $row['id'],
        'docTitle' => (string) $row['doc_title'],
        'templateId' => (string) $row['template_id'],
        'updatedAt' => toIsoString($row['updated_at'] ?? null),
        'personal' => $personal,
        'experiences' => decodeJsonColumn($row['experiences'] ?? null, []),
        'education' => decodeJsonColumn($row['education'] ?? null, []),
        'skills' => decodeJsonColumn($row['skills'] ?? null, []),
        'languages' => decodeJsonColumn($row['languages'] ?? null, []),
        'certifications' => decodeJsonColumn($row['certifications'] ?? null, []),
        'projects' => decodeJsonColumn($row['projects'] ?? null, []),
        'internships' => decodeJsonColumn($row['internships'] ?? null, []),
        'volunteering' => decodeJsonColumn($row['volunteering'] ?? null, []),
        'publications' => decodeJsonColumn($row['publications'] ?? null, []),
        'achievements' => decodeJsonColumn($row['achievements'] ?? null, []),
        'interests' => decodeJsonColumn($row['interests'] ?? null, []),
        'references' => (string) ($row['references_text'] ?? ''),
        'sectionOrder' => decodeJsonColumn($row['section_order'] ?? null, []),
        'hiddenSections' => decodeJsonColumn($row['hidden_sections'] ?? null, []),
    ];
    if (!empty($row['accent_override'])) {
        $doc['accentOverride'] = (string) $row['accent_override'];
    }
    return $doc;
}

function mapRowToApplication(array $row): array
{
    $app = [
        'id' => (string) $row['id'],
        'cvId' => (string) $row['cv_id'],
        'company' => (string) $row['company'],
        'role' => (string) $row['role'],
        'status' => (string) $row['status'],
        'appliedAt' => (string) $row['applied_at'],
    ];
    if (!empty($row['location'])) {
        $app['location'] = (string) $row['location'];
    }
    if (!empty($row['salary'])) {
        $app['salary'] = (string) $row['salary'];
    }
    if (!empty($row['job_url'])) {
        $app['jobUrl'] = (string) $row['job_url'];
    }
    if (!empty($row['notes'])) {
        $app['notes'] = (string) $row['notes'];
    }
    return $app;
}

function mapRowToCoverLetter(array $row): array
{
    $letter = [
        'id' => (string) $row['id'],
        'docTitle' => (string) $row['doc_title'],
        'linkedCvId' => (string) ($row['linked_cv_id'] ?? ''),
        'templateId' => (string) ($row['template_id'] ?? 'mathew-gold'),
        'layoutStyle' => (string) ($row['layout_style'] ?? 'mathew-gold'),
        'tone' => (string) ($row['tone'] ?? 'moderne'),
        'updatedAt' => toIsoString($row['updated_at'] ?? null),
        'sender' => decodeJsonColumn($row['sender'] ?? null, []),
        'recipient' => decodeJsonColumn($row['recipient'] ?? null, []),
        'meta' => decodeJsonColumn($row['meta'] ?? null, []),
        'content' => decodeJsonColumn($row['content'] ?? null, []),
    ];
    if (!empty($row['accent_override'])) {
        $letter['accentOverride'] = (string) $row['accent_override'];
    }
    return $letter;
}

function checkRegistrationAvailability(PDO $pdo, string $email, ?string $username = null): void
{
    $normalizedEmail = strtolower(trim($email));
    $stmt = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $stmt->execute([':email' => $normalizedEmail]);
    if ($stmt->fetch()) {
        throw new ConflictException('Un compte existe déjà avec cette adresse e-mail.');
    }

    $cleanUsername = $username !== null ? trim($username) : '';
    if ($cleanUsername !== '') {
        $stmtU = $pdo->prepare('SELECT id FROM users WHERE username = :username LIMIT 1');
        $stmtU->execute([':username' => $cleanUsername]);
        if ($stmtU->fetch()) {
            throw new ConflictException('Cet identifiant est déjà utilisé par un autre compte.');
        }
    }
}

function createEmailOtpRecord(
    PDO $pdo,
    string $email,
    string $purpose,
    string $codeHash,
    int $ttlMinutes = 10,
    int $cooldownSeconds = 45
): void {
    $normalizedEmail = strtolower(trim($email));
    $pdo->beginTransaction();
    try {
        $stmtLatest = $pdo->prepare(
            'SELECT created_at FROM email_otp_codes
             WHERE email = :email AND purpose = :purpose AND consumed_at IS NULL
             ORDER BY created_at DESC LIMIT 1'
        );
        $stmtLatest->execute([':email' => $normalizedEmail, ':purpose' => $purpose]);
        $latest = $stmtLatest->fetch();

        if ($latest && !empty($latest['created_at'])) {
            $createdTs = strtotime((string) $latest['created_at']);
            $elapsed = time() - $createdTs;
            if ($createdTs !== false && $elapsed < $cooldownSeconds) {
                $remaining = max(1, $cooldownSeconds - $elapsed);
                $pdo->rollBack();
                throw new OtpException("Veuillez patienter {$remaining} s avant de demander un nouveau code.", 429);
            }
        }

        $stmtConsumeOld = $pdo->prepare(
            'UPDATE email_otp_codes SET consumed_at = now()
             WHERE email = :email AND purpose = :purpose AND consumed_at IS NULL'
        );
        $stmtConsumeOld->execute([':email' => $normalizedEmail, ':purpose' => $purpose]);

        $expiresAt = gmdate('Y-m-d\TH:i:s\Z', time() + ($ttlMinutes * 60));
        $stmtInsert = $pdo->prepare(
            'INSERT INTO email_otp_codes (email, purpose, code_hash, attempts, expires_at)
             VALUES (:email, :purpose, :code_hash, 0, :expires_at)'
        );
        $stmtInsert->execute([
            ':email' => $normalizedEmail,
            ':purpose' => $purpose,
            ':code_hash' => $codeHash,
            ':expires_at' => $expiresAt,
        ]);

        $pdo->commit();
    } catch (OtpException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function verifyAndConsumeEmailOtp(
    PDO $pdo,
    string $email,
    string $purpose,
    string $otpCode,
    int $maxAttempts = 5
): void {
    $normalizedEmail = strtolower(trim($email));
    $failureMessage = null;
    $failureStatus = 400;

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'SELECT id, code_hash, attempts, expires_at
             FROM email_otp_codes
             WHERE email = :email AND purpose = :purpose AND consumed_at IS NULL
             ORDER BY created_at DESC LIMIT 1
             FOR UPDATE'
        );
        $stmt->execute([':email' => $normalizedEmail, ':purpose' => $purpose]);
        $record = $stmt->fetch();

        if (!$record) {
            $failureMessage = 'Aucun code de confirmation actif. Demandez un nouveau code.';
            $failureStatus = 400;
            $pdo->commit();
        } else {
            $expiresTs = strtotime((string) $record['expires_at']);
            $attempts = (int) $record['attempts'];
            $id = (string) $record['id'];

            if ($expiresTs !== false && $expiresTs <= time()) {
                $upd = $pdo->prepare('UPDATE email_otp_codes SET consumed_at = now() WHERE id = :id');
                $upd->execute([':id' => $id]);
                $failureMessage = 'Ce code a expiré. Veuillez demander un nouveau code.';
                $failureStatus = 400;
                $pdo->commit();
            } elseif ($attempts >= $maxAttempts) {
                $upd = $pdo->prepare('UPDATE email_otp_codes SET consumed_at = now() WHERE id = :id');
                $upd->execute([':id' => $id]);
                $failureMessage = 'Trop de tentatives erronées. Veuillez demander un nouveau code.';
                $failureStatus = 429;
                $pdo->commit();
            } elseif (!verifyOtpHash($normalizedEmail, $purpose, $otpCode, (string) $record['code_hash'])) {
                $nextAttempts = $attempts + 1;
                if ($nextAttempts >= $maxAttempts) {
                    $upd = $pdo->prepare('UPDATE email_otp_codes SET attempts = :att, consumed_at = now() WHERE id = :id');
                    $upd->execute([':att' => $nextAttempts, ':id' => $id]);
                    $failureMessage = 'Trop de tentatives erronées. Veuillez demander un nouveau code.';
                    $failureStatus = 429;
                } else {
                    $upd = $pdo->prepare('UPDATE email_otp_codes SET attempts = :att WHERE id = :id');
                    $upd->execute([':att' => $nextAttempts, ':id' => $id]);
                    $rem = $maxAttempts - $nextAttempts;
                    $plural = $rem > 1 ? 's' : '';
                    $failureMessage = "Code incorrect ({$rem} tentative{$plural} restante{$plural}).";
                    $failureStatus = 400;
                }
                $pdo->commit();
            } else {
                $upd = $pdo->prepare('UPDATE email_otp_codes SET consumed_at = now() WHERE id = :id');
                $upd->execute([':id' => $id]);
                $pdo->commit();
            }
        }
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    if ($failureMessage !== null) {
        throw new OtpException($failureMessage, $failureStatus);
    }
}

function registerUserWithWelcomeCredits(PDO $pdo, array $input): array
{
    $normalizedEmail = strtolower(trim((string) $input['email']));
    $username = isset($input['username']) && trim((string) $input['username']) !== ''
        ? trim((string) $input['username'])
        : null;
    $fullName = trim((string) $input['fullName']);
    $passwordHash = (string) $input['passwordHash'];
    $initialCv = isset($input['initialCv']) && is_array($input['initialCv']) ? $input['initialCv'] : null;

    $pdo->beginTransaction();
    try {
        $stmtEmail = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
        $stmtEmail->execute([':email' => $normalizedEmail]);
        if ($stmtEmail->fetch()) {
            throw new ConflictException('Un compte existe déjà avec cette adresse e-mail.');
        }

        if ($username !== null) {
            $stmtUser = $pdo->prepare('SELECT id FROM users WHERE username = :username LIMIT 1');
            $stmtUser->execute([':username' => $username]);
            if ($stmtUser->fetch()) {
                throw new ConflictException('Cet identifiant est déjà utilisé par un autre compte.');
            }
        }

        $stmtCreate = $pdo->prepare(
            'INSERT INTO users (email, username, full_name, password_hash, email_verified, role, active_cv_id)
             VALUES (:email, :username, :full_name, :password_hash, true, :role, NULL)
             RETURNING id, email, full_name, role, created_at'
        );
        $stmtCreate->execute([
            ':email' => $normalizedEmail,
            ':username' => $username,
            ':full_name' => $fullName,
            ':password_hash' => $passwordHash,
            ':role' => 'utilisateur',
        ]);
        $created = $stmtCreate->fetch();

        $txId = 'tx_' . base_convert((string) time(), 10, 36) . '_' . bin2hex(random_bytes(2));
        $stmtTx = $pdo->prepare(
            'INSERT INTO credit_transactions (id, user_id, type, amount, label, balance_after)
             VALUES (:id, :user_id, :type, :amount, :label, :balance_after)
             RETURNING id, type, amount, label, balance_after, created_at'
        );
        $stmtTx->execute([
            ':id' => $txId,
            ':user_id' => $created['id'],
            ':type' => 'credit.signup',
            ':amount' => 50,
            ':label' => 'Crédits de bienvenue (inscription)',
            ':balance_after' => 50,
        ]);
        $welcomeTxRow = $stmtTx->fetch();

        $savedInitialCv = null;
        if ($initialCv !== null) {
            $scopedCvId = 'cv_' . substr((string) $created['id'], 0, 8) . '_' . base_convert((string) time(), 10, 36);
            $cvToSave = $initialCv;
            $cvToSave['id'] = $scopedCvId;
            $savedInitialCv = insertOrUpdateCvTx($pdo, (string) $created['id'], $cvToSave);

            $stmtUpdUser = $pdo->prepare('UPDATE users SET active_cv_id = :cv_id WHERE id = :id');
            $stmtUpdUser->execute([':cv_id' => $scopedCvId, ':id' => $created['id']]);
        }

        $pdo->commit();

        $result = [
            'user' => [
                'id' => (string) $created['id'],
                'fullName' => (string) $created['full_name'],
                'email' => (string) $created['email'],
                'role' => (string) $created['role'],
                'createdAt' => toIsoString($created['created_at'] ?? null),
            ],
            'welcomeTransaction' => [
                'id' => (string) $welcomeTxRow['id'],
                'type' => (string) $welcomeTxRow['type'],
                'amount' => (int) $welcomeTxRow['amount'],
                'label' => (string) $welcomeTxRow['label'],
                'createdAt' => toIsoString($welcomeTxRow['created_at'] ?? null),
                'balanceAfter' => (int) $welcomeTxRow['balance_after'],
            ],
        ];
        if ($savedInitialCv !== null) {
            $result['initialCv'] = $savedInitialCv;
        }
        return $result;
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ($e->getCode() === '23505') {
            throw new ConflictException('Un compte utilise déjà cet e-mail ou cet identifiant.');
        }
        throw $e;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function findUserByEmail(PDO $pdo, string $email): ?array
{
    $stmt = $pdo->prepare('SELECT * FROM users WHERE email = :email LIMIT 1');
    $stmt->execute([':email' => strtolower(trim($email))]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function findUserById(PDO $pdo, string $userId): ?array
{
    $stmt = $pdo->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $userId]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function resetUserPasswordByEmail(PDO $pdo, string $email, string $newPasswordHash): ?array
{
    $stmt = $pdo->prepare(
        'UPDATE users
         SET password_hash = :password_hash, email_verified = true, updated_at = now()
         WHERE email = :email
         RETURNING id, email, full_name, role'
    );
    $stmt->execute([
        ':password_hash' => $newPasswordHash,
        ':email' => strtolower(trim($email)),
    ]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function getWorkspaceForUser(PDO $pdo, string $userId): ?array
{
    $stmtUser = $pdo->prepare(
        'SELECT id, full_name, email, role, favorite_template_ids, active_cv_id, created_at
         FROM users WHERE id = :id LIMIT 1'
    );
    $stmtUser->execute([':id' => $userId]);
    $userRow = $stmtUser->fetch();
    if (!$userRow) {
        return null;
    }

    $stmtCvs = $pdo->prepare('SELECT * FROM cv_documents WHERE user_id = :uid ORDER BY updated_at DESC');
    $stmtCvs->execute([':uid' => $userId]);
    $cvRows = $stmtCvs->fetchAll();

    $stmtLetters = $pdo->prepare('SELECT * FROM cover_letters WHERE user_id = :uid ORDER BY updated_at DESC');
    $stmtLetters->execute([':uid' => $userId]);
    $letterRows = $stmtLetters->fetchAll();

    $stmtTx = $pdo->prepare('SELECT * FROM credit_transactions WHERE user_id = :uid ORDER BY created_at DESC LIMIT 100');
    $stmtTx->execute([':uid' => $userId]);
    $txRows = $stmtTx->fetchAll();

    $stmtApps = $pdo->prepare('SELECT * FROM job_applications WHERE user_id = :uid ORDER BY created_at DESC');
    $stmtApps->execute([':uid' => $userId]);
    $appRows = $stmtApps->fetchAll();

    return [
        'user' => [
            'id' => (string) $userRow['id'],
            'fullName' => (string) $userRow['full_name'],
            'email' => (string) $userRow['email'],
            'role' => (string) $userRow['role'],
            'createdAt' => toIsoString($userRow['created_at'] ?? null),
        ],
        'favoriteTemplateIds' => decodeJsonColumn($userRow['favorite_template_ids'] ?? null, ['mathew-gold', 'jonathan-navy', 'crimson-tabs']),
        'activeCvId' => $userRow['active_cv_id'] !== null ? (string) $userRow['active_cv_id'] : null,
        'cvList' => array_map('mapRowToCvDocument', $cvRows),
        'coverLetters' => array_map('mapRowToCoverLetter', $letterRows),
        'transactions' => array_map(static fn(array $tx): array => [
            'id' => (string) $tx['id'],
            'type' => (string) $tx['type'],
            'amount' => (int) $tx['amount'],
            'label' => (string) $tx['label'],
            'createdAt' => toIsoString($tx['created_at'] ?? null),
            'balanceAfter' => (int) $tx['balance_after'],
        ], $txRows),
        'applications' => array_map('mapRowToApplication', $appRows),
    ];
}

function insertOrUpdateCvTx(PDO $pdo, string $userId, array $doc): array
{
    $stmtCheck = $pdo->prepare('SELECT user_id FROM cv_documents WHERE id = :id LIMIT 1');
    $stmtCheck->execute([':id' => (string) $doc['id']]);
    $existing = $stmtCheck->fetch();
    if ($existing && (string) $existing['user_id'] !== $userId) {
        throw new ConflictException('Accès non autorisé à ce document CV.');
    }

    $searchText = buildCvSearchText($doc);
    $stmt = $pdo->prepare(
        'INSERT INTO cv_documents (
            id, user_id, doc_title, template_id, accent_override,
            personal, experiences, education, skills, languages,
            certifications, projects, internships, volunteering,
            publications, achievements, interests, references_text,
            section_order, hidden_sections, search_text, updated_at
        ) VALUES (
            :id, :user_id, :doc_title, :template_id, :accent_override,
            :personal::jsonb, :experiences::jsonb, :education::jsonb, :skills::jsonb, :languages::jsonb,
            :certifications::jsonb, :projects::jsonb, :internships::jsonb, :volunteering::jsonb,
            :publications::jsonb, :achievements::jsonb, :interests::jsonb, :references_text,
            :section_order::jsonb, :hidden_sections::jsonb, :search_text, now()
        )
        ON CONFLICT (id) DO UPDATE SET
            doc_title = EXCLUDED.doc_title,
            template_id = EXCLUDED.template_id,
            accent_override = EXCLUDED.accent_override,
            personal = EXCLUDED.personal,
            experiences = EXCLUDED.experiences,
            education = EXCLUDED.education,
            skills = EXCLUDED.skills,
            languages = EXCLUDED.languages,
            certifications = EXCLUDED.certifications,
            projects = EXCLUDED.projects,
            internships = EXCLUDED.internships,
            volunteering = EXCLUDED.volunteering,
            publications = EXCLUDED.publications,
            achievements = EXCLUDED.achievements,
            interests = EXCLUDED.interests,
            references_text = EXCLUDED.references_text,
            section_order = EXCLUDED.section_order,
            hidden_sections = EXCLUDED.hidden_sections,
            search_text = EXCLUDED.search_text,
            updated_at = now()
        RETURNING *'
    );

    $encode = static fn(mixed $v, array $fallback = []): string =>
        json_encode(is_array($v) ? $v : $fallback, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '[]';

    $stmt->execute([
        ':id' => (string) $doc['id'],
        ':user_id' => $userId,
        ':doc_title' => (string) ($doc['docTitle'] ?? 'Mon CV'),
        ':template_id' => (string) ($doc['templateId'] ?? 'mathew-gold'),
        ':accent_override' => isset($doc['accentOverride']) && $doc['accentOverride'] !== '' ? (string) $doc['accentOverride'] : null,
        ':personal' => $encode($doc['personal'] ?? [], []),
        ':experiences' => $encode($doc['experiences'] ?? [], []),
        ':education' => $encode($doc['education'] ?? [], []),
        ':skills' => $encode($doc['skills'] ?? [], []),
        ':languages' => $encode($doc['languages'] ?? [], []),
        ':certifications' => $encode($doc['certifications'] ?? [], []),
        ':projects' => $encode($doc['projects'] ?? [], []),
        ':internships' => $encode($doc['internships'] ?? [], []),
        ':volunteering' => $encode($doc['volunteering'] ?? [], []),
        ':publications' => $encode($doc['publications'] ?? [], []),
        ':achievements' => $encode($doc['achievements'] ?? [], []),
        ':interests' => $encode($doc['interests'] ?? [], []),
        ':references_text' => (string) ($doc['references'] ?? ''),
        ':section_order' => $encode($doc['sectionOrder'] ?? [], []),
        ':hidden_sections' => $encode($doc['hiddenSections'] ?? [], []),
        ':search_text' => $searchText,
    ]);
    $row = $stmt->fetch();

    return mapRowToCvDocument($row);
}

function upsertCvDocument(PDO $pdo, string $userId, array $doc): array
{
    $pdo->beginTransaction();
    try {
        $saved = insertOrUpdateCvTx($pdo, $userId, $doc);
        $stmtUpd = $pdo->prepare('UPDATE users SET active_cv_id = :cv_id, updated_at = now() WHERE id = :uid');
        $stmtUpd->execute([':cv_id' => (string) $doc['id'], ':uid' => $userId]);
        $pdo->commit();
        return $saved;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function deleteCvDocument(PDO $pdo, string $userId, string $cvId): bool
{
    $stmt = $pdo->prepare('DELETE FROM cv_documents WHERE id = :id AND user_id = :uid RETURNING id');
    $stmt->execute([':id' => $cvId, ':uid' => $userId]);
    return (bool) $stmt->fetch();
}

function searchUserCvs(PDO $pdo, string $userId, string $query, ?string $skillName = null): array
{
    $cleanQuery = trim($query);
    $cleanSkill = $skillName !== null ? trim($skillName) : '';

    $sql = 'SELECT * FROM cv_documents WHERE user_id = :uid';
    $params = [':uid' => $userId];

    if ($cleanQuery !== '') {
        $sql .= " AND (
            to_tsvector('french', coalesce(doc_title, '') || ' ' || coalesce(search_text, '')) @@ websearch_to_tsquery('french', :q)
            OR doc_title ILIKE :qlike
            OR search_text ILIKE :qlike
        )";
        $params[':q'] = $cleanQuery;
        $params[':qlike'] = '%' . $cleanQuery . '%';
    }

    if ($cleanSkill !== '') {
        $sql .= ' AND skills @> :skill_json::jsonb';
        $params[':skill_json'] = json_encode([['name' => $cleanSkill]], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    if ($cleanQuery !== '') {
        $sql .= " ORDER BY ts_rank(to_tsvector('french', coalesce(doc_title, '') || ' ' || coalesce(search_text, '')), websearch_to_tsquery('french', :q_rank)) DESC";
        $params[':q_rank'] = $cleanQuery;
    } else {
        $sql .= ' ORDER BY updated_at DESC';
    }
    $sql .= ' LIMIT 50';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return array_map('mapRowToCvDocument', $stmt->fetchAll());
}

function recordCreditMovement(
    PDO $pdo,
    string $userId,
    string $type,
    int $amount,
    string $label,
    ?string $customId = null
): array {
    $pdo->beginTransaction();
    try {
        $lock = $pdo->prepare('SELECT id FROM users WHERE id = :uid FOR UPDATE');
        $lock->execute([':uid' => $userId]);

        if ($customId !== null && $customId !== '') {
            $existingStmt = $pdo->prepare('SELECT * FROM credit_transactions WHERE id = :id LIMIT 1');
            $existingStmt->execute([':id' => $customId]);
            $existing = $existingStmt->fetch();
            if ($existing) {
                $balStmt = $pdo->prepare('SELECT coalesce(sum(amount), 0)::int AS total FROM credit_transactions WHERE user_id = :uid');
                $balStmt->execute([':uid' => $userId]);
                $currentTotal = (int) ($balStmt->fetch()['total'] ?? $existing['balance_after']);
                $pdo->commit();
                return [
                    'transaction' => [
                        'id' => (string) $existing['id'],
                        'type' => (string) $existing['type'],
                        'amount' => (int) $existing['amount'],
                        'label' => (string) $existing['label'],
                        'createdAt' => toIsoString($existing['created_at'] ?? null),
                        'balanceAfter' => (int) $existing['balance_after'],
                    ],
                    'balanceAfter' => $currentTotal,
                    'alreadyCredited' => true,
                ];
            }
        }

        $sumStmt = $pdo->prepare('SELECT coalesce(sum(amount), 0)::int AS total FROM credit_transactions WHERE user_id = :uid');
        $sumStmt->execute([':uid' => $userId]);
        $currentBalance = (int) ($sumStmt->fetch()['total'] ?? 0);
        $nextBalance = $currentBalance + $amount;

        if ($nextBalance < 0) {
            throw new InsufficientCreditsException("Solde insuffisant ({$currentBalance} crédits disponibles).");
        }

        $txId = ($customId !== null && $customId !== '')
            ? $customId
            : 'tx_' . base_convert((string) time(), 10, 36) . '_' . bin2hex(random_bytes(2));
        $ins = $pdo->prepare(
            'INSERT INTO credit_transactions (id, user_id, type, amount, label, balance_after)
             VALUES (:id, :uid, :type, :amount, :label, :balance_after)
             RETURNING *'
        );
        $ins->execute([
            ':id' => $txId,
            ':uid' => $userId,
            ':type' => $type,
            ':amount' => $amount,
            ':label' => $label,
            ':balance_after' => $nextBalance,
        ]);
        $row = $ins->fetch();
        $pdo->commit();

        return [
            'transaction' => [
                'id' => (string) $row['id'],
                'type' => (string) $row['type'],
                'amount' => (int) $row['amount'],
                'label' => (string) $row['label'],
                'createdAt' => toIsoString($row['created_at'] ?? null),
                'balanceAfter' => (int) $row['balance_after'],
            ],
            'balanceAfter' => $nextBalance,
            'alreadyCredited' => false,
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function createJobApplication(PDO $pdo, string $userId, array $payload): array
{
    $id = !empty($payload['id']) ? (string) $payload['id'] : 'app_' . base_convert((string) time(), 10, 36);
    $stmt = $pdo->prepare(
        'INSERT INTO job_applications (id, user_id, cv_id, company, role, location, salary, status, applied_at, job_url, notes)
         VALUES (:id, :uid, :cv_id, :company, :role, :location, :salary, :status, :applied_at, :job_url, :notes)
         RETURNING *'
    );
    $stmt->execute([
        ':id' => $id,
        ':uid' => $userId,
        ':cv_id' => (string) $payload['cvId'],
        ':company' => (string) $payload['company'],
        ':role' => (string) $payload['role'],
        ':location' => isset($payload['location']) && $payload['location'] !== '' ? (string) $payload['location'] : null,
        ':salary' => isset($payload['salary']) && $payload['salary'] !== '' ? (string) $payload['salary'] : null,
        ':status' => (string) ($payload['status'] ?? 'todo'),
        ':applied_at' => (string) ($payload['appliedAt'] ?? date('Y-m-d')),
        ':job_url' => isset($payload['jobUrl']) && $payload['jobUrl'] !== '' ? (string) $payload['jobUrl'] : null,
        ':notes' => isset($payload['notes']) && $payload['notes'] !== '' ? (string) $payload['notes'] : null,
    ]);
    return mapRowToApplication($stmt->fetch());
}

function updateJobApplicationStatusDb(PDO $pdo, string $userId, string $appId, string $status): ?array
{
    $stmt = $pdo->prepare(
        'UPDATE job_applications SET status = :status WHERE id = :id AND user_id = :uid RETURNING *'
    );
    $stmt->execute([':status' => $status, ':id' => $appId, ':uid' => $userId]);
    $row = $stmt->fetch();
    return $row ? mapRowToApplication($row) : null;
}

function deleteJobApplicationDb(PDO $pdo, string $userId, string $appId): bool
{
    $stmt = $pdo->prepare('DELETE FROM job_applications WHERE id = :id AND user_id = :uid RETURNING id');
    $stmt->execute([':id' => $appId, ':uid' => $userId]);
    return (bool) $stmt->fetch();
}

function updateUserFavoritesDb(PDO $pdo, string $userId, array $favoriteIds): void
{
    $stmt = $pdo->prepare(
        'UPDATE users SET favorite_template_ids = :favs::jsonb, updated_at = now() WHERE id = :uid'
    );
    $stmt->execute([
        ':favs' => json_encode(array_values($favoriteIds), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '[]',
        ':uid' => $userId,
    ]);
}

function saveAtsAnalysisDb(PDO $pdo, string $userId, string $cvId, int $atsScore, string $jobExcerpt, array $result): string
{
    $stmt = $pdo->prepare(
        'INSERT INTO ats_analyses (user_id, cv_id, ats_score, job_excerpt, result)
         VALUES (:uid, :cv_id, :score, :excerpt, :result::jsonb)
         RETURNING id'
    );
    $stmt->execute([
        ':uid' => $userId,
        ':cv_id' => $cvId,
        ':score' => $atsScore,
        ':excerpt' => mb_substr($jobExcerpt, 0, 500, 'UTF-8'),
        ':result' => json_encode($result, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}',
    ]);
    $row = $stmt->fetch();
    return (string) $row['id'];
}

function upsertCoverLetterDb(PDO $pdo, string $userId, array $letter): array
{
    $stmtCheck = $pdo->prepare('SELECT user_id FROM cover_letters WHERE id = :id LIMIT 1');
    $stmtCheck->execute([':id' => (string) $letter['id']]);
    $existing = $stmtCheck->fetch();
    if ($existing && (string) $existing['user_id'] !== $userId) {
        throw new ConflictException('Accès non autorisé à cette lettre de motivation.');
    }

    $encode = static fn(mixed $v): string =>
        json_encode(is_array($v) ? $v : [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';

    $stmt = $pdo->prepare(
        'INSERT INTO cover_letters (
            id, user_id, doc_title, linked_cv_id, template_id, accent_override,
            layout_style, tone, sender, recipient, meta, content, updated_at
        ) VALUES (
            :id, :user_id, :doc_title, :linked_cv_id, :template_id, :accent_override,
            :layout_style, :tone, :sender::jsonb, :recipient::jsonb, :meta::jsonb, :content::jsonb, now()
        )
        ON CONFLICT (id) DO UPDATE SET
            doc_title = EXCLUDED.doc_title,
            linked_cv_id = EXCLUDED.linked_cv_id,
            template_id = EXCLUDED.template_id,
            accent_override = EXCLUDED.accent_override,
            layout_style = EXCLUDED.layout_style,
            tone = EXCLUDED.tone,
            sender = EXCLUDED.sender,
            recipient = EXCLUDED.recipient,
            meta = EXCLUDED.meta,
            content = EXCLUDED.content,
            updated_at = now()
        RETURNING *'
    );

    $stmt->execute([
        ':id' => (string) $letter['id'],
        ':user_id' => $userId,
        ':doc_title' => (string) ($letter['docTitle'] ?? 'Lettre de motivation'),
        ':linked_cv_id' => (string) ($letter['linkedCvId'] ?? ''),
        ':template_id' => (string) ($letter['templateId'] ?? 'mathew-gold'),
        ':accent_override' => isset($letter['accentOverride']) && $letter['accentOverride'] !== '' ? (string) $letter['accentOverride'] : null,
        ':layout_style' => (string) ($letter['layoutStyle'] ?? 'mathew-gold'),
        ':tone' => (string) ($letter['tone'] ?? 'moderne'),
        ':sender' => $encode($letter['sender'] ?? []),
        ':recipient' => $encode($letter['recipient'] ?? []),
        ':meta' => $encode($letter['meta'] ?? []),
        ':content' => $encode($letter['content'] ?? []),
    ]);

    return mapRowToCoverLetter($stmt->fetch());
}

function deleteCoverLetterDb(PDO $pdo, string $userId, string $letterId): bool
{
    $stmt = $pdo->prepare('DELETE FROM cover_letters WHERE id = :id AND user_id = :uid RETURNING id');
    $stmt->execute([':id' => $letterId, ':uid' => $userId]);
    return (bool) $stmt->fetch();
}

function mapRowToFedapayPayment(array $row): array
{
    return [
        'id' => (string) $row['id'],
        'fedapayTxId' => (string) $row['fedapay_tx_id'],
        'packId' => (string) $row['pack_id'],
        'credits' => (int) $row['credits'],
        'amountXof' => (int) $row['amount_xof'],
        'currency' => (string) ($row['currency'] ?? 'XOF'),
        'status' => (string) ($row['status'] ?? 'pending'),
        'paymentMode' => isset($row['payment_mode']) && $row['payment_mode'] !== null ? (string) $row['payment_mode'] : null,
        'creditedTxId' => isset($row['credited_tx_id']) && $row['credited_tx_id'] !== null ? (string) $row['credited_tx_id'] : null,
        'failureReason' => isset($row['failure_reason']) && $row['failure_reason'] !== null ? (string) $row['failure_reason'] : null,
        'paidAt' => !empty($row['paid_at']) ? toIsoString((string) $row['paid_at']) : null,
        'createdAt' => toIsoString($row['created_at'] ?? null),
        'updatedAt' => toIsoString($row['updated_at'] ?? null),
    ];
}

function upsertFedapayPaymentDb(PDO $pdo, array $input): array
{
    $metaJson = json_encode(is_array($input['rawMetadata'] ?? null) ? $input['rawMetadata'] : [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
    $stmt = $pdo->prepare(
        'INSERT INTO fedapay_payments (
            user_id, fedapay_tx_id, pack_id, credits, amount_xof, currency,
            status, payment_mode, checkout_url, credited_tx_id, failure_reason,
            raw_metadata, paid_at, updated_at
        ) VALUES (
            :user_id, :tx_id, :pack_id, :credits, :amount_xof, :currency,
            :status, :payment_mode, :checkout_url, :credited_tx_id, :failure_reason,
            CAST(:raw_metadata AS jsonb), :paid_at, now()
        )
        ON CONFLICT (fedapay_tx_id) DO UPDATE SET
            status = EXCLUDED.status,
            payment_mode = COALESCE(EXCLUDED.payment_mode, fedapay_payments.payment_mode),
            checkout_url = COALESCE(EXCLUDED.checkout_url, fedapay_payments.checkout_url),
            credited_tx_id = COALESCE(EXCLUDED.credited_tx_id, fedapay_payments.credited_tx_id),
            failure_reason = COALESCE(EXCLUDED.failure_reason, fedapay_payments.failure_reason),
            paid_at = COALESCE(EXCLUDED.paid_at, fedapay_payments.paid_at),
            updated_at = now()
        RETURNING *'
    );
    $stmt->execute([
        ':user_id' => (string) $input['userId'],
        ':tx_id' => (string) $input['fedapayTxId'],
        ':pack_id' => (string) $input['packId'],
        ':credits' => (int) $input['credits'],
        ':amount_xof' => (int) $input['amountXof'],
        ':currency' => (string) ($input['currency'] ?? 'XOF'),
        ':status' => (string) ($input['status'] ?? 'pending'),
        ':payment_mode' => $input['paymentMode'] ?? null,
        ':checkout_url' => $input['checkoutUrl'] ?? null,
        ':credited_tx_id' => $input['creditedTxId'] ?? null,
        ':failure_reason' => $input['failureReason'] ?? null,
        ':raw_metadata' => $metaJson,
        ':paid_at' => $input['paidAt'] ?? null,
    ]);
    return mapRowToFedapayPayment($stmt->fetch());
}

function listFedapayPaymentsDb(PDO $pdo, string $userId): array
{
    $stmt = $pdo->prepare('SELECT * FROM fedapay_payments WHERE CAST(user_id AS TEXT) = :uid ORDER BY created_at DESC LIMIT 100');
    $stmt->execute([':uid' => $userId]);
    return array_map('mapRowToFedapayPayment', $stmt->fetchAll());
}

function logAiUsageDb(PDO $pdo, string $userId, string $actionType, string $studio, int $creditsSpent, string $label, ?string $cvId = null): void
{
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO ai_usage_logs (user_id, action_type, studio, credits_spent, label, cv_id)
             VALUES (:uid, :action_type, :studio, :credits_spent, :label, :cv_id)'
        );
        $stmt->execute([
            ':uid' => $userId,
            ':action_type' => mb_substr($actionType, 0, 80, 'UTF-8'),
            ':studio' => mb_substr($studio, 0, 60, 'UTF-8'),
            ':credits_spent' => max(0, $creditsSpent),
            ':label' => mb_substr($label, 0, 240, 'UTF-8'),
            ':cv_id' => $cvId,
        ]);
    } catch (Throwable $e) {
        error_log('AI usage log error: ' . $e->getMessage());
    }
}

