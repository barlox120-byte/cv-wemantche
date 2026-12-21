<?php
declare(strict_types=1);

const MCP_SUPPORTED_PROTOCOLS = ['2025-03-26', '2024-11-05'];
const MCP_DEFAULT_PROTOCOL = '2025-03-26';

const MCP_VALID_THEMES = [
    'agency-yellow',
    'designer-amber',
    'dev-minimal',
    'uiux-sunny',
    'classic-a4',
];
const MCP_VALID_PALETTES = ['solaire', 'ambre', 'cobalt', 'emeraude', 'carmin', 'monochrome'];
const MCP_VALID_COLOR_MODES = ['auto', 'light', 'dark'];
const MCP_VALID_FONTS = ['modern-sans', 'editorial-serif', 'tech-mono', 'bold-display'];
const MCP_VALID_RADII = ['sharp', 'soft', 'rounded'];
const MCP_VALID_DENSITIES = ['compact', 'normal', 'airy'];
const MCP_VALID_PROJECT_LAYOUTS = ['grid', 'bento', 'list'];
const MCP_VALID_SECTION_LAYOUTS = ['default', 'cards', 'split', 'list', 'bento'];
const MCP_SECTION_DEFAULTS = [
    'about' => ['title' => 'À propos', 'subtitle' => 'Mon approche et mes domaines de prédilection'],
    'stats' => ['title' => 'Repères clés', 'subtitle' => 'Quelques résultats mesurables au fil des missions'],
    'services' => ['title' => 'Services', 'subtitle' => 'Ce que je peux construire ou structurer avec vous'],
    'projects' => ['title' => 'Projets sélectionnés', 'subtitle' => 'Une sélection de réalisations concrètes'],
    'experience' => ['title' => 'Parcours professionnel', 'subtitle' => 'Postes occupés et responsabilités récentes'],
    'skills' => ['title' => 'Compétences', 'subtitle' => 'Outils, méthodes et savoir-faire'],
    'education' => ['title' => 'Formations', 'subtitle' => 'Diplômes et apprentissages structurants'],
    'team' => ['title' => 'Collaborateurs & Références', 'subtitle' => 'Les profils qui accompagnent ou recommandent ce travail'],
    'testimonials' => ['title' => 'Témoignages', 'subtitle' => 'Retours d’expérience issus de collaborations réelles'],
    'faq' => ['title' => 'Questions fréquentes', 'subtitle' => 'Réponses rapides avant de démarrer un échange'],
    'awards' => ['title' => 'Distinctions', 'subtitle' => 'Certifications, prix et étapes marquantes'],
    'pricing' => ['title' => 'Modalités d’intervention', 'subtitle' => 'Formats de collaboration adaptables selon votre besoin'],
    'custom' => ['title' => 'Nouvelle section', 'subtitle' => 'Contenu entièrement personnalisable'],
];

class McpPhpToolError extends RuntimeException
{
    public int $rpcCode;
    public function __construct(string $message, int $rpcCode = -32602)
    {
        parent::__construct($message);
        $this->rpcCode = $rpcCode;
    }
}

function getMcpToolDefinitionsPhp(): array
{
    $sectionTypes = array_keys(MCP_SECTION_DEFAULTS);
    return [
        [
            'name' => 'list_portfolios',
            'description' => 'Liste tous les portfolios en ligne de l’utilisateur connecté avec leur thème, slug, visibilité, nombre de sections et date de mise à jour.',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => ['type' => 'object', 'properties' => new stdClass(), 'additionalProperties' => false],
        ],
        [
            'name' => 'get_portfolio',
            'description' => 'Lit la structure complète d’un portfolio (thème, style, héros, sections, visibilité) à partir de son id ou de son slug.',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string', 'description' => 'Identifiant UUID, cvId ou slug personnalisé du portfolio.'],
                ],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_portfolio_theme',
            'description' => 'Modifie le modèle, la palette, la couleur d’accent hexadécimale, le mode clair/sombre, les polices, les arrondis, la densité ou la disposition des projets d’un portfolio.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'themeId' => ['type' => 'string', 'enum' => MCP_VALID_THEMES],
                    'paletteId' => ['type' => 'string', 'enum' => MCP_VALID_PALETTES],
                    'accentColor' => ['type' => 'string', 'description' => 'Couleur hexadécimale (ex: #F5C400) ou vide pour réinitialiser.'],
                    'colorMode' => ['type' => 'string', 'enum' => MCP_VALID_COLOR_MODES],
                    'fontPairing' => ['type' => 'string', 'enum' => MCP_VALID_FONTS],
                    'radius' => ['type' => 'string', 'enum' => MCP_VALID_RADII],
                    'density' => ['type' => 'string', 'enum' => MCP_VALID_DENSITIES],
                    'gridColumns' => ['type' => 'number', 'enum' => [2, 3]],
                    'projectLayout' => ['type' => 'string', 'enum' => MCP_VALID_PROJECT_LAYOUTS],
                ],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_portfolio_hero',
            'description' => 'Met à jour les textes principaux de l’en-tête (Héro) : titre, sous-titre, badge, disponibilité, boutons d’action, citation et liens sociaux.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'headline' => ['type' => 'string', 'maxLength' => 180],
                    'subheadline' => ['type' => 'string', 'maxLength' => 600],
                    'badgeLabel' => ['type' => 'string', 'maxLength' => 120],
                    'availabilityText' => ['type' => 'string', 'maxLength' => 100],
                    'ctaPrimaryLabel' => ['type' => 'string', 'maxLength' => 60],
                    'ctaSecondaryLabel' => ['type' => 'string', 'maxLength' => 60],
                    'quoteText' => ['type' => 'string', 'maxLength' => 320],
                    'signatureName' => ['type' => 'string', 'maxLength' => 120],
                    'socialLinks' => [
                        'type' => 'object',
                        'properties' => [
                            'linkedin' => ['type' => 'string'],
                            'github' => ['type' => 'string'],
                            'twitter' => ['type' => 'string'],
                            'instagram' => ['type' => 'string'],
                            'website' => ['type' => 'string'],
                            'behance' => ['type' => 'string'],
                        ],
                        'additionalProperties' => false,
                    ],
                ],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'add_portfolio_section',
            'description' => 'Ajoute une nouvelle section structurée au portfolio (services, faq, awards, pricing, testimonials, custom, etc.).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'type' => ['type' => 'string', 'enum' => $sectionTypes],
                    'title' => ['type' => 'string', 'maxLength' => 120],
                    'subtitle' => ['type' => 'string', 'maxLength' => 260],
                    'layout' => ['type' => 'string', 'enum' => MCP_VALID_SECTION_LAYOUTS],
                    'enabled' => ['type' => 'boolean'],
                    'data' => ['type' => 'object'],
                ],
                'required' => ['portfolioId', 'type'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_portfolio_section',
            'description' => 'Modifie le titre, sous-titre, disposition, visibilité ou données structurées d’une section existante.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'title' => ['type' => 'string', 'maxLength' => 120],
                    'subtitle' => ['type' => 'string', 'maxLength' => 260],
                    'layout' => ['type' => 'string', 'enum' => MCP_VALID_SECTION_LAYOUTS],
                    'enabled' => ['type' => 'boolean'],
                    'data' => ['type' => 'object'],
                ],
                'required' => ['portfolioId', 'sectionId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'reorder_portfolio_sections',
            'description' => 'Réorganise les sections d’un portfolio soit en déplaçant une section (up/down), soit en fournissant la liste complète ordonnée des sectionIds.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'direction' => ['type' => 'string', 'enum' => ['up', 'down']],
                    'orderedSectionIds' => ['type' => 'array', 'items' => ['type' => 'string']],
                ],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'toggle_portfolio_section',
            'description' => 'Affiche ou masque une section du portfolio.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'enabled' => ['type' => 'boolean'],
                ],
                'required' => ['portfolioId', 'sectionId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'duplicate_portfolio_section',
            'description' => 'Duplique une section existante juste en dessous de l’originale.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                ],
                'required' => ['portfolioId', 'sectionId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'delete_portfolio_section',
            'description' => 'Supprime une section du portfolio. Requiert obligatoirement confirmDelete: true.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'confirmDelete' => ['type' => 'boolean'],
                ],
                'required' => ['portfolioId', 'sectionId', 'confirmDelete'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_portfolio_visibility',
            'description' => 'Met à jour le lien personnalisé (slug), la visibilité publique, l’affichage des coordonnées ou l’autorisation de téléchargement PDF.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'slug' => ['type' => 'string', 'minLength' => 3, 'maxLength' => 60],
                    'title' => ['type' => 'string', 'maxLength' => 140],
                    'isPublic' => ['type' => 'boolean'],
                    'showContact' => ['type' => 'boolean'],
                    'allowPdfDownload' => ['type' => 'boolean'],
                ],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'list_portfolio_revisions',
            'description' => 'Affiche l’historique récent des modifications effectuées sur le portfolio (permet de revenir en arrière).',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'limit' => ['type' => 'number', 'minimum' => 1, 'maximum' => 50],
                ],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'rollback_portfolio_revision',
            'description' => 'Restaure le portfolio à l’état exact enregistré avant une révision donnée (annulation en 1 étape).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'revisionId' => ['type' => 'string'],
                ],
                'required' => ['revisionId'],
                'additionalProperties' => false,
            ],
        ],
    ];
}

function generateUuidV4Php(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
}

function getSqlStatePhp(Throwable $e): string
{
    if ($e instanceof PDOException) {
        $code = (string) ($e->getCode() ?? '');
        if ($code !== '') {
            return $code;
        }
        $info = $e->errorInfo ?? null;
        if (is_array($info) && isset($info[0]) && is_string($info[0])) {
            return $info[0];
        }
    }
    return '';
}

function isMissingMcpSchemaPhp(Throwable $e): bool
{
    $state = getSqlStatePhp($e);
    return $state === '42P01' || $state === '42703';
}

