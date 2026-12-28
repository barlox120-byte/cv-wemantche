<?php
declare(strict_types=1);

function sanitizeOnlineCvSlug(string $raw): string
{
    $slug = strtolower(trim($raw));
    if (function_exists('iconv')) {
        $translit = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $slug);
        if (is_string($translit) && $translit !== '') {
            $slug = strtolower($translit);
        }
    }
    $slug = (string) preg_replace('/[^a-z0-9]+/', '-', $slug);
    $slug = trim($slug, '-');
    $slug = substr($slug, 0, 60);
    return trim($slug, '-');
}

function detectOnlineCvColumnType(PDO $pdo, string $table, string $column, string $fallback): string
{
    try {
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
    } catch (Throwable) {
        // Fallback below
    }
    return $fallback;
}

function ensureOnlineCvTables(PDO $pdo): void
{
    $userIdType = detectOnlineCvColumnType($pdo, 'users', 'id', 'UUID');
    $cvIdType = detectOnlineCvColumnType($pdo, 'cv_documents', 'id', 'TEXT');
    $hasUsers = false;
    $hasCvDocs = false;
    try {
        $u = $pdo->query("SELECT to_regclass('users')")->fetchColumn();
        $hasUsers = is_string($u) && $u !== '';
        $c = $pdo->query("SELECT to_regclass('cv_documents')")->fetchColumn();
        $hasCvDocs = is_string($c) && $c !== '';
    } catch (Throwable) {
        // Ignore detection errors
    }

    $userFk = $hasUsers ? 'REFERENCES users(id) ON DELETE CASCADE' : '';
    $cvFk = $hasCvDocs ? 'REFERENCES cv_documents(id) ON DELETE CASCADE' : '';

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS online_cvs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id {$userIdType} NOT NULL {$userFk},
            cv_id {$cvIdType} NOT NULL {$cvFk},
            slug TEXT NOT NULL,
            title TEXT NOT NULL,
            is_public BOOLEAN NOT NULL DEFAULT true,
            show_contact BOOLEAN NOT NULL DEFAULT true,
            allow_pdf_download BOOLEAN NOT NULL DEFAULT true,
            is_open_to_work BOOLEAN NOT NULL DEFAULT false,
            availability_status TEXT NOT NULL DEFAULT 'immediate',
            preferred_work_modes JSONB NOT NULL DEFAULT '[]'::jsonb,
            experience_years INTEGER,
            target_sector TEXT,
            salary_expectation TEXT,
            snapshot JSONB NOT NULL,
            views_count INTEGER NOT NULL DEFAULT 0,
            last_viewed_at TIMESTAMPTZ,
            published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    ");

    // Ensure expected columns exist even if an older table definition was present
    $alterStatements = [
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT 'CV en ligne'",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT true",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS show_contact BOOLEAN NOT NULL DEFAULT true",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS allow_pdf_download BOOLEAN NOT NULL DEFAULT true",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS is_open_to_work BOOLEAN NOT NULL DEFAULT false",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS availability_status TEXT NOT NULL DEFAULT 'immediate'",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS preferred_work_modes JSONB NOT NULL DEFAULT '[]'::jsonb",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS experience_years INTEGER",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS target_sector TEXT",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS salary_expectation TEXT",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS snapshot JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS views_count INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS last_viewed_at TIMESTAMPTZ",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ NOT NULL DEFAULT now()",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now()",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()",
        "CREATE UNIQUE INDEX IF NOT EXISTS online_cvs_slug_unique_idx ON online_cvs (slug)",
        "CREATE UNIQUE INDEX IF NOT EXISTS online_cvs_cv_id_unique_idx ON online_cvs (cv_id)",
        "CREATE INDEX IF NOT EXISTS online_cvs_user_updated_idx ON online_cvs (user_id, updated_at DESC)",
        "CREATE INDEX IF NOT EXISTS online_cvs_directory_idx ON online_cvs (is_public, is_open_to_work, updated_at DESC)",
        "CREATE INDEX IF NOT EXISTS online_cvs_sector_idx ON online_cvs (target_sector) WHERE is_public = true AND is_open_to_work = true",
    ];
    foreach ($alterStatements as $sql) {
        try {
            $pdo->exec($sql);
        } catch (Throwable $e) {
            error_log('ensureOnlineCvTables alter warning: ' . $e->getMessage());
        }
    }

    $onlineCvIdType = detectOnlineCvColumnType($pdo, 'online_cvs', 'id', 'UUID');
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS online_cv_views (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            online_cv_id {$onlineCvIdType} NOT NULL REFERENCES online_cvs(id) ON DELETE CASCADE,
            referrer TEXT,
            device_type TEXT NOT NULL DEFAULT 'desktop',
            viewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    ");
    try {
        $pdo->exec("CREATE INDEX IF NOT EXISTS online_cv_views_cv_viewed_idx ON online_cv_views (online_cv_id, viewed_at DESC)");
    } catch (Throwable) {
        // Ignore index error if already present
    }
}

function formatOnlineCvDbError(Throwable $e): string
{
    $code = '';
    if ($e instanceof PDOException) {
        $code = (string) ($e->getCode() ?? '');
    }
    $suffix = $code !== '' ? " (code SQL {$code})" : '';
    return "Erreur base de données sur CV en ligne{$suffix}. Vérifiez que les tables online_cvs et users existent dans la base configurée.";
}

function parsePgBoolPhp(mixed $val, bool $fallback = false): bool
{
    if (is_bool($val)) {
        return $val;
    }
    if (is_int($val)) {
        return $val === 1;
    }
    if (is_string($val)) {
        $lower = strtolower(trim($val));
        if (in_array($lower, ['1', 't', 'true', 'yes', 'on'], true)) {
            return true;
        }
        if (in_array($lower, ['0', 'f', 'false', 'no', 'off', ''], true)) {
            return false;
        }
    }
    return $fallback;
}

function normalizeTalentAvailabilityPhp(mixed $raw): string
{
    if (is_string($raw)) {
        $trimmed = trim($raw);
        if (in_array($trimmed, ['immediate', 'under_1_month', 'listening', 'mission'], true)) {
            return $trimmed;
        }
    }
    return 'immediate';
}

function normalizeTalentWorkModesPhp(mixed $raw): array
{
    if (!is_array($raw)) {
        return [];
    }
    $allowed = ['onsite', 'hybrid', 'remote'];
    $seen = [];
    foreach ($raw as $item) {
        if (!is_string($item)) {
            continue;
        }
        $trimmed = trim($item);
        if (in_array($trimmed, $allowed, true) && !in_array($trimmed, $seen, true)) {
            $seen[] = $trimmed;
        }
    }
    return $seen;
}

function normalizeTalentExperienceYearsPhp(mixed $raw): ?int
{
    if ($raw === null || $raw === '' || is_bool($raw)) {
        return null;
    }
    if (!is_int($raw) && !is_float($raw) && !(is_string($raw) && is_numeric(trim($raw)))) {
        return null;
    }
    $num = (float) $raw;
    if (!is_finite($num)) {
        return null;
    }
    $rounded = (int) round($num);
    if ($rounded < 0 || $rounded > 50) {
        return null;
    }
    return $rounded;
}

function sanitizeTalentOptionalTextPhp(mixed $raw, int $maxLen): ?string
{
    if (!is_string($raw)) {
        return null;
    }
    $clean = trim((string) preg_replace('/\s+/u', ' ', $raw));
    if ($clean === '') {
        return null;
    }
    return onlineCvSubStrPhp($clean, 0, $maxLen);
}

function isSafeTalentImageUrlPhp(mixed $url): bool
{
    if (!is_string($url)) {
        return false;
    }
    $trimmed = trim($url);
    if ($trimmed === '') {
        return false;
    }
    if (str_starts_with($trimmed, '/')) {
        return !str_starts_with($trimmed, '//');
    }
    if (stripos($trimmed, 'data:image/') === 0) {
        return !preg_match('/^data:image\/svg\+xml/i', $trimmed);
    }
    $parts = parse_url($trimmed);
    if (!is_array($parts) || !isset($parts['scheme']) || !isset($parts['host'])) {
        return false;
    }
    $scheme = strtolower((string) $parts['scheme']);
    return $scheme === 'https' || $scheme === 'http';
}

function normalizeTalentSearchTextPhp(string $value): string
{
    $str = trim($value);
    if ($str === '') {
        return '';
    }
    $accentMap = [
        'à' => 'a', 'á' => 'a', 'â' => 'a', 'ã' => 'a', 'ä' => 'a', 'å' => 'a', 'æ' => 'ae',
        'À' => 'a', 'Á' => 'a', 'Â' => 'a', 'Ã' => 'a', 'Ä' => 'a', 'Å' => 'a', 'Æ' => 'ae',
        'ç' => 'c', 'Ç' => 'c',
        'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e',
        'È' => 'e', 'É' => 'e', 'Ê' => 'e', 'Ë' => 'e',
        'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i',
        'Ì' => 'i', 'Í' => 'i', 'Î' => 'i', 'Ï' => 'i',
        'ñ' => 'n', 'Ñ' => 'n',
        'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'õ' => 'o', 'ö' => 'o', 'ø' => 'o', 'œ' => 'oe',
        'Ò' => 'o', 'Ó' => 'o', 'Ô' => 'o', 'Õ' => 'o', 'Ö' => 'o', 'Ø' => 'o', 'Œ' => 'oe',
        'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ü' => 'u',
        'Ù' => 'u', 'Ú' => 'u', 'Û' => 'u', 'Ü' => 'u',
        'ý' => 'y', 'ÿ' => 'y', 'Ý' => 'y', 'Ÿ' => 'y',
        '’' => "'",
    ];
    $str = strtr($str, $accentMap);
    if (class_exists('Normalizer')) {
        $nfd = Normalizer::normalize($str, Normalizer::FORM_D);
        if (is_string($nfd)) {
            $stripped = preg_replace('/\p{Mn}+/u', '', $nfd);
            if (is_string($stripped)) {
                $str = $stripped;
            }
        }
    }
    $str = function_exists('mb_strtolower') ? mb_strtolower($str, 'UTF-8') : strtolower($str);
    return trim($str);
}

function mapRowToOnlineCv(array $row): array
{
    $publishedAt = isset($row['published_at']) && $row['published_at'] !== null ? (string) $row['published_at'] : null;
    $updatedAt = isset($row['updated_at']) && $row['updated_at'] !== null ? (string) $row['updated_at'] : null;
    $lastViewed = isset($row['last_viewed_at']) && $row['last_viewed_at'] !== null && $row['last_viewed_at'] !== ''
        ? (string) $row['last_viewed_at']
        : null;
    $rawModes = decodeJsonColumn($row['preferred_work_modes'] ?? null, []);

    return [
        'id' => (string) ($row['id'] ?? ''),
        'cvId' => (string) ($row['cv_id'] ?? ''),
        'slug' => (string) ($row['slug'] ?? ''),
        'title' => (string) ($row['title'] ?? 'CV en ligne'),
        'isPublic' => parsePgBoolPhp($row['is_public'] ?? true, true),
        'showContact' => parsePgBoolPhp($row['show_contact'] ?? true, true),
        'allowPdfDownload' => parsePgBoolPhp($row['allow_pdf_download'] ?? true, true),
        'isOpenToWork' => parsePgBoolPhp($row['is_open_to_work'] ?? false, false),
        'availabilityStatus' => normalizeTalentAvailabilityPhp($row['availability_status'] ?? null),
        'preferredWorkModes' => normalizeTalentWorkModesPhp($rawModes),
        'experienceYears' => normalizeTalentExperienceYearsPhp($row['experience_years'] ?? null),
        'targetSector' => sanitizeTalentOptionalTextPhp($row['target_sector'] ?? null, 80),
        'salaryExpectation' => sanitizeTalentOptionalTextPhp($row['salary_expectation'] ?? null, 80),
        'viewsCount' => (int) ($row['views_count'] ?? 0),
        'lastViewedAt' => $lastViewed !== null ? toIsoString($lastViewed) : null,
        'publishedAt' => toIsoString($publishedAt),
        'updatedAt' => toIsoString($updatedAt),
    ];
}

function handleListOnlineCvs(): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $userId = (string) ($session['uid'] ?? '');

    try {
        try {
            $stmt = $pdo->prepare('SELECT * FROM online_cvs WHERE CAST(user_id AS TEXT) = :uid ORDER BY updated_at DESC');
            $stmt->execute([':uid' => $userId]);
            $rows = $stmt->fetchAll();
        } catch (PDOException $firstErr) {
            $sqlState = (string) $firstErr->getCode();
            if ($sqlState === '42P01' || $sqlState === '42703') {
                ensureOnlineCvTables($pdo);
                $stmt = $pdo->prepare('SELECT * FROM online_cvs WHERE CAST(user_id AS TEXT) = :uid ORDER BY updated_at DESC');
                $stmt->execute([':uid' => $userId]);
                $rows = $stmt->fetchAll();
            } else {
                throw $firstErr;
            }
        }
        $items = array_map('mapRowToOnlineCv', $rows);
        sendJson(200, ['onlineCvs' => $items]);
    } catch (Throwable $e) {
        error_log('List online CVs error: ' . $e->getMessage());
        sendJson(500, ['error' => formatOnlineCvDbError($e)]);
    }
}

