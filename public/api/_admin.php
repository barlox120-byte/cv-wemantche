<?php
declare(strict_types=1);

function generateAdminUuidPhp(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
}

function sanitizeExportArrayPhp(mixed $value): mixed
{
    $secretKeys = [
        'passwordhash', 'password_hash', 'tokenhash', 'token_hash',
        'codehash', 'code_hash', 'iphash', 'ip_hash', 'password', 'secret',
    ];
    if (!is_array($value)) {
        return $value;
    }
    $isAssoc = array_keys($value) !== range(0, count($value) - 1);
    if (!$isAssoc) {
        return array_map('sanitizeExportArrayPhp', $value);
    }
    $out = [];
    foreach ($value as $k => $v) {
        if (in_array(strtolower((string) $k), $secretKeys, true)) {
            continue;
        }
        $out[$k] = sanitizeExportArrayPhp($v);
    }
    return $out;
}

function ensureAdminSchemaPhp(PDO $pdo): void
{
    static $ready = false;
    if ($ready) {
        return;
    }
    $ready = true;
    try {
        $pdo->exec('ALTER TABLE users ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT false');
        $pdo->exec('ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ');
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS admin_audit_logs (
                id UUID PRIMARY KEY,
                admin_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
                action TEXT NOT NULL,
                target_type TEXT NOT NULL,
                target_id TEXT,
                details JSONB NOT NULL DEFAULT \'{}\'::jsonb,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )'
        );
        $pdo->exec('CREATE INDEX IF NOT EXISTS admin_audit_logs_created_idx ON admin_audit_logs (created_at DESC)');
        $pdo->exec('CREATE INDEX IF NOT EXISTS admin_audit_logs_admin_idx ON admin_audit_logs (admin_user_id, created_at DESC)');
    } catch (Throwable $e) {
        error_log('Admin schema bootstrap skipped: ' . $e->getMessage());
    }
}