function formatMcpDbErrorPhp(Throwable $e, string $fallback): string
{
    $state = getSqlStatePhp($e);
    if ($state === '42P01') {
        return 'Les tables ChatGPT (mcp_api_tokens / portfolio_revisions) ne sont pas encore créées dans PostgreSQL. Exécutez database/migrations/mcp_tokens_and_revisions.sql.';
    }
    if ($state === '42703') {
        return 'La structure des tables ChatGPT est obsolète dans PostgreSQL (colonne manquante). Exécutez database/migrations/mcp_tokens_and_revisions.sql.';
    }
    if ($state === '42501') {
        return 'Droits PostgreSQL insuffisants pour créer ou lire les tables ChatGPT (code SQL 42501). Exécutez database/migrations/mcp_tokens_and_revisions.sql avec un compte administrateur.';
    }
    if ($state === '42883') {
        return 'Fonction PostgreSQL manquante (ex. gen_random_uuid, code SQL 42883). Exécutez database/migrations/mcp_tokens_and_revisions.sql.';
    }
    return $state !== '' ? "{$fallback} (code SQL {$state})." : $fallback;
}

function sendMcpDbErrorPhp(Throwable $e, string $fallback): never
{
    $state = getSqlStatePhp($e);
    $status = in_array($state, ['42P01', '42501', '42883'], true) ? 503 : 500;
    sendJson($status, ['error' => formatMcpDbErrorPhp($e, $fallback)]);
}

function mcpTableExistsPhp(PDO $pdo, string $tableName): bool
{
    try {
        $stmt = $pdo->prepare('SELECT to_regclass(CAST(:name AS TEXT))');
        $stmt->execute([':name' => $tableName]);
        $val = $stmt->fetchColumn();
        return is_string($val) && $val !== '';
    } catch (Throwable) {
        return false;
    }
}

function execMcpCreateWithFallbackPhp(PDO $pdo, callable $sqlBuilder): void
{
    $attempts = [
        [true, true],
        [false, true],
        [false, false],
    ];
    $lastError = null;
    foreach ($attempts as [$useDefaultUuid, $useFks]) {
        try {
            $pdo->exec((string) $sqlBuilder($useDefaultUuid, $useFks));
            return;
        } catch (Throwable $e) {
            $lastError = $e;
            $state = getSqlStatePhp($e);
            if (in_array($state, ['42883', '42804', '42830', '42P01'], true)) {
                continue;
            }
            throw $e;
        }
    }
    if ($lastError !== null) {
        throw $lastError;
    }
}

function ensureMcpTables(PDO $pdo): void
{
    static $done = false;
    if ($done) {
        return;
    }

    $hasOnlineCvs = mcpTableExistsPhp($pdo, 'online_cvs');
    $hasTokens = mcpTableExistsPhp($pdo, 'mcp_api_tokens');
    $hasRevisions = mcpTableExistsPhp($pdo, 'portfolio_revisions');

    if ($hasOnlineCvs && $hasTokens && $hasRevisions) {
        $done = true;
        return;
    }

    if (!$hasOnlineCvs) {
        ensureOnlineCvTables($pdo);
        $hasOnlineCvs = mcpTableExistsPhp($pdo, 'online_cvs');
    }

    $hasUsers = mcpTableExistsPhp($pdo, 'users');
    $userIdType = detectOnlineCvColumnType($pdo, 'users', 'id', 'UUID');
    $onlineCvIdType = detectOnlineCvColumnType($pdo, 'online_cvs', 'id', 'UUID');

    if (!$hasTokens) {
        execMcpCreateWithFallbackPhp(
            $pdo,
            static function (bool $useDefaultUuid, bool $useFks) use ($userIdType, $hasUsers): string {
                $idDef = $useDefaultUuid ? 'UUID PRIMARY KEY DEFAULT gen_random_uuid()' : 'UUID PRIMARY KEY';
                $userFk = ($useFks && $hasUsers) ? 'REFERENCES users(id) ON DELETE CASCADE' : '';
                return "
                    CREATE TABLE IF NOT EXISTS mcp_api_tokens (
                        id {$idDef},
                        user_id {$userIdType} NOT NULL {$userFk},
                        name TEXT NOT NULL,
                        token_prefix TEXT NOT NULL,
                        token_hash TEXT NOT NULL,
                        scopes JSONB NOT NULL DEFAULT '[\"portfolio:read\",\"portfolio:write\"]'::jsonb,
                        last_used_at TIMESTAMPTZ,
                        expires_at TIMESTAMPTZ,
                        revoked_at TIMESTAMPTZ,
                        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                    )
                ";
            }
        );
        $hasTokens = mcpTableExistsPhp($pdo, 'mcp_api_tokens');
    }

    $tokenIdType = detectOnlineCvColumnType($pdo, 'mcp_api_tokens', 'id', 'UUID');

    if (!$hasRevisions) {
        execMcpCreateWithFallbackPhp(
            $pdo,
            static function (bool $useDefaultUuid, bool $useFks) use ($onlineCvIdType, $userIdType, $tokenIdType, $hasOnlineCvs, $hasUsers, $hasTokens): string {
                $idDef = $useDefaultUuid ? 'UUID PRIMARY KEY DEFAULT gen_random_uuid()' : 'UUID PRIMARY KEY';
                $onlineCvFk = ($useFks && $hasOnlineCvs) ? 'REFERENCES online_cvs(id) ON DELETE CASCADE' : '';
                $userFk = ($useFks && $hasUsers) ? 'REFERENCES users(id) ON DELETE CASCADE' : '';
                $tokenFk = ($useFks && $hasTokens) ? 'REFERENCES mcp_api_tokens(id) ON DELETE SET NULL' : '';
                return "
                    CREATE TABLE IF NOT EXISTS portfolio_revisions (
                        id {$idDef},
                        online_cv_id {$onlineCvIdType} NOT NULL {$onlineCvFk},
                        user_id {$userIdType} NOT NULL {$userFk},
                        token_id {$tokenIdType} {$tokenFk},
                        action TEXT NOT NULL,
                        summary TEXT NOT NULL,
                        previous_snapshot JSONB NOT NULL,
                        previous_meta JSONB NOT NULL,
                        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                    )
                ";
            }
        );
    }

    $indexes = [
        'CREATE UNIQUE INDEX IF NOT EXISTS mcp_api_tokens_hash_unique_idx ON mcp_api_tokens (token_hash)',
        'CREATE INDEX IF NOT EXISTS mcp_api_tokens_user_created_idx ON mcp_api_tokens (user_id, created_at DESC)',
        'CREATE INDEX IF NOT EXISTS portfolio_revisions_user_created_idx ON portfolio_revisions (user_id, created_at DESC)',
        'CREATE INDEX IF NOT EXISTS portfolio_revisions_online_cv_created_idx ON portfolio_revisions (online_cv_id, created_at DESC)',
    ];
    foreach ($indexes as $sql) {
        try {
            $pdo->exec($sql);
        } catch (Throwable $e) {
            error_log('ensureMcpTables index warning: ' . $e->getMessage());
        }
    }

    $done = true;
}

function runWithMcpSchemaRetryPhp(PDO $pdo, callable $operation): mixed
{
    try {
        return $operation();
    } catch (Throwable $e) {
        if (!isMissingMcpSchemaPhp($e)) {
            throw $e;
        }
        ensureMcpTables($pdo);
        return $operation();
    }
}

function resolvePublicMcpEndpointPhp(): string
{
    $explicit = rtrim(cfg('MCP_PUBLIC_BASE_URL'), '/');
    if ($explicit !== '' && preg_match('#^https?://#i', $explicit)) {
        return $explicit . '/mcp';
    }
    $appUrl = rtrim(cfg('APP_URL'), '/');
    if ($appUrl !== '' && preg_match('#^https?://#i', $appUrl) && stripos($appUrl, 'MY_APP_URL') === false) {
        return $appUrl . '/mcp';
    }

    $forwardedProto = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''))[0]);
    $isHttps = $forwardedProto === 'https'
        || (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off')
        || ((int) ($_SERVER['SERVER_PORT'] ?? 0) === 443);
    $scheme = $isHttps ? 'https' : 'http';
    $rawHost = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'cv.wemantche.com'))[0]);
    $host = preg_match('/^[a-zA-Z0-9.-]+(:\d{1,5})?$/', $rawHost) === 1 ? $rawHost : 'cv.wemantche.com';
    return $scheme . '://' . $host . '/mcp';
}

function extractMcpTokenPhp(): string
{
    $bearer = getBearerToken();
    if ($bearer !== '') {
        return $bearer;
    }
    $header = $_SERVER['HTTP_X_MCP_API_KEY'] ?? '';
    if (is_string($header) && trim($header) !== '') {
        return trim($header);
    }
    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $name => $val) {
            if (strtolower((string) $name) === 'x-mcp-api-key' && trim((string) $val) !== '') {
                return trim((string) $val);
            }
        }
    }
    return '';
}

function hashMcpTokenPhp(string $rawToken): string
{
    return hash('sha256', $rawToken);
}

function mapMcpTokenRowPhp(array $row): array
{
    $scopes = decodeJsonColumn($row['scopes'] ?? null, ['portfolio:read']);
    return [
        'id' => (string) ($row['id'] ?? ''),
        'name' => (string) ($row['name'] ?? 'ChatGPT MCP'),
        'tokenPrefix' => (string) ($row['token_prefix'] ?? ''),
        'scopes' => array_values(array_filter($scopes, static fn(mixed $s): bool => $s === 'portfolio:read' || $s === 'portfolio:write')),
        'lastUsedAt' => !empty($row['last_used_at']) ? toIsoString((string) $row['last_used_at']) : null,
        'expiresAt' => !empty($row['expires_at']) ? toIsoString((string) $row['expires_at']) : null,
        'revokedAt' => !empty($row['revoked_at']) ? toIsoString((string) $row['revoked_at']) : null,
        'createdAt' => toIsoString(isset($row['created_at']) ? (string) $row['created_at'] : null),
    ];
}

function isValidUuidPhp(string $value): bool
{
    return preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $value) === 1;
}

function normalizeHexColorPhp(?string $raw): ?string
{
    if ($raw === null) {
        return null;
    }
    $trimmed = trim($raw);
    if (preg_match('/^#[0-9a-fA-F]{6}$/', $trimmed) === 1) {
        return strtoupper($trimmed);
    }
    if (preg_match('/^#[0-9a-fA-F]{3}$/', $trimmed) === 1) {
        return strtoupper('#' . $trimmed[1] . $trimmed[1] . $trimmed[2] . $trimmed[2] . $trimmed[3] . $trimmed[3]);
    }
    return null;
}