function handleUpsertOnlineCv(): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $body = readJsonBody();

    $userId = (string) ($session['uid'] ?? '');
    $cvId = is_string($body['cvId'] ?? null) ? trim($body['cvId']) : '';
    $rawSlug = is_string($body['slug'] ?? null) ? trim($body['slug']) : '';
    $slug = sanitizeOnlineCvSlug($rawSlug);
    $isPublic = isset($body['isPublic']) ? (bool) $body['isPublic'] : true;
    $showContact = isset($body['showContact']) ? (bool) $body['showContact'] : true;
    $allowPdfDownload = isset($body['allowPdfDownload']) ? (bool) $body['allowPdfDownload'] : true;
    $hasOpenToWork = array_key_exists('isOpenToWork', $body);
    $isOpenToWorkInput = $hasOpenToWork ? (bool) $body['isOpenToWork'] : false;
    $hasAvailability = array_key_exists('availabilityStatus', $body);
    $availabilityInput = $hasAvailability ? normalizeTalentAvailabilityPhp($body['availabilityStatus']) : 'immediate';
    $hasWorkModes = array_key_exists('preferredWorkModes', $body);
    $workModesInput = $hasWorkModes ? normalizeTalentWorkModesPhp($body['preferredWorkModes']) : [];
    $hasExperienceYears = array_key_exists('experienceYears', $body);
    $experienceYearsInput = $hasExperienceYears ? normalizeTalentExperienceYearsPhp($body['experienceYears']) : null;
    $hasTargetSector = array_key_exists('targetSector', $body);
    $targetSectorInput = $hasTargetSector ? sanitizeTalentOptionalTextPhp($body['targetSector'], 80) : null;
    $hasSalaryExpectation = array_key_exists('salaryExpectation', $body);
    $salaryExpectationInput = $hasSalaryExpectation ? sanitizeTalentOptionalTextPhp($body['salaryExpectation'], 80) : null;
    $commitMessage = is_string($body['commitMessage'] ?? null)
        ? sanitizeTalentOptionalTextPhp($body['commitMessage'], 160)
        : null;
    $snapshotOverride = is_array($body['snapshot'] ?? null) ? $body['snapshot'] : null;

    if ($cvId === '') {
        sendJson(400, ['error' => 'Identifiant de CV requis.']);
    }
    if (strlen($slug) < 3 || !preg_match('/^[a-z0-9][a-z0-9-]{2,59}$/', $slug)) {
        sendJson(400, ['error' => 'Choisissez un lien personnalisé valide (3 à 60 caractères, lettres, chiffres ou tirets).']);
    }

    // Enforce active monthly online CV subscription when publishing publicly (admin bypasses)
    if ($isPublic && function_exists('getUserRoleAndSuspensionPhp') && function_exists('getUserActiveEntitlementsPhp')) {
        $roleState = getUserRoleAndSuspensionPhp($pdo, $userId);
        if (($roleState['role'] ?? '') !== 'administrateur') {
            $ent = getUserActiveEntitlementsPhp($pdo, $userId);
            if (empty($ent['hasOnlineCv'])) {
                sendJson(402, [
                    'code' => 'ONLINE_CV_SUBSCRIPTION_REQUIRED',
                    'error' => 'Un Portfolio 30j ou Pass Recherche 90j actif est requis pour publier votre CV en ligne public. Activez-le dans Mon espace → Pass & Achats.',
                ]);
            }
        }
    }

    try {
        try {
            $cvStmt = $pdo->prepare('SELECT * FROM cv_documents WHERE CAST(id AS TEXT) = :id AND CAST(user_id AS TEXT) = :uid LIMIT 1');
            $cvStmt->execute([':id' => $cvId, ':uid' => $userId]);
            $cvRow = $cvStmt->fetch();
        } catch (PDOException $cvErr) {
            if ((string) $cvErr->getCode() === '42P01') {
                sendJson(404, ['error' => 'Enregistrez d’abord ce CV dans votre espace avant de le publier en ligne.']);
            }
            throw $cvErr;
        }

        if (!$cvRow) {
            sendJson(404, ['error' => 'Enregistrez d’abord ce CV dans votre espace avant de le publier en ligne.']);
        }

        $doUpsert = static function () use (
            $pdo,
            $userId,
            $cvId,
            $slug,
            $isPublic,
            $showContact,
            $allowPdfDownload,
            $hasOpenToWork,
            $isOpenToWorkInput,
            $hasAvailability,
            $availabilityInput,
            $hasWorkModes,
            $workModesInput,
            $hasExperienceYears,
            $experienceYearsInput,
            $hasTargetSector,
            $targetSectorInput,
            $hasSalaryExpectation,
            $salaryExpectationInput,
            $commitMessage,
            $snapshotOverride,
            $cvRow
        ): array {
            $slugStmt = $pdo->prepare('SELECT cv_id FROM online_cvs WHERE slug = :slug LIMIT 1');
            $slugStmt->execute([':slug' => $slug]);
            $slugRow = $slugStmt->fetch();
            if ($slugRow && (string) $slugRow['cv_id'] !== $cvId) {
                throw new ConflictException('Ce lien personnalisé est déjà utilisé. Choisissez un autre slug.');
            }

            $existingStmt = $pdo->prepare('SELECT * FROM online_cvs WHERE CAST(cv_id AS TEXT) = :cv_id LIMIT 1');
            $existingStmt->execute([':cv_id' => $cvId]);
            $existingRow = $existingStmt->fetch();
            if ($existingRow) {
                try {
                    if (!onlineCvRelationExistsPhp($pdo, 'portfolio_revisions') && function_exists('ensureMcpTablesPhp')) {
                        ensureMcpTablesPhp($pdo);
                    }
                    $revId = function_exists('generateUuidV4Php') ? generateUuidV4Php() : '';
                    if ($revId !== '') {
                        $prevMeta = json_encode([
                            'slug' => (string) ($existingRow['slug'] ?? ''),
                            'title' => (string) ($existingRow['title'] ?? 'CV en ligne'),
                            'isPublic' => (bool) ($existingRow['is_public'] ?? true),
                            'showContact' => (bool) ($existingRow['show_contact'] ?? true),
                            'allowPdfDownload' => (bool) ($existingRow['allow_pdf_download'] ?? true),
                        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
                        $prevSnap = is_string($existingRow['snapshot'] ?? null)
                            ? (string) $existingRow['snapshot']
                            : (json_encode($existingRow['snapshot'] ?? [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}');
                        $revIns = $pdo->prepare(
                            'INSERT INTO portfolio_revisions (id, online_cv_id, user_id, token_id, action, summary, previous_snapshot, previous_meta)
                             VALUES (:id, :oid, :uid, NULL, :action, :summary, CAST(:snap AS jsonb), CAST(:meta AS jsonb))'
                        );
                        $revIns->execute([
                            ':id' => $revId,
                            ':oid' => (string) $existingRow['id'],
                            ':uid' => $userId,
                            ':action' => $commitMessage !== null ? 'dashboard.commit' : 'dashboard.update',
                            ':summary' => $commitMessage ?? "Mise à jour depuis le tableau de bord ({$slug})",
                            ':snap' => $prevSnap,
                            ':meta' => $prevMeta,
                        ]);
                        $prune = $pdo->prepare(
                            'DELETE FROM portfolio_revisions
                             WHERE CAST(online_cv_id AS TEXT) = :oid
                               AND id NOT IN (
                                 SELECT id FROM portfolio_revisions
                                 WHERE CAST(online_cv_id AS TEXT) = :oid2
                                 ORDER BY created_at DESC
                                 LIMIT 50
                               )'
                        );
                        $prune->execute([':oid' => (string) $existingRow['id'], ':oid2' => (string) $existingRow['id']]);
                    }
                } catch (Throwable $revErr) {
                    error_log('Dashboard PHP revision warning: ' . $revErr->getMessage());
                }
            }

            $snapshot = $snapshotOverride ?? mapRowToCvDocument($cvRow);
            $title = is_string($snapshot['docTitle'] ?? null) && trim($snapshot['docTitle']) !== ''
                ? trim($snapshot['docTitle'])
                : (string) ($cvRow['doc_title'] ?? 'CV en ligne');
            $snapshotJson = json_encode($snapshot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';

            $resolvedOpenToWork = $hasOpenToWork
                ? $isOpenToWorkInput
                : ($existingRow ? parsePgBoolPhp($existingRow['is_open_to_work'] ?? false, false) : false);
            $resolvedAvailability = $hasAvailability
                ? $availabilityInput
                : ($existingRow ? normalizeTalentAvailabilityPhp($existingRow['availability_status'] ?? null) : 'immediate');
            $resolvedWorkModes = $hasWorkModes
                ? $workModesInput
                : ($existingRow ? normalizeTalentWorkModesPhp(decodeJsonColumn($existingRow['preferred_work_modes'] ?? null, [])) : []);
            $resolvedExperienceYears = $hasExperienceYears
                ? $experienceYearsInput
                : ($existingRow ? normalizeTalentExperienceYearsPhp($existingRow['experience_years'] ?? null) : null);
            $resolvedTargetSector = $hasTargetSector
                ? $targetSectorInput
                : ($existingRow ? sanitizeTalentOptionalTextPhp($existingRow['target_sector'] ?? null, 80) : null);
            $resolvedSalaryExpectation = $hasSalaryExpectation
                ? $salaryExpectationInput
                : ($existingRow ? sanitizeTalentOptionalTextPhp($existingRow['salary_expectation'] ?? null, 80) : null);
            $workModesJson = json_encode($resolvedWorkModes, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '[]';

            $stmt = $pdo->prepare(
                'INSERT INTO online_cvs (
                    user_id, cv_id, slug, title, is_public, show_contact,
                    allow_pdf_download, is_open_to_work, availability_status,
                    preferred_work_modes, experience_years, target_sector,
                    salary_expectation, snapshot, published_at, updated_at
                ) VALUES (
                    :uid, :cv_id, :slug, :title, :is_public, :show_contact,
                    :allow_pdf, :is_open_to_work, :availability_status,
                    CAST(:work_modes AS jsonb), :experience_years, :target_sector,
                    :salary_expectation, CAST(:snapshot AS jsonb), now(), now()
                )
                ON CONFLICT (cv_id) DO UPDATE SET
                    slug = EXCLUDED.slug,
                    title = EXCLUDED.title,
                    is_public = EXCLUDED.is_public,
                    show_contact = EXCLUDED.show_contact,
                    allow_pdf_download = EXCLUDED.allow_pdf_download,
                    is_open_to_work = EXCLUDED.is_open_to_work,
                    availability_status = EXCLUDED.availability_status,
                    preferred_work_modes = EXCLUDED.preferred_work_modes,
                    experience_years = EXCLUDED.experience_years,
                    target_sector = EXCLUDED.target_sector,
                    salary_expectation = EXCLUDED.salary_expectation,
                    snapshot = EXCLUDED.snapshot,
                    updated_at = now()
                RETURNING *'
            );
            $stmt->bindValue(':uid', $userId, PDO::PARAM_STR);
            $stmt->bindValue(':cv_id', $cvId, PDO::PARAM_STR);
            $stmt->bindValue(':slug', $slug, PDO::PARAM_STR);
            $stmt->bindValue(':title', $title, PDO::PARAM_STR);
            $stmt->bindValue(':is_public', $isPublic, PDO::PARAM_BOOL);
            $stmt->bindValue(':show_contact', $showContact, PDO::PARAM_BOOL);
            $stmt->bindValue(':allow_pdf', $allowPdfDownload, PDO::PARAM_BOOL);
            $stmt->bindValue(':is_open_to_work', $resolvedOpenToWork, PDO::PARAM_BOOL);
            $stmt->bindValue(':availability_status', $resolvedAvailability, PDO::PARAM_STR);
            $stmt->bindValue(':work_modes', $workModesJson, PDO::PARAM_STR);
            if ($resolvedExperienceYears === null) {
                $stmt->bindValue(':experience_years', null, PDO::PARAM_NULL);
            } else {
                $stmt->bindValue(':experience_years', $resolvedExperienceYears, PDO::PARAM_INT);
            }
            if ($resolvedTargetSector === null) {
                $stmt->bindValue(':target_sector', null, PDO::PARAM_NULL);
            } else {
                $stmt->bindValue(':target_sector', $resolvedTargetSector, PDO::PARAM_STR);
            }
            if ($resolvedSalaryExpectation === null) {
                $stmt->bindValue(':salary_expectation', null, PDO::PARAM_NULL);
            } else {
                $stmt->bindValue(':salary_expectation', $resolvedSalaryExpectation, PDO::PARAM_STR);
            }
            $stmt->bindValue(':snapshot', $snapshotJson, PDO::PARAM_STR);
            $stmt->execute();

            $saved = $stmt->fetch();
            if (!is_array($saved)) {
                throw new RuntimeException('Réponse SQL vide après publication du CV en ligne.');
            }
            return $saved;
        };

        try {
            $saved = $doUpsert();
        } catch (PDOException $firstErr) {
            $sqlState = (string) $firstErr->getCode();
            if ($sqlState === '42P01' || $sqlState === '42703') {
                ensureOnlineCvTables($pdo);
                $saved = $doUpsert();
            } else {
                throw $firstErr;
            }
        }

        sendJson(200, ['onlineCv' => mapRowToOnlineCv($saved)]);
    } catch (ConflictException $e) {
        sendJson(409, ['error' => $e->getMessage()]);
    } catch (Throwable $e) {
        error_log('Upsert online CV error: ' . $e->getMessage());
        sendJson(500, ['error' => formatOnlineCvDbError($e)]);
    }
}

function handleDeleteOnlineCv(string $onlineCvId): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $userId = (string) ($session['uid'] ?? '');

    try {
        try {
            $stmt = $pdo->prepare('DELETE FROM online_cvs WHERE CAST(id AS TEXT) = :id AND CAST(user_id AS TEXT) = :uid RETURNING id');
            $stmt->execute([':id' => $onlineCvId, ':uid' => $userId]);
        } catch (PDOException $firstErr) {
            $sqlState = (string) $firstErr->getCode();
            if ($sqlState === '42P01') {
                ensureOnlineCvTables($pdo);
                sendJson(404, ['error' => 'CV en ligne introuvable.']);
            }
            throw $firstErr;
        }
        if (!$stmt->fetch()) {
            sendJson(404, ['error' => 'CV en ligne introuvable.']);
        }
        sendJson(200, ['ok' => true]);
    } catch (Throwable $e) {
        error_log('Delete online CV error: ' . $e->getMessage());
        sendJson(500, ['error' => formatOnlineCvDbError($e)]);
    }
}

function handleGetPublicOnlineCv(string $rawSlug): never
{
    $pdo = requireDatabase();
    $slug = sanitizeOnlineCvSlug($rawSlug);
    if ($slug === '' || strlen($slug) < 3) {
        sendJson(404, ['error' => 'CV en ligne introuvable.']);
    }

    try {
        try {
            $stmt = $pdo->prepare('SELECT * FROM online_cvs WHERE slug = :slug AND is_public = true LIMIT 1');
            $stmt->execute([':slug' => $slug]);
            $row = $stmt->fetch();
        } catch (PDOException $firstErr) {
            if ((string) $firstErr->getCode() === '42P01' || (string) $firstErr->getCode() === '42703') {
                ensureOnlineCvTables($pdo);
                $stmt = $pdo->prepare('SELECT * FROM online_cvs WHERE slug = :slug AND is_public = true LIMIT 1');
                $stmt->execute([':slug' => $slug]);
                $row = $stmt->fetch();
            } else {
                throw $firstErr;
            }
        }

        if (!$row) {
            sendJson(404, ['error' => 'Ce CV en ligne est introuvable ou a été rendu privé.']);
        }

        $ua = strtolower((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''));
        $deviceType = str_contains($ua, 'mobile') || str_contains($ua, 'android') || str_contains($ua, 'iphone')
            ? 'mobile'
            : (str_contains($ua, 'tablet') || str_contains($ua, 'ipad') ? 'tablet' : 'desktop');
        $referrer = isset($_SERVER['HTTP_REFERER']) && is_string($_SERVER['HTTP_REFERER'])
            ? mb_substr($_SERVER['HTTP_REFERER'], 0, 300, 'UTF-8')
            : null;

        $explicitSource = null;
        foreach (['src', 'utm_source', 'ref'] as $param) {
            if (isset($_GET[$param]) && is_string($_GET[$param]) && trim($_GET[$param]) !== '') {
                $explicitSource = trim($_GET[$param]);
                break;
            }
        }
        $source = classifyTrafficSourcePhp($explicitSource, $referrer);

        try {
            $upd = $pdo->prepare('UPDATE online_cvs SET views_count = views_count + 1, last_viewed_at = now() WHERE CAST(id AS TEXT) = :id');
            $upd->execute([':id' => (string) $row['id']]);

            try {
                $viewIns = $pdo->prepare('INSERT INTO online_cv_views (online_cv_id, referrer, source, device_type) VALUES (:oid, :ref, :src, :dev)');
                $viewIns->execute([':oid' => (string) $row['id'], ':ref' => $referrer, ':src' => $source, ':dev' => $deviceType]);
            } catch (PDOException $vErr) {
                if ((string) $vErr->getCode() === '42703') {
                    ensureOnlineCvEngagementTablesPhp($pdo);
                    $viewIns = $pdo->prepare('INSERT INTO online_cv_views (online_cv_id, referrer, source, device_type) VALUES (:oid, :ref, :src, :dev)');
                    $viewIns->execute([':oid' => (string) $row['id'], ':ref' => $referrer, ':src' => $source, ':dev' => $deviceType]);
                } else {
                    throw $vErr;
                }
            }
        } catch (Throwable $e) {
            error_log('Online CV view tracking error: ' . $e->getMessage());
        }

        $snapshot = json_decode((string) ($row['snapshot'] ?? '{}'), true);
        if (!is_array($snapshot)) {
            $snapshot = [];
        }
        $showContact = (bool) ($row['show_contact'] ?? true);
        if (!$showContact && isset($snapshot['personal']) && is_array($snapshot['personal'])) {
            $snapshot['personal']['email'] = '';
            $snapshot['personal']['phone'] = '';
        }

        $publishedAt = isset($row['published_at']) && $row['published_at'] !== null ? (string) $row['published_at'] : null;
        $updatedAt = isset($row['updated_at']) && $row['updated_at'] !== null ? (string) $row['updated_at'] : null;

        sendJson(200, [
            'slug' => (string) $row['slug'],
            'title' => (string) ($row['title'] ?? 'CV en ligne'),
            'showContact' => $showContact,
            'allowPdfDownload' => (bool) ($row['allow_pdf_download'] ?? true),
            'viewsCount' => ((int) ($row['views_count'] ?? 0)) + 1,
            'publishedAt' => toIsoString($publishedAt),
            'updatedAt' => toIsoString($updatedAt),
            'snapshot' => $snapshot,
        ]);
    } catch (Throwable $e) {
        error_log('Public online CV error: ' . $e->getMessage());
        sendJson(500, ['error' => formatOnlineCvDbError($e)]);
    }
}

// ============================================================================
// Online CV Engagement: Visual History, Contact Messages & Detailed Analytics
// ============================================================================

function classifyTrafficSourcePhp(?string $explicitSource, ?string $referrer): string
{
    $clean = strtolower(trim((string) $explicitSource));
    if ($clean !== '') {
        if ($clean === 'qr' || str_contains($clean, 'qrcode') || str_contains($clean, 'qr-code')) return 'qr';
        if (str_contains($clean, 'linkedin')) return 'linkedin';
        if (str_contains($clean, 'mail') || str_contains($clean, 'newsletter')) return 'email';
        if (str_contains($clean, 'whatsapp') || $clean === 'wa') return 'whatsapp';
        if (str_contains($clean, 'twitter') || $clean === 'x' || str_contains($clean, 'x.com')) return 'twitter';
        if (str_contains($clean, 'facebook') || $clean === 'fb') return 'facebook';
        if (str_contains($clean, 'instagram') || $clean === 'ig') return 'instagram';
        if (str_contains($clean, 'github')) return 'github';
        if (str_contains($clean, 'google') || str_contains($clean, 'bing') || str_contains($clean, 'duckduckgo')) return 'google';
        if ($clean === 'direct') return 'direct';
        return 'other';
    }
    $ref = strtolower(trim((string) $referrer));
    if ($ref === '') return 'direct';
    if (str_contains($ref, 'linkedin.com') || str_contains($ref, 'lnkd.in')) return 'linkedin';
    if (str_contains($ref, 'google.') || str_contains($ref, 'bing.com') || str_contains($ref, 'duckduckgo.com')) return 'google';
    if (str_contains($ref, 't.co/') || str_contains($ref, 'twitter.com') || str_contains($ref, 'x.com')) return 'twitter';
    if (str_contains($ref, 'whatsapp.com') || str_contains($ref, 'wa.me')) return 'whatsapp';
    if (str_contains($ref, 'facebook.com') || str_contains($ref, 'fb.com')) return 'facebook';
    if (str_contains($ref, 'instagram.com')) return 'instagram';
    if (str_contains($ref, 'github.com')) return 'github';
    if (str_contains($ref, 'mail.') || str_contains($ref, 'outlook.') || str_contains($ref, 'gmail.')) return 'email';
    return 'other';
}

function generateOnlineCvUuidPhp(): string
{
    if (function_exists('generateUuidV4Php')) {
        return generateUuidV4Php();
    }
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
}

function onlineCvStrLenPhp(string $value): int
{
    return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
}

function onlineCvSubStrPhp(string $value, int $start, int $length): string
{
    return function_exists('mb_substr') ? mb_substr($value, $start, $length, 'UTF-8') : substr($value, $start, $length);
}

function onlineCvRelationExistsPhp(PDO $pdo, string $table): bool
{
    try {
        $stmt = $pdo->prepare('SELECT to_regclass(:tbl)');
        $stmt->execute([':tbl' => $table]);
        $val = $stmt->fetchColumn();
        return is_string($val) && $val !== '';
    } catch (Throwable) {
        return false;
    }
}

function execOnlineCvCreateWithFallbackPhp(PDO $pdo, callable $buildSql): void
{
    $attempts = [
        [true, true],
        [false, true],
        [false, false],
    ];
    $lastErr = null;
    foreach ($attempts as [$useDefaultUuid, $useFks]) {
        try {
            $pdo->exec((string) $buildSql($useDefaultUuid, $useFks));
            return;
        } catch (PDOException $e) {
            $lastErr = $e;
            $code = (string) ($e->getCode() ?? '');
            if (in_array($code, ['42883', '42804', '42830', '42P01'], true)) {
                continue;
            }
            throw $e;
        }
    }
    if ($lastErr instanceof Throwable) {
        throw $lastErr;
    }
}

function formatOnlineCvContactErrorPhp(Throwable $e): string
{
    $code = $e instanceof PDOException ? (string) ($e->getCode() ?? '') : '';
    if ($code === '42P01') {
        return 'Le formulaire de contact n’est pas encore initialisé dans PostgreSQL (code SQL 42P01). Exécutez la migration database/migrations/online_cv_engagement_and_history.sql.';
    }
    if ($code === '42703') {
        return 'La table des messages est obsolète dans PostgreSQL (colonne manquante, code SQL 42703). Exécutez database/migrations/online_cv_engagement_and_history.sql.';
    }
    if ($code === '42501') {
        return 'Droits PostgreSQL insuffisants pour enregistrer le message (code SQL 42501). Exécutez database/migrations/online_cv_engagement_and_history.sql avec un compte administrateur.';
    }
    if ($code === '42883') {
        return 'Fonction PostgreSQL manquante (ex. gen_random_uuid, code SQL 42883). Exécutez database/migrations/online_cv_engagement_and_history.sql.';
    }
    if ($code !== '') {
        return "Impossible d’envoyer votre message pour le moment (code SQL {$code}).";
    }
    return 'Impossible d’envoyer votre message pour le moment.';
}

function ensureOnlineCvEngagementTablesPhp(PDO $pdo): void
{
    static $ready = false;
    if ($ready) return;

    $hasViews = onlineCvRelationExistsPhp($pdo, 'online_cv_views');
    $hasMessages = onlineCvRelationExistsPhp($pdo, 'online_cv_messages');
    $hasEvents = onlineCvRelationExistsPhp($pdo, 'online_cv_events');

    if ($hasViews) {
        try {
            $pdo->exec("ALTER TABLE online_cv_views ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'direct'");
        } catch (Throwable) {
            // Ignore permission or duplicate column errors on existing tables
        }
    }

    if ($hasMessages && $hasEvents) {
        $ready = true;
        return;
    }

    $hasOnlineCvs = onlineCvRelationExistsPhp($pdo, 'online_cvs');
    $hasUsers = onlineCvRelationExistsPhp($pdo, 'users');
    $onlineCvIdType = detectOnlineCvColumnType($pdo, 'online_cvs', 'id', 'UUID');
    $userIdType = detectOnlineCvColumnType($pdo, 'users', 'id', 'UUID');

    if (!$hasMessages) {
        execOnlineCvCreateWithFallbackPhp(
            $pdo,
            static function (bool $useDefaultUuid, bool $useFks) use ($onlineCvIdType, $userIdType, $hasOnlineCvs, $hasUsers): string {
                $idDef = $useDefaultUuid ? 'UUID PRIMARY KEY DEFAULT gen_random_uuid()' : 'UUID PRIMARY KEY';
                $onlineCvFk = ($useFks && $hasOnlineCvs) ? ' REFERENCES online_cvs(id) ON DELETE CASCADE' : '';
                $userFk = ($useFks && $hasUsers) ? ' REFERENCES users(id) ON DELETE CASCADE' : '';
                return "
                    CREATE TABLE IF NOT EXISTS online_cv_messages (
                        id {$idDef},
                        online_cv_id {$onlineCvIdType} NOT NULL{$onlineCvFk},
                        user_id {$userIdType} NOT NULL{$userFk},
                        sender_name TEXT NOT NULL,
                        sender_email TEXT NOT NULL,
                        company TEXT,
                        subject TEXT,
                        message TEXT NOT NULL,
                        is_read BOOLEAN NOT NULL DEFAULT false,
                        ip_hash TEXT,
                        source TEXT NOT NULL DEFAULT 'web',
                        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                    )
                ";
            }
        );
        try {
            $pdo->exec("CREATE INDEX IF NOT EXISTS online_cv_messages_user_created_idx ON online_cv_messages (user_id, created_at DESC)");
            $pdo->exec("CREATE INDEX IF NOT EXISTS online_cv_messages_cv_created_idx ON online_cv_messages (online_cv_id, created_at DESC)");
        } catch (Throwable) {}
    }

    $eventsReady = $hasEvents;
    if (!$hasEvents) {
        try {
            execOnlineCvCreateWithFallbackPhp(
                $pdo,
                static function (bool $useDefaultUuid, bool $useFks) use ($onlineCvIdType, $hasOnlineCvs): string {
                    $idDef = $useDefaultUuid ? 'UUID PRIMARY KEY DEFAULT gen_random_uuid()' : 'UUID PRIMARY KEY';
                    $onlineCvFk = ($useFks && $hasOnlineCvs) ? ' REFERENCES online_cvs(id) ON DELETE CASCADE' : '';
                    return "
                        CREATE TABLE IF NOT EXISTS online_cv_events (
                            id {$idDef},
                            online_cv_id {$onlineCvIdType} NOT NULL{$onlineCvFk},
                            event_type TEXT NOT NULL,
                            target_label TEXT,
                            source TEXT NOT NULL DEFAULT 'direct',
                            device_type TEXT NOT NULL DEFAULT 'desktop',
                            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                        )
                    ";
                }
            );
            $eventsReady = true;
            try {
                $pdo->exec("CREATE INDEX IF NOT EXISTS online_cv_events_cv_created_idx ON online_cv_events (online_cv_id, created_at DESC)");
            } catch (Throwable) {}
        } catch (Throwable $evTableErr) {
            error_log('ensureOnlineCvEngagementTablesPhp online_cv_events warning: ' . $evTableErr->getMessage());
        }
    }

    // Best-effort column sync for legacy tables
    foreach ([
        "ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS company TEXT",
        "ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS subject TEXT",
        "ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT false",
        "ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS ip_hash TEXT",
        "ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'web'",
        "ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()",
        "ALTER TABLE online_cv_events ADD COLUMN IF NOT EXISTS target_label TEXT",
        "ALTER TABLE online_cv_events ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'direct'",
        "ALTER TABLE online_cv_events ADD COLUMN IF NOT EXISTS device_type TEXT NOT NULL DEFAULT 'desktop'",
        "ALTER TABLE online_cv_events ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()",
    ] as $alterSql) {
        try {
            $pdo->exec($alterSql);
        } catch (Throwable) {
            // Ignore permission or duplicate column errors
        }
    }

    if ($eventsReady) {
        $ready = true;
    }
}

function getOnlineCvAnalyticsPhp(PDO $pdo, string $userId, string $onlineCvId, int $days = 30): ?array
{
    ensureOnlineCvEngagementTablesPhp($pdo);
    $safeDays = ($days === 7 || $days === 90) ? $days : 30;

    $stmt = $pdo->prepare('SELECT id, views_count FROM online_cvs WHERE CAST(id AS TEXT) = :id AND CAST(user_id AS TEXT) = :uid LIMIT 1');
    $stmt->execute([':id' => $onlineCvId, ':uid' => $userId]);
    $ownerCv = $stmt->fetch();
    if (!$ownerCv) {
        return null;
    }

    $since = (new DateTimeImmutable('today UTC'))->modify('-' . ($safeDays - 1) . ' days');
    $sinceIso = $since->format('Y-m-d\TH:i:s\Z');

    $vStmt = $pdo->prepare('SELECT viewed_at, referrer, source, device_type FROM online_cv_views WHERE CAST(online_cv_id AS TEXT) = :oid AND viewed_at >= :since');
    $vStmt->execute([':oid' => $onlineCvId, ':since' => $sinceIso]);
    $viewsRows = $vStmt->fetchAll();

    $eStmt = $pdo->prepare('SELECT event_type, target_label, created_at FROM online_cv_events WHERE CAST(online_cv_id AS TEXT) = :oid AND created_at >= :since');
    $eStmt->execute([':oid' => $onlineCvId, ':since' => $sinceIso]);
    $eventRows = $eStmt->fetchAll();

    $mStmt = $pdo->prepare('SELECT count(*)::int AS total, count(*) FILTER (WHERE is_read = false)::int AS unread FROM online_cv_messages WHERE CAST(online_cv_id AS TEXT) = :oid');
    $mStmt->execute([':oid' => $onlineCvId]);
    $msgCounts = $mStmt->fetch() ?: ['total' => 0, 'unread' => 0];

    $dayMap = [];
    for ($i = 0; $i < $safeDays; $i++) {
        $key = $since->modify("+{$i} days")->format('Y-m-d');
        $dayMap[$key] = ['views' => 0, 'clicks' => 0];
    }

    $sourceMap = [];
    $deviceMap = [];
    foreach ($viewsRows as $v) {
        $dKey = substr(toIsoString((string) ($v['viewed_at'] ?? '')), 0, 10);
        if (isset($dayMap[$dKey])) {
            $dayMap[$dKey]['views']++;
        }
        $rawSrc = (string) ($v['source'] ?? 'direct');
        $src = ($rawSrc !== '' && $rawSrc !== 'direct')
            ? $rawSrc
            : classifyTrafficSourcePhp(null, isset($v['referrer']) ? (string) $v['referrer'] : null);
        $sourceMap[$src] = ($sourceMap[$src] ?? 0) + 1;
        $dev = (string) ($v['device_type'] ?? 'desktop');
        $deviceMap[$dev] = ($deviceMap[$dev] ?? 0) + 1;
    }

    $clickTypeMap = [];
    $targetMap = [];
    foreach ($eventRows as $e) {
        $dKey = substr(toIsoString((string) ($e['created_at'] ?? '')), 0, 10);
        if (isset($dayMap[$dKey])) {
            $dayMap[$dKey]['clicks']++;
        }
        $type = (string) ($e['event_type'] ?? 'other');
        $clickTypeMap[$type] = ($clickTypeMap[$type] ?? 0) + 1;
        $label = isset($e['target_label']) ? trim((string) $e['target_label']) : '';
        if ($label !== '') {
            $tk = $type . '::' . $label;
            if (!isset($targetMap[$tk])) {
                $targetMap[$tk] = ['label' => $label, 'type' => $type, 'count' => 0];
            }
            $targetMap[$tk]['count']++;
        }
    }

    $viewsByDay = [];
    foreach ($dayMap as $date => $val) {
        $viewsByDay[] = ['date' => $date, 'views' => $val['views'], 'clicks' => $val['clicks']];
    }
    arsort($sourceMap);
    $sources = [];
    foreach ($sourceMap as $src => $cnt) {
        $sources[] = ['source' => $src, 'count' => $cnt];
    }
    arsort($deviceMap);
    $devices = [];
    foreach ($deviceMap as $dev => $cnt) {
        $devices[] = ['device' => $dev, 'count' => $cnt];
    }
    arsort($clickTypeMap);
    $clicksByType = [];
    foreach ($clickTypeMap as $type => $cnt) {
        $clicksByType[] = ['type' => $type, 'count' => $cnt];
    }
    $topTargets = array_values($targetMap);
    usort($topTargets, static fn(array $a, array $b): int => $b['count'] <=> $a['count']);
    $topTargets = array_slice($topTargets, 0, 8);

    return [
        'onlineCvId' => $onlineCvId,
        'days' => $safeDays,
        'totalViews' => (int) ($ownerCv['views_count'] ?? 0),
        'periodViews' => count($viewsRows),
        'totalClicks' => count($eventRows),
        'totalMessages' => (int) ($msgCounts['total'] ?? 0),
        'unreadMessages' => (int) ($msgCounts['unread'] ?? 0),
        'viewsByDay' => $viewsByDay,
        'sources' => $sources,
        'devices' => $devices,
        'clicksByType' => $clicksByType,
        'topTargets' => $topTargets,
    ];
}

function listOnlineCvMessagesPhp(PDO $pdo, string $userId, string $onlineCvId, bool $unreadOnly = false, int $limit = 80): array
{
    ensureOnlineCvEngagementTablesPhp($pdo);
    $safeLimit = max(1, min(100, $limit));
    $sql = 'SELECT * FROM online_cv_messages WHERE CAST(user_id AS TEXT) = :uid AND CAST(online_cv_id AS TEXT) = :oid';
    if ($unreadOnly) {
        $sql .= ' AND is_read = false';
    }
    $sql .= ' ORDER BY created_at DESC LIMIT ' . $safeLimit;
    $stmt = $pdo->prepare($sql);
    $stmt->execute([':uid' => $userId, ':oid' => $onlineCvId]);
    $rows = $stmt->fetchAll();

    $uStmt = $pdo->prepare('SELECT count(*)::int FROM online_cv_messages WHERE CAST(user_id AS TEXT) = :uid AND CAST(online_cv_id AS TEXT) = :oid AND is_read = false');
    $uStmt->execute([':uid' => $userId, ':oid' => $onlineCvId]);
    $unreadCount = (int) $uStmt->fetchColumn();

    $messages = array_map(static fn(array $r): array => [
        'id' => (string) $r['id'],
        'onlineCvId' => (string) $r['online_cv_id'],
        'senderName' => (string) $r['sender_name'],
        'senderEmail' => (string) $r['sender_email'],
        'company' => $r['company'] !== null ? (string) $r['company'] : null,
        'subject' => $r['subject'] !== null ? (string) $r['subject'] : null,
        'message' => (string) $r['message'],
        'isRead' => (bool) $r['is_read'],
        'source' => (string) ($r['source'] ?? 'web'),
        'createdAt' => toIsoString((string) ($r['created_at'] ?? '')),
    ], $rows);

    return ['messages' => $messages, 'unreadCount' => $unreadCount];
}

function handleListOnlineCvRevisions(string $onlineCvId): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $userId = (string) ($session['uid'] ?? '');
    try {
        if (!onlineCvRelationExistsPhp($pdo, 'portfolio_revisions') && function_exists('ensureMcpTablesPhp')) {
            ensureMcpTablesPhp($pdo);
        }
        $stmt = $pdo->prepare(
            'SELECT r.id, r.online_cv_id, o.slug AS portfolio_slug, o.title AS portfolio_title,
                    r.action, r.summary, r.previous_snapshot, r.previous_meta, r.token_id, r.created_at
             FROM portfolio_revisions r
             INNER JOIN online_cvs o ON o.id = r.online_cv_id
             WHERE CAST(r.user_id AS TEXT) = :uid AND CAST(r.online_cv_id AS TEXT) = :oid
             ORDER BY r.created_at DESC
             LIMIT 50'
        );
        $stmt->execute([':uid' => $userId, ':oid' => $onlineCvId]);
        $rows = $stmt->fetchAll();
        $revisions = array_map(static function (array $r): array {
            $snap = decodeJsonColumn($r['previous_snapshot'] ?? null, []);
            $meta = decodeJsonColumn($r['previous_meta'] ?? null, []);
            $action = (string) ($r['action'] ?? '');
            $tokenId = $r['token_id'] ?? null;
            return [
                'id' => (string) $r['id'],
                'onlineCvId' => (string) $r['online_cv_id'],
                'portfolioSlug' => (string) ($r['portfolio_slug'] ?? ''),
                'portfolioTitle' => (string) ($r['portfolio_title'] ?? ''),
                'action' => $action,
                'summary' => (string) ($r['summary'] ?? ''),
                'previousSnapshot' => $snap,
                'previousMeta' => [
                    'slug' => (string) ($meta['slug'] ?? ''),
                    'title' => (string) ($meta['title'] ?? 'CV en ligne'),
                    'isPublic' => (bool) ($meta['isPublic'] ?? true),
                    'showContact' => (bool) ($meta['showContact'] ?? true),
                    'allowPdfDownload' => (bool) ($meta['allowPdfDownload'] ?? true),
                ],
                'isMcp' => ($tokenId !== null && $tokenId !== '') || (!str_starts_with($action, 'dashboard.') && $action !== 'rollback_portfolio_revision'),
                'createdAt' => toIsoString((string) ($r['created_at'] ?? '')),
            ];
        }, $rows);
        sendJson(200, ['revisions' => $revisions]);
    } catch (Throwable $e) {
        error_log('List online CV revisions error: ' . $e->getMessage());
        sendJson(500, ['error' => 'Impossible de charger l’historique des versions.']);
    }
}

function handleRollbackOnlineCvRevision(string $onlineCvId, string $revisionId): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $userId = (string) ($session['uid'] ?? '');
    try {
        if (!function_exists('rollbackPortfolioRevisionPhp')) {
            sendJson(503, ['error' => 'Restauration indisponible.']);
        }
        $result = rollbackPortfolioRevisionPhp($pdo, $userId, $revisionId, null, $onlineCvId);
        if (!$result) {
            sendJson(404, ['error' => 'Version introuvable.']);
        }
        $saved = $result['onlineCv'];
        $snapshot = decodeJsonColumn($saved['snapshot'] ?? null, []);
        sendJson(200, [
            'ok' => true,
            'onlineCv' => mapRowToOnlineCv($saved),
            'snapshot' => $snapshot,
            'newRevisionId' => (string) ($result['newRevisionId'] ?? ''),
            'slugConflict' => (bool) ($result['slugConflict'] ?? false),
            'requestedSlug' => (string) ($result['requestedSlug'] ?? ''),
        ]);
    } catch (Throwable $e) {
        error_log('Rollback online CV revision error: ' . $e->getMessage());
        sendJson(500, ['error' => 'Impossible de restaurer cette version.']);
    }
}

function handleGetOnlineCvAnalytics(string $onlineCvId): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $userId = (string) ($session['uid'] ?? '');
    $days = isset($_GET['days']) ? (int) $_GET['days'] : 30;
    try {
        $analytics = getOnlineCvAnalyticsPhp($pdo, $userId, $onlineCvId, $days);
        if ($analytics === null) {
            sendJson(404, ['error' => 'CV en ligne introuvable.']);
        }
        sendJson(200, ['analytics' => $analytics]);
    } catch (Throwable $e) {
        error_log('Online CV analytics error: ' . $e->getMessage());
        sendJson(500, ['error' => 'Impossible de charger les statistiques.']);
    }
}

