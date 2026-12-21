<?php
declare(strict_types=1);

function sanitizeOnlineCvSlug(string $raw): string
{
    $slug = strtolower(trim($raw));
    $translit = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $slug);
    if (is_string($translit) && $translit !== '') {
        $slug = strtolower($translit);
    }
    $slug = (string) preg_replace('/[^a-z0-9]+/', '-', $slug);
    $slug = trim($slug, '-');
    $slug = substr($slug, 0, 60);
    return trim($slug, '-');
}

function mapRowToOnlineCv(array $row): array
{
    return [
        'id' => (string) $row['id'],
        'cvId' => (string) $row['cv_id'],
        'slug' => (string) $row['slug'],
        'title' => (string) $row['title'],
        'isPublic' => (bool) $row['is_public'],
        'showContact' => (bool) $row['show_contact'],
        'allowPdfDownload' => (bool) $row['allow_pdf_download'],
        'viewsCount' => (int) ($row['views_count'] ?? 0),
        'lastViewedAt' => !empty($row['last_viewed_at']) ? toIsoString((string) $row['last_viewed_at']) : null,
        'publishedAt' => toIsoString($row['published_at'] ?? null),
        'updatedAt' => toIsoString($row['updated_at'] ?? null),
    ];
}

function handleListOnlineCvs(): never
{
    $session = requireSession();
    $pdo = requireDatabase();

    $stmt = $pdo->prepare('SELECT * FROM online_cvs WHERE user_id = :uid ORDER BY updated_at DESC');
    $stmt->execute([':uid' => (string) $session['uid']]);
    $items = array_map('mapRowToOnlineCv', $stmt->fetchAll());
    sendJson(200, ['onlineCvs' => $items]);
}

function handleUpsertOnlineCv(): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $body = readJsonBody();

    $userId = (string) $session['uid'];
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

    $cvStmt = $pdo->prepare('SELECT * FROM cv_documents WHERE id = :id AND user_id = :uid LIMIT 1');
    $cvStmt->execute([':id' => $cvId, ':uid' => $userId]);
    $cvRow = $cvStmt->fetch();
    if (!$cvRow) {
        sendJson(404, ['error' => 'Enregistrez d’abord ce CV dans votre espace avant de le publier en ligne.']);
    }

    $slugStmt = $pdo->prepare('SELECT cv_id FROM online_cvs WHERE slug = :slug LIMIT 1');
    $slugStmt->execute([':slug' => $slug]);
    $slugRow = $slugStmt->fetch();
    if ($slugRow && (string) $slugRow['cv_id'] !== $cvId) {
        sendJson(409, ['error' => 'Ce lien personnalisé est déjà utilisé. Choisissez un autre slug.']);
    }

    $snapshot = $snapshotOverride ?? mapRowToCvDocument($cvRow);
    $title = is_string($snapshot['docTitle'] ?? null) && trim($snapshot['docTitle']) !== ''
        ? trim($snapshot['docTitle'])
        : (string) $cvRow['doc_title'];
    $snapshotJson = json_encode($snapshot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';

    $stmt = $pdo->prepare(
        'INSERT INTO online_cvs (
            user_id, cv_id, slug, title, is_public, show_contact,
            allow_pdf_download, snapshot, published_at, updated_at
        ) VALUES (
            :uid, :cv_id, :slug, :title, :is_public, :show_contact,
            :allow_pdf, :snapshot::jsonb, now(), now()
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
    sendJson(200, ['onlineCv' => mapRowToOnlineCv($saved)]);
}

function handleDeleteOnlineCv(string $onlineCvId): never
{
    $session = requireSession();
    $pdo = requireDatabase();

    $stmt = $pdo->prepare('DELETE FROM online_cvs WHERE id = :id AND user_id = :uid RETURNING id');
    $stmt->execute([':id' => $onlineCvId, ':uid' => (string) $session['uid']]);
    if (!$stmt->fetch()) {
        sendJson(404, ['error' => 'CV en ligne introuvable.']);
    }
    sendJson(200, ['ok' => true]);
}

function handleGetPublicOnlineCv(string $rawSlug): never
{
    $pdo = requireDatabase();
    $slug = sanitizeOnlineCvSlug($rawSlug);
    if ($slug === '' || strlen($slug) < 3) {
        sendJson(404, ['error' => 'CV en ligne introuvable.']);
    }

    $stmt = $pdo->prepare('SELECT * FROM online_cvs WHERE slug = :slug AND is_public = true LIMIT 1');
    $stmt->execute([':slug' => $slug]);
    $row = $stmt->fetch();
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
        $upd = $pdo->prepare('UPDATE online_cvs SET views_count = views_count + 1, last_viewed_at = now() WHERE id = :id');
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
    $showContact = (bool) $row['show_contact'];
    if (!$showContact && isset($snapshot['personal']) && is_array($snapshot['personal'])) {
        $snapshot['personal']['email'] = '';
        $snapshot['personal']['phone'] = '';
    }

    sendJson(200, [
        'slug' => (string) $row['slug'],
        'title' => (string) $row['title'],
        'showContact' => $showContact,
        'allowPdfDownload' => (bool) $row['allow_pdf_download'],
        'viewsCount' => ((int) ($row['views_count'] ?? 0)) + 1,
        'publishedAt' => toIsoString($row['published_at'] ?? null),
        'updatedAt' => toIsoString($row['updated_at'] ?? null),
        'snapshot' => $snapshot,
    ]);
}