function sanitizeSafeHttpUrlPhp(mixed $raw): ?string
{
    if (!is_string($raw)) {
        return null;
    }
    $trimmed = trim($raw);
    if ($trimmed === '') {
        return '';
    }
    if (strlen($trimmed) > 500) {
        throw new McpPhpToolError('URL trop longue (500 caractères maximum).');
    }
    $withProto = preg_match('#^https?://#i', $trimmed) === 1 ? $trimmed : ('https://' . $trimmed);
    $parts = parse_url($withProto);
    if ($parts === false || empty($parts['scheme']) || empty($parts['host'])) {
        throw new McpPhpToolError('URL invalide : ' . $trimmed);
    }
    $scheme = strtolower((string) $parts['scheme']);
    if ($scheme !== 'http' && $scheme !== 'https') {
        throw new McpPhpToolError('Seules les URL http:// ou https:// sont autorisées.');
    }
    return $withProto;
}

function sanitizeSectionDataPhp(mixed $value, int $depth = 0): mixed
{
    if ($depth > 6) {
        return null;
    }
    if (is_string($value)) {
        return mb_substr($value, 0, 4000, 'UTF-8');
    }
    if (is_int($value) || is_float($value) || is_bool($value) || $value === null) {
        return $value;
    }
    if (is_array($value)) {
        $isList = array_is_list($value);
        if ($isList) {
            $out = [];
            foreach (array_slice($value, 0, 40) as $item) {
                $out[] = sanitizeSectionDataPhp($item, $depth + 1);
            }
            return $out;
        }
        $out = [];
        foreach ($value as $k => $v) {
            $key = (string) $k;
            if (in_array($key, ['__proto__', 'constructor', 'prototype'], true)) {
                continue;
            }
            if (in_array($key, ['url', 'ctaUrl', 'linkUrl', 'href'], true) && is_string($v)) {
                $trimmed = trim($v);
                if ($trimmed === '') {
                    $out[$key] = '';
                } elseif (str_starts_with($trimmed, '/uploads/') || str_starts_with($trimmed, '/assets/')) {
                    $out[$key] = substr($trimmed, 0, 300);
                } else {
                    $out[$key] = sanitizeSafeHttpUrlPhp($trimmed) ?? '';
                }
            } else {
                $out[$key] = sanitizeSectionDataPhp($v, $depth + 1);
            }
        }
        return $out;
    }
    return null;
}

function clampStringPhp(mixed $raw, int $maxLen): ?string
{
    if (!is_string($raw)) {
        return null;
    }
    return mb_substr(trim($raw), 0, $maxLen, 'UTF-8');
}

function makeMcpSectionIdPhp(string $type): string
{
    return 'sec-' . $type . '-' . base_convert((string) time(), 10, 36) . '-' . bin2hex(random_bytes(2));
}

function getDefaultStyleForThemePhp(string $themeId): array
{
    return match ($themeId) {
        'designer-amber' => [
            'paletteId' => 'ambre',
            'colorMode' => 'light',
            'fontPairing' => 'editorial-serif',
            'radius' => 'soft',
            'density' => 'normal',
            'gridColumns' => 3,
            'projectLayout' => 'grid',
        ],
        'dev-minimal' => [
            'paletteId' => 'monochrome',
            'colorMode' => 'light',
            'fontPairing' => 'tech-mono',
            'radius' => 'sharp',
            'density' => 'normal',
            'gridColumns' => 3,
            'projectLayout' => 'grid',
        ],
        'uiux-sunny' => [
            'paletteId' => 'cobalt',
            'colorMode' => 'light',
            'fontPairing' => 'modern-sans',
            'radius' => 'rounded',
            'density' => 'normal',
            'gridColumns' => 3,
            'projectLayout' => 'bento',
        ],
        default => [
            'paletteId' => 'solaire',
            'colorMode' => 'dark',
            'fontPairing' => 'modern-sans',
            'radius' => 'rounded',
            'density' => 'normal',
            'gridColumns' => 3,
            'projectLayout' => 'grid',
        ],
    };
}

function reindexSectionsPhp(array $sections): array
{
    $out = [];
    foreach (array_values($sections) as $idx => $sec) {
        if (!is_array($sec)) {
            continue;
        }
        $sec['order'] = $idx;
        $out[] = $sec;
    }
    return $out;
}

function getPortfolioContextPhp(array $row): array
{
    $snapshot = decodeJsonColumn($row['snapshot'] ?? null, []);
    $portfolio = is_array($snapshot['portfolioData'] ?? null) ? $snapshot['portfolioData'] : [];
    $rawTheme = (string) ($portfolio['themeId'] ?? $snapshot['portfolioTheme'] ?? 'agency-yellow');
    $themeId = in_array($rawTheme, MCP_VALID_THEMES, true) ? $rawTheme : 'agency-yellow';

    $portfolio['themeId'] = $themeId;
    if (!is_array($portfolio['style'] ?? null)) {
        $portfolio['style'] = getDefaultStyleForThemePhp($themeId);
    }
    if (!is_array($portfolio['socialLinks'] ?? null)) {
        $portfolio['socialLinks'] = [];
    }
    $sections = is_array($portfolio['sections'] ?? null) ? reindexSectionsPhp($portfolio['sections']) : [];
    $portfolio['sections'] = $sections;

    return [
        'snapshot' => $snapshot,
        'themeId' => $themeId,
        'portfolio' => $portfolio,
        'sections' => $sections,
    ];
}

function formatPortfolioSummaryPhp(array $row): array
{
    $ctx = getPortfolioContextPhp($row);
    $sections = $ctx['sections'];
    $enabledCount = 0;
    foreach ($sections as $s) {
        if (!empty($s['enabled'])) {
            $enabledCount++;
        }
    }
    return [
        'id' => (string) ($row['id'] ?? ''),
        'cvId' => (string) ($row['cv_id'] ?? ''),
        'slug' => (string) ($row['slug'] ?? ''),
        'title' => (string) ($row['title'] ?? 'Portfolio'),
        'isPublic' => (bool) ($row['is_public'] ?? true),
        'showContact' => (bool) ($row['show_contact'] ?? true),
        'allowPdfDownload' => (bool) ($row['allow_pdf_download'] ?? true),
        'viewsCount' => (int) ($row['views_count'] ?? 0),
        'themeId' => $ctx['themeId'],
        'paletteId' => (string) ($ctx['portfolio']['style']['paletteId'] ?? 'solaire'),
        'colorMode' => (string) ($ctx['portfolio']['style']['colorMode'] ?? 'dark'),
        'sectionsCount' => count($sections),
        'enabledSectionsCount' => $enabledCount,
        'updatedAt' => toIsoString(isset($row['updated_at']) ? (string) $row['updated_at'] : null),
    ];
}

function formatPortfolioDetailPhp(array $row): array
{
    $ctx = getPortfolioContextPhp($row);
    $p = $ctx['portfolio'];
    $summary = formatPortfolioSummaryPhp($row);
    $summary['style'] = $p['style'];
    $summary['hero'] = [
        'headline' => (string) ($p['headline'] ?? ''),
        'subheadline' => (string) ($p['subheadline'] ?? ''),
        'badgeLabel' => (string) ($p['badgeLabel'] ?? ''),
        'availabilityText' => (string) ($p['availabilityText'] ?? ''),
        'ctaPrimaryLabel' => (string) ($p['ctaPrimaryLabel'] ?? ''),
        'ctaSecondaryLabel' => (string) ($p['ctaSecondaryLabel'] ?? ''),
        'quoteText' => (string) ($p['quoteText'] ?? ''),
        'signatureName' => (string) ($p['signatureName'] ?? ''),
        'socialLinks' => empty($p['socialLinks']) ? new stdClass() : $p['socialLinks'],
    ];
    $summary['sections'] = $ctx['sections'];
    return $summary;
}

function findUserOnlineCvPhp(PDO $pdo, string $userId, string $identifier): ?array
{
    $clean = trim($identifier);
    if ($clean === '') {
        return null;
    }
    $stmt = $pdo->prepare(
        'SELECT * FROM online_cvs
         WHERE CAST(user_id AS TEXT) = :uid
           AND (CAST(id AS TEXT) = :id OR slug = :slug OR CAST(cv_id AS TEXT) = :cvid)
         LIMIT 1'
    );
    $stmt->execute([
        ':uid' => $userId,
        ':id' => $clean,
        ':slug' => $clean,
        ':cvid' => $clean,
    ]);
    $row = $stmt->fetch();
    return is_array($row) ? $row : null;
}