function handleListOnlineCvMessages(string $onlineCvId): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $userId = (string) ($session['uid'] ?? '');
    $unreadOnly = isset($_GET['unreadOnly']) && in_array((string) $_GET['unreadOnly'], ['1', 'true'], true);
    try {
        $data = listOnlineCvMessagesPhp($pdo, $userId, $onlineCvId, $unreadOnly, 80);
        sendJson(200, $data);
    } catch (Throwable $e) {
        error_log('List online CV messages error: ' . $e->getMessage());
        sendJson(500, ['error' => 'Impossible de charger les messages.']);
    }
}

function handleUpdateOnlineCvMessage(string $onlineCvId, string $messageId): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $userId = (string) ($session['uid'] ?? '');
    $body = readJsonBody();
    $isRead = !empty($body['isRead']);
    try {
        ensureOnlineCvEngagementTablesPhp($pdo);
        $stmt = $pdo->prepare('UPDATE online_cv_messages SET is_read = :read WHERE CAST(id AS TEXT) = :id AND CAST(user_id AS TEXT) = :uid AND CAST(online_cv_id AS TEXT) = :oid RETURNING id');
        $stmt->bindValue(':read', $isRead, PDO::PARAM_BOOL);
        $stmt->bindValue(':id', $messageId, PDO::PARAM_STR);
        $stmt->bindValue(':uid', $userId, PDO::PARAM_STR);
        $stmt->bindValue(':oid', $onlineCvId, PDO::PARAM_STR);
        $stmt->execute();
        if (!$stmt->fetch()) {
            sendJson(404, ['error' => 'Message introuvable.']);
        }
        sendJson(200, ['ok' => true, 'isRead' => $isRead]);
    } catch (Throwable $e) {
        error_log('Update online CV message error: ' . $e->getMessage());
        sendJson(500, ['error' => 'Impossible de mettre à jour le message.']);
    }
}

