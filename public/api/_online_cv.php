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
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS snapshot JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS views_count INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS last_viewed_at TIMESTAMPTZ",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ NOT NULL DEFAULT now()",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now()",
        "ALTER TABLE online_cvs ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()",
        "CREATE UNIQUE INDEX IF NOT EXISTS online_cvs_slug_unique_idx ON online_cvs (slug)",
        "CREATE UNIQUE INDEX IF NOT EXISTS online_cvs_cv_id_unique_idx ON online_cvs (cv_id)",
        "CREATE INDEX IF NOT EXISTS online_cvs_user_updated_idx ON online_cvs (user_id, updated_at DESC)",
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

function mapRowToOnlineCv(array $row): array
{
    $publishedAt = isset($row['published_at']) && $row['published_at'] !== null ? (string) $row['published_at'] : null;
    $updatedAt = isset($row['updated_at']) && $row['updated_at'] !== null ? (string) $row['updated_at'] : null;
    $lastViewed = isset($row['last_viewed_at']) && $row['last_viewed_at'] !== null && $row['last_viewed_at'] !== ''
        ? (string) $row['last_viewed_at']
        : null;

    return [
        'id' => (string) ($row['id'] ?? ''),
        'cvId' => (string) ($row['cv_id'] ?? ''),
        'slug' => (string) ($row['slug'] ?? ''),
        'title' => (string) ($row['title'] ?? 'CV en ligne'),
        'isPublic' => (bool) ($row['is_public'] ?? true),
        'showContact' => (bool) ($row['show_contact'] ?? true),
        'allowPdfDownload' => (bool) ($row['allow_pdf_download'] ?? true),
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
    $snapshotOverride = is_array($body['snapshot'] ?? null) ? $body['snapshot'] : null;

    if ($cvId === '') {
        sendJson(400, ['error' => 'Identifiant de CV requis.']);
    }
    if (strlen($slug) < 3 || !preg_match('/^[a-z0-9][a-z0-9-]{2,59}$/', $slug)) {
        sendJson(400, ['error' => 'Choisissez un lien personnalisé valide (3 à 60 caractères, lettres, chiffres ou tirets).']);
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

        $doUpsert = static function () use ($pdo, $userId, $cvId, $slug, $isPublic, $showContact, $allowPdfDownload, $snapshotOverride, $cvRow): array {
            $slugStmt = $pdo->prepare('SELECT cv_id FROM online_cvs WHERE slug = :slug LIMIT 1');
            $slugStmt->execute([':slug' => $slug]);
            $slugRow = $slugStmt->fetch();
            if ($slugRow && (string) $slugRow['cv_id'] !== $cvId) {
                throw new ConflictException('Ce lien personnalisé est déjà utilisé. Choisissez un autre slug.');
            }

            $snapshot = $snapshotOverride ?? mapRowToCvDocument($cvRow);
            $title = is_string($snapshot['docTitle'] ?? null) && trim($snapshot['docTitle']) !== ''
                ? trim($snapshot['docTitle'])
                : (string) ($cvRow['doc_title'] ?? 'CV en ligne');
            $snapshotJson = json_encode($snapshot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';

            $stmt = $pdo->prepare(
                'INSERT INTO online_cvs (
                    user_id, cv_id, slug, title, is_public, show_contact,
                    allow_pdf_download, snapshot, published_at, updated_at
                ) VALUES (
                    :uid, :cv_id, :slug, :title, :is_public, :show_contact,
                    :allow_pdf, CAST(:snapshot AS jsonb), now(), now()
                )
                ON CONFLICT (cv_id) DO UPDATE SET
                    slug = EXCLUDED.slug,
                    title = EXCLUDED.title,
                    is_public = EXCLUDED.is_public,
                    show_contact = EXCLUDED.show_contact,
                    allow_pdf_download = EXCLUDED.allow_pdf_download,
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

        try {
            $upd = $pdo->prepare('UPDATE online_cvs SET views_count = views_count + 1, last_viewed_at = now() WHERE CAST(id AS TEXT) = :id');
            $upd->execute([':id' => (string) $row['id']]);

            $viewIns = $pdo->prepare('INSERT INTO online_cv_views (online_cv_id, referrer, device_type) VALUES (:oid, :ref, :dev)');
            $viewIns->execute([':oid' => (string) $row['id'], ':ref' => $referrer, ':dev' => $deviceType]);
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