function applyPortfolioMutationPhp(
    PDO $pdo,
    string $userId,
    string $onlineCvId,
    ?string $tokenId,
    string $action,
    string $summary,
    array $nextSnapshot,
    array $nextMeta = []
): array {
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'SELECT * FROM online_cvs WHERE CAST(id AS TEXT) = :id AND CAST(user_id AS TEXT) = :uid LIMIT 1 FOR UPDATE'
        );
        $stmt->execute([':id' => $onlineCvId, ':uid' => $userId]);
        $existing = $stmt->fetch();
        if (!is_array($existing)) {
            throw new ConflictException('Portfolio introuvable ou non autorisé dans votre espace.');
        }

        $nextSlug = isset($nextMeta['slug']) && is_string($nextMeta['slug']) ? $nextMeta['slug'] : (string) $existing['slug'];
        if ($nextSlug !== (string) $existing['slug']) {
            $check = $pdo->prepare('SELECT id FROM online_cvs WHERE slug = :slug LIMIT 1');
            $check->execute([':slug' => $nextSlug]);
            $taken = $check->fetch();
            if ($taken && (string) $taken['id'] !== (string) $existing['id']) {
                throw new ConflictException('Ce lien personnalisé (slug) est déjà utilisé par un autre portfolio.');
            }
        }

        $prevMeta = [
            'slug' => (string) $existing['slug'],
            'title' => (string) $existing['title'],
            'isPublic' => (bool) $existing['is_public'],
            'showContact' => (bool) $existing['show_contact'],
            'allowPdfDownload' => (bool) $existing['allow_pdf_download'],
        ];
        $prevSnapshotJson = is_string($existing['snapshot'])
            ? $existing['snapshot']
            : (json_encode($existing['snapshot'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}');
        $prevMetaJson = json_encode($prevMeta, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';

        $revId = generateUuidV4Php();
        $revStmt = $pdo->prepare(
            'INSERT INTO portfolio_revisions (id, online_cv_id, user_id, token_id, action, summary, previous_snapshot, previous_meta)
             VALUES (:id, :oid, :uid, :tid, :action, :summary, CAST(:psnap AS jsonb), CAST(:pmeta AS jsonb))
             RETURNING id'
        );
        $revStmt->bindValue(':id', $revId, PDO::PARAM_STR);
        $revStmt->bindValue(':oid', (string) $existing['id'], PDO::PARAM_STR);
        $revStmt->bindValue(':uid', $userId, PDO::PARAM_STR);
        $revStmt->bindValue(':tid', ($tokenId !== null && isValidUuidPhp($tokenId)) ? $tokenId : null, $tokenId !== null && isValidUuidPhp($tokenId) ? PDO::PARAM_STR : PDO::PARAM_NULL);
        $revStmt->bindValue(':action', substr($action, 0, 80), PDO::PARAM_STR);
        $revStmt->bindValue(':summary', mb_substr($summary, 0, 240, 'UTF-8'), PDO::PARAM_STR);
        $revStmt->bindValue(':psnap', $prevSnapshotJson, PDO::PARAM_STR);
        $revStmt->bindValue(':pmeta', $prevMetaJson, PDO::PARAM_STR);
        $revStmt->execute();
        $revRow = $revStmt->fetch();
        $revisionId = (string) ($revRow['id'] ?? '');

        $nextSnapshotJson = json_encode($nextSnapshot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
        $nextTitle = isset($nextMeta['title']) && is_string($nextMeta['title']) ? $nextMeta['title'] : (string) $existing['title'];
        $nextIsPublic = array_key_exists('isPublic', $nextMeta) ? (bool) $nextMeta['isPublic'] : (bool) $existing['is_public'];
        $nextShowContact = array_key_exists('showContact', $nextMeta) ? (bool) $nextMeta['showContact'] : (bool) $existing['show_contact'];
        $nextAllowPdf = array_key_exists('allowPdfDownload', $nextMeta) ? (bool) $nextMeta['allowPdfDownload'] : (bool) $existing['allow_pdf_download'];

        $upd = $pdo->prepare(
            'UPDATE online_cvs
             SET slug = :slug,
                 title = :title,
                 is_public = :is_public,
                 show_contact = :show_contact,
                 allow_pdf_download = :allow_pdf,
                 snapshot = CAST(:snapshot AS jsonb),
                 updated_at = now()
             WHERE CAST(id AS TEXT) = :id AND CAST(user_id AS TEXT) = :uid
             RETURNING *'
        );
        $upd->bindValue(':slug', $nextSlug, PDO::PARAM_STR);
        $upd->bindValue(':title', $nextTitle, PDO::PARAM_STR);
        $upd->bindValue(':is_public', $nextIsPublic, PDO::PARAM_BOOL);
        $upd->bindValue(':show_contact', $nextShowContact, PDO::PARAM_BOOL);
        $upd->bindValue(':allow_pdf', $nextAllowPdf, PDO::PARAM_BOOL);
        $upd->bindValue(':snapshot', $nextSnapshotJson, PDO::PARAM_STR);
        $upd->bindValue(':id', (string) $existing['id'], PDO::PARAM_STR);
        $upd->bindValue(':uid', $userId, PDO::PARAM_STR);
        $upd->execute();
        $updated = $upd->fetch();

        $pdo->commit();
        return ['onlineCv' => $updated, 'revisionId' => $revisionId];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function rollbackPortfolioRevisionPhp(PDO $pdo, string $userId, string $revisionId, ?string $tokenId = null): ?array
{
    if (!isValidUuidPhp($revisionId)) {
        return null;
    }

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'SELECT * FROM portfolio_revisions WHERE id = :rid AND CAST(user_id AS TEXT) = :uid LIMIT 1'
        );
        $stmt->execute([':rid' => $revisionId, ':uid' => $userId]);
        $rev = $stmt->fetch();
        if (!is_array($rev)) {
            $pdo->rollBack();
            return null;
        }

        $curStmt = $pdo->prepare(
            'SELECT * FROM online_cvs WHERE CAST(id AS TEXT) = :oid AND CAST(user_id AS TEXT) = :uid LIMIT 1 FOR UPDATE'
        );
        $curStmt->execute([':oid' => (string) $rev['online_cv_id'], ':uid' => $userId]);
        $current = $curStmt->fetch();
        if (!is_array($current)) {
            $pdo->rollBack();
            return null;
        }

        $prevMeta = decodeJsonColumn($rev['previous_meta'] ?? null, []);
        $restoredSlug = (string) ($prevMeta['slug'] ?? $current['slug']);
        if ($restoredSlug !== (string) $current['slug']) {
            $check = $pdo->prepare('SELECT id FROM online_cvs WHERE slug = :slug LIMIT 1');
            $check->execute([':slug' => $restoredSlug]);
            $taken = $check->fetch();
            if ($taken && (string) $taken['id'] !== (string) $current['id']) {
                $restoredSlug = (string) $current['slug'];
            }
        }

        $currentMetaJson = json_encode([
            'slug' => (string) $current['slug'],
            'title' => (string) $current['title'],
            'isPublic' => (bool) $current['is_public'],
            'showContact' => (bool) $current['show_contact'],
            'allowPdfDownload' => (bool) $current['allow_pdf_download'],
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
        $currentSnapshotJson = is_string($current['snapshot'])
            ? $current['snapshot']
            : (json_encode($current['snapshot'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}');

        $rbId = generateUuidV4Php();
        $rbLog = $pdo->prepare(
            'INSERT INTO portfolio_revisions (id, online_cv_id, user_id, token_id, action, summary, previous_snapshot, previous_meta)
             VALUES (:id, :oid, :uid, :tid, :action, :summary, CAST(:psnap AS jsonb), CAST(:pmeta AS jsonb))
             RETURNING id'
        );
        $rbLog->bindValue(':id', $rbId, PDO::PARAM_STR);
        $rbLog->bindValue(':oid', (string) $current['id'], PDO::PARAM_STR);
        $rbLog->bindValue(':uid', $userId, PDO::PARAM_STR);
        $rbLog->bindValue(':tid', ($tokenId !== null && isValidUuidPhp($tokenId)) ? $tokenId : null, $tokenId !== null && isValidUuidPhp($tokenId) ? PDO::PARAM_STR : PDO::PARAM_NULL);
        $rbLog->bindValue(':action', 'rollback_portfolio_revision', PDO::PARAM_STR);
        $rbLog->bindValue(':summary', mb_substr('Restauration avant « ' . (string) $rev['summary'] . ' »', 0, 240, 'UTF-8'), PDO::PARAM_STR);
        $rbLog->bindValue(':psnap', $currentSnapshotJson, PDO::PARAM_STR);
        $rbLog->bindValue(':pmeta', $currentMetaJson, PDO::PARAM_STR);
        $rbLog->execute();
        $rbRow = $rbLog->fetch();

        $restoredSnapshotJson = is_string($rev['previous_snapshot'])
            ? $rev['previous_snapshot']
            : (json_encode($rev['previous_snapshot'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}');

        $upd = $pdo->prepare(
            'UPDATE online_cvs
             SET slug = :slug,
                 title = :title,
                 is_public = :is_public,
                 show_contact = :show_contact,
                 allow_pdf_download = :allow_pdf,
                 snapshot = CAST(:snapshot AS jsonb),
                 updated_at = now()
             WHERE CAST(id AS TEXT) = :id AND CAST(user_id AS TEXT) = :uid
             RETURNING *'
        );
        $upd->bindValue(':slug', $restoredSlug, PDO::PARAM_STR);
        $upd->bindValue(':title', (string) ($prevMeta['title'] ?? $current['title']), PDO::PARAM_STR);
        $upd->bindValue(':is_public', (bool) ($prevMeta['isPublic'] ?? $current['is_public']), PDO::PARAM_BOOL);
        $upd->bindValue(':show_contact', (bool) ($prevMeta['showContact'] ?? $current['show_contact']), PDO::PARAM_BOOL);
        $upd->bindValue(':allow_pdf', (bool) ($prevMeta['allowPdfDownload'] ?? $current['allow_pdf_download']), PDO::PARAM_BOOL);
        $upd->bindValue(':snapshot', $restoredSnapshotJson, PDO::PARAM_STR);
        $upd->bindValue(':id', (string) $current['id'], PDO::PARAM_STR);
        $upd->bindValue(':uid', $userId, PDO::PARAM_STR);
        $upd->execute();
        $updated = $upd->fetch();

        $pdo->commit();
        return ['onlineCv' => $updated, 'newRevisionId' => (string) ($rbRow['id'] ?? '')];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function listPortfolioRevisionsPhp(PDO $pdo, string $userId, ?string $onlineCvId = null, int $limit = 25): array
{
    $safeLimit = max(1, min(50, $limit));
    if ($onlineCvId !== null && $onlineCvId !== '') {
        $stmt = $pdo->prepare(
            'SELECT r.id, r.online_cv_id, r.action, r.summary, r.created_at, o.slug AS portfolio_slug, o.title AS portfolio_title
             FROM portfolio_revisions r
             INNER JOIN online_cvs o ON CAST(r.online_cv_id AS TEXT) = CAST(o.id AS TEXT)
             WHERE CAST(r.user_id AS TEXT) = :uid AND CAST(r.online_cv_id AS TEXT) = :oid
             ORDER BY r.created_at DESC
             LIMIT :lim'
        );
        $stmt->bindValue(':uid', $userId, PDO::PARAM_STR);
        $stmt->bindValue(':oid', $onlineCvId, PDO::PARAM_STR);
        $stmt->bindValue(':lim', $safeLimit, PDO::PARAM_INT);
    } else {
        $stmt = $pdo->prepare(
            'SELECT r.id, r.online_cv_id, r.action, r.summary, r.created_at, o.slug AS portfolio_slug, o.title AS portfolio_title
             FROM portfolio_revisions r
             INNER JOIN online_cvs o ON CAST(r.online_cv_id AS TEXT) = CAST(o.id AS TEXT)
             WHERE CAST(r.user_id AS TEXT) = :uid
             ORDER BY r.created_at DESC
             LIMIT :lim'
        );
        $stmt->bindValue(':uid', $userId, PDO::PARAM_STR);
        $stmt->bindValue(':lim', $safeLimit, PDO::PARAM_INT);
    }
    $stmt->execute();
    $rows = $stmt->fetchAll();

    return array_map(static fn(array $r): array => [
        'id' => (string) ($r['id'] ?? ''),
        'onlineCvId' => (string) ($r['online_cv_id'] ?? ''),
        'portfolioSlug' => (string) ($r['portfolio_slug'] ?? ''),
        'portfolioTitle' => (string) ($r['portfolio_title'] ?? ''),
        'action' => (string) ($r['action'] ?? ''),
        'summary' => (string) ($r['summary'] ?? ''),
        'createdAt' => toIsoString(isset($r['created_at']) ? (string) $r['created_at'] : null),
    ], $rows);
}

function checkMcpRateLimitPhp(string $bucketKey, int $maxPerMinute = 60): bool
{
    $dir = rtrim(sys_get_temp_dir(), '/\\') . '/wmcv_mcp_rl';
    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }
    $file = $dir . '/' . hash('sha256', $bucketKey) . '.json';
    $now = time();
    $data = ['count' => 0, 'resetAt' => $now + 60];
    if (is_file($file)) {
        $raw = @file_get_contents($file);
        $decoded = is_string($raw) ? json_decode($raw, true) : null;
        if (is_array($decoded) && isset($decoded['resetAt']) && (int) $decoded['resetAt'] > $now) {
            $data = $decoded;
        }
    }
    if ((int) $data['count'] >= $maxPerMinute) {
        return false;
    }
    $data['count'] = ((int) $data['count']) + 1;
    @file_put_contents($file, json_encode($data), LOCK_EX);
    return true;
}

function executeMcpToolPhp(PDO $pdo, string $toolName, array $args, array $auth): array
{
    $defs = getMcpToolDefinitionsPhp();
    $def = null;
    foreach ($defs as $candidate) {
        if ($candidate['name'] === $toolName) {
            $def = $candidate;
            break;
        }
    }
    if ($def === null) {
        throw new McpPhpToolError('Outil MCP inconnu : ' . $toolName, -32601);
    }

    $scopes = $auth['scopes'] ?? [];
    if ($def['requiredScope'] === 'portfolio:write' && !in_array('portfolio:write', $scopes, true)) {
        throw new McpPhpToolError('Permission insuffisante : cette clé est en lecture seule.', -32003);
    }

    $userId = (string) $auth['userId'];
    $tokenId = (string) $auth['tokenId'];

    switch ($toolName) {
        case 'list_portfolios': {
            $stmt = $pdo->prepare('SELECT * FROM online_cvs WHERE CAST(user_id AS TEXT) = :uid ORDER BY updated_at DESC');
            $stmt->execute([':uid' => $userId]);
            $rows = $stmt->fetchAll();
            return [
                'count' => count($rows),
                'portfolios' => array_map('formatPortfolioSummaryPhp', $rows),
            ];
        }

        case 'get_portfolio': {
            $id = clampStringPhp($args['portfolioId'] ?? null, 120);
            if ($id === null || $id === '') {
                throw new McpPhpToolError('Le paramètre portfolioId est requis.');
            }
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) {
                throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
            }
            return ['portfolio' => formatPortfolioDetailPhp($row)];
        }

        case 'update_portfolio_theme': {
            $id = clampStringPhp($args['portfolioId'] ?? null, 120);
            if ($id === null || $id === '') {
                throw new McpPhpToolError('Le paramètre portfolioId est requis.');
            }
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) {
                throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
            }
            $ctx = getPortfolioContextPhp($row);
            $nextThemeId = $ctx['themeId'];
            if (array_key_exists('themeId', $args)) {
                $candidateTheme = (string) $args['themeId'];
                if (!in_array($candidateTheme, MCP_VALID_THEMES, true)) {
                    throw new McpPhpToolError('Modèle invalide.');
                }
                $nextThemeId = $candidateTheme;
            }
            $style = $ctx['portfolio']['style'];
            if (array_key_exists('paletteId', $args)) {
                if (!is_string($args['paletteId']) || !in_array($args['paletteId'], MCP_VALID_PALETTES, true)) {
                    throw new McpPhpToolError('Palette invalide.');
                }
                $style['paletteId'] = $args['paletteId'];
            }
            if (array_key_exists('accentColor', $args)) {
                if (is_string($args['accentColor']) && trim($args['accentColor']) === '') {
                    unset($style['accentColor']);
                } else {
                    $hex = normalizeHexColorPhp(is_string($args['accentColor']) ? $args['accentColor'] : null);
                    if ($hex === null) {
                        throw new McpPhpToolError('Couleur hexadécimale invalide (ex: #F5C400).');
                    }
                    $style['accentColor'] = $hex;
                }
            }
            if (array_key_exists('colorMode', $args)) {
                if (!in_array($args['colorMode'], MCP_VALID_COLOR_MODES, true)) {
                    throw new McpPhpToolError('colorMode doit valoir auto, light ou dark.');
                }
                $style['colorMode'] = $args['colorMode'];
            }
            if (array_key_exists('fontPairing', $args)) {
                if (!in_array($args['fontPairing'], MCP_VALID_FONTS, true)) {
                    throw new McpPhpToolError('fontPairing invalide.');
                }
                $style['fontPairing'] = $args['fontPairing'];
            }
            if (array_key_exists('radius', $args)) {
                if (!in_array($args['radius'], MCP_VALID_RADII, true)) {
                    throw new McpPhpToolError('radius doit valoir sharp, soft ou rounded.');
                }
                $style['radius'] = $args['radius'];
            }
            if (array_key_exists('density', $args)) {
                if (!in_array($args['density'], MCP_VALID_DENSITIES, true)) {
                    throw new McpPhpToolError('density doit valoir compact, normal ou airy.');
                }
                $style['density'] = $args['density'];
            }
            if (array_key_exists('gridColumns', $args)) {
                if ($args['gridColumns'] !== 2 && $args['gridColumns'] !== 3) {
                    throw new McpPhpToolError('gridColumns doit valoir 2 ou 3.');
                }
                $style['gridColumns'] = $args['gridColumns'];
            }
            if (array_key_exists('projectLayout', $args)) {
                if (!in_array($args['projectLayout'], MCP_VALID_PROJECT_LAYOUTS, true)) {
                    throw new McpPhpToolError('projectLayout doit valoir grid, bento ou list.');
                }
                $style['projectLayout'] = $args['projectLayout'];
            }

            $snapshot = $ctx['snapshot'];
            $snapshot['portfolioTheme'] = $nextThemeId;
            $portfolio = $ctx['portfolio'];
            $portfolio['themeId'] = $nextThemeId;
            $portfolio['style'] = $style;
            $snapshot['portfolioData'] = $portfolio;

            $saved = applyPortfolioMutationPhp(
                $pdo,
                $userId,
                (string) $row['id'],
                $tokenId,
                'update_portfolio_theme',
                sprintf('Thème mis à jour (%s, %s, %s)', $nextThemeId, $style['paletteId'] ?? 'solaire', $style['colorMode'] ?? 'dark'),
                $snapshot
            );
            return [
                'updated' => true,
                'revisionId' => $saved['revisionId'],
                'portfolio' => formatPortfolioSummaryPhp($saved['onlineCv']),
                'style' => $style,
            ];
        }

        case 'update_portfolio_hero': {
            $id = clampStringPhp($args['portfolioId'] ?? null, 120);
            if ($id === null || $id === '') {
                throw new McpPhpToolError('Le paramètre portfolioId est requis.');
            }
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) {
                throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
            }
            $ctx = getPortfolioContextPhp($row);
            $portfolio = $ctx['portfolio'];

            $fields = [
                'headline' => 180,
                'subheadline' => 600,
                'badgeLabel' => 120,
                'availabilityText' => 100,
                'ctaPrimaryLabel' => 60,
                'ctaSecondaryLabel' => 60,
                'quoteText' => 320,
                'signatureName' => 120,
            ];
            foreach ($fields as $field => $maxLen) {
                $val = clampStringPhp($args[$field] ?? null, $maxLen);
                if ($val !== null) {
                    $portfolio[$field] = $val;
                }
            }
            if (is_array($args['socialLinks'] ?? null)) {
                $social = is_array($portfolio['socialLinks'] ?? null) ? $portfolio['socialLinks'] : [];
                foreach (['linkedin', 'github', 'twitter', 'instagram', 'website', 'behance'] as $net) {
                    if (array_key_exists($net, $args['socialLinks'])) {
                        $social[$net] = sanitizeSafeHttpUrlPhp($args['socialLinks'][$net]) ?? '';
                    }
                }
                $portfolio['socialLinks'] = $social;
            }

            $snapshot = $ctx['snapshot'];
            $snapshot['portfolioData'] = $portfolio;
            $saved = applyPortfolioMutationPhp(
                $pdo,
                $userId,
                (string) $row['id'],
                $tokenId,
                'update_portfolio_hero',
                'Section Héro modifiée (« ' . mb_substr((string) ($portfolio['headline'] ?? ''), 0, 60, 'UTF-8') . ' »)',
                $snapshot
            );
            return [
                'updated' => true,
                'revisionId' => $saved['revisionId'],
                'portfolio' => formatPortfolioSummaryPhp($saved['onlineCv']),
            ];
        }

        case 'add_portfolio_section': {
            $id = clampStringPhp($args['portfolioId'] ?? null, 120);
            $type = is_string($args['type'] ?? null) ? $args['type'] : '';
            if ($id === null || $id === '') {
                throw new McpPhpToolError('Le paramètre portfolioId est requis.');
            }
            if (!array_key_exists($type, MCP_SECTION_DEFAULTS)) {
                throw new McpPhpToolError('Type de section invalide.');
            }
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) {
                throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
            }
            $ctx = getPortfolioContextPhp($row);
            $sections = $ctx['sections'];
            if (count($sections) >= 30) {
                throw new McpPhpToolError('Limite maximale de 30 sections atteinte.');
            }

            $meta = MCP_SECTION_DEFAULTS[$type];
            $layout = (isset($args['layout']) && in_array($args['layout'], MCP_VALID_SECTION_LAYOUTS, true))
                ? (string) $args['layout']
                : 'default';
            $data = is_array($args['data'] ?? null) ? sanitizeSectionDataPhp($args['data']) : [];
            $added = [
                'id' => makeMcpSectionIdPhp($type),
                'type' => $type,
                'enabled' => array_key_exists('enabled', $args) ? (bool) $args['enabled'] : true,
                'order' => count($sections),
                'title' => clampStringPhp($args['title'] ?? null, 120) ?: $meta['title'],
                'subtitle' => clampStringPhp($args['subtitle'] ?? null, 260) ?? $meta['subtitle'],
                'layout' => $layout,
                'data' => (is_array($data) && count($data) > 0) ? $data : new stdClass(),
            ];
            $sections[] = $added;

            $snapshot = $ctx['snapshot'];
            $portfolio = $ctx['portfolio'];
            $portfolio['sections'] = reindexSectionsPhp($sections);
            $snapshot['portfolioData'] = $portfolio;

            $saved = applyPortfolioMutationPhp(
                $pdo,
                $userId,
                (string) $row['id'],
                $tokenId,
                'add_portfolio_section',
                'Section ajoutée : « ' . $added['title'] . ' » (' . $type . ')',
                $snapshot
            );
            return [
                'added' => true,
                'revisionId' => $saved['revisionId'],
                'section' => $added,
                'portfolio' => formatPortfolioSummaryPhp($saved['onlineCv']),
            ];
        }

        case 'update_portfolio_section': {
            $id = clampStringPhp($args['portfolioId'] ?? null, 120);
            $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
            if ($id === null || $id === '' || $sectionId === null || $sectionId === '') {
                throw new McpPhpToolError('Les paramètres portfolioId et sectionId sont requis.');
            }
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) {
                throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
            }
            $ctx = getPortfolioContextPhp($row);
            $sections = $ctx['sections'];
            $foundIdx = -1;
            foreach ($sections as $idx => $s) {
                if (($s['id'] ?? '') === $sectionId) {
                    $foundIdx = $idx;
                    break;
                }
            }
            if ($foundIdx < 0) {
                throw new McpPhpToolError('Section introuvable dans ce portfolio.', -32004);
            }
            if (array_key_exists('title', $args)) {
                $t = clampStringPhp($args['title'], 120);
                if ($t === null || $t === '') {
                    throw new McpPhpToolError('Le titre de la section ne peut pas être vide.');
                }
                $sections[$foundIdx]['title'] = $t;
            }
            if (array_key_exists('subtitle', $args)) {
                $sections[$foundIdx]['subtitle'] = clampStringPhp($args['subtitle'], 260) ?? '';
            }
            if (array_key_exists('enabled', $args)) {
                $sections[$foundIdx]['enabled'] = (bool) $args['enabled'];
            }
            if (array_key_exists('layout', $args)) {
                if (!in_array($args['layout'], MCP_VALID_SECTION_LAYOUTS, true)) {
                    throw new McpPhpToolError('Disposition (layout) invalide.');
                }
                $sections[$foundIdx]['layout'] = (string) $args['layout'];
            }
            if (array_key_exists('data', $args)) {
                if (!is_array($args['data']) || (count($args['data']) > 0 && array_is_list($args['data']))) {
                    throw new McpPhpToolError('Le champ data doit être un objet structuré.');
                }
                $sanitizedData = sanitizeSectionDataPhp($args['data']);
                $sections[$foundIdx]['data'] = (is_array($sanitizedData) && count($sanitizedData) > 0) ? $sanitizedData : new stdClass();
            }

            $snapshot = $ctx['snapshot'];
            $portfolio = $ctx['portfolio'];
            $portfolio['sections'] = reindexSectionsPhp($sections);
            $snapshot['portfolioData'] = $portfolio;

            $saved = applyPortfolioMutationPhp(
                $pdo,
                $userId,
                (string) $row['id'],
                $tokenId,
                'update_portfolio_section',
                'Section modifiée : « ' . (string) $sections[$foundIdx]['title'] . ' »',
                $snapshot
            );
            return [
                'updated' => true,
                'revisionId' => $saved['revisionId'],
                'section' => $sections[$foundIdx],
                'portfolio' => formatPortfolioSummaryPhp($saved['onlineCv']),
            ];
        }

        case 'reorder_portfolio_sections': {
            $id = clampStringPhp($args['portfolioId'] ?? null, 120);
            if ($id === null || $id === '') {
                throw new McpPhpToolError('Le paramètre portfolioId est requis.');
            }
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) {
                throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
            }
            $ctx = getPortfolioContextPhp($row);
            $sections = $ctx['sections'];
            $nextSections = [];

            if (is_array($args['orderedSectionIds'] ?? null) && count($args['orderedSectionIds']) > 0) {
                $byId = [];
                foreach ($sections as $s) {
                    $byId[(string) ($s['id'] ?? '')] = $s;
                }
                $placed = [];
                foreach ($args['orderedSectionIds'] as $secId) {
                    if (is_string($secId) && isset($byId[$secId]) && !isset($placed[$secId])) {
                        $placed[$secId] = true;
                        $nextSections[] = $byId[$secId];
                    }
                }
                foreach ($sections as $s) {
                    $sid = (string) ($s['id'] ?? '');
                    if (!isset($placed[$sid])) {
                        $nextSections[] = $s;
                    }
                }
            } else {
                $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
                $direction = $args['direction'] ?? null;
                if ($sectionId === null || ($direction !== 'up' && $direction !== 'down')) {
                    throw new McpPhpToolError('Fournissez orderedSectionIds, ou sectionId et direction (up/down).');
                }
                $idx = -1;
                foreach ($sections as $i => $s) {
                    if (($s['id'] ?? '') === $sectionId) {
                        $idx = $i;
                        break;
                    }
                }
                if ($idx < 0) {
                    throw new McpPhpToolError('Section introuvable dans ce portfolio.', -32004);
                }
                $target = $direction === 'up' ? $idx - 1 : $idx + 1;
                $nextSections = $sections;
                if ($target >= 0 && $target < count($nextSections)) {
                    $moved = $nextSections[$idx];
                    array_splice($nextSections, $idx, 1);
                    array_splice($nextSections, $target, 0, [$moved]);
                }
            }

            $nextSections = reindexSectionsPhp($nextSections);
            $snapshot = $ctx['snapshot'];
            $portfolio = $ctx['portfolio'];
            $portfolio['sections'] = $nextSections;
            $snapshot['portfolioData'] = $portfolio;

            $saved = applyPortfolioMutationPhp(
                $pdo,
                $userId,
                (string) $row['id'],
                $tokenId,
                'reorder_portfolio_sections',
                'Sections réorganisées',
                $snapshot
            );
            return [
                'reordered' => true,
                'revisionId' => $saved['revisionId'],
                'portfolio' => formatPortfolioSummaryPhp($saved['onlineCv']),
            ];
        }

        case 'toggle_portfolio_section': {
            $id = clampStringPhp($args['portfolioId'] ?? null, 120);
            $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
            if ($id === null || $id === '' || $sectionId === null || $sectionId === '') {
                throw new McpPhpToolError('Les paramètres portfolioId et sectionId sont requis.');
            }
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) {
                throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
            }
            $ctx = getPortfolioContextPhp($row);
            $sections = $ctx['sections'];
            $foundIdx = -1;
            foreach ($sections as $i => $s) {
                if (($s['id'] ?? '') === $sectionId) {
                    $foundIdx = $i;
                    break;
                }
            }
            if ($foundIdx < 0) {
                throw new McpPhpToolError('Section introuvable dans ce portfolio.', -32004);
            }
            $nextEnabled = array_key_exists('enabled', $args)
                ? (bool) $args['enabled']
                : !(bool) ($sections[$foundIdx]['enabled'] ?? true);
            $sections[$foundIdx]['enabled'] = $nextEnabled;

            $snapshot = $ctx['snapshot'];
            $portfolio = $ctx['portfolio'];
            $portfolio['sections'] = reindexSectionsPhp($sections);
            $snapshot['portfolioData'] = $portfolio;

            $saved = applyPortfolioMutationPhp(
                $pdo,
                $userId,
                (string) $row['id'],
                $tokenId,
                'toggle_portfolio_section',
                'Section « ' . (string) $sections[$foundIdx]['title'] . ' » ' . ($nextEnabled ? 'affichée' : 'masquée'),
                $snapshot
            );
            return [
                'updated' => true,
                'revisionId' => $saved['revisionId'],
                'sectionId' => $sectionId,
                'enabled' => $nextEnabled,
                'portfolio' => formatPortfolioSummaryPhp($saved['onlineCv']),
            ];
        }

        case 'duplicate_portfolio_section': {
            $id = clampStringPhp($args['portfolioId'] ?? null, 120);
            $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
            if ($id === null || $id === '' || $sectionId === null || $sectionId === '') {
                throw new McpPhpToolError('Les paramètres portfolioId et sectionId sont requis.');
            }
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) {
                throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
            }
            $ctx = getPortfolioContextPhp($row);
            $sections = $ctx['sections'];
            if (count($sections) >= 30) {
                throw new McpPhpToolError('Limite maximale de 30 sections atteinte.');
            }
            $idx = -1;
            foreach ($sections as $i => $s) {
                if (($s['id'] ?? '') === $sectionId) {
                    $idx = $i;
                    break;
                }
            }
            if ($idx < 0) {
                throw new McpPhpToolError('Section introuvable dans ce portfolio.', -32004);
            }
            $copy = $sections[$idx];
            $copy['id'] = makeMcpSectionIdPhp((string) ($copy['type'] ?? 'custom'));
            $copy['title'] = (string) ($copy['title'] ?? 'Section') . ' (copie)';
            array_splice($sections, $idx + 1, 0, [$copy]);

            $snapshot = $ctx['snapshot'];
            $portfolio = $ctx['portfolio'];
            $portfolio['sections'] = reindexSectionsPhp($sections);
            $snapshot['portfolioData'] = $portfolio;

            $saved = applyPortfolioMutationPhp(
                $pdo,
                $userId,
                (string) $row['id'],
                $tokenId,
                'duplicate_portfolio_section',
                'Section dupliquée : « ' . $copy['title'] . ' »',
                $snapshot
            );
            return [
                'duplicated' => true,
                'revisionId' => $saved['revisionId'],
                'section' => $copy,
                'portfolio' => formatPortfolioSummaryPhp($saved['onlineCv']),
            ];
        }

        case 'delete_portfolio_section': {
            $id = clampStringPhp($args['portfolioId'] ?? null, 120);
            $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
            if ($id === null || $id === '' || $sectionId === null || $sectionId === '') {
                throw new McpPhpToolError('Les paramètres portfolioId et sectionId sont requis.');
            }
            if (($args['confirmDelete'] ?? false) !== true) {
                throw new McpPhpToolError('Suppression refusée : confirmez explicitement avec confirmDelete: true.');
            }
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) {
                throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
            }
            $ctx = getPortfolioContextPhp($row);
            $sections = $ctx['sections'];
            $removedTitle = '';
            $next = [];
            foreach ($sections as $s) {
                if (($s['id'] ?? '') === $sectionId) {
                    $removedTitle = (string) ($s['title'] ?? 'Section');
                    continue;
                }
                $next[] = $s;
            }
            if ($removedTitle === '') {
                throw new McpPhpToolError('Section introuvable dans ce portfolio.', -32004);
            }

            $snapshot = $ctx['snapshot'];
            $portfolio = $ctx['portfolio'];
            $portfolio['sections'] = reindexSectionsPhp($next);
            $snapshot['portfolioData'] = $portfolio;

            $saved = applyPortfolioMutationPhp(
                $pdo,
                $userId,
                (string) $row['id'],
                $tokenId,
                'delete_portfolio_section',
                'Section supprimée : « ' . $removedTitle . ' »',
                $snapshot
            );
            return [
                'deleted' => true,
                'revisionId' => $saved['revisionId'],
                'removedSectionId' => $sectionId,
                'portfolio' => formatPortfolioSummaryPhp($saved['onlineCv']),
            ];
        }

        case 'update_portfolio_visibility': {
            $id = clampStringPhp($args['portfolioId'] ?? null, 120);
            if ($id === null || $id === '') {
                throw new McpPhpToolError('Le paramètre portfolioId est requis.');
            }
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) {
                throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
            }
            $nextMeta = [];
            if (array_key_exists('slug', $args)) {
                $cleanSlug = sanitizeOnlineCvSlug((string) $args['slug']);
                if (preg_match('/^[a-z0-9][a-z0-9-]{2,59}$/', $cleanSlug) !== 1) {
                    throw new McpPhpToolError('Slug invalide (3 à 60 caractères, lettres minuscules, chiffres et tirets).');
                }
                $nextMeta['slug'] = $cleanSlug;
            }
            if (array_key_exists('title', $args)) {
                $t = clampStringPhp($args['title'], 140);
                if ($t === null || $t === '') {
                    throw new McpPhpToolError('Le titre ne peut pas être vide.');
                }
                $nextMeta['title'] = $t;
            }
            if (array_key_exists('isPublic', $args)) {
                $nextMeta['isPublic'] = (bool) $args['isPublic'];
            }
            if (array_key_exists('showContact', $args)) {
                $nextMeta['showContact'] = (bool) $args['showContact'];
            }
            if (array_key_exists('allowPdfDownload', $args)) {
                $nextMeta['allowPdfDownload'] = (bool) $args['allowPdfDownload'];
            }
            $snapshot = decodeJsonColumn($row['snapshot'] ?? null, []);
            $saved = applyPortfolioMutationPhp(
                $pdo,
                $userId,
                (string) $row['id'],
                $tokenId,
                'update_portfolio_visibility',
                'Paramètres de publication mis à jour (' . (string) ($nextMeta['slug'] ?? $row['slug']) . ')',
                $snapshot,
                $nextMeta
            );
            return [
                'updated' => true,
                'revisionId' => $saved['revisionId'],
                'portfolio' => formatPortfolioSummaryPhp($saved['onlineCv']),
            ];
        }

        case 'list_portfolio_revisions': {
            $targetOnlineCvId = null;
            if (!empty($args['portfolioId']) && is_string($args['portfolioId'])) {
                $row = findUserOnlineCvPhp($pdo, $userId, $args['portfolioId']);
                if (!$row) {
                    throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
                }
                $targetOnlineCvId = (string) $row['id'];
            }
            $limit = isset($args['limit']) && is_numeric($args['limit']) ? (int) $args['limit'] : 20;
            $revs = listPortfolioRevisionsPhp($pdo, $userId, $targetOnlineCvId, $limit);
            return ['count' => count($revs), 'revisions' => $revs];
        }

        case 'rollback_portfolio_revision': {
            $revisionId = clampStringPhp($args['revisionId'] ?? null, 120);
            if ($revisionId === null || $revisionId === '') {
                throw new McpPhpToolError('Le paramètre revisionId est requis.');
            }
            $result = rollbackPortfolioRevisionPhp($pdo, $userId, $revisionId, $tokenId);
            if (!$result) {
                throw new McpPhpToolError('Révision introuvable dans votre espace.', -32004);
            }
            return [
                'restored' => true,
                'newRevisionId' => $result['newRevisionId'],
                'portfolio' => formatPortfolioSummaryPhp($result['onlineCv']),
            ];
        }

        default:
            throw new McpPhpToolError('Outil MCP inconnu : ' . $toolName, -32601);
    }
}