function handleDeleteOnlineCvMessage(string $onlineCvId, string $messageId): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $userId = (string) ($session['uid'] ?? '');
    try {
        ensureOnlineCvEngagementTablesPhp($pdo);
        $stmt = $pdo->prepare('DELETE FROM online_cv_messages WHERE CAST(id AS TEXT) = :id AND CAST(user_id AS TEXT) = :uid AND CAST(online_cv_id AS TEXT) = :oid RETURNING id');
        $stmt->execute([':id' => $messageId, ':uid' => $userId, ':oid' => $onlineCvId]);
        if (!$stmt->fetch()) {
            sendJson(404, ['error' => 'Message introuvable.']);
        }
        sendJson(200, ['ok' => true]);
    } catch (Throwable $e) {
        error_log('Delete online CV message error: ' . $e->getMessage());
        sendJson(500, ['error' => 'Impossible de supprimer le message.']);
    }
}

function handleTrackPublicOnlineCvEvent(string $rawSlug): never
{
    $pdo = requireDatabase();
    $slug = sanitizeOnlineCvSlug($rawSlug);
    $body = readJsonBody();
    $eventType = is_string($body['eventType'] ?? null) ? trim($body['eventType']) : '';
    $allowed = ['pdf_download', 'email_click', 'phone_click', 'project_click', 'social_click', 'contact_submit'];
    if (strlen($slug) < 3 || !in_array($eventType, $allowed, true)) {
        sendJson(400, ['error' => 'Événement invalide.']);
    }
    try {
        ensureOnlineCvEngagementTablesPhp($pdo);
        $stmt = $pdo->prepare('SELECT id FROM online_cvs WHERE slug = :slug AND is_public = true LIMIT 1');
        $stmt->execute([':slug' => $slug]);
        $row = $stmt->fetch();
        if (!$row) {
            sendJson(200, ['ok' => true]);
        }
        $ua = strtolower((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''));
        $deviceType = str_contains($ua, 'mobile') || str_contains($ua, 'android') || str_contains($ua, 'iphone')
            ? 'mobile'
            : (str_contains($ua, 'tablet') || str_contains($ua, 'ipad') ? 'tablet' : 'desktop');
        $explicitSource = is_string($body['source'] ?? null) ? $body['source'] : null;
        $referrer = isset($_SERVER['HTTP_REFERER']) && is_string($_SERVER['HTTP_REFERER']) ? $_SERVER['HTTP_REFERER'] : null;
        $source = classifyTrafficSourcePhp($explicitSource, $referrer);
        $targetLabel = is_string($body['targetLabel'] ?? null) ? mb_substr(trim($body['targetLabel']), 0, 120, 'UTF-8') : null;

        $ins = $pdo->prepare('INSERT INTO online_cv_events (id, online_cv_id, event_type, target_label, source, device_type) VALUES (:id, :oid, :type, :label, :src, :dev)');
        $ins->execute([
            ':id' => generateOnlineCvUuidPhp(),
            ':oid' => (string) $row['id'],
            ':type' => $eventType,
            ':label' => $targetLabel !== '' ? $targetLabel : null,
            ':src' => $source,
            ':dev' => $deviceType,
        ]);
        sendJson(200, ['ok' => true]);
    } catch (Throwable $e) {
        error_log('Track public event error: ' . $e->getMessage());
        sendJson(200, ['ok' => true]);
    }
}