function getUserRoleAndSuspensionPhp(PDO $pdo, string $userId): array
{
    try {
        $stmt = $pdo->prepare('SELECT role, COALESCE(is_suspended, false) AS is_suspended FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $userId]);
        $row = $stmt->fetch();
        if (!$row) {
            return ['role' => null, 'isSuspended' => false];
        }
        return [
            'role' => ($row['role'] ?? '') === 'administrateur' ? 'administrateur' : 'utilisateur',
            'isSuspended' => filter_var($row['is_suspended'] ?? false, FILTER_VALIDATE_BOOLEAN),
        ];
    } catch (Throwable) {
        $stmt = $pdo->prepare('SELECT role FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $userId]);
        $row = $stmt->fetch();
        if (!$row) {
            return ['role' => null, 'isSuspended' => false];
        }
        return [
            'role' => ($row['role'] ?? '') === 'administrateur' ? 'administrateur' : 'utilisateur',
            'isSuspended' => false,
        ];
    }
}

function touchUserLastLoginPhp(PDO $pdo, string $userId): void
{
    try {
        $stmt = $pdo->prepare('UPDATE users SET last_login_at = now() WHERE id = :id');
        $stmt->execute([':id' => $userId]);
    } catch (Throwable) {
        // Best-effort tracking if migration not applied yet
    }
}

function requireAdminPhp(PDO $pdo): array
{
    $session = requireSession();
    ensureAdminSchemaPhp($pdo);
    $uid = (string) ($session['uid'] ?? '');
    if ($uid === '') {
        sendJson(401, ['error' => 'Session invalide.']);
    }
    $state = getUserRoleAndSuspensionPhp($pdo, $uid);
    if ($state['role'] === null) {
        sendJson(401, ['error' => 'Compte introuvable.']);
    }
    if ($state['isSuspended']) {
        sendJson(403, ['error' => 'Ce compte administrateur est suspendu.']);
    }
    if ($state['role'] !== 'administrateur') {
        sendJson(403, ['error' => 'Accès réservé aux administrateurs.']);
    }
    $session['role'] = 'administrateur';
    return $session;
}

function logAdminAuditPhp(
    PDO $pdo,
    string $adminUserId,
    string $action,
    string $targetType,
    ?string $targetId = null,
    array $details = []
): void {
    try {
        $safe = sanitizeExportArrayPhp($details);
        $stmt = $pdo->prepare(
            'INSERT INTO admin_audit_logs (id, admin_user_id, action, target_type, target_id, details, created_at)
             VALUES (:id, :admin_id, :action, :target_type, :target_id, :details::jsonb, now())'
        );
        $stmt->execute([
            ':id' => generateAdminUuidPhp(),
            ':admin_id' => $adminUserId,
            ':action' => $action,
            ':target_type' => $targetType,
            ':target_id' => $targetId,
            ':details' => json_encode($safe, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}',
        ]);
    } catch (Throwable $e) {
        error_log('Admin audit log failed: ' . $e->getMessage());
    }
}

function getAdminPlatformStatusPhp(): array
{
    $fedapayKey = cfg('FEDAPAY_SECRET_KEY');
    $groqKey = cfg('GROQ_API_KEY') !== '' ? cfg('GROQ_API_KEY') : cfg('GROQ_API');
    $geminiKey = cfg('GEMINI_API_KEY');
    return [
        'databaseConnected' => true,
        'smtpConfigured' => function_exists('isSmtpConfigured') ? isSmtpConfigured() : false,
        'fedapayConfigured' => $fedapayKey !== '',
        'fedapayEnv' => cfg('FEDAPAY_ENV', 'live'),
        'groqConfigured' => $groqKey !== '',
        'geminiConfigured' => $geminiKey !== '',
    ];
}

function adminUserSelectSqlPhp(): string
{
    return '
        SELECT
            u.id,
            u.email,
            u.username,
            u.full_name,
            u.role,
            u.email_verified,
            COALESCE(u.is_suspended, false) AS is_suspended,
            u.last_login_at,
            u.created_at,
            u.updated_at,
            COALESCE((
                SELECT ct.balance_after
                FROM credit_transactions ct
                WHERE ct.user_id = u.id
                ORDER BY ct.created_at DESC, ct.id DESC
                LIMIT 1
            ), 0) AS credits_balance,
            (SELECT COUNT(*)::int FROM cv_documents c WHERE c.user_id = u.id) AS cvs_count,
            (SELECT COUNT(*)::int FROM cover_letters l WHERE l.user_id = u.id) AS letters_count,
            (SELECT COUNT(*)::int FROM online_cvs o WHERE o.user_id = u.id) AS online_cvs_count,
            (SELECT COUNT(*)::int FROM job_applications a WHERE a.user_id = u.id) AS applications_count,
            COALESCE((
                SELECT SUM(fp.amount_xof)::int
                FROM fedapay_payments fp
                WHERE fp.user_id = u.id AND fp.status = \'approved\'
            ), 0) AS total_spent_xof
        FROM users u
    ';
}

function mapAdminUserRowPhp(array $r): array
{
    return [
        'id' => (string) $r['id'],
        'email' => (string) $r['email'],
        'username' => isset($r['username']) && $r['username'] !== null ? (string) $r['username'] : null,
        'fullName' => (string) ($r['full_name'] ?? ''),
        'role' => ($r['role'] ?? '') === 'administrateur' ? 'administrateur' : 'utilisateur',
        'emailVerified' => filter_var($r['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN),
        'isSuspended' => filter_var($r['is_suspended'] ?? false, FILTER_VALIDATE_BOOLEAN),
        'lastLoginAt' => !empty($r['last_login_at']) ? toIsoString($r['last_login_at']) : null,
        'createdAt' => toIsoString($r['created_at'] ?? null),
        'updatedAt' => toIsoString($r['updated_at'] ?? null),
        'creditsBalance' => (int) ($r['credits_balance'] ?? 0),
        'cvsCount' => (int) ($r['cvs_count'] ?? 0),
        'lettersCount' => (int) ($r['letters_count'] ?? 0),
        'onlineCvsCount' => (int) ($r['online_cvs_count'] ?? 0),
        'applicationsCount' => (int) ($r['applications_count'] ?? 0),
        'totalSpentXof' => (int) ($r['total_spent_xof'] ?? 0),
    ];
}

function mapAdminPaymentRowPhp(array $r): array
{
    return [
        'id' => (string) $r['id'],
        'userId' => (string) $r['user_id'],
        'userName' => (string) ($r['user_name'] ?? ''),
        'userEmail' => (string) ($r['user_email'] ?? ''),
        'fedapayTxId' => (string) $r['fedapay_tx_id'],
        'packId' => (string) $r['pack_id'],
        'credits' => (int) ($r['credits'] ?? 0),
        'amountXof' => (int) ($r['amount_xof'] ?? 0),
        'currency' => (string) ($r['currency'] ?? 'XOF'),
        'status' => (string) ($r['status'] ?? 'pending'),
        'paymentMode' => isset($r['payment_mode']) && $r['payment_mode'] !== null ? (string) $r['payment_mode'] : null,
        'creditedTxId' => isset($r['credited_tx_id']) && $r['credited_tx_id'] !== null ? (string) $r['credited_tx_id'] : null,
        'failureReason' => isset($r['failure_reason']) && $r['failure_reason'] !== null ? (string) $r['failure_reason'] : null,
        'paidAt' => !empty($r['paid_at']) ? toIsoString($r['paid_at']) : null,
        'createdAt' => toIsoString($r['created_at'] ?? null),
        'updatedAt' => toIsoString($r['updated_at'] ?? null),
    ];
}

function fetchAdminAuditLogsPhp(PDO $pdo, int $limit = 100): array
{
    $stmt = $pdo->prepare(
        'SELECT a.id, a.admin_user_id, a.action, a.target_type, a.target_id, a.details, a.created_at,
                COALESCE(u.full_name, \'Système\') AS admin_name,
                COALESCE(u.email, \'\') AS admin_email
         FROM admin_audit_logs a
         LEFT JOIN users u ON u.id = a.admin_user_id
         ORDER BY a.created_at DESC
         LIMIT :lim'
    );
    $stmt->bindValue(':lim', max(1, min(300, $limit)), PDO::PARAM_INT);
    $stmt->execute();
    $rows = $stmt->fetchAll();
    return array_map(static function (array $r): array {
        $details = decodeJsonColumn($r['details'] ?? null, []);
        return [
            'id' => (string) $r['id'],
            'adminUserId' => !empty($r['admin_user_id']) ? (string) $r['admin_user_id'] : null,
            'adminName' => (string) ($r['admin_name'] ?? 'Système'),
            'adminEmail' => (string) ($r['admin_email'] ?? ''),
            'action' => (string) $r['action'],
            'targetType' => (string) $r['target_type'],
            'targetId' => !empty($r['target_id']) ? (string) $r['target_id'] : null,
            'details' => is_array($details) ? sanitizeExportArrayPhp($details) : [],
            'createdAt' => toIsoString($r['created_at'] ?? null),
        ];
    }, $rows);
}

function fetchAdminPaymentsPhp(PDO $pdo, string $status = 'all', string $search = '', int $limit = 120): array
{
    $where = [];
    $params = [];
    if ($status !== '' && $status !== 'all') {
        $where[] = 'fp.status = :status';
        $params[':status'] = $status;
    }
    if (trim($search) !== '') {
        $where[] = '(LOWER(fp.fedapay_tx_id) LIKE :q OR LOWER(u.email) LIKE :q OR LOWER(u.full_name) LIKE :q OR LOWER(fp.pack_id) LIKE :q)';
        $params[':q'] = '%' . strtolower(trim($search)) . '%';
    }
    $sql = 'SELECT fp.*, u.full_name AS user_name, u.email AS user_email
            FROM fedapay_payments fp
            JOIN users u ON u.id = fp.user_id'
        . ($where ? ' WHERE ' . implode(' AND ', $where) : '')
        . ' ORDER BY fp.created_at DESC LIMIT ' . max(1, min(250, $limit));
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return array_map('mapAdminPaymentRowPhp', $stmt->fetchAll());
}

function fetchAdminOnlineCvsPhp(PDO $pdo, string $search = '', int $limit = 100): array
{
    $params = [];
    $where = '';
    if (trim($search) !== '') {
        $where = 'WHERE LOWER(o.slug) LIKE :q OR LOWER(o.title) LIKE :q OR LOWER(u.email) LIKE :q OR LOWER(u.full_name) LIKE :q';
        $params[':q'] = '%' . strtolower(trim($search)) . '%';
    }
    $sql = "SELECT o.id, o.cv_id, o.user_id, u.full_name AS owner_name, u.email AS owner_email,
                   o.slug, o.title, o.is_public, o.show_contact, o.allow_pdf_download,
                   o.views_count, o.last_viewed_at, o.published_at, o.updated_at,
                   COALESCE((SELECT COUNT(*)::int FROM online_cv_messages m WHERE m.online_cv_id = o.id), 0) AS messages_count
            FROM online_cvs o
            JOIN users u ON u.id = o.user_id
            {$where}
            ORDER BY o.updated_at DESC
            LIMIT " . max(1, min(250, $limit));
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return array_map(static fn(array $r): array => [
        'id' => (string) $r['id'],
        'cvId' => (string) $r['cv_id'],
        'userId' => (string) $r['user_id'],
        'ownerName' => (string) ($r['owner_name'] ?? ''),
        'ownerEmail' => (string) ($r['owner_email'] ?? ''),
        'slug' => (string) $r['slug'],
        'title' => (string) $r['title'],
        'isPublic' => filter_var($r['is_public'] ?? false, FILTER_VALIDATE_BOOLEAN),
        'showContact' => filter_var($r['show_contact'] ?? false, FILTER_VALIDATE_BOOLEAN),
        'allowPdfDownload' => filter_var($r['allow_pdf_download'] ?? false, FILTER_VALIDATE_BOOLEAN),
        'viewsCount' => (int) ($r['views_count'] ?? 0),
        'messagesCount' => (int) ($r['messages_count'] ?? 0),
        'lastViewedAt' => !empty($r['last_viewed_at']) ? toIsoString($r['last_viewed_at']) : null,
        'publishedAt' => toIsoString($r['published_at'] ?? null),
        'updatedAt' => toIsoString($r['updated_at'] ?? null),
    ], $stmt->fetchAll());
}

function fetchAdminMessagesPhp(PDO $pdo, bool $unreadOnly = false, string $search = '', int $limit = 120): array
{
    $where = [];
    $params = [];
    if ($unreadOnly) {
        $where[] = 'm.is_read = false';
    }
    if (trim($search) !== '') {
        $where[] = '(LOWER(m.sender_name) LIKE :q OR LOWER(m.sender_email) LIKE :q OR LOWER(COALESCE(m.company,\'\')) LIKE :q OR LOWER(o.slug) LIKE :q OR LOWER(m.message) LIKE :q)';
        $params[':q'] = '%' . strtolower(trim($search)) . '%';
    }
    $sql = 'SELECT m.id, m.online_cv_id, o.slug AS online_cv_slug,
                   m.user_id AS owner_id, u.full_name AS owner_name, u.email AS owner_email,
                   m.sender_name, m.sender_email, m.company, m.subject, m.message,
                   m.is_read, m.source, m.created_at
            FROM online_cv_messages m
            JOIN online_cvs o ON o.id = m.online_cv_id
            JOIN users u ON u.id = m.user_id'
        . ($where ? ' WHERE ' . implode(' AND ', $where) : '')
        . ' ORDER BY m.created_at DESC LIMIT ' . max(1, min(250, $limit));
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return array_map(static fn(array $r): array => [
        'id' => (string) $r['id'],
        'onlineCvId' => (string) $r['online_cv_id'],
        'onlineCvSlug' => (string) $r['online_cv_slug'],
        'ownerId' => (string) $r['owner_id'],
        'ownerName' => (string) ($r['owner_name'] ?? ''),
        'ownerEmail' => (string) ($r['owner_email'] ?? ''),
        'senderName' => (string) $r['sender_name'],
        'senderEmail' => (string) $r['sender_email'],
        'company' => isset($r['company']) && $r['company'] !== null ? (string) $r['company'] : null,
        'subject' => isset($r['subject']) && $r['subject'] !== null ? (string) $r['subject'] : null,
        'message' => (string) $r['message'],
        'isRead' => filter_var($r['is_read'] ?? false, FILTER_VALIDATE_BOOLEAN),
        'source' => (string) ($r['source'] ?? 'web'),
        'createdAt' => toIsoString($r['created_at'] ?? null),
    ], $stmt->fetchAll());
}

function fetchAdminAiUsagePhp(PDO $pdo, int $limit = 80): array
{
    $stmt = $pdo->prepare(
        'SELECT l.id, l.user_id, u.full_name AS user_name, u.email AS user_email,
                l.action_type, l.studio, l.credits_spent, l.label, l.cv_id, l.created_at
         FROM ai_usage_logs l
         JOIN users u ON u.id = l.user_id
         ORDER BY l.created_at DESC
         LIMIT :lim'
    );
    $stmt->bindValue(':lim', max(1, min(200, $limit)), PDO::PARAM_INT);
    $stmt->execute();
    return array_map(static fn(array $r): array => [
        'id' => (string) $r['id'],
        'userId' => (string) $r['user_id'],
        'userName' => (string) ($r['user_name'] ?? ''),
        'userEmail' => (string) ($r['user_email'] ?? ''),
        'actionType' => (string) $r['action_type'],
        'studio' => (string) ($r['studio'] ?? 'Studio'),
        'creditsSpent' => (int) ($r['credits_spent'] ?? 0),
        'label' => (string) ($r['label'] ?? ''),
        'cvId' => !empty($r['cv_id']) ? (string) $r['cv_id'] : null,
        'createdAt' => toIsoString($r['created_at'] ?? null),
    ], $stmt->fetchAll());
}

function buildAdminOverviewPhp(PDO $pdo): array
{
    $u = $pdo->query(
        'SELECT COUNT(*)::int AS total_users,
                COUNT(*) FILTER (WHERE role = \'administrateur\')::int AS admin_users,
                COUNT(*) FILTER (WHERE COALESCE(is_suspended, false) = true)::int AS suspended_users,
                COUNT(*) FILTER (WHERE email_verified = true)::int AS verified_users
         FROM users'
    )->fetch() ?: [];
    $cvsCnt = (int) (($pdo->query('SELECT COUNT(*)::int AS cnt FROM cv_documents')->fetch() ?: [])['cnt'] ?? 0);
    $lettersCnt = (int) (($pdo->query('SELECT COUNT(*)::int AS cnt FROM cover_letters')->fetch() ?: [])['cnt'] ?? 0);
    $online = $pdo->query(
        'SELECT COUNT(*)::int AS total_online,
                COUNT(*) FILTER (WHERE is_public = true)::int AS public_online,
                COALESCE(SUM(views_count), 0)::int AS total_views
         FROM online_cvs'
    )->fetch() ?: [];
    $appsCnt = (int) (($pdo->query('SELECT COUNT(*)::int AS cnt FROM job_applications')->fetch() ?: [])['cnt'] ?? 0);

    $msg = ['total_messages' => 0, 'unread_messages' => 0];
    try {
        $msg = $pdo->query(
            'SELECT COUNT(*)::int AS total_messages,
                    COUNT(*) FILTER (WHERE is_read = false)::int AS unread_messages
             FROM online_cv_messages'
        )->fetch() ?: $msg;
    } catch (Throwable) {}

    $pay = ['approved_cnt' => 0, 'revenue_xof' => 0, 'pending_cnt' => 0];
    try {
        $pay = $pdo->query(
            'SELECT COUNT(*) FILTER (WHERE status = \'approved\')::int AS approved_cnt,
                    COALESCE(SUM(amount_xof) FILTER (WHERE status = \'approved\'), 0)::int AS revenue_xof,
                    COUNT(*) FILTER (WHERE status = \'pending\')::int AS pending_cnt
             FROM fedapay_payments'
        )->fetch() ?: $pay;
    } catch (Throwable) {}

    $totalCredits = 0;
    try {
        $row = $pdo->query(
            'SELECT COALESCE(SUM(latest.balance_after), 0)::int AS total_credits
             FROM (
                 SELECT DISTINCT ON (user_id) balance_after
                 FROM credit_transactions
                 ORDER BY user_id, created_at DESC, id DESC
             ) latest'
        )->fetch();
        $totalCredits = (int) ($row['total_credits'] ?? 0);
    } catch (Throwable) {}

    $aiCnt = 0;
    try {
        $aiCnt = (int) (($pdo->query('SELECT COUNT(*)::int AS cnt FROM ai_usage_logs')->fetch() ?: [])['cnt'] ?? 0);
    } catch (Throwable) {}

    $buckets = [];
    for ($i = 6; $i >= 0; $i--) {
        $d = gmdate('Y-m-d', time() - ($i * 86400));
        $buckets[$d] = ['date' => $d, 'users' => 0, 'cvs' => 0, 'revenueXof' => 0];
    }
    foreach ($pdo->query("SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS d FROM users WHERE created_at >= now() - interval '7 days'")->fetchAll() as $r) {
        $d = (string) ($r['d'] ?? '');
        if (isset($buckets[$d])) $buckets[$d]['users']++;
    }
    foreach ($pdo->query("SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS d FROM cv_documents WHERE created_at >= now() - interval '7 days'")->fetchAll() as $r) {
        $d = (string) ($r['d'] ?? '');
        if (isset($buckets[$d])) $buckets[$d]['cvs']++;
    }
    try {
        foreach ($pdo->query("SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS d, amount_xof FROM fedapay_payments WHERE status = 'approved' AND created_at >= now() - interval '7 days'")->fetchAll() as $r) {
            $d = (string) ($r['d'] ?? '');
            if (isset($buckets[$d])) $buckets[$d]['revenueXof'] += (int) ($r['amount_xof'] ?? 0);
        }
    } catch (Throwable) {}

    $recentUsers = array_map(
        'mapAdminUserRowPhp',
        $pdo->query(adminUserSelectSqlPhp() . ' ORDER BY u.created_at DESC LIMIT 6')->fetchAll()
    );
    $recentPayments = [];
    try {
        $recentPayments = fetchAdminPaymentsPhp($pdo, 'all', '', 6);
    } catch (Throwable) {}
    $recentAudit = [];
    try {
        $recentAudit = fetchAdminAuditLogsPhp($pdo, 8);
    } catch (Throwable) {}

    return [
        'stats' => [
            'totalUsers' => (int) ($u['total_users'] ?? 0),
            'adminUsers' => (int) ($u['admin_users'] ?? 0),
            'suspendedUsers' => (int) ($u['suspended_users'] ?? 0),
            'verifiedUsers' => (int) ($u['verified_users'] ?? 0),
            'totalCvs' => $cvsCnt,
            'totalCoverLetters' => $lettersCnt,
            'totalOnlineCvs' => (int) ($online['total_online'] ?? 0),
            'publicOnlineCvs' => (int) ($online['public_online'] ?? 0),
            'totalOnlineViews' => (int) ($online['total_views'] ?? 0),
            'totalApplications' => $appsCnt,
            'totalMessages' => (int) ($msg['total_messages'] ?? 0),
            'unreadMessages' => (int) ($msg['unread_messages'] ?? 0),
            'totalPaymentsApproved' => (int) ($pay['approved_cnt'] ?? 0),
            'totalRevenueXof' => (int) ($pay['revenue_xof'] ?? 0),
            'totalPaymentsPending' => (int) ($pay['pending_cnt'] ?? 0),
            'totalCreditsInCirculation' => $totalCredits,
            'totalAiActions' => $aiCnt,
        ],
        'activityByDay' => array_values($buckets),
        'recentUsers' => $recentUsers,
        'recentPayments' => $recentPayments,
        'recentAuditLogs' => $recentAudit,
        'platformStatus' => getAdminPlatformStatusPhp(),
    ];
}

function handleAdminOverviewPhp(PDO $pdo): never
{
    requireAdminPhp($pdo);
    sendJson(200, buildAdminOverviewPhp($pdo));
}

function handleAdminListUsersPhp(PDO $pdo): never
{
    requireAdminPhp($pdo);
    $search = isset($_GET['search']) && is_string($_GET['search']) ? trim($_GET['search']) : '';
    $role = isset($_GET['role']) && is_string($_GET['role']) ? trim($_GET['role']) : '';
    $status = isset($_GET['status']) && is_string($_GET['status']) ? trim($_GET['status']) : '';

    $where = [];
    $params = [];
    if ($search !== '') {
        $where[] = '(LOWER(u.email) LIKE :q OR LOWER(u.full_name) LIKE :q OR LOWER(COALESCE(u.username, \'\')) LIKE :q)';
        $params[':q'] = '%' . strtolower($search) . '%';
    }
    if ($role === 'utilisateur' || $role === 'administrateur') {
        $where[] = 'u.role = :role';
        $params[':role'] = $role;
    }
    if ($status === 'suspended') {
        $where[] = 'COALESCE(u.is_suspended, false) = true';
    } elseif ($status === 'active') {
        $where[] = 'COALESCE(u.is_suspended, false) = false';
    }

    $sql = adminUserSelectSqlPhp() . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . ' ORDER BY u.created_at DESC LIMIT 150';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    sendJson(200, ['users' => array_map('mapAdminUserRowPhp', $stmt->fetchAll())]);
}

function handleAdminGetUserDetailsPhp(PDO $pdo, string $targetUserId): never
{
    requireAdminPhp($pdo);
    $stmt = $pdo->prepare(adminUserSelectSqlPhp() . ' WHERE u.id = :id LIMIT 1');
    $stmt->execute([':id' => $targetUserId]);
    $u = $stmt->fetch();
    if (!$u) {
        sendJson(404, ['error' => 'Utilisateur introuvable.']);
    }

    $cvsStmt = $pdo->prepare('SELECT id, doc_title, template_id, updated_at FROM cv_documents WHERE user_id = :id ORDER BY updated_at DESC LIMIT 50');
    $cvsStmt->execute([':id' => $targetUserId]);
    $lettersStmt = $pdo->prepare('SELECT id, doc_title, layout_style, updated_at FROM cover_letters WHERE user_id = :id ORDER BY updated_at DESC LIMIT 50');
    $lettersStmt->execute([':id' => $targetUserId]);
    $onlineStmt = $pdo->prepare('SELECT id, slug, title, is_public, show_contact, allow_pdf_download, views_count, updated_at FROM online_cvs WHERE user_id = :id ORDER BY updated_at DESC LIMIT 50');
    $onlineStmt->execute([':id' => $targetUserId]);
    $txStmt = $pdo->prepare('SELECT id, type, amount, label, balance_after, created_at FROM credit_transactions WHERE user_id = :id ORDER BY created_at DESC LIMIT 50');
    $txStmt->execute([':id' => $targetUserId]);
    $appsStmt = $pdo->prepare('SELECT id, company, role, location, salary, cv_id, status, applied_at, job_url, notes FROM job_applications WHERE user_id = :id ORDER BY created_at DESC LIMIT 50');
    $appsStmt->execute([':id' => $targetUserId]);

    $payments = [];
    try {
        $pStmt = $pdo->prepare('SELECT fp.*, u.full_name AS user_name, u.email AS user_email FROM fedapay_payments fp JOIN users u ON u.id = fp.user_id WHERE fp.user_id = :id ORDER BY fp.created_at DESC LIMIT 50');
        $pStmt->execute([':id' => $targetUserId]);
        $payments = array_map('mapAdminPaymentRowPhp', $pStmt->fetchAll());
    } catch (Throwable) {}

    $aiUsage = [];
    try {
        $aiStmt = $pdo->prepare('SELECT id, action_type, studio, credits_spent, label, created_at FROM ai_usage_logs WHERE user_id = :id ORDER BY created_at DESC LIMIT 40');
        $aiStmt->execute([':id' => $targetUserId]);
        $aiUsage = array_map(static fn(array $r): array => [
            'id' => (string) $r['id'],
            'actionType' => (string) $r['action_type'],
            'studio' => (string) ($r['studio'] ?? 'Studio'),
            'creditsSpent' => (int) ($r['credits_spent'] ?? 0),
            'label' => (string) ($r['label'] ?? ''),
            'createdAt' => toIsoString($r['created_at'] ?? null),
        ], $aiStmt->fetchAll());
    } catch (Throwable) {}

    sendJson(200, [
        'user' => mapAdminUserRowPhp($u),
        'cvs' => array_map(static fn(array $r): array => [
            'id' => (string) $r['id'],
            'docTitle' => (string) $r['doc_title'],
            'templateId' => (string) $r['template_id'],
            'updatedAt' => toIsoString($r['updated_at'] ?? null),
        ], $cvsStmt->fetchAll()),
        'letters' => array_map(static fn(array $r): array => [
            'id' => (string) $r['id'],
            'docTitle' => (string) $r['doc_title'],
            'layoutStyle' => (string) $r['layout_style'],
            'updatedAt' => toIsoString($r['updated_at'] ?? null),
        ], $lettersStmt->fetchAll()),
        'onlineCvs' => array_map(static fn(array $r): array => [
            'id' => (string) $r['id'],
            'slug' => (string) $r['slug'],
            'title' => (string) $r['title'],
            'isPublic' => filter_var($r['is_public'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'showContact' => filter_var($r['show_contact'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'allowPdfDownload' => filter_var($r['allow_pdf_download'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'viewsCount' => (int) ($r['views_count'] ?? 0),
            'updatedAt' => toIsoString($r['updated_at'] ?? null),
        ], $onlineStmt->fetchAll()),
        'transactions' => array_map(static fn(array $r): array => [
            'id' => (string) $r['id'],
            'type' => (string) $r['type'],
            'amount' => (int) $r['amount'],
            'label' => (string) $r['label'],
            'balanceAfter' => (int) $r['balance_after'],
            'createdAt' => toIsoString($r['created_at'] ?? null),
        ], $txStmt->fetchAll()),
        'payments' => $payments,
        'applications' => array_map(static fn(array $r): array => [
            'id' => (string) $r['id'],
            'company' => (string) $r['company'],
            'role' => (string) $r['role'],
            'location' => $r['location'] ?? null,
            'salary' => $r['salary'] ?? null,
            'cvId' => (string) $r['cv_id'],
            'status' => (string) $r['status'],
            'appliedAt' => (string) $r['applied_at'],
            'jobUrl' => $r['job_url'] ?? null,
            'notes' => $r['notes'] ?? null,
        ], $appsStmt->fetchAll()),
        'aiUsage' => $aiUsage,
    ]);
}

function handleAdminCreateUserPhp(PDO $pdo): never
{
    $session = requireAdminPhp($pdo);
    $body = readJsonBody();
    $email = isset($body['email']) && is_string($body['email']) ? strtolower(trim($body['email'])) : '';
    $fullName = isset($body['fullName']) && is_string($body['fullName']) ? trim($body['fullName']) : '';
    $password = isset($body['password']) && is_string($body['password']) ? $body['password'] : '';
    $role = ($body['role'] ?? 'utilisateur') === 'administrateur' ? 'administrateur' : 'utilisateur';
    $initialCredits = max(0, min(100000, (int) ($body['initialCredits'] ?? 50)));

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        sendJson(400, ['error' => 'Adresse e-mail invalide.']);
    }
    if (mb_strlen($fullName, 'UTF-8') < 2) {
        sendJson(400, ['error' => 'Nom complet requis (2 caractères minimum).']);
    }
    if (mb_strlen($password, 'UTF-8') < 6) {
        sendJson(400, ['error' => 'Mot de passe requis (6 caractères minimum).']);
    }

    $chk = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $chk->execute([':email' => $email]);
    if ($chk->fetch()) {
        sendJson(409, ['error' => 'Un compte existe déjà avec cette adresse e-mail.']);
    }

    $newId = generateAdminUuidPhp();
    $baseUser = preg_replace('/[^a-z0-9_.-]/i', '', explode('@', $email)[0]) ?: 'user';
    $username = substr($baseUser, 0, 24) . '-' . bin2hex(random_bytes(2));
    $passwordHash = password_hash($password, PASSWORD_BCRYPT);

    $pdo->beginTransaction();
    try {
        $ins = $pdo->prepare(
            'INSERT INTO users (id, email, username, full_name, password_hash, email_verified, role, is_suspended, created_at, updated_at)
             VALUES (:id, :email, :username, :full_name, :hash, true, :role, false, now(), now())'
        );
        $ins->execute([
            ':id' => $newId,
            ':email' => $email,
            ':username' => $username,
            ':full_name' => $fullName,
            ':hash' => $passwordHash,
            ':role' => $role,
        ]);
        if ($initialCredits > 0) {
            $tx = $pdo->prepare(
                'INSERT INTO credit_transactions (id, user_id, type, amount, label, balance_after, created_at)
                 VALUES (:id, :uid, \'credit.signup\', :amt, \'Crédits initiaux (création admin)\', :amt, now())'
            );
            $tx->execute([
                ':id' => 'tx-adm-' . bin2hex(random_bytes(6)),
                ':uid' => $newId,
                ':amt' => $initialCredits,
            ]);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    logAdminAuditPhp($pdo, (string) $session['uid'], 'user.create', 'user', $newId, [
        'email' => $email,
        'role' => $role,
        'initialCredits' => $initialCredits,
    ]);

    $load = $pdo->prepare(adminUserSelectSqlPhp() . ' WHERE u.id = :id LIMIT 1');
    $load->execute([':id' => $newId]);
    sendJson(201, ['user' => mapAdminUserRowPhp($load->fetch())]);
}

function handleAdminUpdateUserPhp(PDO $pdo, string $targetUserId): never
{
    $session = requireAdminPhp($pdo);
    $body = readJsonBody();
    $actorId = (string) $session['uid'];

    $nextRole = null;
    if (isset($body['role']) && is_string($body['role'])) {
        if (!in_array($body['role'], ['utilisateur', 'administrateur'], true)) {
            sendJson(400, ['error' => 'Rôle invalide.']);
        }
        $nextRole = $body['role'];
    }
    $nextSuspended = array_key_exists('isSuspended', $body) ? (bool) $body['isSuspended'] : null;

    if ($actorId === $targetUserId) {
        if ($nextSuspended === true) {
            sendJson(400, ['error' => 'Vous ne pouvez pas suspendre votre propre compte administrateur.']);
        }
        if ($nextRole === 'utilisateur') {
            sendJson(400, ['error' => 'Vous ne pouvez pas retirer vos propres droits administrateur.']);
        }
    }

    $sets = [];
    $params = [':id' => $targetUserId];
    $details = [];

    if (isset($body['fullName']) && is_string($body['fullName']) && mb_strlen(trim($body['fullName']), 'UTF-8') >= 2) {
        $sets[] = 'full_name = :full_name';
        $params[':full_name'] = trim($body['fullName']);
        $details['fullName'] = trim($body['fullName']);
    }
    if ($nextRole !== null) {
        $sets[] = 'role = :role';
        $params[':role'] = $nextRole;
        $details['role'] = $nextRole;
    }
    if ($nextSuspended !== null) {
        $sets[] = 'is_suspended = :suspended';
        $params[':suspended'] = $nextSuspended ? 'true' : 'false';
        $details['isSuspended'] = $nextSuspended;
    }
    if (array_key_exists('emailVerified', $body)) {
        $verified = (bool) $body['emailVerified'];
        $sets[] = 'email_verified = :verified';
        $params[':verified'] = $verified ? 'true' : 'false';
        $details['emailVerified'] = $verified;
    }
    $isReset = false;
    if (isset($body['newPassword']) && is_string($body['newPassword']) && $body['newPassword'] !== '') {
        if (mb_strlen($body['newPassword'], 'UTF-8') < 6) {
            sendJson(400, ['error' => 'Le nouveau mot de passe doit contenir au moins 6 caractères.']);
        }
        $sets[] = 'password_hash = :hash';
        $params[':hash'] = password_hash($body['newPassword'], PASSWORD_BCRYPT);
        $details['passwordReset'] = true;
        $isReset = true;
    }

    if (!empty($sets)) {
        $sets[] = 'updated_at = now()';
        $stmt = $pdo->prepare('UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = :id RETURNING id');
        $stmt->execute($params);
        if (!$stmt->fetch()) {
            sendJson(404, ['error' => 'Utilisateur introuvable.']);
        }
        logAdminAuditPhp($pdo, $actorId, $isReset ? 'user.reset_password' : 'user.update', 'user', $targetUserId, $details);
    }

    $load = $pdo->prepare(adminUserSelectSqlPhp() . ' WHERE u.id = :id LIMIT 1');
    $load->execute([':id' => $targetUserId]);
    $row = $load->fetch();
    if (!$row) {
        sendJson(404, ['error' => 'Utilisateur introuvable.']);
    }
    sendJson(200, ['user' => mapAdminUserRowPhp($row)]);
}

function handleAdminAdjustCreditsPhp(PDO $pdo, string $targetUserId): never
{
    $session = requireAdminPhp($pdo);
    $body = readJsonBody();
    $rawAmt = $body['amount'] ?? null;
    if (!is_numeric($rawAmt) || (float) $rawAmt !== (float) (int) $rawAmt || (int) $rawAmt === 0) {
        sendJson(400, ['error' => 'Le montant de crédits doit être un entier non nul.']);
    }
    $amount = (int) $rawAmt;
    if (abs($amount) > 100000) {
        sendJson(400, ['error' => 'L’ajustement doit être compris entre -100 000 et +100 000 crédits.']);
    }
    $label = isset($body['label']) && is_string($body['label']) && trim($body['label']) !== ''
        ? mb_substr(trim($body['label']), 0, 140, 'UTF-8')
        : 'Ajustement administrateur';

    $pdo->beginTransaction();
    try {
        $chk = $pdo->prepare('SELECT id FROM users WHERE id = :id FOR UPDATE');
        $chk->execute([':id' => $targetUserId]);
        if (!$chk->fetch()) {
            $pdo->rollBack();
            sendJson(404, ['error' => 'Utilisateur introuvable.']);
        }
        $balStmt = $pdo->prepare('SELECT balance_after FROM credit_transactions WHERE user_id = :id ORDER BY created_at DESC, id DESC LIMIT 1');
        $balStmt->execute([':id' => $targetUserId]);
        $currentBalance = (int) (($balStmt->fetch() ?: [])['balance_after'] ?? 0);
        $nextBalance = max(0, $currentBalance + $amount);
        $actualDelta = $nextBalance - $currentBalance;
        $txId = 'tx-adm-' . bin2hex(random_bytes(7));
        $txType = $actualDelta >= 0 ? 'credit.refund' : 'credit.spend';

        $ins = $pdo->prepare(
            'INSERT INTO credit_transactions (id, user_id, type, amount, label, balance_after, created_at)
             VALUES (:id, :uid, :type, :amount, :label, :bal, now())'
        );
        $ins->execute([
            ':id' => $txId,
            ':uid' => $targetUserId,
            ':type' => $txType,
            ':amount' => $actualDelta,
            ':label' => $label,
            ':bal' => $nextBalance,
        ]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    logAdminAuditPhp($pdo, (string) $session['uid'], 'user.credits_adjust', 'user', $targetUserId, [
        'amount' => $actualDelta,
        'balanceAfter' => $nextBalance,
        'label' => $label,
    ]);

    $load = $pdo->prepare(adminUserSelectSqlPhp() . ' WHERE u.id = :id LIMIT 1');
    $load->execute([':id' => $targetUserId]);
    sendJson(200, [
        'user' => mapAdminUserRowPhp($load->fetch()),
        'balanceAfter' => $nextBalance,
        'transactionId' => $txId,
    ]);
}

function handleAdminDeleteUserPhp(PDO $pdo, string $targetUserId): never
{
    $session = requireAdminPhp($pdo);
    $actorId = (string) $session['uid'];
    if ($actorId === $targetUserId) {
        sendJson(400, ['error' => 'Vous ne pouvez pas supprimer votre propre compte administrateur.']);
    }
    $stmt = $pdo->prepare('DELETE FROM users WHERE id = :id RETURNING email');
    $stmt->execute([':id' => $targetUserId]);
    $row = $stmt->fetch();
    if (!$row) {
        sendJson(404, ['error' => 'Utilisateur introuvable.']);
    }
    logAdminAuditPhp($pdo, $actorId, 'user.delete', 'user', $targetUserId, [
        'email' => (string) ($row['email'] ?? ''),
    ]);
    sendJson(200, ['ok' => true]);
}

function handleAdminListOnlineCvsPhp(PDO $pdo): never
{
    requireAdminPhp($pdo);
    $search = isset($_GET['search']) && is_string($_GET['search']) ? $_GET['search'] : '';
    sendJson(200, ['onlineCvs' => fetchAdminOnlineCvsPhp($pdo, $search, 150)]);
}

function handleAdminUpdateOnlineCvPhp(PDO $pdo, string $onlineCvId): never
{
    $session = requireAdminPhp($pdo);
    $body = readJsonBody();
    $sets = [];
    $params = [':id' => $onlineCvId];
    $details = [];
    if (array_key_exists('isPublic', $body)) {
        $v = (bool) $body['isPublic'];
        $sets[] = 'is_public = :is_public';
        $params[':is_public'] = $v ? 'true' : 'false';
        $details['isPublic'] = $v;
    }
    if (array_key_exists('showContact', $body)) {
        $v = (bool) $body['showContact'];
        $sets[] = 'show_contact = :show_contact';
        $params[':show_contact'] = $v ? 'true' : 'false';
        $details['showContact'] = $v;
    }
    if (array_key_exists('allowPdfDownload', $body)) {
        $v = (bool) $body['allowPdfDownload'];
        $sets[] = 'allow_pdf_download = :allow_pdf';
        $params[':allow_pdf'] = $v ? 'true' : 'false';
        $details['allowPdfDownload'] = $v;
    }
    if (!empty($sets)) {
        $sets[] = 'updated_at = now()';
        $stmt = $pdo->prepare('UPDATE online_cvs SET ' . implode(', ', $sets) . ' WHERE id = :id RETURNING slug');
        $stmt->execute($params);
        $row = $stmt->fetch();
        if (!$row) {
            sendJson(404, ['error' => 'CV en ligne introuvable.']);
        }
        $details['slug'] = (string) ($row['slug'] ?? '');
        logAdminAuditPhp($pdo, (string) $session['uid'], 'online_cv.update', 'online_cv', $onlineCvId, $details);
    }
    sendJson(200, ['ok' => true]);
}

function handleAdminDeleteOnlineCvPhp(PDO $pdo, string $onlineCvId): never
{
    $session = requireAdminPhp($pdo);
    $stmt = $pdo->prepare('DELETE FROM online_cvs WHERE id = :id RETURNING slug');
    $stmt->execute([':id' => $onlineCvId]);
    $row = $stmt->fetch();
    if (!$row) {
        sendJson(404, ['error' => 'CV en ligne introuvable.']);
    }
    logAdminAuditPhp($pdo, (string) $session['uid'], 'online_cv.delete', 'online_cv', $onlineCvId, [
        'slug' => (string) ($row['slug'] ?? ''),
    ]);
    sendJson(200, ['ok' => true]);
}

function handleAdminListPaymentsPhp(PDO $pdo): never
{
    requireAdminPhp($pdo);
    $status = isset($_GET['status']) && is_string($_GET['status']) ? trim($_GET['status']) : 'all';
    $search = isset($_GET['search']) && is_string($_GET['search']) ? $_GET['search'] : '';
    sendJson(200, ['payments' => fetchAdminPaymentsPhp($pdo, $status, $search, 150)]);
}

function handleAdminListMessagesPhp(PDO $pdo): never
{
    requireAdminPhp($pdo);
    $unreadOnly = ($_GET['unreadOnly'] ?? '') === 'true' || ($_GET['unreadOnly'] ?? '') === '1';
    $search = isset($_GET['search']) && is_string($_GET['search']) ? $_GET['search'] : '';
    sendJson(200, ['messages' => fetchAdminMessagesPhp($pdo, $unreadOnly, $search, 150)]);
}

function handleAdminUpdateMessagePhp(PDO $pdo, string $messageId): never
{
    $session = requireAdminPhp($pdo);
    $body = readJsonBody();
    $isRead = (bool) ($body['isRead'] ?? false);
    $stmt = $pdo->prepare('UPDATE online_cv_messages SET is_read = :r WHERE id = :id RETURNING id');
    $stmt->execute([':id' => $messageId, ':r' => $isRead ? 'true' : 'false']);
    if (!$stmt->fetch()) {
        sendJson(404, ['error' => 'Message introuvable.']);
    }
    logAdminAuditPhp($pdo, (string) $session['uid'], $isRead ? 'message.mark_read' : 'message.mark_unread', 'message', $messageId);
    sendJson(200, ['ok' => true, 'isRead' => $isRead]);
}

function handleAdminDeleteMessagePhp(PDO $pdo, string $messageId): never
{
    $session = requireAdminPhp($pdo);
    $stmt = $pdo->prepare('DELETE FROM online_cv_messages WHERE id = :id RETURNING sender_email');
    $stmt->execute([':id' => $messageId]);
    $row = $stmt->fetch();
    if (!$row) {
        sendJson(404, ['error' => 'Message introuvable.']);
    }
    logAdminAuditPhp($pdo, (string) $session['uid'], 'message.delete', 'message', $messageId, [
        'senderEmail' => (string) ($row['sender_email'] ?? ''),
    ]);
    sendJson(200, ['ok' => true]);
}

function handleAdminAuditLogsPhp(PDO $pdo): never
{
    requireAdminPhp($pdo);
    $logs = [];
    $aiUsage = [];
    try {
        $logs = fetchAdminAuditLogsPhp($pdo, 120);
    } catch (Throwable) {}
    try {
        $aiUsage = fetchAdminAiUsagePhp($pdo, 80);
    } catch (Throwable) {}
    sendJson(200, [
        'auditLogs' => $logs,
        'aiUsage' => $aiUsage,
        'platformStatus' => getAdminPlatformStatusPhp(),
    ]);
}

function handleAdminExportPhp(PDO $pdo): never
{
    $session = requireAdminPhp($pdo);
    $overview = buildAdminOverviewPhp($pdo);
    $snapshot = sanitizeExportArrayPhp([
        'exportedAt' => gmdate('c'),
        'overview' => $overview['stats'],
        'platformStatus' => $overview['platformStatus'],
        'users' => array_map('mapAdminUserRowPhp', $pdo->query(adminUserSelectSqlPhp() . ' ORDER BY u.created_at DESC LIMIT 500')->fetchAll()),
        'onlineCvs' => fetchAdminOnlineCvsPhp($pdo, '', 500),
        'payments' => fetchAdminPaymentsPhp($pdo, 'all', '', 500),
        'messages' => fetchAdminMessagesPhp($pdo, false, '', 500),
        'auditLogs' => fetchAdminAuditLogsPhp($pdo, 300),
        'aiUsage' => fetchAdminAiUsagePhp($pdo, 200),
    ]);
    logAdminAuditPhp($pdo, (string) $session['uid'], 'platform.export', 'snapshot', null, [
        'usersCount' => count($snapshot['users'] ?? []),
    ]);
    sendJson(200, $snapshot);
}

function ensureTemplatePricingSchemaPhp(PDO $pdo): void
{
    static $ready = false;
    if ($ready) {
        return;
    }
    $ready = true;
    try {
        $pdo->exec('CREATE TABLE IF NOT EXISTS cv_template_prices (
            template_id TEXT PRIMARY KEY,
            price_credits INTEGER NOT NULL DEFAULT 0 CHECK (price_credits >= 0 AND price_credits <= 100000),
            updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )');
        $pdo->exec('CREATE TABLE IF NOT EXISTS user_unlocked_templates (
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            template_id TEXT NOT NULL,
            price_credits INTEGER NOT NULL DEFAULT 0,
            transaction_id TEXT,
            unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (user_id, template_id)
        )');
    } catch (Throwable $e) {
        error_log('Template pricing schema bootstrap skipped: ' . $e->getMessage());
    }
}

function fetchAdminTemplatePricesMapPhp(PDO $pdo): array
{
    ensureTemplatePricingSchemaPhp($pdo);
    $out = [];
    try {
        $rows = $pdo->query('SELECT template_id, price_credits, updated_at FROM cv_template_prices')->fetchAll();
        foreach ($rows as $row) {
            $id = trim((string) ($row['template_id'] ?? ''));
            if ($id === '') {
                continue;
            }
            $out[$id] = [
                'priceCredits' => max(0, (int) ($row['price_credits'] ?? 0)),
                'updatedAt' => !empty($row['updated_at']) ? toIsoString($row['updated_at']) : null,
            ];
        }
    } catch (Throwable) {}
    return $out;
}

function fetchUserUnlockedTemplatesPhp(PDO $pdo, string $userId): array
{
    ensureTemplatePricingSchemaPhp($pdo);
    try {
        $stmt = $pdo->prepare('SELECT template_id FROM user_unlocked_templates WHERE user_id = :uid ORDER BY unlocked_at DESC');
        $stmt->execute([':uid' => $userId]);
        return array_map(static fn(array $r): string => (string) $r['template_id'], $stmt->fetchAll());
    } catch (Throwable) {
        return [];
    }
}

function handleGetPublicTemplatePricesPhp(PDO $pdo): never
{
    ensureTemplatePricingSchemaPhp($pdo);
    $prices = [];
    try {
        $rows = $pdo->query('SELECT template_id, price_credits FROM cv_template_prices')->fetchAll();
        foreach ($rows as $row) {
            $id = trim((string) ($row['template_id'] ?? ''));
            if ($id !== '') {
                $prices[$id] = max(0, (int) ($row['price_credits'] ?? 0));
            }
        }
    } catch (Throwable) {}
    sendJson(200, ['prices' => (object) $prices]);
}

function handleListUserUnlockedTemplatesPhp(PDO $pdo): never
{
    $session = requireSession();
    sendJson(200, ['unlockedTemplateIds' => fetchUserUnlockedTemplatesPhp($pdo, (string) $session['uid'])]);
}

function handleUnlockTemplatePhp(PDO $pdo, string $templateId): never
{
    $session = requireSession();
    $userId = (string) $session['uid'];
    $cleanId = substr(trim($templateId), 0, 80);
    if ($cleanId === '' || !preg_match('/^[a-z0-9-]+$/i', $cleanId)) {
        sendJson(400, ['error' => 'Identifiant de modèle invalide.']);
    }
    $body = readJsonBody();
    $templateName = isset($body['templateName']) && is_string($body['templateName'])
        ? substr(trim($body['templateName']), 0, 80)
        : $cleanId;

    // Run all DDL checks and optional lookups BEFORE opening the transaction,
    // because any failing query inside a PostgreSQL transaction aborts it (SQLSTATE 25P02).
    ensureTemplatePricingSchemaPhp($pdo);
    if (function_exists('ensureSubscriptionsSchemaPhp')) {
        ensureSubscriptionsSchemaPhp($pdo);
    }

    $priceCredits = 100;
    try {
        $pStmt = $pdo->prepare('SELECT price_credits FROM cv_template_prices WHERE template_id = :tid LIMIT 1');
        $pStmt->execute([':tid' => $cleanId]);
        $rawPrice = (int) (($pStmt->fetch() ?: [])['price_credits'] ?? 0);
        if ($rawPrice > 0) {
            $priceCredits = $rawPrice;
        }
    } catch (Throwable $e) {
        error_log('Template price lookup fallback (100 credits): ' . $e->getMessage());
    }

    $includedByActivePass = false;
    try {
        ensureSubscriptionsSchemaPhp($pdo);
        $passStmt = $pdo->prepare(
            "SELECT us.plan_key, sp.included_template_ids
             FROM user_subscriptions us
             LEFT JOIN subscription_plans sp ON sp.plan_key = us.plan_key
             WHERE us.user_id = :uid
               AND us.status = 'active'
               AND us.expires_at > now()"
        );
        $passStmt->execute([':uid' => $userId]);
        foreach ($passStmt->fetchAll() as $pRow) {
            $pk = (string) ($pRow['plan_key'] ?? '');
            $parsedIds = parseJsonStringArrayPhp($pRow['included_template_ids'] ?? null);
            $effectiveIds = $parsedIds !== null ? $parsedIds : getPassIncludedTemplateIdsPhp($pk);
            if (in_array($cleanId, $effectiveIds, true)) {
                $includedByActivePass = true;
                break;
            }
        }
    } catch (Throwable $e) {
        error_log('Template unlock pass check skipped: ' . $e->getMessage());
    }

    $pdo->beginTransaction();
    try {
        $uStmt = $pdo->prepare('SELECT id, role FROM users WHERE id = :id FOR UPDATE');
        $uStmt->execute([':id' => $userId]);
        $userRow = $uStmt->fetch();
        if (!$userRow) {
            $pdo->rollBack();
            sendJson(404, ['error' => 'Utilisateur introuvable.']);
        }

        $balStmt = $pdo->prepare('SELECT COALESCE(SUM(amount), 0)::int AS total FROM credit_transactions WHERE user_id = :id');
        $balStmt->execute([':id' => $userId]);
        $currentBalance = (int) (($balStmt->fetch() ?: [])['total'] ?? 0);

        $alreadyOwned = false;
        $pdo->exec('SAVEPOINT sp_tpl_check');
        try {
            $eStmt = $pdo->prepare('SELECT template_id FROM user_unlocked_templates WHERE user_id = :uid AND template_id = :tid LIMIT 1');
            $eStmt->execute([':uid' => $userId, ':tid' => $cleanId]);
            $alreadyOwned = (bool) $eStmt->fetch();
            $pdo->exec('RELEASE SAVEPOINT sp_tpl_check');
        } catch (PDOException $checkErr) {
            $pdo->exec('ROLLBACK TO SAVEPOINT sp_tpl_check');
            $pdo->exec('RELEASE SAVEPOINT sp_tpl_check');
            $sqlState = (string) $checkErr->getCode();
            if ($sqlState !== '42P01' && $sqlState !== '42501') {
                throw $checkErr;
            }
            error_log('user_unlocked_templates check skipped (' . $sqlState . '): ' . $checkErr->getMessage());
        }

        $isAdmin = (($userRow['role'] ?? 'utilisateur') === 'administrateur');
        if ($alreadyOwned || $isAdmin || $includedByActivePass) {
            $pdo->commit();
            sendJson(200, [
                'alreadyUnlocked' => true,
                'priceCredits' => $priceCredits,
                'balanceAfter' => $currentBalance,
                'transactionId' => null,
                'unlockedTemplateIds' => fetchUserUnlockedTemplatesPhp($pdo, $userId),
            ]);
        }

        if ($currentBalance < $priceCredits) {
            $pdo->rollBack();
            $creditUnit = $priceCredits > 1 ? 'crédits' : 'crédit';
            $balUnit = $currentBalance > 1 ? 'crédits' : 'crédit';
            sendJson(402, ['error' => "Solde insuffisant : {$priceCredits} {$creditUnit} requis, solde actuel {$currentBalance} {$balUnit}."]);
        }

        $nextBalance = $currentBalance - $priceCredits;
        $txId = 'tx-tpl-' . bin2hex(random_bytes(7));
        $creditUnit = $priceCredits > 1 ? 'crédits' : 'crédit';
        $rawLabel = 'Déblocage modèle CV : ' . $templateName . ' (' . $priceCredits . ' ' . $creditUnit . ')';
        $txLabel = function_exists('mb_substr')
            ? mb_substr($rawLabel, 0, 140, 'UTF-8')
            : substr($rawLabel, 0, 140);

        $insTx = $pdo->prepare('INSERT INTO credit_transactions (id, user_id, type, amount, label, balance_after, created_at) VALUES (:id, :uid, :type, :amount, :label, :bal, now())');
        $insTx->execute([
            ':id' => $txId,
            ':uid' => $userId,
            ':type' => 'credit.spend',
            ':amount' => -$priceCredits,
            ':label' => $txLabel,
            ':bal' => $nextBalance,
        ]);

        try {
            $insUnlock = $pdo->prepare('INSERT INTO user_unlocked_templates (user_id, template_id, price_credits, transaction_id, unlocked_at) VALUES (:uid, :tid, :price, :tx, now()) ON CONFLICT (user_id, template_id) DO NOTHING');
            $insUnlock->execute([
                ':uid' => $userId,
                ':tid' => $cleanId,
                ':price' => $priceCredits,
                ':tx' => $txId,
            ]);
        } catch (PDOException $insErr) {
            $sqlState = (string) $insErr->getCode();
            if ($sqlState === '42P01' || $sqlState === '42501') {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                error_log('user_unlocked_templates insert failed (' . $sqlState . '): ' . $insErr->getMessage());
                sendJson(503, ['error' => 'Table de déblocage des modèles absente ou sans droits. Exécutez database/migrations/cv_template_prices.sql sur PostgreSQL.']);
            }
            throw $insErr;
        }

        $pdo->commit();
        sendJson(200, [
            'alreadyUnlocked' => false,
            'priceCredits' => $priceCredits,
            'balanceAfter' => $nextBalance,
            'transactionId' => $txId,
            'unlockedTemplateIds' => fetchUserUnlockedTemplatesPhp($pdo, $userId),
        ]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('Unlock template error: ' . $e->getMessage());
        throw $e;
    }
}

function handleAdminListTemplatePricesPhp(PDO $pdo): never
{
    requireAdminPhp($pdo);
    sendJson(200, ['prices' => (object) fetchAdminTemplatePricesMapPhp($pdo)]);
}

function upsertAdminTemplatePricesPhp(PDO $pdo, string $actorId, array $items): void
{
    $valid = [];
    foreach ($items as $item) {
        if (!is_array($item)) {
            continue;
        }
        $tid = substr(trim((string) ($item['templateId'] ?? '')), 0, 80);
        if ($tid === '' || !preg_match('/^[a-z0-9-]+$/i', $tid)) {
            continue;
        }
        $raw = $item['priceCredits'] ?? null;
        if (!is_numeric($raw) || (float) $raw !== (float) (int) $raw) {
            sendJson(400, ['error' => "Tarif invalide pour \"{$tid}\"."]);
        }
        $price = (int) $raw;
        if ($price < 0 || $price > 100000) {
            sendJson(400, ['error' => "Tarif hors limites pour \"{$tid}\" (0 à 100 000 crédits)."]);
        }
        $valid[] = ['templateId' => $tid, 'priceCredits' => $price];
    }

    if (!$valid) {
        sendJson(400, ['error' => 'Aucun modèle valide fourni.']);
    }

    ensureTemplatePricingSchemaPhp($pdo);
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('INSERT INTO cv_template_prices (template_id, price_credits, updated_by, updated_at)
            VALUES (:tid, :price, :uid, now())
            ON CONFLICT (template_id) DO UPDATE SET
              price_credits = EXCLUDED.price_credits,
              updated_by = EXCLUDED.updated_by,
              updated_at = now()');
        foreach ($valid as $v) {
            $stmt->execute([
                ':tid' => $v['templateId'],
                ':price' => $v['priceCredits'],
                ':uid' => $actorId,
            ]);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    logAdminAuditPhp(
        $pdo,
        $actorId,
        count($valid) === 1 ? 'template.price_update' : 'template.prices_bulk_update',
        'template_price',
        count($valid) === 1 ? $valid[0]['templateId'] : 'bulk:' . count($valid),
        count($valid) === 1 ? $valid[0] : ['count' => count($valid)]
    );
}

function handleAdminBulkUpdateTemplatePricesPhp(PDO $pdo): never
{
    $session = requireAdminPhp($pdo);
    $body = readJsonBody();
    $items = is_array($body['items'] ?? null) ? $body['items'] : [];
    upsertAdminTemplatePricesPhp($pdo, (string) $session['uid'], $items);
    sendJson(200, ['prices' => (object) fetchAdminTemplatePricesMapPhp($pdo)]);
}

function handleAdminUpdateTemplatePricePhp(PDO $pdo, string $templateId): never
{
    $session = requireAdminPhp($pdo);
    $body = readJsonBody();
    upsertAdminTemplatePricesPhp($pdo, (string) $session['uid'], [
        ['templateId' => $templateId, 'priceCredits' => $body['priceCredits'] ?? null],
    ]);
    sendJson(200, ['prices' => (object) fetchAdminTemplatePricesMapPhp($pdo)]);
}

/**
 * Default AI action credit costs (kept in sync with src/utils/aiCreditPricing.ts).
 */
function defaultAiActionCostsPhp(): array
{
    return [
        'ai_bullet_enhance' => 2,
        'ai_studio_refine' => 4,
        'ai_cv_import' => 5,
        'ai_cover_letter' => 5,
        'ai_ats_analysis' => 5,
        'ai_interview_prep' => 5,
        'ai_studio_generate' => 10,
    ];
}

function isValidAiActionKeyPhp(mixed $key): bool
{
    return is_string($key) && array_key_exists($key, defaultAiActionCostsPhp());
}

function ensureAiActionPricingSchemaPhp(PDO $pdo): void
{
    static $ready = false;
    if ($ready) {
        return;
    }
    try {
        $pdo->exec('CREATE TABLE IF NOT EXISTS ai_action_prices (
            action_key TEXT PRIMARY KEY,
            price_credits INTEGER NOT NULL DEFAULT 0 CHECK (price_credits >= 0 AND price_credits <= 100000),
            updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )');
        $seedStmt = $pdo->prepare('INSERT INTO ai_action_prices (action_key, price_credits)
            VALUES (:key, :price)
            ON CONFLICT (action_key) DO NOTHING');
        foreach (defaultAiActionCostsPhp() as $k => $v) {
            $seedStmt->execute([':key' => $k, ':price' => $v]);
        }
        $ready = true;
    } catch (Throwable) {
        // Ignore DDL privilege issues if migration was already run by DB owner
    }
}

function fetchPublicAiActionCostsPhp(PDO $pdo): array
{
    ensureAiActionPricingSchemaPhp($pdo);
    $costs = defaultAiActionCostsPhp();
    try {
        $rows = $pdo->query('SELECT action_key, price_credits FROM ai_action_prices')->fetchAll();
        foreach ($rows as $row) {
            $k = trim((string) ($row['action_key'] ?? ''));
            if (isValidAiActionKeyPhp($k)) {
                $costs[$k] = max(0, (int) ($row['price_credits'] ?? 0));
            }
        }
    } catch (Throwable) {}
    return $costs;
}

function fetchAdminAiActionCostsMapPhp(PDO $pdo): array
{
    ensureAiActionPricingSchemaPhp($pdo);
    $out = [];
    foreach (defaultAiActionCostsPhp() as $k => $defaultVal) {
        $out[$k] = ['priceCredits' => $defaultVal, 'updatedAt' => null];
    }
    try {
        $rows = $pdo->query('SELECT action_key, price_credits, updated_at FROM ai_action_prices')->fetchAll();
        foreach ($rows as $row) {
            $k = trim((string) ($row['action_key'] ?? ''));
            if (!isValidAiActionKeyPhp($k)) {
                continue;
            }
            $out[$k] = [
                'priceCredits' => max(0, (int) ($row['price_credits'] ?? 0)),
                'updatedAt' => !empty($row['updated_at']) ? toIsoString($row['updated_at']) : null,
            ];
        }
    } catch (Throwable) {}
    return $out;
}

function handleGetPublicAiActionCostsPhp(PDO $pdo): never
{
    sendJson(200, ['costs' => (object) fetchPublicAiActionCostsPhp($pdo)]);
}

function handleAdminListAiActionCostsPhp(PDO $pdo): never
{
    requireAdminPhp($pdo);
    sendJson(200, ['costs' => (object) fetchAdminAiActionCostsMapPhp($pdo)]);
}

function upsertAdminAiActionCostsPhp(PDO $pdo, string $actorId, array $items): void
{
    $valid = [];
    foreach ($items as $item) {
        if (!is_array($item)) {
            continue;
        }
        $key = trim((string) ($item['actionKey'] ?? ''));
        if (!isValidAiActionKeyPhp($key)) {
            continue;
        }
        $raw = $item['priceCredits'] ?? null;
        if (!is_numeric($raw) || (float) $raw !== (float) (int) $raw) {
            sendJson(400, ['error' => "Tarif invalide pour \"{$key}\"."]);
        }
        $price = (int) $raw;
        if ($price < 0 || $price > 100000) {
            sendJson(400, ['error' => "Tarif hors limites pour \"{$key}\" (0 à 100 000 crédits)."]);
        }
        $valid[] = ['actionKey' => $key, 'priceCredits' => $price];
    }

    if (!$valid) {
        sendJson(400, ['error' => 'Aucune fonctionnalité IA valide fournie.']);
    }

    ensureAiActionPricingSchemaPhp($pdo);
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('INSERT INTO ai_action_prices (action_key, price_credits, updated_by, updated_at)
            VALUES (:key, :price, :uid, now())
            ON CONFLICT (action_key) DO UPDATE SET
              price_credits = EXCLUDED.price_credits,
              updated_by = EXCLUDED.updated_by,
              updated_at = now()');
        foreach ($valid as $v) {
            $stmt->execute([
                ':key' => $v['actionKey'],
                ':price' => $v['priceCredits'],
                ':uid' => $actorId,
            ]);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    logAdminAuditPhp(
        $pdo,
        $actorId,
        count($valid) === 1 ? 'ai_cost.update' : 'ai_cost.bulk_update',
        'ai_action_price',
        count($valid) === 1 ? $valid[0]['actionKey'] : 'bulk:' . count($valid),
        count($valid) === 1 ? $valid[0] : ['count' => count($valid)]
    );
}

function handleAdminBulkUpdateAiActionCostsPhp(PDO $pdo): never
{
    $session = requireAdminPhp($pdo);
    $body = readJsonBody();
    $items = is_array($body['items'] ?? null) ? $body['items'] : [];
    upsertAdminAiActionCostsPhp($pdo, (string) $session['uid'], $items);
    sendJson(200, ['costs' => (object) fetchAdminAiActionCostsMapPhp($pdo)]);
}

function handleAdminUpdateAiActionCostPhp(PDO $pdo, string $actionKey): never
{
    $session = requireAdminPhp($pdo);
    $body = readJsonBody();
    upsertAdminAiActionCostsPhp($pdo, (string) $session['uid'], [
        ['actionKey' => $actionKey, 'priceCredits' => $body['priceCredits'] ?? null],
    ]);
    sendJson(200, ['costs' => (object) fetchAdminAiActionCostsMapPhp($pdo)]);
}

// ---------------------------------------------------------------------------
// Monthly Subscriptions (AI modifications & Online CV)
// ---------------------------------------------------------------------------
function getPassSprintTemplateIdsPhp(): array
{
    return [
        'mathew-gold',
        'jonathan-navy',
        'jon-waves',
        'hanif-amber',
        'crimson-tabs',
    ];
}

function getPassResearchTemplateIdsPhp(): array
{
    return [
        'mathew-gold',
        'jonathan-navy',
        'jon-waves',
        'hanif-amber',
        'crimson-tabs',
        'sam-monochrome',
        'helene-grid',
        'cobalt-studio',
        'lime-bento',
        'confetti-bento',
        'periwinkle-dark',
        'amber-cream',
        'ethan-atelier',
    ];
}

function getPassIncludedTemplateIdsPhp(string $planKey): array
{
    if ($planKey === 'pro_bundle_monthly') {
        return getPassResearchTemplateIdsPhp();
    }
    if ($planKey === 'ai_monthly') {
        return getPassSprintTemplateIdsPhp();
    }
    return [];
}

function coreSubscriptionPlanKeysPhp(): array
{
    return ['ai_monthly', 'online_cv_monthly', 'pro_bundle_monthly'];
}

function isCoreSubscriptionPlanKeyPhp(mixed $value): bool
{
    return is_string($value) && in_array($value, coreSubscriptionPlanKeysPhp(), true);
}

function isValidSubscriptionPlanKeyPhp(mixed $value): bool
{
    return is_string($value) && preg_match('/^[a-z][a-z0-9_]{1,47}$/', trim($value)) === 1;
}

function slugifyPlanKeyPhp(string $name): string
{
    $clean = trim($name);
    if (function_exists('iconv')) {
        $converted = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $clean);
        if (is_string($converted)) {
            $clean = $converted;
        }
    }
    $slug = strtolower($clean);
    $slug = preg_replace('/[^a-z0-9]+/', '_', $slug) ?? '';
    $slug = trim($slug, '_');
    $slug = substr($slug, 0, 40);
    if ($slug === '') {
        return 'pass_perso';
    }
    return preg_match('/^[a-z]/', $slug) === 1 ? $slug : ('pass_' . $slug);
}

function parseJsonStringArrayPhp(mixed $raw): ?array
{
    if ($raw === null) {
        return null;
    }
    if (is_array($raw)) {
        $out = [];
        foreach ($raw as $item) {
            if (is_string($item)) {
                $out[] = $item;
            }
        }
        return $out;
    }
    if (!is_string($raw) || trim($raw) === '') {
        return null;
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        return null;
    }
    $out = [];
    foreach ($decoded as $item) {
        if (is_string($item)) {
            $out[] = $item;
        }
    }
    return $out;
}

function sanitizeSubscriptionFeaturesPhp(mixed $raw): array
{
    if (!is_array($raw)) {
        return [];
    }
    $seen = [];
    $out = [];
    foreach ($raw as $item) {
        if (!is_string($item)) {
            continue;
        }
        $cleaned = preg_replace('/\s+/', ' ', trim($item)) ?? '';
        $cleaned = mb_substr($cleaned, 0, 160);
        if ($cleaned === '') {
            continue;
        }
        $key = mb_strtolower($cleaned);
        if (isset($seen[$key])) {
            continue;
        }
        $seen[$key] = true;
        $out[] = $cleaned;
        if (count($out) >= 20) {
            break;
        }
    }
    return $out;
}

function sanitizeTemplateIdsPhp(mixed $raw): array
{
    if (!is_array($raw)) {
        return [];
    }
    $seen = [];
    $out = [];
    foreach ($raw as $item) {
        if (!is_string($item)) {
            continue;
        }
        $cleaned = trim($item);
        if (preg_match('/^[a-z0-9][a-z0-9_-]{1,63}$/i', $cleaned) !== 1) {
            continue;
        }
        if (isset($seen[$cleaned])) {
            continue;
        }
        $seen[$cleaned] = true;
        $out[] = $cleaned;
        if (count($out) >= 100) {
            break;
        }
    }
    return $out;
}

function defaultSubscriptionPlansPhp(): array
{
    return [
        [
            'planKey' => 'ai_monthly',
            'name' => 'Pass Sprint 30j',
            'description' => '5 modèles de CV & 12 en-têtes de lettres + jusqu’à 4 PDF/modèle (16 au total) + outils IA (rédaction, import, ATS, entretien) pendant 30 jours. Paiement unique, sans prélèvement automatique.',
            'priceXof' => 3000,
            'durationDays' => 30,
            'includesAi' => true,
            'includesOnlineCv' => false,
            'isActive' => true,
            'features' => [
                '5 modèles de CV & 12 en-têtes de lettres',
                'Exports PDF A4 sans filigrane (4/modèle, 16 au total)',
                'Rédaction & import IA inclus (PDF, Word)',
                'Analyseur ATS ciblé par offre d’emploi',
                'Coach de simulation d’entretien IA',
            ],
            'includedTemplateIds' => getPassSprintTemplateIdsPhp(),
            'badge' => 'Accès intensif',
            'isHighlighted' => false,
            'sortOrder' => 10,
            'updatedAt' => null,
        ],
        [
            'planKey' => 'pro_bundle_monthly',
            'name' => 'Pass Recherche 90j',
            'description' => 'Tout inclus pendant 90 jours : 13 modèles de CV & 12 en-têtes de lettres, jusqu’à 4 PDF/modèle (16 au total), IA complète et CV en ligne public hébergé. Paiement unique, sans engagement.',
            'priceXof' => 6000,
            'durationDays' => 90,
            'includesAi' => true,
            'includesOnlineCv' => true,
            'isActive' => true,
            'features' => [
                '13 modèles de CV & 12 en-têtes de lettres',
                'Exports PDF A4 sans filigrane (4/modèle, 16 au total)',
                'Suite IA incluse (ATS, lettres & entretien)',
                'CV en ligne public hébergé 24/7',
                'Lien personnalisé, contact recruteur & stats',
            ],
            'includedTemplateIds' => getPassResearchTemplateIdsPhp(),
            'badge' => 'Recommandé · Tout inclus',
            'isHighlighted' => true,
            'sortOrder' => 20,
            'updatedAt' => null,
        ],
        [
            'planKey' => 'online_cv_monthly',
            'name' => 'Portfolio 30j',
            'description' => 'Publication et mise à jour de votre CV en ligne public (lien personnalisé, formulaire recruteur, statistiques) pendant 30 jours. Paiement unique.',
            'priceXof' => 1000,
            'durationDays' => 30,
            'includesAi' => false,
            'includesOnlineCv' => true,
            'isActive' => true,
            'features' => [
                'CV en ligne public hébergé 24/7',
                'Lien personnalisé partageable',
                'Formulaire de contact recruteur intégré',
                'Statistiques de vues et clics en temps réel',
            ],
            'includedTemplateIds' => [],
            'badge' => 'Web & Portfolio',
            'isHighlighted' => false,
            'sortOrder' => 30,
            'updatedAt' => null,
        ],
    ];
}

function parseSubscriptionPlanKeyFromPackIdPhp(string $packId): ?string
{
    $clean = trim($packId);
    if (!str_starts_with($clean, 'sub:')) {
        return null;
    }
    $key = substr($clean, 4);
    return isValidSubscriptionPlanKeyPhp($key) ? $key : null;
}

function ensureSubscriptionsSchemaPhp(PDO $pdo): void
{
    static $ready = false;
    if ($ready) {
        return;
    }
    $ready = true;
    try {
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS subscription_plans (
                plan_key TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT \'\',
                price_xof INTEGER NOT NULL DEFAULT 0 CHECK (price_xof >= 0 AND price_xof <= 10000000),
                duration_days INTEGER NOT NULL DEFAULT 30 CHECK (duration_days >= 1 AND duration_days <= 365),
                includes_ai BOOLEAN NOT NULL DEFAULT false,
                includes_online_cv BOOLEAN NOT NULL DEFAULT false,
                is_active BOOLEAN NOT NULL DEFAULT true,
                features JSONB,
                included_template_ids JSONB,
                badge TEXT NOT NULL DEFAULT \'\',
                is_highlighted BOOLEAN NOT NULL DEFAULT false,
                sort_order INTEGER NOT NULL DEFAULT 100,
                updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )'
        );
        $pdo->exec('ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS features JSONB');
        $pdo->exec('ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS included_template_ids JSONB');
        $pdo->exec('ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS badge TEXT NOT NULL DEFAULT \'\'');
        $pdo->exec('ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS is_highlighted BOOLEAN NOT NULL DEFAULT false');
        $pdo->exec('ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 100');

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS user_subscriptions (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                plan_key TEXT NOT NULL REFERENCES subscription_plans(plan_key),
                status TEXT NOT NULL DEFAULT \'active\' CHECK (status IN (\'active\', \'expired\', \'revoked\')),
                price_xof INTEGER NOT NULL DEFAULT 0 CHECK (price_xof >= 0 AND price_xof <= 10000000),
                starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                expires_at TIMESTAMPTZ NOT NULL,
                fedapay_tx_id TEXT,
                granted_by UUID REFERENCES users(id) ON DELETE SET NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )'
        );
        $pdo->exec('CREATE INDEX IF NOT EXISTS user_subscriptions_user_idx ON user_subscriptions (user_id, expires_at DESC)');
        $pdo->exec('CREATE INDEX IF NOT EXISTS user_subscriptions_status_expires_idx ON user_subscriptions (status, expires_at DESC)');
        $pdo->exec('CREATE UNIQUE INDEX IF NOT EXISTS user_subscriptions_fedapay_tx_unique_idx ON user_subscriptions (fedapay_tx_id) WHERE fedapay_tx_id IS NOT NULL');

        $seedStmt = $pdo->prepare(
            'INSERT INTO subscription_plans (
                plan_key, name, description, price_xof, duration_days, includes_ai, includes_online_cv, is_active,
                features, included_template_ids, badge, is_highlighted, sort_order
            ) VALUES (:key, :name, :desc, :price, :days, :ai, :online, :active, CAST(:features AS jsonb), CAST(:templates AS jsonb), :badge, :highlighted, :sort_order)
            ON CONFLICT (plan_key) DO NOTHING'
        );
        $backfillStmt = $pdo->prepare(
            'UPDATE subscription_plans
             SET features = COALESCE(features, CAST(:features AS jsonb)),
                 included_template_ids = COALESCE(included_template_ids, CAST(:templates AS jsonb)),
                 badge = CASE WHEN badge IS NULL OR badge = \'\' THEN :badge ELSE badge END,
                 is_highlighted = CASE WHEN :plan_key_hi = \'pro_bundle_monthly\' AND sort_order = 100 THEN true ELSE is_highlighted END,
                 sort_order = CASE WHEN sort_order = 100 THEN :sort_order ELSE sort_order END
             WHERE plan_key = :plan_key
               AND (features IS NULL OR included_template_ids IS NULL)'
        );
        foreach (defaultSubscriptionPlansPhp() as $plan) {
            $featuresJson = json_encode($plan['features'], JSON_UNESCAPED_UNICODE);
            $templatesJson = json_encode($plan['includedTemplateIds'], JSON_UNESCAPED_UNICODE);
            $seedStmt->execute([
                ':key' => $plan['planKey'],
                ':name' => $plan['name'],
                ':desc' => $plan['description'],
                ':price' => (int) $plan['priceXof'],
                ':days' => (int) $plan['durationDays'],
                ':ai' => $plan['includesAi'] ? 'true' : 'false',
                ':online' => $plan['includesOnlineCv'] ? 'true' : 'false',
                ':active' => $plan['isActive'] ? 'true' : 'false',
                ':features' => $featuresJson,
                ':templates' => $templatesJson,
                ':badge' => (string) $plan['badge'],
                ':highlighted' => $plan['isHighlighted'] ? 'true' : 'false',
                ':sort_order' => (int) $plan['sortOrder'],
            ]);
            $backfillStmt->execute([
                ':plan_key' => $plan['planKey'],
                ':plan_key_hi' => $plan['planKey'],
                ':features' => $featuresJson,
                ':templates' => $templatesJson,
                ':badge' => (string) $plan['badge'],
                ':sort_order' => (int) $plan['sortOrder'],
            ]);
        }
    } catch (Throwable $e) {
        error_log('Subscriptions schema bootstrap skipped: ' . $e->getMessage());
    }
}

function mapUserSubscriptionRowPhp(array $row): array
{
    $statusRaw = (string) ($row['status'] ?? 'active');
    $status = in_array($statusRaw, ['active', 'expired', 'revoked'], true) ? $statusRaw : 'active';
    $parsedTemplates = array_key_exists('included_template_ids', $row)
        ? parseJsonStringArrayPhp($row['included_template_ids'])
        : null;
    return [
        'id' => (string) $row['id'],
        'userId' => (string) $row['user_id'],
        'planKey' => (string) $row['plan_key'],
        'planName' => isset($row['plan_name']) ? (string) $row['plan_name'] : null,
        'status' => $status,
        'priceXof' => max(0, (int) ($row['price_xof'] ?? 0)),
        'startsAt' => !empty($row['starts_at']) ? toIsoString($row['starts_at']) : gmdate('c'),
        'expiresAt' => !empty($row['expires_at']) ? toIsoString($row['expires_at']) : gmdate('c'),
        'includesAi' => filter_var($row['includes_ai'] ?? false, FILTER_VALIDATE_BOOLEAN),
        'includesOnlineCv' => filter_var($row['includes_online_cv'] ?? false, FILTER_VALIDATE_BOOLEAN),
        'includedTemplateIds' => $parsedTemplates !== null ? sanitizeTemplateIdsPhp($parsedTemplates) : null,
        'fedapayTxId' => !empty($row['fedapay_tx_id']) ? (string) $row['fedapay_tx_id'] : null,
        'grantedBy' => !empty($row['granted_by']) ? (string) $row['granted_by'] : null,
        'createdAt' => !empty($row['created_at']) ? toIsoString($row['created_at']) : null,
        'updatedAt' => !empty($row['updated_at']) ? toIsoString($row['updated_at']) : null,
    ];
}

function fetchSubscriptionPlansPhp(PDO $pdo): array
{
    ensureSubscriptionsSchemaPhp($pdo);
    $defaults = defaultSubscriptionPlansPhp();
    $byKey = [];
    foreach ($defaults as $d) {
        $byKey[$d['planKey']] = $d;
    }
    try {
        $rows = $pdo->query(
            'SELECT plan_key, name, description, price_xof, duration_days, includes_ai, includes_online_cv, is_active,
                    features, included_template_ids, badge, is_highlighted, sort_order, updated_at
             FROM subscription_plans
             ORDER BY sort_order ASC, name ASC'
        )->fetchAll();
        foreach ($rows as $row) {
            $k = trim((string) ($row['plan_key'] ?? ''));
            if (!isValidSubscriptionPlanKeyPhp($k)) {
                continue;
            }
            $base = $byKey[$k] ?? null;
            $parsedFeatures = parseJsonStringArrayPhp($row['features'] ?? null);
            $parsedTemplates = parseJsonStringArrayPhp($row['included_template_ids'] ?? null);
            $byKey[$k] = [
                'planKey' => $k,
                'name' => trim((string) ($row['name'] ?? '')) !== '' ? trim((string) $row['name']) : ($base['name'] ?? $k),
                'description' => isset($row['description']) ? (string) $row['description'] : ($base['description'] ?? ''),
                'priceXof' => max(0, (int) ($row['price_xof'] ?? ($base['priceXof'] ?? 0))),
                'durationDays' => max(1, (int) ($row['duration_days'] ?? ($base['durationDays'] ?? 30))),
                'includesAi' => filter_var($row['includes_ai'] ?? ($base['includesAi'] ?? false), FILTER_VALIDATE_BOOLEAN),
                'includesOnlineCv' => filter_var($row['includes_online_cv'] ?? ($base['includesOnlineCv'] ?? false), FILTER_VALIDATE_BOOLEAN),
                'isActive' => filter_var($row['is_active'] ?? ($base['isActive'] ?? true), FILTER_VALIDATE_BOOLEAN),
                'features' => $parsedFeatures !== null ? sanitizeSubscriptionFeaturesPhp($parsedFeatures) : ($base['features'] ?? []),
                'includedTemplateIds' => $parsedTemplates !== null ? sanitizeTemplateIdsPhp($parsedTemplates) : ($base['includedTemplateIds'] ?? []),
                'badge' => isset($row['badge']) ? mb_substr(trim((string) $row['badge']), 0, 40) : ($base['badge'] ?? ''),
                'isHighlighted' => array_key_exists('is_highlighted', $row) && $row['is_highlighted'] !== null
                    ? filter_var($row['is_highlighted'], FILTER_VALIDATE_BOOLEAN)
                    : ($base['isHighlighted'] ?? false),
                'sortOrder' => isset($row['sort_order']) ? max(0, min(9999, (int) $row['sort_order'])) : ($base['sortOrder'] ?? 100),
                'updatedAt' => !empty($row['updated_at']) ? toIsoString($row['updated_at']) : null,
            ];
        }
    } catch (Throwable) {}

    $list = array_values($byKey);
    usort($list, static function (array $a, array $b): int {
        $diff = ((int) ($a['sortOrder'] ?? 100)) <=> ((int) ($b['sortOrder'] ?? 100));
        if ($diff !== 0) {
            return $diff;
        }
        return strcasecmp((string) ($a['name'] ?? ''), (string) ($b['name'] ?? ''));
    });
    return $list;
}

function findSubscriptionPlanPhp(PDO $pdo, string $planKey): ?array
{
    foreach (fetchSubscriptionPlansPhp($pdo) as $plan) {
        if ($plan['planKey'] === $planKey) {
            return $plan;
        }
    }
    return null;
}

function listUserSubscriptionsPhp(PDO $pdo, string $userId): array
{
    ensureSubscriptionsSchemaPhp($pdo);
    try {
        $stmt = $pdo->prepare(
            'SELECT us.id, us.user_id, us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
                    us.fedapay_tx_id, us.granted_by, us.created_at, us.updated_at,
                    sp.name AS plan_name, sp.includes_ai, sp.includes_online_cv, sp.included_template_ids
             FROM user_subscriptions us
             JOIN subscription_plans sp ON sp.plan_key = us.plan_key
             WHERE us.user_id = :uid
             ORDER BY us.expires_at DESC, us.created_at DESC
             LIMIT 50'
        );
        $stmt->execute([':uid' => $userId]);
        return array_map('mapUserSubscriptionRowPhp', $stmt->fetchAll());
    } catch (Throwable) {
        return [];
    }
}

function computeEntitlementsPhp(array $subscriptions): array
{
    $now = time();
    $aiExp = 0;
    $onlineExp = 0;
    $activePlanKeys = [];
    $includedMap = [];
    foreach ($subscriptions as $sub) {
        if (($sub['status'] ?? '') !== 'active') {
            continue;
        }
        $ts = strtotime((string) ($sub['expiresAt'] ?? ''));
        if ($ts === false || $ts <= $now) {
            continue;
        }
        $pk = (string) ($sub['planKey'] ?? '');
        if ($pk !== '' && isValidSubscriptionPlanKeyPhp($pk)) {
            $activePlanKeys[$pk] = true;
            $explicitIds = array_key_exists('includedTemplateIds', $sub) && is_array($sub['includedTemplateIds'])
                ? sanitizeTemplateIdsPhp($sub['includedTemplateIds'])
                : getPassIncludedTemplateIdsPhp($pk);
            foreach ($explicitIds as $tid) {
                $includedMap[$tid] = true;
            }
        }
        if (!empty($sub['includesAi']) && $ts > $aiExp) {
            $aiExp = $ts;
        }
        if (!empty($sub['includesOnlineCv']) && $ts > $onlineExp) {
            $onlineExp = $ts;
        }
    }
    $passIncludedIds = array_keys($includedMap);
    return [
        'hasAi' => $aiExp > $now,
        'hasOnlineCv' => $onlineExp > $now,
        'aiExpiresAt' => $aiExp > $now ? gmdate('c', $aiExp) : null,
        'onlineCvExpiresAt' => $onlineExp > $now ? gmdate('c', $onlineExp) : null,
        'activePlanKeys' => array_keys($activePlanKeys),
        'passTemplateLimit' => count($passIncludedIds),
        'passIncludedTemplateIds' => $passIncludedIds,
    ];
}

function getUserActiveEntitlementsPhp(PDO $pdo, string $userId): array
{
    return computeEntitlementsPhp(listUserSubscriptionsPhp($pdo, $userId));
}

function activateOrExtendSubscriptionPhp(
    PDO $pdo,
    string $userId,
    string $planKey,
    int $priceXof,
    int $durationDays,
    ?string $fedapayTxId = null,
    ?string $grantedBy = null
): array {
    ensureSubscriptionsSchemaPhp($pdo);
    $pdo->beginTransaction();
    try {
        if ($fedapayTxId !== null && $fedapayTxId !== '') {
            $existingStmt = $pdo->prepare(
                'SELECT us.id, us.user_id, us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
                        us.fedapay_tx_id, us.granted_by, us.created_at, us.updated_at,
                        sp.name AS plan_name, sp.includes_ai, sp.includes_online_cv, sp.included_template_ids
                 FROM user_subscriptions us
                 JOIN subscription_plans sp ON sp.plan_key = us.plan_key
                 WHERE us.fedapay_tx_id = :tx
                 LIMIT 1'
            );
            $existingStmt->execute([':tx' => $fedapayTxId]);
            $existingRow = $existingStmt->fetch();
            if ($existingRow) {
                $pdo->commit();
                return [
                    'alreadyActivated' => true,
                    'subscription' => mapUserSubscriptionRowPhp($existingRow),
                    'entitlements' => getUserActiveEntitlementsPhp($pdo, $userId),
                ];
            }
        }

        $latestStmt = $pdo->prepare(
            'SELECT expires_at
             FROM user_subscriptions
             WHERE user_id = :uid AND plan_key = :plan AND status = \'active\' AND expires_at > now()
             ORDER BY expires_at DESC
             LIMIT 1'
        );
        $latestStmt->execute([':uid' => $userId, ':plan' => $planKey]);
        $latestRow = $latestStmt->fetch();

        $nowTs = time();
        $existingTs = ($latestRow && !empty($latestRow['expires_at']))
            ? (strtotime((string) $latestRow['expires_at']) ?: 0)
            : 0;
        $baseTs = max($nowTs, $existingTs);
        $safeDays = max(1, min(365, $durationDays));
        $startsIso = gmdate('c', $baseTs);
        $expiresIso = gmdate('c', $baseTs + ($safeDays * 86400));
        $subId = generateAdminUuidPhp();

        $insStmt = $pdo->prepare(
            'INSERT INTO user_subscriptions (
                id, user_id, plan_key, status, price_xof, starts_at, expires_at, fedapay_tx_id, granted_by, created_at, updated_at
            ) VALUES (
                :id, :uid, :plan, \'active\', :price, :starts, :expires, :tx, :granted, now(), now()
            )'
        );
        $insStmt->execute([
            ':id' => $subId,
            ':uid' => $userId,
            ':plan' => $planKey,
            ':price' => max(0, $priceXof),
            ':starts' => $startsIso,
            ':expires' => $expiresIso,
            ':tx' => $fedapayTxId,
            ':granted' => $grantedBy,
        ]);

        $fetchStmt = $pdo->prepare(
            'SELECT us.id, us.user_id, us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
                    us.fedapay_tx_id, us.granted_by, us.created_at, us.updated_at,
                    sp.name AS plan_name, sp.includes_ai, sp.includes_online_cv, sp.included_template_ids
             FROM user_subscriptions us
             JOIN subscription_plans sp ON sp.plan_key = us.plan_key
             WHERE us.id = :id
             LIMIT 1'
        );
        $fetchStmt->execute([':id' => $subId]);
        $row = $fetchStmt->fetch();
        $pdo->commit();

        return [
            'alreadyActivated' => false,
            'subscription' => $row ? mapUserSubscriptionRowPhp($row) : null,
            'entitlements' => getUserActiveEntitlementsPhp($pdo, $userId),
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function handleGetPublicSubscriptionPlansPhp(PDO $pdo): never
{
    sendJson(200, ['plans' => fetchSubscriptionPlansPhp($pdo)]);
}

function handleGetUserSubscriptionsPhp(PDO $pdo): never
{
    $session = requireSession();
    $subs = listUserSubscriptionsPhp($pdo, (string) $session['uid']);
    sendJson(200, [
        'subscriptions' => $subs,
        'entitlements' => computeEntitlementsPhp($subs),
    ]);
}

function handleAdminListSubscriptionPlansPhp(PDO $pdo): never
{
    requireAdminPhp($pdo);
    sendJson(200, ['plans' => fetchSubscriptionPlansPhp($pdo)]);
}

function validateAdminSubscriptionPlanBodyPhp(array $body, bool $requireName = false): array
{
    $rawPrice = $body['priceXof'] ?? null;
    if (!is_numeric($rawPrice) || (float) $rawPrice !== (float) (int) $rawPrice) {
        sendJson(400, ['error' => 'Le prix doit être un nombre entier en FCFA.']);
    }
    $price = (int) $rawPrice;
    if ($price < 0 || $price > 10000000) {
        sendJson(400, ['error' => 'Le prix doit être compris entre 0 et 10 000 000 FCFA.']);
    }

    $rawDays = $body['durationDays'] ?? 30;
    if (!is_numeric($rawDays) || (float) $rawDays !== (float) (int) $rawDays) {
        sendJson(400, ['error' => 'La durée doit être un entier en jours.']);
    }
    $days = (int) $rawDays;
    if ($days < 1 || $days > 365) {
        sendJson(400, ['error' => 'La durée doit être comprise entre 1 et 365 jours.']);
    }

    $name = null;
    if (isset($body['name']) && is_string($body['name'])) {
        $trimmed = trim($body['name']);
        if (mb_strlen($trimmed) < 2 || mb_strlen($trimmed) > 80) {
            sendJson(400, ['error' => 'Le nom de la formule doit contenir entre 2 et 80 caractères.']);
        }
        $name = $trimmed;
    } elseif ($requireName) {
        sendJson(400, ['error' => 'Le nom de la formule est requis (2 à 80 caractères).']);
    }

    $sortOrder = null;
    if (array_key_exists('sortOrder', $body) && $body['sortOrder'] !== null && $body['sortOrder'] !== '') {
        if (!is_numeric($body['sortOrder']) || (float) $body['sortOrder'] !== (float) (int) $body['sortOrder']) {
            sendJson(400, ['error' => 'L’ordre d’affichage doit être un entier entre 0 et 9999.']);
        }
        $so = (int) $body['sortOrder'];
        if ($so < 0 || $so > 9999) {
            sendJson(400, ['error' => 'L’ordre d’affichage doit être un entier entre 0 et 9999.']);
        }
        $sortOrder = $so;
    }

    return [
        'name' => $name,
        'description' => isset($body['description']) && is_string($body['description'])
            ? mb_substr(trim($body['description']), 0, 500)
            : null,
        'priceXof' => $price,
        'durationDays' => $days,
        'includesAi' => array_key_exists('includesAi', $body) ? (bool) $body['includesAi'] : null,
        'includesOnlineCv' => array_key_exists('includesOnlineCv', $body) ? (bool) $body['includesOnlineCv'] : null,
        'isActive' => array_key_exists('isActive', $body) ? (bool) $body['isActive'] : true,
        'features' => array_key_exists('features', $body) && is_array($body['features'])
            ? sanitizeSubscriptionFeaturesPhp($body['features'])
            : null,
        'includedTemplateIds' => array_key_exists('includedTemplateIds', $body) && is_array($body['includedTemplateIds'])
            ? sanitizeTemplateIdsPhp($body['includedTemplateIds'])
            : null,
        'badge' => array_key_exists('badge', $body) && is_string($body['badge'])
            ? mb_substr(trim($body['badge']), 0, 40)
            : null,
        'isHighlighted' => array_key_exists('isHighlighted', $body) ? (bool) $body['isHighlighted'] : null,
        'sortOrder' => $sortOrder,
    ];
}

function handleAdminCreateSubscriptionPlanPhp(PDO $pdo): never
{
    $session = requireAdminPhp($pdo);
    $body = readJsonBody();
    $validated = validateAdminSubscriptionPlanBodyPhp($body, true);

    $rawKey = isset($body['planKey']) && is_string($body['planKey']) ? trim($body['planKey']) : '';
    $planKey = $rawKey !== '' ? slugifyPlanKeyPhp($rawKey) : slugifyPlanKeyPhp((string) $validated['name']);
    if (!isValidSubscriptionPlanKeyPhp($planKey)) {
        sendJson(400, ['error' => 'Identifiant de formule invalide (lettres minuscules, chiffres et _ uniquement).']);
    }

    ensureSubscriptionsSchemaPhp($pdo);
    $existsStmt = $pdo->prepare('SELECT plan_key FROM subscription_plans WHERE plan_key = :key LIMIT 1');
    $existsStmt->execute([':key' => $planKey]);
    if ($existsStmt->fetch()) {
        sendJson(409, ['error' => "Une formule avec l’identifiant « {$planKey} » existe déjà."]);
    }

    $features = $validated['features'] ?? [];
    $templates = $validated['includedTemplateIds'] ?? [];
    $stmt = $pdo->prepare(
        'INSERT INTO subscription_plans (
            plan_key, name, description, price_xof, duration_days, includes_ai, includes_online_cv, is_active,
            features, included_template_ids, badge, is_highlighted, sort_order, updated_by, updated_at
        ) VALUES (
            :key, :name, :desc, :price, :days, :ai, :online, :active,
            CAST(:features AS jsonb), CAST(:templates AS jsonb), :badge, :highlighted, :sort_order, :uid, now()
        )'
    );
    $stmt->execute([
        ':key' => $planKey,
        ':name' => (string) $validated['name'],
        ':desc' => $validated['description'] ?? '',
        ':price' => $validated['priceXof'],
        ':days' => $validated['durationDays'],
        ':ai' => ($validated['includesAi'] ?? false) ? 'true' : 'false',
        ':online' => ($validated['includesOnlineCv'] ?? false) ? 'true' : 'false',
        ':active' => $validated['isActive'] ? 'true' : 'false',
        ':features' => json_encode($features, JSON_UNESCAPED_UNICODE),
        ':templates' => json_encode($templates, JSON_UNESCAPED_UNICODE),
        ':badge' => $validated['badge'] ?? '',
        ':highlighted' => ($validated['isHighlighted'] ?? false) ? 'true' : 'false',
        ':sort_order' => $validated['sortOrder'] ?? 100,
        ':uid' => (string) $session['uid'],
    ]);

    logAdminAuditPhp($pdo, (string) $session['uid'], 'subscription_plan.create', 'subscription_plan', $planKey, [
        'planKey' => $planKey,
        'name' => $validated['name'],
        'priceXof' => $validated['priceXof'],
        'durationDays' => $validated['durationDays'],
        'includesAi' => (bool) ($validated['includesAi'] ?? false),
        'includesOnlineCv' => (bool) ($validated['includesOnlineCv'] ?? false),
        'featuresCount' => count($features),
        'templatesCount' => count($templates),
    ]);

    sendJson(201, ['planKey' => $planKey, 'plans' => fetchSubscriptionPlansPhp($pdo)]);
}

function handleAdminUpdateSubscriptionPlanPhp(PDO $pdo, string $planKey): never
{
    $session = requireAdminPhp($pdo);
    if (!isValidSubscriptionPlanKeyPhp($planKey)) {
        sendJson(400, ['error' => 'Formule d’abonnement inconnue.']);
    }
    $body = readJsonBody();
    $validated = validateAdminSubscriptionPlanBodyPhp($body, false);

    $existing = findSubscriptionPlanPhp($pdo, $planKey);
    if (!$existing) {
        sendJson(404, ['error' => 'Formule introuvable.']);
    }

    $name = $validated['name'] ?? $existing['name'];
    $description = $validated['description'] ?? $existing['description'];
    $includesAi = $validated['includesAi'] ?? (bool) $existing['includesAi'];
    $includesOnlineCv = $validated['includesOnlineCv'] ?? (bool) $existing['includesOnlineCv'];
    $isActive = array_key_exists('isActive', $body) ? $validated['isActive'] : (bool) $existing['isActive'];
    $features = $validated['features'] ?? ($existing['features'] ?? []);
    $templates = $validated['includedTemplateIds'] ?? ($existing['includedTemplateIds'] ?? []);
    $badge = $validated['badge'] ?? ($existing['badge'] ?? '');
    $isHighlighted = $validated['isHighlighted'] ?? (bool) ($existing['isHighlighted'] ?? false);
    $sortOrder = $validated['sortOrder'] ?? (int) ($existing['sortOrder'] ?? 100);

    ensureSubscriptionsSchemaPhp($pdo);
    $stmt = $pdo->prepare(
        'INSERT INTO subscription_plans (
            plan_key, name, description, price_xof, duration_days, includes_ai, includes_online_cv, is_active,
            features, included_template_ids, badge, is_highlighted, sort_order, updated_by, updated_at
        ) VALUES (
            :key, :name, :desc, :price, :days, :ai, :online, :active,
            CAST(:features AS jsonb), CAST(:templates AS jsonb), :badge, :highlighted, :sort_order, :uid, now()
        )
        ON CONFLICT (plan_key) DO UPDATE SET
            name = EXCLUDED.name,
            description = EXCLUDED.description,
            price_xof = EXCLUDED.price_xof,
            duration_days = EXCLUDED.duration_days,
            includes_ai = EXCLUDED.includes_ai,
            includes_online_cv = EXCLUDED.includes_online_cv,
            is_active = EXCLUDED.is_active,
            features = EXCLUDED.features,
            included_template_ids = EXCLUDED.included_template_ids,
            badge = EXCLUDED.badge,
            is_highlighted = EXCLUDED.is_highlighted,
            sort_order = EXCLUDED.sort_order,
            updated_by = EXCLUDED.updated_by,
            updated_at = now()'
    );
    $stmt->execute([
        ':key' => $planKey,
        ':name' => $name,
        ':desc' => $description,
        ':price' => $validated['priceXof'],
        ':days' => $validated['durationDays'],
        ':ai' => $includesAi ? 'true' : 'false',
        ':online' => $includesOnlineCv ? 'true' : 'false',
        ':active' => $isActive ? 'true' : 'false',
        ':features' => json_encode($features, JSON_UNESCAPED_UNICODE),
        ':templates' => json_encode($templates, JSON_UNESCAPED_UNICODE),
        ':badge' => $badge,
        ':highlighted' => $isHighlighted ? 'true' : 'false',
        ':sort_order' => $sortOrder,
        ':uid' => (string) $session['uid'],
    ]);

    logAdminAuditPhp($pdo, (string) $session['uid'], 'subscription_plan.update', 'subscription_plan', $planKey, [
        'planKey' => $planKey,
        'name' => $name,
        'priceXof' => $validated['priceXof'],
        'durationDays' => $validated['durationDays'],
        'includesAi' => $includesAi,
        'includesOnlineCv' => $includesOnlineCv,
        'isActive' => $isActive,
        'featuresCount' => count($features),
        'templatesCount' => count($templates),
        'badge' => $badge,
        'isHighlighted' => $isHighlighted,
        'sortOrder' => $sortOrder,
    ]);

    sendJson(200, ['plans' => fetchSubscriptionPlansPhp($pdo)]);
}

function handleAdminDeleteSubscriptionPlanPhp(PDO $pdo, string $planKey): never
{
    $session = requireAdminPhp($pdo);
    if (!isValidSubscriptionPlanKeyPhp($planKey)) {
        sendJson(400, ['error' => 'Identifiant de formule invalide.']);
    }
    if (isCoreSubscriptionPlanKeyPhp($planKey)) {
        sendJson(400, ['error' => 'Les formules principales ne peuvent pas être supprimées. Vous pouvez les désactiver.']);
    }

    ensureSubscriptionsSchemaPhp($pdo);
    $usageStmt = $pdo->prepare('SELECT COUNT(*)::int AS cnt FROM user_subscriptions WHERE plan_key = :key');
    $usageStmt->execute([':key' => $planKey]);
    $usageCount = (int) (($usageStmt->fetch() ?: [])['cnt'] ?? 0);
    if ($usageCount > 0) {
        sendJson(409, ['error' => "Cette formule possède {$usageCount} abonnement(s) dans l’historique : désactivez-la plutôt que de la supprimer."]);
    }

    $delStmt = $pdo->prepare('DELETE FROM subscription_plans WHERE plan_key = :key RETURNING plan_key');
    $delStmt->execute([':key' => $planKey]);
    if (!$delStmt->fetch()) {
        sendJson(404, ['error' => 'Formule introuvable.']);
    }

    logAdminAuditPhp($pdo, (string) $session['uid'], 'subscription_plan.delete', 'subscription_plan', $planKey, [
        'planKey' => $planKey,
    ]);

    sendJson(200, ['plans' => fetchSubscriptionPlansPhp($pdo)]);
}

function handleAdminListUserSubscriptionsPhp(PDO $pdo): never
{
    requireAdminPhp($pdo);
    ensureSubscriptionsSchemaPhp($pdo);
    $q = isset($_GET['q']) && is_string($_GET['q']) ? trim(strtolower($_GET['q'])) : '';
    $status = isset($_GET['status']) && is_string($_GET['status']) ? trim($_GET['status']) : '';

    $where = [];
    $params = [];
    if ($q !== '') {
        $where[] = '(LOWER(u.email) LIKE :q OR LOWER(u.full_name) LIKE :q OR LOWER(us.plan_key) LIKE :q)';
        $params[':q'] = '%' . $q . '%';
    }
    if ($status === 'active') {
        $where[] = "us.status = 'active' AND us.expires_at > now()";
    } elseif ($status === 'expired') {
        $where[] = "(us.status = 'expired' OR (us.status = 'active' AND us.expires_at <= now()))";
    } elseif ($status === 'revoked') {
        $where[] = "us.status = 'revoked'";
    }

    $whereSql = count($where) > 0 ? 'WHERE ' . implode(' AND ', $where) : '';
    try {
        $stmt = $pdo->prepare(
            "SELECT us.id, us.user_id, us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
                    us.fedapay_tx_id, us.granted_by, us.created_at, us.updated_at,
                    sp.name AS plan_name, sp.includes_ai, sp.includes_online_cv, sp.included_template_ids,
                    u.email AS user_email, u.full_name AS user_name
             FROM user_subscriptions us
             JOIN subscription_plans sp ON sp.plan_key = us.plan_key
             JOIN users u ON u.id = us.user_id
             {$whereSql}
             ORDER BY us.created_at DESC
             LIMIT 100"
        );
        $stmt->execute($params);
        $rows = [];
        foreach ($stmt->fetchAll() as $r) {
            $mapped = mapUserSubscriptionRowPhp($r);
            $mapped['userEmail'] = (string) ($r['user_email'] ?? '');
            $mapped['userName'] = (string) ($r['user_name'] ?? '');
            $rows[] = $mapped;
        }
        sendJson(200, ['subscriptions' => $rows]);
    } catch (Throwable) {
        sendJson(200, ['subscriptions' => []]);
    }
}

function handleAdminGrantUserSubscriptionPhp(PDO $pdo): never
{
    $session = requireAdminPhp($pdo);
    $body = readJsonBody();
    $userId = is_string($body['userId'] ?? null) ? trim($body['userId']) : '';
    $planKey = is_string($body['planKey'] ?? null) ? trim($body['planKey']) : '';
    if ($userId === '' || !isValidSubscriptionPlanKeyPhp($planKey)) {
        sendJson(400, ['error' => 'Utilisateur et formule valides requis.']);
    }
    $plan = findSubscriptionPlanPhp($pdo, $planKey);
    if (!$plan) {
        sendJson(404, ['error' => 'Formule introuvable.']);
    }

    $userStmt = $pdo->prepare('SELECT id, email FROM users WHERE id = :id LIMIT 1');
    $userStmt->execute([':id' => $userId]);
    $userRow = $userStmt->fetch();
    if (!$userRow) {
        sendJson(404, ['error' => 'Utilisateur introuvable.']);
    }

    $rawDays = $body['durationDays'] ?? $plan['durationDays'];
    if (!is_numeric($rawDays) || (float) $rawDays !== (float) (int) $rawDays) {
        sendJson(400, ['error' => 'Durée invalide.']);
    }
    $days = (int) $rawDays;
    if ($days < 1 || $days > 365) {
        sendJson(400, ['error' => 'La durée doit être comprise entre 1 et 365 jours.']);
    }

    $outcome = activateOrExtendSubscriptionPhp($pdo, $userId, $planKey, 0, $days, null, (string) $session['uid']);
    $sub = $outcome['subscription'];

    logAdminAuditPhp($pdo, (string) $session['uid'], 'subscription.grant', 'user_subscription', (string) ($sub['id'] ?? ''), [
        'userId' => $userId,
        'userEmail' => (string) ($userRow['email'] ?? ''),
        'planKey' => $planKey,
        'durationDays' => $days,
        'expiresAt' => $sub['expiresAt'] ?? null,
    ]);

    sendJson(201, ['subscription' => $sub]);
}

function handleAdminRevokeUserSubscriptionPhp(PDO $pdo, string $subscriptionId): never
{
    $session = requireAdminPhp($pdo);
    ensureSubscriptionsSchemaPhp($pdo);
    $stmt = $pdo->prepare(
        "UPDATE user_subscriptions SET status = 'revoked', updated_at = now()
         WHERE id = :id
         RETURNING id, user_id, plan_key"
    );
    $stmt->execute([':id' => $subscriptionId]);
    $updated = $stmt->fetch();
    if (!$updated) {
        sendJson(404, ['error' => 'Abonnement introuvable.']);
    }

    $fetchStmt = $pdo->prepare(
        'SELECT us.id, us.user_id, us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
                us.fedapay_tx_id, us.granted_by, us.created_at, us.updated_at,
                sp.name AS plan_name, sp.includes_ai, sp.includes_online_cv, sp.included_template_ids
         FROM user_subscriptions us
         JOIN subscription_plans sp ON sp.plan_key = us.plan_key
         WHERE us.id = :id
         LIMIT 1'
    );
    $fetchStmt->execute([':id' => $subscriptionId]);
    $row = $fetchStmt->fetch();

    logAdminAuditPhp($pdo, (string) $session['uid'], 'subscription.revoke', 'user_subscription', $subscriptionId, [
        'userId' => (string) $updated['user_id'],
        'planKey' => (string) $updated['plan_key'],
    ]);

    sendJson(200, ['subscription' => $row ? mapUserSubscriptionRowPhp($row) : null]);
}