// ============================================================================
// Public HTTP Handlers (Dashboard REST /api/mcp/* + Streamable HTTP /mcp)
// ============================================================================
function handleMcpInfo(): never
{
    requireSession();
    sendJson(200, [
        'endpointUrl' => resolvePublicMcpEndpointPhp(),
        'dbConfigured' => isDatabaseConfigured(),
        'toolsCount' => count(getMcpToolDefinitionsPhp()),
    ]);
}

function handleListMcpTokens(): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $userId = (string) ($session['uid'] ?? '');
    try {
        $rows = runWithMcpSchemaRetryPhp($pdo, static function () use ($pdo, $userId): array {
            $stmt = $pdo->prepare(
                'SELECT * FROM mcp_api_tokens WHERE CAST(user_id AS TEXT) = :uid ORDER BY created_at DESC LIMIT 50'
            );
            $stmt->execute([':uid' => $userId]);
            return $stmt->fetchAll();
        });
        sendJson(200, ['tokens' => array_map('mapMcpTokenRowPhp', $rows)]);
    } catch (Throwable $e) {
        error_log('List MCP tokens error: ' . $e->getMessage());
        sendMcpDbErrorPhp($e, 'Impossible de charger vos clés d’accès ChatGPT.');
    }
}

function handleCreateMcpToken(): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $body = readJsonBody();

    $name = isset($body['name']) && is_string($body['name']) ? trim($body['name']) : '';
    if ($name === '' || mb_strlen($name, 'UTF-8') > 80) {
        sendJson(400, ['error' => 'Donnez un nom court à cette clé (1 à 80 caractères).']);
    }

    $mode = ($body['mode'] ?? 'read_write') === 'read' ? 'read' : 'read_write';
    $scopes = $mode === 'read' ? ['portfolio:read'] : ['portfolio:read', 'portfolio:write'];

    $expiresAt = null;
    if (isset($body['expiresInDays']) && $body['expiresInDays'] !== null && $body['expiresInDays'] !== '') {
        $days = (int) $body['expiresInDays'];
        if ($days < 1 || $days > 365) {
            sendJson(400, ['error' => 'Durée de validité invalide (1 à 365 jours).']);
        }
        $expiresAt = gmdate('Y-m-d\TH:i:s\Z', time() + ($days * 86400));
    }

    $tokenId = generateUuidV4Php();
    $rawToken = 'wmc_mcp_' . base64UrlEncode(random_bytes(32));
    $prefix = substr($rawToken, 0, 14);
    $hash = hashMcpTokenPhp($rawToken);
    $scopesJson = json_encode($scopes, JSON_UNESCAPED_SLASHES) ?: '["portfolio:read"]';
    $userId = (string) ($session['uid'] ?? '');

    try {
        $created = runWithMcpSchemaRetryPhp($pdo, static function () use ($pdo, $tokenId, $userId, $name, $prefix, $hash, $scopesJson, $expiresAt): array {
            $stmt = $pdo->prepare(
                'INSERT INTO mcp_api_tokens (id, user_id, name, token_prefix, token_hash, scopes, expires_at)
                 VALUES (:id, :uid, :name, :prefix, :hash, CAST(:scopes AS jsonb), :expires_at)
                 RETURNING *'
            );
            $stmt->bindValue(':id', $tokenId, PDO::PARAM_STR);
            $stmt->bindValue(':uid', $userId, PDO::PARAM_STR);
            $stmt->bindValue(':name', $name, PDO::PARAM_STR);
            $stmt->bindValue(':prefix', $prefix, PDO::PARAM_STR);
            $stmt->bindValue(':hash', $hash, PDO::PARAM_STR);
            $stmt->bindValue(':scopes', $scopesJson, PDO::PARAM_STR);
            $stmt->bindValue(':expires_at', $expiresAt, $expiresAt !== null ? PDO::PARAM_STR : PDO::PARAM_NULL);
            $stmt->execute();
            $row = $stmt->fetch();
            if (!is_array($row)) {
                throw new RuntimeException('Réponse SQL vide après création de la clé MCP.');
            }
            return $row;
        });

        sendJson(201, [
            'token' => mapMcpTokenRowPhp($created),
            'rawToken' => $rawToken,
            'endpointUrl' => resolvePublicMcpEndpointPhp(),
        ]);
    } catch (Throwable $e) {
        error_log('Create MCP token error: ' . $e->getMessage());
        sendMcpDbErrorPhp($e, 'Impossible de créer la clé d’accès ChatGPT.');
    }
}