function handleSubmitPublicOnlineCvContact(string $rawSlug): never
{
    $pdo = requireDatabase();
    $slug = sanitizeOnlineCvSlug($rawSlug);
    if (strlen($slug) < 3) {
        sendJson(404, ['error' => 'CV en ligne introuvable.']);
    }
    $body = readJsonBody();

    // Anti-spam honeypot
    $hp = is_string($body['website_hp'] ?? null) ? trim($body['website_hp']) : '';
    if ($hp !== '') {
        sendJson(200, ['ok' => true]);
    }
    // Anti-spam timing check
    $startedAtMs = isset($body['formStartedAt']) ? (float) $body['formStartedAt'] : 0.0;
    if ($startedAtMs > 0 && ((microtime(true) * 1000) - $startedAtMs) < 1200) {
        sendJson(429, ['error' => 'Envoi trop rapide. Veuillez réessayer dans un instant.']);
    }

    $senderName = is_string($body['name'] ?? null) ? trim($body['name']) : '';
    $senderEmail = is_string($body['email'] ?? null) ? trim($body['email']) : '';
    $company = is_string($body['company'] ?? null) ? trim($body['company']) : '';
    $subject = is_string($body['subject'] ?? null) ? trim($body['subject']) : '';
    $message = is_string($body['message'] ?? null) ? trim($body['message']) : '';
    $source = classifyTrafficSourcePhp(is_string($body['source'] ?? null) ? $body['source'] : 'direct', null);

    if (onlineCvStrLenPhp($senderName) < 2 || onlineCvStrLenPhp($senderName) > 120) {
        sendJson(400, ['error' => 'Veuillez indiquer votre nom (2 à 120 caractères).']);
    }
    if (!filter_var($senderEmail, FILTER_VALIDATE_EMAIL) || onlineCvStrLenPhp($senderEmail) > 180) {
        sendJson(400, ['error' => 'Veuillez indiquer une adresse e-mail valide.']);
    }
    if (onlineCvStrLenPhp($message) < 10 || onlineCvStrLenPhp($message) > 3000) {
        sendJson(400, ['error' => 'Votre message doit contenir entre 10 et 3000 caractères.']);
    }

    try {
        ensureOnlineCvEngagementTablesPhp($pdo);
        $stmt = $pdo->prepare('SELECT id, user_id, title, is_public, show_contact, snapshot FROM online_cvs WHERE slug = :slug AND is_public = true LIMIT 1');
        $stmt->execute([':slug' => $slug]);
        $cv = $stmt->fetch();
        if (!$cv) {
            sendJson(404, ['error' => 'Ce CV en ligne est introuvable ou privé.']);
        }
        if (!(bool) ($cv['show_contact'] ?? true)) {
            sendJson(403, ['error' => 'Le formulaire de contact est désactivé sur ce CV.']);
        }

        $clientIp = '';
        if (isset($_SERVER['HTTP_X_FORWARDED_FOR']) && is_string($_SERVER['HTTP_X_FORWARDED_FOR'])) {
            $clientIp = trim(explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'])[0]);
        } else {
            $clientIp = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
        }
        $ipHash = hash('sha256', 'wmcv-contact:' . $clientIp);

        $sinceWindow = gmdate('Y-m-d\TH:i:s\Z', time() - 900);
        $rStmt = $pdo->prepare('SELECT count(*)::int FROM online_cv_messages WHERE CAST(online_cv_id AS TEXT) = :oid AND ip_hash = :iph AND created_at >= :since');
        $rStmt->execute([':oid' => (string) $cv['id'], ':iph' => $ipHash, ':since' => $sinceWindow]);
        if ((int) $rStmt->fetchColumn() >= 5) {
            sendJson(429, ['error' => 'Trop de messages envoyés récemment. Veuillez réessayer dans quelques minutes.']);
        }

        $msgId = generateOnlineCvUuidPhp();
        $ins = $pdo->prepare(
            'INSERT INTO online_cv_messages (id, online_cv_id, user_id, sender_name, sender_email, company, subject, message, is_read, ip_hash, source)
             VALUES (:id, :oid, :uid, :name, :email, :company, :subject, :msg, false, :iph, :src)'
        );
        $ins->execute([
            ':id' => $msgId,
            ':oid' => (string) $cv['id'],
            ':uid' => (string) $cv['user_id'],
            ':name' => onlineCvSubStrPhp($senderName, 0, 120),
            ':email' => onlineCvSubStrPhp($senderEmail, 0, 180),
            ':company' => $company !== '' ? onlineCvSubStrPhp($company, 0, 120) : null,
            ':subject' => $subject !== '' ? onlineCvSubStrPhp($subject, 0, 160) : null,
            ':msg' => onlineCvSubStrPhp($message, 0, 3000),
            ':iph' => $ipHash,
            ':src' => $source,
        ]);

        // Best-effort analytics event (never fails a saved contact message)
        try {
            $ev = $pdo->prepare('INSERT INTO online_cv_events (id, online_cv_id, event_type, target_label, source, device_type) VALUES (:id, :oid, :type, :label, :src, :dev)');
            $ev->execute([
                ':id' => generateOnlineCvUuidPhp(),
                ':oid' => (string) $cv['id'],
                ':type' => 'contact_submit',
                ':label' => $company !== '' ? onlineCvSubStrPhp($company, 0, 80) : 'Formulaire de contact',
                ':src' => $source,
                ':dev' => 'desktop',
            ]);
        } catch (Throwable $evErr) {
            error_log('PHP contact analytics event warning: ' . $evErr->getMessage());
        }

        // Best-effort SMTP email notification
        try {
            $ownerStmt = $pdo->prepare('SELECT email, full_name FROM users WHERE CAST(id AS TEXT) = :uid LIMIT 1');
            $ownerStmt->execute([':uid' => (string) $cv['user_id']]);
            $owner = $ownerStmt->fetch();
            $snap = decodeJsonColumn($cv['snapshot'] ?? null, []);
            $ownerEmail = (is_array($owner) && !empty($owner['email']))
                ? (string) $owner['email']
                : (string) ($snap['personal']['email'] ?? '');
            $ownerName = (is_array($owner) && !empty($owner['full_name']))
                ? (string) $owner['full_name']
                : (string) ($snap['personal']['fullName'] ?? 'Candidat');
            if ($ownerEmail !== '' && function_exists('sendOnlineCvContactNotificationEmailPhp')) {
                sendOnlineCvContactNotificationEmailPhp(
                    $ownerEmail,
                    $ownerName,
                    (string) ($cv['title'] ?? 'CV en ligne'),
                    $senderName,
                    $senderEmail,
                    $company !== '' ? $company : null,
                    $subject !== '' ? $subject : null,
                    $message
                );
            }
        } catch (Throwable $mailErr) {
            error_log('PHP contact notification email warning: ' . $mailErr->getMessage());
        }

        sendJson(201, ['ok' => true, 'id' => $msgId]);
    } catch (Throwable $e) {
        error_log('Submit public contact error: ' . $e->getMessage());
        sendJson(500, ['error' => formatOnlineCvContactErrorPhp($e)]);
    }
}

// ============================================================================
// Public Talent Directory (Opt-In Recruiter Discovery)
// ============================================================================

function buildPublicTalentProfilePhp(array $row): array
{
    $snap = decodeJsonColumn($row['snapshot'] ?? null, []);
    $personal = is_array($snap['personal'] ?? null) ? $snap['personal'] : [];
    $rowTitle = isset($row['title']) ? (string) $row['title'] : '';

    $fullName = sanitizeTalentOptionalTextPhp($personal['fullName'] ?? null, 120)
        ?? sanitizeTalentOptionalTextPhp($rowTitle, 120)
        ?? 'Profil candidat';
    $title = sanitizeTalentOptionalTextPhp($personal['title'] ?? null, 140)
        ?? sanitizeTalentOptionalTextPhp($rowTitle, 140)
        ?? 'Professionnel';
    $location = sanitizeTalentOptionalTextPhp($personal['location'] ?? null, 100) ?? '';
    $summary = sanitizeTalentOptionalTextPhp($personal['summary'] ?? null, 420) ?? '';
    $heroGalleryPhoto = null;
    $portfolioData = is_array($snap['portfolioData'] ?? null) ? $snap['portfolioData'] : [];
    $galleryImages = is_array($portfolioData['galleryImages'] ?? null) ? $portfolioData['galleryImages'] : [];
    foreach ($galleryImages as $img) {
        if (!is_array($img)) {
            continue;
        }
        if (($img['slot'] ?? '') === 'hero' && isSafeTalentImageUrlPhp($img['url'] ?? null)) {
            $heroGalleryPhoto = trim((string) $img['url']);
            break;
        }
    }
    $rawPhoto = $heroGalleryPhoto ?? ($personal['photoDataUrl'] ?? null);
    $photoDataUrl = isSafeTalentImageUrlPhp($rawPhoto) ? trim((string) $rawPhoto) : null;

    $skills = [];
    if (is_array($snap['skills'] ?? null)) {
        foreach ($snap['skills'] as $sk) {
            if (!is_array($sk)) {
                continue;
            }
            $name = sanitizeTalentOptionalTextPhp($sk['name'] ?? null, 50);
            if ($name !== null) {
                $skills[] = $name;
                if (count($skills) >= 12) {
                    break;
                }
            }
        }
    }

    $languages = [];
    if (is_array($snap['languages'] ?? null)) {
        foreach ($snap['languages'] as $lang) {
            if (!is_array($lang)) {
                continue;
            }
            $name = sanitizeTalentOptionalTextPhp($lang['name'] ?? null, 40);
            if ($name === null) {
                continue;
            }
            $level = sanitizeTalentOptionalTextPhp($lang['level'] ?? null, 40) ?? '';
            $languages[] = ['name' => $name, 'level' => $level];
            if (count($languages) >= 6) {
                break;
            }
        }
    }

    $experiences = [];
    if (is_array($snap['experiences'] ?? null)) {
        foreach ($snap['experiences'] as $exp) {
            if (!is_array($exp)) {
                continue;
            }
            $role = sanitizeTalentOptionalTextPhp($exp['role'] ?? null, 120);
            $company = sanitizeTalentOptionalTextPhp($exp['company'] ?? null, 120);
            if ($role === null && $company === null) {
                continue;
            }
            $item = [
                'role' => $role ?? 'Poste',
                'company' => $company ?? '',
                'period' => sanitizeTalentOptionalTextPhp($exp['period'] ?? null, 60) ?? '',
                'description' => sanitizeTalentOptionalTextPhp($exp['description'] ?? null, 320) ?? '',
            ];
            $expLoc = sanitizeTalentOptionalTextPhp($exp['location'] ?? null, 80);
            if ($expLoc !== null) {
                $item['location'] = $expLoc;
            }
            $experiences[] = $item;
            if (count($experiences) >= 5) {
                break;
            }
        }
    }

    $education = [];
    if (is_array($snap['education'] ?? null)) {
        foreach ($snap['education'] as $ed) {
            if (!is_array($ed)) {
                continue;
            }
            $degree = sanitizeTalentOptionalTextPhp($ed['degree'] ?? null, 120);
            $school = sanitizeTalentOptionalTextPhp($ed['school'] ?? null, 120);
            if ($degree === null && $school === null) {
                continue;
            }
            $education[] = [
                'degree' => $degree ?? 'Diplôme',
                'school' => $school ?? '',
                'year' => sanitizeTalentOptionalTextPhp($ed['year'] ?? null, 30) ?? '',
            ];
            if (count($education) >= 4) {
                break;
            }
        }
    }

    $rawModes = decodeJsonColumn($row['preferred_work_modes'] ?? null, []);
    $updatedAtRaw = isset($row['updated_at']) && $row['updated_at'] !== null ? (string) $row['updated_at'] : null;

    $profile = [
        'slug' => (string) ($row['slug'] ?? ''),
        'fullName' => $fullName,
        'title' => $title,
        'location' => $location,
        'summary' => $summary,
        'skills' => $skills,
        'languages' => $languages,
        'experiences' => $experiences,
        'education' => $education,
        'availabilityStatus' => normalizeTalentAvailabilityPhp($row['availability_status'] ?? null),
        'preferredWorkModes' => normalizeTalentWorkModesPhp($rawModes),
        'experienceYears' => normalizeTalentExperienceYearsPhp($row['experience_years'] ?? null),
        'targetSector' => sanitizeTalentOptionalTextPhp($row['target_sector'] ?? null, 80),
        'salaryExpectation' => sanitizeTalentOptionalTextPhp($row['salary_expectation'] ?? null, 80),
        'showContact' => parsePgBoolPhp($row['show_contact'] ?? true, true),
        'allowPdfDownload' => parsePgBoolPhp($row['allow_pdf_download'] ?? true, true),
        'viewsCount' => max(0, (int) ($row['views_count'] ?? 0)),
        'updatedAt' => toIsoString($updatedAtRaw),
    ];

    if ($photoDataUrl !== null) {
        $profile['photoDataUrl'] = $photoDataUrl;
    }

    return $profile;
}

function matchesTalentFiltersPhp(array $profile, array $filters): bool
{
    $qNorm = normalizeTalentSearchTextPhp((string) ($filters['q'] ?? ''));
    if ($qNorm !== '') {
        $tokens = preg_split('/\s+/u', $qNorm, -1, PREG_SPLIT_NO_EMPTY);
        $parts = [
            (string) ($profile['fullName'] ?? ''),
            (string) ($profile['title'] ?? ''),
            (string) ($profile['location'] ?? ''),
            (string) ($profile['summary'] ?? ''),
            (string) ($profile['targetSector'] ?? ''),
        ];
        foreach (($profile['skills'] ?? []) as $sk) {
            $parts[] = (string) $sk;
        }
        foreach (($profile['experiences'] ?? []) as $exp) {
            $parts[] = ((string) ($exp['role'] ?? '')) . ' ' . ((string) ($exp['company'] ?? '')) . ' ' . ((string) ($exp['description'] ?? ''));
        }
        foreach (($profile['education'] ?? []) as $ed) {
            $parts[] = ((string) ($ed['degree'] ?? '')) . ' ' . ((string) ($ed['school'] ?? ''));
        }
        $haystack = normalizeTalentSearchTextPhp(implode(' ', $parts));
        if (is_array($tokens)) {
            foreach ($tokens as $tok) {
                if (!str_contains($haystack, $tok)) {
                    return false;
                }
            }
        }
    }

    $locNorm = normalizeTalentSearchTextPhp((string) ($filters['location'] ?? ''));
    if ($locNorm !== '') {
        if (!str_contains(normalizeTalentSearchTextPhp((string) ($profile['location'] ?? '')), $locNorm)) {
            return false;
        }
    }

    $skillNorm = normalizeTalentSearchTextPhp((string) ($filters['skill'] ?? ''));
    if ($skillNorm !== '') {
        $hasSkill = false;
        foreach (($profile['skills'] ?? []) as $sk) {
            if (str_contains(normalizeTalentSearchTextPhp((string) $sk), $skillNorm)) {
                $hasSkill = true;
                break;
            }
        }
        if (!$hasSkill) {
            return false;
        }
    }

    $sector = trim((string) ($filters['sector'] ?? ''));
    if ($sector !== '' && $sector !== 'all') {
        $sectorNorm = normalizeTalentSearchTextPhp($sector);
        if (normalizeTalentSearchTextPhp((string) ($profile['targetSector'] ?? '')) !== $sectorNorm) {
            return false;
        }
    }

    $availability = trim((string) ($filters['availability'] ?? ''));
    if ($availability !== '' && $availability !== 'all') {
        if ((string) ($profile['availabilityStatus'] ?? '') !== $availability) {
            return false;
        }
    }

    $workMode = trim((string) ($filters['workMode'] ?? ''));
    if ($workMode !== '' && $workMode !== 'all') {
        $modes = is_array($profile['preferredWorkModes'] ?? null) ? $profile['preferredWorkModes'] : [];
        if (!in_array($workMode, $modes, true)) {
            return false;
        }
    }

    $minExp = $filters['minExp'] ?? null;
    if (is_int($minExp) && $minExp > 0) {
        $expYears = $profile['experienceYears'] ?? null;
        if (!is_int($expYears) || $expYears < $minExp) {
            return false;
        }
    }

    return true;
}

function sortTalentProfilesPhp(array &$profiles, string $sort): void
{
    if ($sort === 'experience') {
        usort($profiles, static function (array $a, array $b): int {
            $expA = is_int($a['experienceYears'] ?? null) ? $a['experienceYears'] : -1;
            $expB = is_int($b['experienceYears'] ?? null) ? $b['experienceYears'] : -1;
            if ($expB !== $expA) {
                return $expB <=> $expA;
            }
            return strcmp((string) ($b['updatedAt'] ?? ''), (string) ($a['updatedAt'] ?? ''));
        });
        return;
    }

    if ($sort === 'views') {
        usort($profiles, static function (array $a, array $b): int {
            $vA = (int) ($a['viewsCount'] ?? 0);
            $vB = (int) ($b['viewsCount'] ?? 0);
            if ($vB !== $vA) {
                return $vB <=> $vA;
            }
            return strcmp((string) ($b['updatedAt'] ?? ''), (string) ($a['updatedAt'] ?? ''));
        });
        return;
    }

    usort($profiles, static function (array $a, array $b): int {
        return strcmp((string) ($b['updatedAt'] ?? ''), (string) ($a['updatedAt'] ?? ''));
    });
}

function buildTalentFacetListPhp(array $counts, int $limit): array
{
    $list = [];
    foreach ($counts as $value => $count) {
        $list[] = ['value' => (string) $value, 'count' => (int) $count];
    }
    usort($list, static function (array $a, array $b): int {
        if ($b['count'] !== $a['count']) {
            return $b['count'] <=> $a['count'];
        }
        return strcasecmp($a['value'], $b['value']);
    });
    return array_slice($list, 0, $limit);
}

function handleSearchPublicTalents(): never
{
    $pdo = requireDatabase();

    $q = is_string($_GET['q'] ?? null) ? onlineCvSubStrPhp($_GET['q'], 0, 120) : '';
    $location = is_string($_GET['location'] ?? null) ? onlineCvSubStrPhp($_GET['location'], 0, 80) : '';
    $skill = is_string($_GET['skill'] ?? null) ? onlineCvSubStrPhp($_GET['skill'], 0, 60) : '';
    $sector = is_string($_GET['sector'] ?? null) ? onlineCvSubStrPhp($_GET['sector'], 0, 80) : '';
    $availability = is_string($_GET['availability'] ?? null) ? onlineCvSubStrPhp($_GET['availability'], 0, 30) : '';
    $workMode = is_string($_GET['workMode'] ?? null) ? onlineCvSubStrPhp($_GET['workMode'], 0, 20) : '';

    $minExp = null;
    if (isset($_GET['minExp']) && is_numeric($_GET['minExp'])) {
        $rawMin = (int) floor((float) $_GET['minExp']);
        if ($rawMin > 0) {
            $minExp = min(50, $rawMin);
        }
    }

    $rawSort = is_string($_GET['sort'] ?? null) ? trim($_GET['sort']) : 'recent';
    $sort = in_array($rawSort, ['recent', 'experience', 'views'], true) ? $rawSort : 'recent';

    $limit = 18;
    if (isset($_GET['limit']) && is_numeric($_GET['limit'])) {
        $limit = min(48, max(1, (int) floor((float) $_GET['limit'])));
    }

    $offset = 0;
    if (isset($_GET['offset']) && is_numeric($_GET['offset'])) {
        $offset = max(0, (int) floor((float) $_GET['offset']));
    }

    try {
        $sql = 'SELECT slug, title, show_contact, allow_pdf_download, availability_status,
                       preferred_work_modes, experience_years, target_sector, salary_expectation,
                       views_count, updated_at, snapshot
                FROM online_cvs
                WHERE is_public = true AND is_open_to_work = true
                ORDER BY updated_at DESC
                LIMIT 250';

        try {
            $stmt = $pdo->prepare($sql);
            $stmt->execute();
            $rows = $stmt->fetchAll();
        } catch (PDOException $firstErr) {
            $sqlState = (string) $firstErr->getCode();
            if ($sqlState === '42P01' || $sqlState === '42703') {
                ensureOnlineCvTables($pdo);
                $stmt = $pdo->prepare($sql);
                $stmt->execute();
                $rows = $stmt->fetchAll();
            } else {
                throw $firstErr;
            }
        }

        $allProfiles = [];
        foreach ($rows as $row) {
            if (is_array($row)) {
                $allProfiles[] = buildPublicTalentProfilePhp($row);
            }
        }

        $sectorCounts = [];
        $locationCounts = [];
        $skillCounts = [];
        $immediateCount = 0;

        foreach ($allProfiles as $profile) {
            if (($profile['availabilityStatus'] ?? '') === 'immediate') {
                $immediateCount += 1;
            }
            $sec = $profile['targetSector'] ?? null;
            if (is_string($sec) && $sec !== '') {
                $sectorCounts[$sec] = ($sectorCounts[$sec] ?? 0) + 1;
            }
            $loc = $profile['location'] ?? '';
            if (is_string($loc) && $loc !== '') {
                $locationCounts[$loc] = ($locationCounts[$loc] ?? 0) + 1;
            }
            $profileSkills = array_slice(is_array($profile['skills'] ?? null) ? $profile['skills'] : [], 0, 8);
            foreach ($profileSkills as $sk) {
                if (is_string($sk) && $sk !== '') {
                    $skillCounts[$sk] = ($skillCounts[$sk] ?? 0) + 1;
                }
            }
        }

        $filters = [
            'q' => $q,
            'location' => $location,
            'skill' => $skill,
            'sector' => $sector,
            'availability' => $availability,
            'workMode' => $workMode,
            'minExp' => $minExp,
        ];

        $matched = [];
        foreach ($allProfiles as $profile) {
            if (matchesTalentFiltersPhp($profile, $filters)) {
                $matched[] = $profile;
            }
        }

        sortTalentProfilesPhp($matched, $sort);
        $items = array_slice($matched, $offset, $limit);

        sendJson(200, [
            'items' => $items,
            'total' => count($matched),
            'limit' => $limit,
            'offset' => $offset,
            'facets' => [
                'sectors' => buildTalentFacetListPhp($sectorCounts, 20),
                'locations' => buildTalentFacetListPhp($locationCounts, 20),
                'topSkills' => buildTalentFacetListPhp($skillCounts, 16),
                'totalDirectoryProfiles' => count($allProfiles),
                'immediateCount' => $immediateCount,
            ],
        ]);
    } catch (Throwable $e) {
        error_log('Public talents directory error: ' . $e->getMessage());
        sendJson(500, ['error' => 'Erreur lors de la recherche de talents.']);
    }
}