function handleRevokeMcpToken(string $tokenId): never
{
    $session = requireSession();
    $pdo = requireDatabase();

    if (!isValidUuidPhp($tokenId)) {
        sendJson(400, ['error' => 'Identifiant de clé invalide.']);
    }

    $userId = (string) ($session['uid'] ?? '');
    try {
        $revoked = runWithMcpSchemaRetryPhp($pdo, static function () use ($pdo, $tokenId, $userId): bool {
            $stmt = $pdo->prepare(
                'UPDATE mcp_api_tokens
                 SET revoked_at = now()
                 WHERE id = :id AND CAST(user_id AS TEXT) = :uid AND revoked_at IS NULL
                 RETURNING id'
            );
            $stmt->execute([':id' => $tokenId, ':uid' => $userId]);
            return (bool) $stmt->fetch();
        });
        if (!$revoked) {
            sendJson(404, ['error' => 'Clé introuvable ou déjà révoquée.']);
        }
        sendJson(200, ['ok' => true]);
    } catch (Throwable $e) {
        error_log('Revoke MCP token error: ' . $e->getMessage());
        sendMcpDbErrorPhp($e, 'Impossible de révoquer cette clé.');
    }
}

function handleListPortfolioRevisions(): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $userId = (string) ($session['uid'] ?? '');
    try {
        $revisions = runWithMcpSchemaRetryPhp(
            $pdo,
            static fn(): array => listPortfolioRevisionsPhp($pdo, $userId, null, 25)
        );
        sendJson(200, ['revisions' => $revisions]);
    } catch (Throwable $e) {
        error_log('List portfolio revisions error: ' . $e->getMessage());
        sendMcpDbErrorPhp($e, 'Impossible de charger l’historique des modifications.');
    }
}

function handleRollbackPortfolioRevision(string $revisionId): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $userId = (string) ($session['uid'] ?? '');
    try {
        $result = runWithMcpSchemaRetryPhp(
            $pdo,
            static fn(): ?array => rollbackPortfolioRevisionPhp($pdo, $userId, $revisionId)
        );
        if (!$result) {
            sendJson(404, ['error' => 'Révision introuvable dans votre espace.']);
        }
        sendJson(200, [
            'restored' => true,
            'slug' => (string) ($result['onlineCv']['slug'] ?? ''),
            'updatedAt' => toIsoString(isset($result['onlineCv']['updated_at']) ? (string) $result['onlineCv']['updated_at'] : null),
        ]);
    } catch (Throwable $e) {
        error_log('Rollback portfolio revision error: ' . $e->getMessage());
        sendMcpDbErrorPhp($e, 'Impossible de restaurer cette version.');
    }
}

function handleMcpProtocolRequest(string $method): never
{
    header('Cache-Control: no-store');

    if ($method === 'GET') {
        header('Allow: POST, DELETE, OPTIONS');
        sendJson(405, [
            'jsonrpc' => '2.0',
            'id' => null,
            'error' => ['code' => -32000, 'message' => 'Méthode GET non supportée sur ce point MCP. Utilisez POST.'],
        ]);
    }
    if ($method === 'DELETE') {
        http_response_code(204);
        exit;
    }
    if ($method !== 'POST') {
        sendJson(405, [
            'jsonrpc' => '2.0',
            'id' => null,
            'error' => ['code' => -32000, 'message' => 'Méthode non autorisée.'],
        ]);
    }

    $metaUrl = resolvePublicBaseUrlPhp() . '/.well-known/oauth-protected-resource';
    $ip = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? 'unknown'))[0]);
    $rawToken = extractMcpTokenPhp();
    if ($rawToken === '') {
        if (!checkMcpRateLimitPhp('ip:' . $ip)) {
            sendJson(429, ['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32005, 'message' => 'Trop de requêtes.']]);
        }
        header('WWW-Authenticate: Bearer realm="Wemantche MCP", resource_metadata="' . $metaUrl . '"');
        sendJson(401, [
            'jsonrpc' => '2.0',
            'id' => null,
            'error' => ['code' => -32001, 'message' => 'Clé d’accès MCP requise. Générez-la dans Paramètres > Connexion ChatGPT.'],
        ]);
    }

    if (!str_starts_with($rawToken, 'wmc_mcp_') || strlen($rawToken) < 32 || strlen($rawToken) > 200) {
        if (!checkMcpRateLimitPhp('ip:' . $ip)) {
            sendJson(429, ['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32005, 'message' => 'Trop de requêtes.']]);
        }
        header('WWW-Authenticate: Bearer realm="Wemantche MCP", error="invalid_token", resource_metadata="' . $metaUrl . '"');
        sendJson(401, ['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32001, 'message' => 'Clé d’accès MCP invalide.']]);
    }

    $pdo = requireDatabase();

    $candidateHash = hashMcpTokenPhp($rawToken);
    try {
        $tokRow = runWithMcpSchemaRetryPhp($pdo, static function () use ($pdo, $candidateHash): mixed {
            $tokStmt = $pdo->prepare('SELECT * FROM mcp_api_tokens WHERE token_hash = :hash LIMIT 1');
            $tokStmt->execute([':hash' => $candidateHash]);
            return $tokStmt->fetch();
        });
    } catch (Throwable $e) {
        error_log('MCP PHP token verification error: ' . $e->getMessage());
        sendJson(500, [
            'jsonrpc' => '2.0',
            'id' => null,
            'error' => ['code' => -32603, 'message' => formatMcpDbErrorPhp($e, 'Erreur interne de vérification.')],
        ]);
    }

    if (!$tokRow || !hash_equals((string) $tokRow['token_hash'], $candidateHash) || !empty($tokRow['revoked_at'])) {
        if (!checkMcpRateLimitPhp('ip:' . $ip)) {
            sendJson(429, ['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32005, 'message' => 'Trop de requêtes.']]);
        }
        header('WWW-Authenticate: Bearer realm="Wemantche MCP", error="invalid_token", resource_metadata="' . $metaUrl . '"');
        sendJson(401, ['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32001, 'message' => 'Clé d’accès MCP invalide, expirée ou révoquée.']]);
    }

    if (!empty($tokRow['expires_at']) && strtotime((string) $tokRow['expires_at']) <= time()) {
        header('WWW-Authenticate: Bearer realm="Wemantche MCP", error="invalid_token", resource_metadata="' . $metaUrl . '"');
        sendJson(401, ['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32001, 'message' => 'Clé d’accès MCP expirée.']]);
    }

    $tokenId = (string) $tokRow['id'];
    if (!checkMcpRateLimitPhp('tok:' . $tokenId)) {
        sendJson(429, ['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32005, 'message' => 'Limite de requêtes atteinte pour cette clé.']]);
    }

    try {
        $touch = $pdo->prepare('UPDATE mcp_api_tokens SET last_used_at = now() WHERE id = :id');
        $touch->execute([':id' => $tokenId]);
    } catch (Throwable) {
        // Non-blocking audit timestamp update
    }

    $auth = [
        'userId' => (string) $tokRow['user_id'],
        'tokenId' => $tokenId,
        'scopes' => decodeJsonColumn($tokRow['scopes'] ?? null, ['portfolio:read']),
    ];

    $body = readJsonBody();
    $rpcId = (isset($body['id']) && (is_int($body['id']) || is_string($body['id']))) ? $body['id'] : null;
    $rpcMethod = isset($body['method']) && is_string($body['method']) ? $body['method'] : '';
    $params = isset($body['params']) && is_array($body['params']) ? $body['params'] : [];

    if (($body['jsonrpc'] ?? '') !== '2.0' || $rpcMethod === '') {
        sendJson(400, ['jsonrpc' => '2.0', 'id' => $rpcId, 'error' => ['code' => -32600, 'message' => 'Format JSON-RPC 2.0 requis.']]);
    }

    if ($rpcId === null && str_starts_with($rpcMethod, 'notifications/')) {
        http_response_code(202);
        exit;
    }

    $reqProto = (string) ($_SERVER['HTTP_MCP_PROTOCOL_VERSION'] ?? $params['protocolVersion'] ?? MCP_DEFAULT_PROTOCOL);
    $negotiated = in_array($reqProto, MCP_SUPPORTED_PROTOCOLS, true) ? $reqProto : MCP_DEFAULT_PROTOCOL;
    header('MCP-Protocol-Version: ' . $negotiated);

    switch ($rpcMethod) {
        case 'initialize': {
            $sessionHeader = trim((string) ($_SERVER['HTTP_MCP_SESSION_ID'] ?? ''));
            $sessionId = preg_match('/^[a-zA-Z0-9._-]{8,120}$/', $sessionHeader) === 1
                ? $sessionHeader
                : bin2hex(random_bytes(16));
            header('Mcp-Session-Id: ' . $sessionId);
            sendJson(200, [
                'jsonrpc' => '2.0',
                'id' => $rpcId,
                'result' => [
                    'protocolVersion' => $negotiated,
                    'capabilities' => ['tools' => ['listChanged' => false]],
                    'serverInfo' => ['name' => 'wemantche-portfolio-mcp', 'version' => '1.0.0'],
                ],
            ]);
        }

        case 'ping': {
            sendJson(200, ['jsonrpc' => '2.0', 'id' => $rpcId, 'result' => new stdClass()]);
        }

        case 'tools/list': {
            $canWrite = in_array('portfolio:write', $auth['scopes'], true);
            $tools = [];
            foreach (getMcpToolDefinitionsPhp() as $t) {
                if ($t['requiredScope'] === 'portfolio:read' || $canWrite) {
                    $tools[] = [
                        'name' => $t['name'],
                        'description' => $t['description'],
                        'inputSchema' => $t['inputSchema'],
                    ];
                }
            }
            sendJson(200, ['jsonrpc' => '2.0', 'id' => $rpcId, 'result' => ['tools' => $tools]]);
        }

        case 'tools/call': {
            $toolName = isset($params['name']) && is_string($params['name']) ? trim($params['name']) : '';
            if ($toolName === '') {
                sendJson(400, ['jsonrpc' => '2.0', 'id' => $rpcId, 'error' => ['code' => -32602, 'message' => 'Nom de l’outil (params.name) requis.']]);
            }
            $toolArgs = isset($params['arguments']) && is_array($params['arguments']) ? $params['arguments'] : [];
            try {
                $payload = executeMcpToolPhp($pdo, $toolName, $toolArgs, $auth);
                sendJson(200, [
                    'jsonrpc' => '2.0',
                    'id' => $rpcId,
                    'result' => [
                        'content' => [['type' => 'text', 'text' => json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]],
                        'structuredContent' => $payload,
                        'isError' => false,
                    ],
                ]);
            } catch (McpPhpToolError | ConflictException $e) {
                sendJson(200, [
                    'jsonrpc' => '2.0',
                    'id' => $rpcId,
                    'result' => [
                        'content' => [['type' => 'text', 'text' => $e->getMessage()]],
                        'isError' => true,
                    ],
                ]);
            } catch (Throwable $e) {
                error_log('MCP PHP tool error (' . $toolName . '): ' . $e->getMessage());
                sendJson(500, ['jsonrpc' => '2.0', 'id' => $rpcId, 'error' => ['code' => -32603, 'message' => 'Erreur lors de l’exécution de l’outil.']]);
            }
        }

        default:
            sendJson(404, ['jsonrpc' => '2.0', 'id' => $rpcId, 'error' => ['code' => -32601, 'message' => 'Méthode MCP inconnue : ' . $rpcMethod]]);
    }
}
