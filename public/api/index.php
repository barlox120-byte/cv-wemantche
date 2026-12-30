<?php
declare(strict_types=1);

ini_set('display_errors', '0');
error_reporting(E_ALL);

require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_mailer.php';
require_once __DIR__ . '/_ai.php';
require_once __DIR__ . '/_fedapay.php';
require_once __DIR__ . '/_online_cv.php';
require_once __DIR__ . '/_uploads.php';
require_once __DIR__ . '/_mcp.php';
require_once __DIR__ . '/_mcp_oauth.php';
require_once __DIR__ . '/_studio_agent.php';
require_once __DIR__ . '/_admin.php';
require_once __DIR__ . '/_cv_sql_extract.php';

applyCorsHeaders();

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method === 'OPTIONS') {
    $preflightPath = (string) (parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/');
    $preflightRoute = trim((string) ($_GET['route'] ?? preg_replace('#^/api/#', '', $preflightPath)), '/');
    if ($preflightRoute === 'mcp') {
        handleMcpProtocolRequest('OPTIONS');
    }
    if (
        $preflightRoute === '.well-known/oauth-protected-resource'
        || str_starts_with($preflightRoute, '.well-known/oauth-protected-resource/')
        || $preflightRoute === '.well-known/oauth-authorization-server'
        || str_starts_with($preflightRoute, '.well-known/oauth-authorization-server/')
        || $preflightRoute === '.well-known/openid-configuration'
        || $preflightRoute === 'oauth/register'
        || $preflightRoute === 'oauth/token'
        || $preflightRoute === 'oauth/revoke'
    ) {
        sendOAuthMetadataCorsHeadersPhp();
    }
    http_response_code(204);
    exit;
}

function resolveApiRoute(): string
{
    $route = '';
    if (isset($_GET['route']) && is_string($_GET['route'])) {
        $route = $_GET['route'];
    } else {
        $uriPath = parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
        $path = is_string($uriPath) ? $uriPath : '/';
        if (preg_match('#^/api/(.*)$#', $path, $m)) {
            $route = $m[1];
        } else {
            $route = $path;
        }
    }

    $route = trim($route, '/');
    if (str_starts_with($route, 'index.php/')) {
        $route = substr($route, strlen('index.php/'));
    } elseif ($route === 'index.php') {
        $route = '';
    }
    return trim($route, '/');
}

function requireDatabase(): PDO
{
    if (!isDatabaseConfigured()) {
        sendJson(503, ['error' => 'Base PostgreSQL non configurée.']);
    }
    $pdo = getPdo();
    if (!$pdo) {
        $diag = getDatabaseDiagnostics();
        $reason = $diag['summary'] !== '' ? $diag['summary'] : 'Vérifiez /api/config.php.';
        sendJson(503, [
            'error' => "Connexion à PostgreSQL impossible : {$reason}",
            'diagnostics' => $diag,
        ]);
    }
    return $pdo;
}

function verifyUserPassword(string $password, string $storedHash): bool
{
    if ($password === '' || $storedHash === '') {
        return false;
    }
    if (str_starts_with($storedHash, '$')) {
        return password_verify($password, $storedHash);
    }
    return false;
}

$route = resolveApiRoute();

try {
    // -------------------------------------------------------------------------
    // GET /api/db/health
    // -------------------------------------------------------------------------
    if ($method === 'GET' && $route === 'db/health') {
        $configured = isDatabaseConfigured();
        $smtp = isSmtpConfigured();
        if (!$configured) {
            sendJson(503, [
                'configured' => false,
                'connected' => false,
                'smtp' => $smtp,
                'diagnostics' => getDatabaseDiagnostics(),
            ]);
        }
        $pdo = getPdo();
        if (!$pdo) {
            sendJson(503, [
                'configured' => true,
                'connected' => false,
                'smtp' => $smtp,
                'diagnostics' => getDatabaseDiagnostics(),
            ]);
        }
        try {
            $pdo->query('SELECT 1');
            sendJson(200, ['configured' => true, 'connected' => true, 'smtp' => $smtp]);
        } catch (Throwable $e) {
            error_log('Database health check failed: ' . $e->getMessage());
            sendJson(503, [
                'configured' => true,
                'connected' => false,
                'smtp' => $smtp,
                'diagnostics' => getDatabaseDiagnostics(),
            ]);
        }
    }

    // -------------------------------------------------------------------------
    // AI Endpoints (Groq Qwen 3.8 27B + BYOK X-Groq-Api-Key + CV import)
    // -------------------------------------------------------------------------
    if ($method === 'GET' && $route === 'ai/models') {
        handleAiModels();
    }
    if ($method === 'POST' && $route === 'ai/enhance-bullet') {
        handleAiEnhanceBullet();
    }
    if ($method === 'POST' && $route === 'ai/ats-analysis') {
        handleAiAtsAnalysis();
    }
    if ($method === 'POST' && $route === 'ai/interview-prep') {
        handleAiInterviewPrep();
    }
    if ($method === 'POST' && $route === 'ai/cover-letter') {
        handleAiCoverLetter();
    }
    if ($method === 'POST' && $route === 'ai/cv-import/extract') {
        handleAiCvImportExtract();
    }
    if ($method === 'POST' && $route === 'ai/cv-import/fill') {
        handleAiCvImportFill();
    }
    if ($method === 'POST' && $route === 'cv-import/sql-extract') {
        handleCvSqlExtract();
    }
    if ($method === 'POST' && $route === 'ai/fill-cv-json') {
        handleAiFillCvJson();
    }
    if ($method === 'GET' && $route === 'ai/tools') {
        handleAiToolsList();
    }
    if ($method === 'POST' && $route === 'ai/tools/execute') {
        handleAiToolsExecute();
    }
    if ($method === 'POST' && $route === 'ai/studio-agent') {
        handleAiStudioAgent();
    }
    if ($method === 'GET' && $route === 'ai/resources') {
        handleAiResourcesList();
    }
    if ($method === 'POST' && $route === 'ai/resources/read') {
        handleAiResourcesRead();
    }
    if ($method === 'GET' && $route === 'ai/prompts') {
        handleAiPromptsList();
    }
    if ($method === 'POST' && $route === 'ai/prompts/get') {
        handleAiPromptsGet();
    }

    // -------------------------------------------------------------------------
    // FedaPay Payment Endpoints (checkout, verify, webhook)
    // -------------------------------------------------------------------------
    if ($method === 'GET' && $route === 'fedapay/status') {
        handleFedapayStatus();
    }
    if ($method === 'GET' && $route === 'fedapay/payments') {
        handleFedapayListPayments();
    }
    if ($method === 'POST' && $route === 'fedapay/checkout') {
        handleFedapayCheckout();
    }
    if ($method === 'POST' && $route === 'fedapay/verify') {
        handleFedapayVerify();
    }
    if ($method === 'POST' && $route === 'fedapay/webhook') {
        handleFedapayWebhook();
    }

    // -------------------------------------------------------------------------
    // Online CV Endpoints (published shareable CV links & view analytics)
    // -------------------------------------------------------------------------
    if ($method === 'GET' && $route === 'online-cvs') {
        handleListOnlineCvs();
    }
    if ($method === 'PUT' && $route === 'online-cvs') {
        handleUpsertOnlineCv();
    }
    if ($method === 'DELETE' && preg_match('#^online-cvs/([^/]+)$#', $route, $m)) {
        handleDeleteOnlineCv(rawurldecode($m[1]));
    }
    if ($method === 'GET' && preg_match('#^online-cvs/([^/]+)/revisions$#', $route, $m)) {
        handleListOnlineCvRevisions(rawurldecode($m[1]));
    }
    if ($method === 'POST' && preg_match('#^online-cvs/([^/]+)/revisions/([^/]+)/rollback$#', $route, $m)) {
        handleRollbackOnlineCvRevision(rawurldecode($m[1]), rawurldecode($m[2]));
    }
    if ($method === 'GET' && preg_match('#^online-cvs/([^/]+)/analytics$#', $route, $m)) {
        handleGetOnlineCvAnalytics(rawurldecode($m[1]));
    }
    if ($method === 'GET' && preg_match('#^online-cvs/([^/]+)/messages$#', $route, $m)) {
        handleListOnlineCvMessages(rawurldecode($m[1]));
    }
    if ($method === 'PATCH' && preg_match('#^online-cvs/([^/]+)/messages/([^/]+)$#', $route, $m)) {
        handleUpdateOnlineCvMessage(rawurldecode($m[1]), rawurldecode($m[2]));
    }
    if ($method === 'DELETE' && preg_match('#^online-cvs/([^/]+)/messages/([^/]+)$#', $route, $m)) {
        handleDeleteOnlineCvMessage(rawurldecode($m[1]), rawurldecode($m[2]));
    }
    if ($method === 'POST' && preg_match('#^public/cv/([^/]+)/event$#', $route, $m)) {
        handleTrackPublicOnlineCvEvent(rawurldecode($m[1]));
    }
    if ($method === 'POST' && preg_match('#^public/cv/([^/]+)/contact$#', $route, $m)) {
        handleSubmitPublicOnlineCvContact(rawurldecode($m[1]));
    }
    if ($method === 'GET' && $route === 'public/talents') {
        handleSearchPublicTalents();
    }
    if ($method === 'GET' && preg_match('#^public/cv/([^/]+)$#', $route, $m)) {
        handleGetPublicOnlineCv(rawurldecode($m[1]));
    }
    if ($method === 'GET' && $route === 'public/template-prices') {
        handleGetPublicTemplatePricesPhp(requireDatabase());
    }
    if ($method === 'GET' && $route === 'public/ai-credit-costs') {
        handleGetPublicAiActionCostsPhp(requireDatabase());
    }
    if ($method === 'GET' && $route === 'public/subscriptions/plans') {
        handleGetPublicSubscriptionPlansPhp(requireDatabase());
    }
    if ($method === 'GET' && $route === 'db/subscriptions') {
        handleGetUserSubscriptionsPhp(requireDatabase());
    }
    if ($method === 'GET' && $route === 'db/unlocked-templates') {
        handleListUserUnlockedTemplatesPhp(requireDatabase());
    }
    if ($method === 'POST' && preg_match('#^templates/([^/]+)/unlock$#', $route, $m)) {
        handleUnlockTemplatePhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'POST' && $route === 'uploads/portfolio-image') {
        handleUploadPortfolioImage();
    }

    // -------------------------------------------------------------------------
    // MCP Server (ChatGPT / real-time portfolio editing directly on LWS PHP)
    // -------------------------------------------------------------------------
    if ($route === 'mcp') {
        handleMcpProtocolRequest($method);
    }
    if ($method === 'GET' && $route === 'mcp/health') {
        handleMcpHealth();
    }
    if ($method === 'GET' && $route === 'mcp/info') {
        handleMcpInfo();
    }
    if ($method === 'GET' && $route === 'mcp/tokens') {
        handleListMcpTokens();
    }
    if ($method === 'POST' && $route === 'mcp/tokens') {
        handleCreateMcpToken();
    }
    if ($method === 'DELETE' && preg_match('#^mcp/tokens/([^/]+)$#', $route, $m)) {
        handleRevokeMcpToken(rawurldecode($m[1]));
    }
    if ($method === 'GET' && $route === 'mcp/revisions') {
        handleListPortfolioRevisions();
    }
    if ($method === 'POST' && preg_match('#^mcp/revisions/([^/]+)/rollback$#', $route, $m)) {
        handleRollbackPortfolioRevision(rawurldecode($m[1]));
    }

    // -------------------------------------------------------------------------
    // OAuth 2.1 + PKCE S256 for ChatGPT Custom MCP Server
    // -------------------------------------------------------------------------
    if (
        ($method === 'GET' || $method === 'OPTIONS') &&
        (
            $route === '.well-known/oauth-protected-resource' ||
            str_starts_with($route, '.well-known/oauth-protected-resource/')
        )
    ) {
        if ($method === 'OPTIONS') {
            sendOAuthMetadataCorsHeadersPhp();
            http_response_code(204);
            exit;
        }
        handleOAuthProtectedResourceMetadataPhp();
    }
    if (
        ($method === 'GET' || $method === 'OPTIONS') &&
        (
            $route === '.well-known/oauth-authorization-server' ||
            str_starts_with($route, '.well-known/oauth-authorization-server/') ||
            $route === '.well-known/openid-configuration'
        )
    ) {
        if ($method === 'OPTIONS') {
            sendOAuthMetadataCorsHeadersPhp();
            http_response_code(204);
            exit;
        }
        handleOAuthAuthorizationServerMetadataPhp();
    }
    if (($method === 'POST' || $method === 'OPTIONS') && $route === 'oauth/register') {
        if ($method === 'OPTIONS') {
            sendOAuthMetadataCorsHeadersPhp();
            http_response_code(204);
            exit;
        }
        handleOAuthRegisterPhp();
    }
    if (($method === 'GET' || $method === 'POST') && $route === 'oauth/authorize') {
        handleOAuthAuthorizePhp($method);
    }
    if (($method === 'POST' || $method === 'OPTIONS') && $route === 'oauth/token') {
        if ($method === 'OPTIONS') {
            sendOAuthMetadataCorsHeadersPhp();
            http_response_code(204);
            exit;
        }
        handleOAuthTokenPhp();
    }
    if (($method === 'POST' || $method === 'OPTIONS') && $route === 'oauth/revoke') {
        if ($method === 'OPTIONS') {
            sendOAuthMetadataCorsHeadersPhp();
            http_response_code(204);
            exit;
        }
        handleOAuthRevokePhp();
    }

    // -------------------------------------------------------------------------
    // POST /api/auth/send-otp
    // -------------------------------------------------------------------------
    if ($method === 'POST' && $route === 'auth/send-otp') {
        $pdo = requireDatabase();
        if (!isSmtpConfigured()) {
            sendJson(503, ['error' => 'Service e-mail SMTP non configuré sur le serveur.']);
        }

        $body = readJsonBody();
        $email = isset($body['email']) && is_string($body['email']) ? strtolower(trim($body['email'])) : '';
        $fullName = isset($body['fullName']) && is_string($body['fullName']) ? trim($body['fullName']) : '';
        $username = isset($body['username']) && is_string($body['username']) ? trim($body['username']) : null;

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            sendJson(400, ['error' => 'Adresse e-mail invalide.']);
        }
        if (mb_strlen($fullName, 'UTF-8') < 2) {
            sendJson(400, ['error' => 'Nom complet requis (2 caractères minimum).']);
        }

        try {
            checkRegistrationAvailability($pdo, $email, $username);

            $code = generateNumericOtp();
            $codeHash = hashOtpCode($email, 'signup', $code);

            createEmailOtpRecord($pdo, $email, 'signup', $codeHash, 10, 45);
            sendOtpEmail($email, $fullName, $code, 'signup');

            sendJson(200, [
                'ok' => true,
                'expiresInMinutes' => 10,
                'message' => "Un code de confirmation à 6 chiffres a été envoyé à {$email}.",
            ]);
        } catch (ConflictException $e) {
            sendJson(409, ['error' => $e->getMessage()]);
        } catch (OtpException $e) {
            sendJson($e->statusCode, ['error' => $e->getMessage()]);
        } catch (Throwable $e) {
            error_log('Send signup OTP error: ' . $e->getMessage());
            sendJson(502, [
                'error' => 'Impossible d’envoyer l’e-mail de confirmation pour le moment. Vérifiez votre adresse et la configuration SMTP.',
            ]);
        }
    }

    // -------------------------------------------------------------------------
    // POST /api/auth/register
    // -------------------------------------------------------------------------
    if ($method === 'POST' && $route === 'auth/register') {
        $pdo = requireDatabase();
        $body = readJsonBody();

        $email = isset($body['email']) && is_string($body['email']) ? strtolower(trim($body['email'])) : '';
        $fullName = isset($body['fullName']) && is_string($body['fullName']) ? trim($body['fullName']) : '';
        $username = isset($body['username']) && is_string($body['username']) ? trim($body['username']) : null;
        $password = isset($body['password']) && is_string($body['password']) ? $body['password'] : '';
        $otpCode = isset($body['otpCode']) && is_string($body['otpCode']) ? trim($body['otpCode']) : '';
        $initialCv = null;

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            sendJson(400, ['error' => 'Adresse e-mail invalide.']);
        }
        if (mb_strlen($fullName, 'UTF-8') < 2) {
            sendJson(400, ['error' => 'Nom complet requis (2 caractères minimum).']);
        }
        if (mb_strlen($password, 'UTF-8') < 6) {
            sendJson(400, ['error' => 'Le mot de passe doit contenir au moins 6 caractères.']);
        }
        if (!preg_match('/^\d{6}$/', $otpCode)) {
            sendJson(400, ['error' => 'Veuillez saisir le code de confirmation à 6 chiffres reçu par e-mail.']);
        }

        try {
            verifyAndConsumeEmailOtp($pdo, $email, 'signup', $otpCode, 5);

            $passwordHash = password_hash($password, PASSWORD_BCRYPT);
            $registered = registerUserWithWelcomeCredits($pdo, [
                'email' => $email,
                'username' => $username,
                'fullName' => $fullName,
                'passwordHash' => $passwordHash,
                'initialCv' => $initialCv,
            ]);

            $token = signSessionToken([
                'uid' => $registered['user']['id'],
                'email' => $registered['user']['email'],
                'role' => $registered['user']['role'],
            ]);

            try {
                sendWelcomeEmail($registered['user']['email'], $registered['user']['fullName'], 50);
            } catch (Throwable $mailErr) {
                error_log('Welcome email send error: ' . $mailErr->getMessage());
            }

            $response = [
                'token' => $token,
                'user' => $registered['user'],
                'welcomeTransaction' => $registered['welcomeTransaction'],
            ];
            if (isset($registered['initialCv'])) {
                $response['initialCv'] = $registered['initialCv'];
            }
            sendJson(201, $response);
        } catch (OtpException $e) {
            sendJson($e->statusCode, ['error' => $e->getMessage()]);
        } catch (ConflictException $e) {
            sendJson(409, ['error' => $e->getMessage()]);
        } catch (Throwable $e) {
            error_log('Register error: ' . $e->getMessage());
            sendJson(500, ['error' => 'Impossible de finaliser l’inscription.']);
        }
    }

    // -------------------------------------------------------------------------
    // POST /api/auth/login
    // -------------------------------------------------------------------------
    if ($method === 'POST' && $route === 'auth/login') {
        $pdo = requireDatabase();
        $body = readJsonBody();

        $email = isset($body['email']) && is_string($body['email']) ? strtolower(trim($body['email'])) : '';
        $password = isset($body['password']) && is_string($body['password']) ? $body['password'] : '';

        if ($email === '' || $password === '') {
            sendJson(400, ['error' => 'E-mail et mot de passe requis.']);
        }

        $userRow = findUserByEmail($pdo, $email);
        if (!$userRow || !verifyUserPassword($password, (string) ($userRow['password_hash'] ?? ''))) {
            sendJson(401, ['error' => 'Identifiants incorrects.']);
        }

        $state = getUserRoleAndSuspensionPhp($pdo, (string) $userRow['id']);
        if ($state['isSuspended']) {
            sendJson(403, ['error' => 'Ce compte a été suspendu par un administrateur. Contactez le support.']);
        }
        touchUserLastLoginPhp($pdo, (string) $userRow['id']);

        $workspace = getWorkspaceForUser($pdo, (string) $userRow['id']);
        if (!$workspace) {
            sendJson(404, ['error' => 'Compte introuvable.']);
        }

        $token = signSessionToken([
            'uid' => (string) $userRow['id'],
            'email' => (string) $userRow['email'],
            'role' => (string) ($userRow['role'] ?? 'utilisateur'),
        ]);

        sendJson(200, array_merge(['token' => $token], $workspace));
    }

    // -------------------------------------------------------------------------
    // PATCH /api/auth/profile
    // -------------------------------------------------------------------------
    if ($method === 'PATCH' && $route === 'auth/profile') {
        $session = requireSession();
        $pdo = requireDatabase();
        $body = readJsonBody();

        $fullName = isset($body['fullName']) && is_string($body['fullName']) ? trim($body['fullName']) : '';
        $email = isset($body['email']) && is_string($body['email']) ? strtolower(trim($body['email'])) : '';

        if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 120) {
            sendJson(400, ['error' => 'Le nom complet doit contenir entre 2 et 120 caractères.']);
        }
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 180) {
            sendJson(400, ['error' => 'Veuillez saisir une adresse e-mail valide.']);
        }

        $dupStmt = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = :email AND id <> :uid LIMIT 1');
        $dupStmt->execute([':email' => $email, ':uid' => (string) $session['uid']]);
        if ($dupStmt->fetchColumn()) {
            sendJson(409, ['error' => 'Cette adresse e-mail est déjà utilisée par un autre compte.']);
        }

        $updStmt = $pdo->prepare('UPDATE users SET full_name = :full_name, email = :email, updated_at = NOW() WHERE id = :uid RETURNING id, full_name, email, username, role, created_at');
        $updStmt->execute([
            ':full_name' => $fullName,
            ':email' => $email,
            ':uid' => (string) $session['uid'],
        ]);
        $row = $updStmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            sendJson(404, ['error' => 'Compte introuvable.']);
        }

        $updatedUser = [
            'id' => (string) $row['id'],
            'fullName' => (string) $row['full_name'],
            'email' => (string) $row['email'],
            'username' => isset($row['username']) && $row['username'] !== '' ? (string) $row['username'] : null,
            'role' => (string) ($row['role'] ?? 'utilisateur'),
            'createdAt' => (string) $row['created_at'],
        ];
        $refreshedToken = signSessionToken([
            'uid' => $updatedUser['id'],
            'email' => $updatedUser['email'],
            'role' => $updatedUser['role'],
        ]);
        sendJson(200, ['user' => $updatedUser, 'token' => $refreshedToken]);
    }

    // -------------------------------------------------------------------------
    // POST /api/auth/forgot-password
    // -------------------------------------------------------------------------
    if ($method === 'POST' && $route === 'auth/forgot-password') {
        $pdo = requireDatabase();
        if (!isSmtpConfigured()) {
            sendJson(503, ['error' => 'Service e-mail SMTP non configuré sur le serveur.']);
        }

        $body = readJsonBody();
        $email = isset($body['email']) && is_string($body['email']) ? strtolower(trim($body['email'])) : '';
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            sendJson(400, ['error' => 'Adresse e-mail invalide.']);
        }

        try {
            $userRow = findUserByEmail($pdo, $email);
            if ($userRow) {
                $code = generateNumericOtp();
                $codeHash = hashOtpCode($email, 'reset', $code);
                createEmailOtpRecord($pdo, $email, 'reset', $codeHash, 10, 45);
                sendOtpEmail($email, (string) ($userRow['full_name'] ?? 'Candidat'), $code, 'reset');
            }

            sendJson(200, [
                'ok' => true,
                'message' => 'Si un compte correspond à cette adresse e-mail, un code de réinitialisation à 6 chiffres vient d’être envoyé.',
            ]);
        } catch (OtpException $e) {
            sendJson($e->statusCode, ['error' => $e->getMessage()]);
        } catch (Throwable $e) {
            error_log('Forgot password OTP error: ' . $e->getMessage());
            sendJson(502, ['error' => 'Impossible d’envoyer l’e-mail de réinitialisation pour le moment.']);
        }
    }

    // -------------------------------------------------------------------------
    // POST /api/auth/reset-password
    // -------------------------------------------------------------------------
    if ($method === 'POST' && $route === 'auth/reset-password') {
        $pdo = requireDatabase();
        $body = readJsonBody();

        $email = isset($body['email']) && is_string($body['email']) ? strtolower(trim($body['email'])) : '';
        $otpCode = isset($body['otpCode']) && is_string($body['otpCode']) ? trim($body['otpCode']) : '';
        $newPassword = isset($body['newPassword']) && is_string($body['newPassword']) ? $body['newPassword'] : '';

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            sendJson(400, ['error' => 'Adresse e-mail invalide.']);
        }
        if (!preg_match('/^\d{6}$/', $otpCode)) {
            sendJson(400, ['error' => 'Le code de réinitialisation doit contenir 6 chiffres.']);
        }
        if (mb_strlen($newPassword, 'UTF-8') < 6) {
            sendJson(400, ['error' => 'Le nouveau mot de passe doit contenir au moins 6 caractères.']);
        }

        try {
            verifyAndConsumeEmailOtp($pdo, $email, 'reset', $otpCode, 5);

            $newPasswordHash = password_hash($newPassword, PASSWORD_BCRYPT);
            $updatedUser = resetUserPasswordByEmail($pdo, $email, $newPasswordHash);
            if (!$updatedUser) {
                sendJson(404, ['error' => 'Compte introuvable.']);
            }

            try {
                sendPasswordResetSuccessEmail(
                    (string) $updatedUser['email'],
                    (string) ($updatedUser['full_name'] ?? 'Candidat')
                );
            } catch (Throwable $mailErr) {
                error_log('Password reset confirmation email error: ' . $mailErr->getMessage());
            }

            sendJson(200, [
                'ok' => true,
                'message' => 'Votre mot de passe a été mis à jour. Vous pouvez maintenant vous connecter.',
            ]);
        } catch (OtpException $e) {
            sendJson($e->statusCode, ['error' => $e->getMessage()]);
        } catch (Throwable $e) {
            error_log('Reset password error: ' . $e->getMessage());
            sendJson(500, ['error' => 'Impossible de réinitialiser le mot de passe.']);
        }
    }

    // -------------------------------------------------------------------------
    // GET /api/db/workspace
    // -------------------------------------------------------------------------
    if ($method === 'GET' && $route === 'db/workspace') {
        $session = requireSession();
        $pdo = requireDatabase();

        $workspace = getWorkspaceForUser($pdo, (string) $session['uid']);
        if (!$workspace) {
            sendJson(404, ['error' => 'Espace introuvable.']);
        }
        sendJson(200, $workspace);
    }

    // -------------------------------------------------------------------------
    // GET /api/db/cvs/search
    // -------------------------------------------------------------------------
    if ($method === 'GET' && $route === 'db/cvs/search') {
        $session = requireSession();
        $pdo = requireDatabase();

        $q = isset($_GET['q']) && is_string($_GET['q']) ? $_GET['q'] : '';
        $skill = isset($_GET['skill']) && is_string($_GET['skill']) ? $_GET['skill'] : null;
        $results = searchUserCvs($pdo, (string) $session['uid'], $q, $skill);
        sendJson(200, ['results' => $results]);
    }

    // -------------------------------------------------------------------------
    // PUT /api/db/cvs/:id
    // -------------------------------------------------------------------------
    if ($method === 'PUT' && preg_match('#^db/cvs/([^/]+)$#', $route, $m)) {
        $session = requireSession();
        $pdo = requireDatabase();
        $cvId = rawurldecode($m[1]);
        $body = readJsonBody();

        $cvPayload = $body['cv'] ?? null;
        if (!is_array($cvPayload) || ($cvPayload['id'] ?? null) !== $cvId) {
            sendJson(400, ['error' => 'Document CV invalide.']);
        }

        try {
            $saved = upsertCvDocument($pdo, (string) $session['uid'], $cvPayload);
            sendJson(200, ['cv' => $saved]);
        } catch (ConflictException $e) {
            sendJson(403, ['error' => $e->getMessage()]);
        }
    }

    // -------------------------------------------------------------------------
    // DELETE /api/db/cvs/:id
    // -------------------------------------------------------------------------
    if ($method === 'DELETE' && preg_match('#^db/cvs/([^/]+)$#', $route, $m)) {
        $session = requireSession();
        $pdo = requireDatabase();
        $cvId = rawurldecode($m[1]);

        $deleted = deleteCvDocument($pdo, (string) $session['uid'], $cvId);
        if (!$deleted) {
            sendJson(404, ['error' => 'CV introuvable.']);
        }
        sendJson(200, ['ok' => true]);
    }

    // -------------------------------------------------------------------------
    // PUT /api/db/letters/:id
    // -------------------------------------------------------------------------
    if ($method === 'PUT' && preg_match('#^db/letters/([^/]+)$#', $route, $m)) {
        $session = requireSession();
        $pdo = requireDatabase();
        $letterId = rawurldecode($m[1]);
        $body = readJsonBody();

        $letterPayload = $body['letter'] ?? null;
        if (!is_array($letterPayload) || ($letterPayload['id'] ?? null) !== $letterId) {
            sendJson(400, ['error' => 'Lettre de motivation invalide.']);
        }

        try {
            $saved = upsertCoverLetterDb($pdo, (string) $session['uid'], $letterPayload);
            sendJson(200, ['letter' => $saved]);
        } catch (ConflictException $e) {
            sendJson(403, ['error' => $e->getMessage()]);
        }
    }

    // -------------------------------------------------------------------------
    // DELETE /api/db/letters/:id
    // -------------------------------------------------------------------------
    if ($method === 'DELETE' && preg_match('#^db/letters/([^/]+)$#', $route, $m)) {
        $session = requireSession();
        $pdo = requireDatabase();
        $letterId = rawurldecode($m[1]);

        $deleted = deleteCoverLetterDb($pdo, (string) $session['uid'], $letterId);
        if (!$deleted) {
            sendJson(404, ['error' => 'Lettre introuvable.']);
        }
        sendJson(200, ['ok' => true]);
    }

    // -------------------------------------------------------------------------
    // POST /api/db/credits/move
    // -------------------------------------------------------------------------
    if ($method === 'POST' && $route === 'db/credits/move') {
        $session = requireSession();
        $pdo = requireDatabase();
        $body = readJsonBody();

        $type = isset($body['type']) && is_string($body['type']) ? $body['type'] : '';
        $rawAmount = $body['amount'] ?? null;
        $label = isset($body['label']) && is_string($body['label']) ? trim($body['label']) : '';
        $rawActionKey = $body['actionKey'] ?? null;
        $validActionKey = isValidAiActionKeyPhp($rawActionKey) ? (string) $rawActionKey : null;

        $amount = is_int($rawAmount) || (is_numeric($rawAmount) && (int) $rawAmount == $rawAmount)
            ? (int) $rawAmount
            : 0;

        if ($type === 'credit.purchase') {
            sendJson(403, ['error' => 'Les recharges de crédits doivent passer par le paiement sécurisé FedaPay.']);
        }
        if (!in_array($type, ['credit.spend', 'credit.refund'], true) || $label === '') {
            sendJson(400, ['error' => 'Paramètres de transaction invalides.']);
        }

        $studioName = str_contains($label, 'Studio AI')
            ? 'Studio AI'
            : (str_contains($label, 'Lettre')
                ? 'Studio Lettre'
                : (str_contains($label, 'ATS') ? 'Analyseur ATS' : 'Studio simple'));

        // Enforce active monthly AI subscription for known AI actions (0 cr. when active or admin)
        if ($type === 'credit.spend' && $validActionKey !== null) {
            $userState = getUserRoleAndSuspensionPhp($pdo, (string) $session['uid']);
            $isAdmin = ($userState['role'] ?? '') === 'administrateur';
            $ent = $isAdmin
                ? ['hasAi' => true, 'hasOnlineCv' => true]
                : getUserActiveEntitlementsPhp($pdo, (string) $session['uid']);
            if ($isAdmin || !empty($ent['hasAi'])) {
                $balStmt = $pdo->prepare('SELECT coalesce(sum(amount), 0)::int AS total FROM credit_transactions WHERE user_id = :uid');
                $balStmt->execute([':uid' => (string) $session['uid']]);
                $balanceAfter = (int) ($balStmt->fetch()['total'] ?? 0);
                logAiUsageDb($pdo, (string) $session['uid'], $validActionKey, $studioName, 0, $label, null);
                sendJson(200, [
                    'free' => true,
                    'viaSubscription' => !$isAdmin && !empty($ent['hasAi']),
                    'transaction' => null,
                    'balanceAfter' => $balanceAfter,
                ]);
            }

            sendJson(402, [
                'code' => 'AI_SUBSCRIPTION_REQUIRED',
                'error' => 'Un Pass Sprint 30j ou Pass Recherche 90j actif est requis pour utiliser les outils IA. Activez votre Pass dans Mon espace → Pass & Achats.',
            ]);
        }

        if ($amount === 0) {
            sendJson(400, ['error' => 'Paramètres de transaction invalides.']);
        }
        if ($type === 'credit.spend' && $amount > 0) {
            sendJson(400, ['error' => 'Une dépense doit avoir un montant négatif.']);
        }
        if ($type === 'credit.refund' && $amount < 0) {
            sendJson(400, ['error' => 'Un crédit doit avoir un montant positif.']);
        }

        try {
            $result = recordCreditMovement($pdo, (string) $session['uid'], $type, $amount, $label);
            if ($type === 'credit.spend') {
                logAiUsageDb($pdo, (string) $session['uid'], $validActionKey ?? 'ai_task', $studioName, abs($amount), $label, null);
            }
            sendJson(200, $result);
        } catch (InsufficientCreditsException $e) {
            sendJson(409, ['error' => $e->getMessage()]);
        }
    }

    // -------------------------------------------------------------------------
    // POST /api/db/applications
    // -------------------------------------------------------------------------
    if ($method === 'POST' && $route === 'db/applications') {
        $session = requireSession();
        $pdo = requireDatabase();
        $body = readJsonBody();

        $payload = $body['application'] ?? null;
        if (
            !is_array($payload) ||
            empty($payload['company']) ||
            empty($payload['role']) ||
            empty($payload['cvId'])
        ) {
            sendJson(400, ['error' => 'Informations de candidature incomplètes.']);
        }

        $created = createJobApplication($pdo, (string) $session['uid'], $payload);
        sendJson(201, ['application' => $created]);
    }

    // -------------------------------------------------------------------------
    // PATCH /api/db/applications/:id
    // -------------------------------------------------------------------------
    if ($method === 'PATCH' && preg_match('#^db/applications/([^/]+)$#', $route, $m)) {
        $session = requireSession();
        $pdo = requireDatabase();
        $appId = rawurldecode($m[1]);
        $body = readJsonBody();

        $fields = [];
        $params = [':uid' => (string) $session['uid'], ':id' => $appId];

        if (array_key_exists('status', $body)) {
            $status = is_string($body['status']) ? $body['status'] : '';
            if (!in_array($status, ['todo', 'applied', 'interview', 'offer', 'rejected'], true)) {
                sendJson(400, ['error' => 'Statut invalide.']);
            }
            $fields[] = 'status = :status';
            $params[':status'] = $status;
        }
        if (array_key_exists('company', $body)) {
            $company = is_string($body['company']) ? trim($body['company']) : '';
            if ($company === '') sendJson(400, ['error' => 'Le nom de l’entreprise est requis.']);
            $fields[] = 'company = :company';
            $params[':company'] = mb_substr($company, 0, 140);
        }
        if (array_key_exists('role', $body)) {
            $role = is_string($body['role']) ? trim($body['role']) : '';
            if ($role === '') sendJson(400, ['error' => 'L’intitulé du poste est requis.']);
            $fields[] = 'role = :role';
            $params[':role'] = mb_substr($role, 0, 140);
        }
        if (array_key_exists('location', $body)) {
            $location = is_string($body['location']) ? trim($body['location']) : '';
            $fields[] = 'location = :location';
            $params[':location'] = $location === '' ? null : mb_substr($location, 0, 120);
        }
        if (array_key_exists('notes', $body)) {
            $notes = is_string($body['notes']) ? trim($body['notes']) : '';
            $fields[] = 'notes = :notes';
            $params[':notes'] = $notes === '' ? null : mb_substr($notes, 0, 2000);
        }
        if (array_key_exists('cvId', $body) && is_string($body['cvId']) && trim($body['cvId']) !== '') {
            $fields[] = 'cv_id = :cv_id';
            $params[':cv_id'] = mb_substr(trim($body['cvId']), 0, 120);
        }
        if (array_key_exists('appliedAt', $body) && is_string($body['appliedAt']) && trim($body['appliedAt']) !== '') {
            $fields[] = 'applied_at = :applied_at';
            $params[':applied_at'] = mb_substr(trim($body['appliedAt']), 0, 32);
        }

        if (empty($fields)) {
            sendJson(400, ['error' => 'Aucune modification fournie.']);
        }

        $sql = 'UPDATE job_applications SET ' . implode(', ', $fields) . ' WHERE id = :id AND user_id = :uid RETURNING *';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            sendJson(404, ['error' => 'Candidature introuvable.']);
        }
        sendJson(200, ['application' => [
            'id' => (string) $row['id'],
            'cvId' => (string) $row['cv_id'],
            'company' => (string) $row['company'],
            'role' => (string) $row['role'],
            'location' => $row['location'] ?? '',
            'salary' => $row['salary'] ?? '',
            'status' => (string) $row['status'],
            'appliedAt' => (string) $row['applied_at'],
            'jobUrl' => $row['job_url'] ?? '',
            'notes' => $row['notes'] ?? '',
        ]]);
    }

    // -------------------------------------------------------------------------
    // GET /api/db/cv-download-quotas
    // -------------------------------------------------------------------------
    if ($method === 'GET' && $route === 'db/cv-download-quotas') {
        $session = requireSession();
        $pdo = requireDatabase();
        $pdo->exec('CREATE TABLE IF NOT EXISTS user_cv_download_quotas (user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, template_id TEXT NOT NULL, downloads_count INTEGER NOT NULL DEFAULT 0 CHECK (downloads_count >= 0), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (user_id, template_id))');
        $stmt = $pdo->prepare('SELECT template_id, downloads_count FROM user_cv_download_quotas WHERE user_id = :uid');
        $stmt->execute([':uid' => (string) $session['uid']]);
        $quotas = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $cnt = (int) ($r['downloads_count'] ?? 0);
            if ($cnt > 0) $quotas[(string) $r['template_id']] = $cnt;
        }
        sendJson(200, ['quotas' => (object) $quotas]);
    }

    // -------------------------------------------------------------------------
    // POST /api/db/cv-download-quotas/consume
    // -------------------------------------------------------------------------
    if ($method === 'POST' && $route === 'db/cv-download-quotas/consume') {
        $session = requireSession();
        $pdo = requireDatabase();
        $body = readJsonBody();
        $templateId = isset($body['templateId']) && is_string($body['templateId']) ? trim($body['templateId']) : '';
        if ($templateId === '' || strlen($templateId) > 80) {
            sendJson(400, ['error' => 'Identifiant de modèle invalide.']);
        }
        $pdo->exec('CREATE TABLE IF NOT EXISTS user_cv_download_quotas (user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, template_id TEXT NOT NULL, downloads_count INTEGER NOT NULL DEFAULT 0 CHECK (downloads_count >= 0), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (user_id, template_id))');

        $maxPerTemplate = 4;
        $maxModels = 4;
        $maxTotal = 16;
        $isAdmin = (($session['role'] ?? '') === 'administrateur');
        $uid = (string) $session['uid'];

        $pdo->beginTransaction();
        try {
            $lock = $pdo->prepare('SELECT id FROM users WHERE id = :uid FOR UPDATE');
            $lock->execute([':uid' => $uid]);

            $stmt = $pdo->prepare('SELECT template_id, downloads_count FROM user_cv_download_quotas WHERE user_id = :uid');
            $stmt->execute([':uid' => $uid]);
            $quotas = [];
            $totalUsed = 0;
            foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $cnt = max(0, (int) ($r['downloads_count'] ?? 0));
                if ($cnt > 0) {
                    $quotas[(string) $r['template_id']] = $cnt;
                    $totalUsed += $cnt;
                }
            }
            $tplUsed = $quotas[$templateId] ?? 0;
            $distinctUsed = count($quotas);

            if ($isAdmin) {
                $pdo->commit();
                sendJson(200, [
                    'allowed' => true,
                    'quotas' => (object) $quotas,
                    'status' => [
                        'ok' => true, 'bypassed' => true,
                        'templateUsed' => $tplUsed, 'templateRemaining' => max(0, $maxPerTemplate - $tplUsed),
                        'distinctUsed' => $distinctUsed, 'maxModels' => $maxModels,
                        'totalUsed' => $totalUsed, 'totalRemaining' => max(0, $maxTotal - $totalUsed),
                        'maxPerTemplate' => $maxPerTemplate, 'maxTotal' => $maxTotal,
                    ],
                ]);
            }

            if ($totalUsed >= $maxTotal) {
                $pdo->rollBack();
                sendJson(429, [
                    'error' => "Limite globale atteinte ({$maxTotal}/{$maxTotal} téléchargements utilisés).",
                    'allowed' => false,
                    'quotas' => (object) $quotas,
                    'status' => [
                        'ok' => false, 'reason' => 'total_limit', 'bypassed' => false,
                        'templateUsed' => $tplUsed, 'templateRemaining' => max(0, $maxPerTemplate - $tplUsed),
                        'distinctUsed' => $distinctUsed, 'maxModels' => $maxModels,
                        'totalUsed' => $totalUsed, 'totalRemaining' => 0,
                        'maxPerTemplate' => $maxPerTemplate, 'maxTotal' => $maxTotal,
                    ],
                ]);
            }
            if ($tplUsed >= $maxPerTemplate) {
                $pdo->rollBack();
                sendJson(429, [
                    'error' => "Limite atteinte pour ce modèle ({$maxPerTemplate}/{$maxPerTemplate} téléchargements utilisés).",
                    'allowed' => false,
                    'quotas' => (object) $quotas,
                    'status' => [
                        'ok' => false, 'reason' => 'template_limit', 'bypassed' => false,
                        'templateUsed' => $tplUsed, 'templateRemaining' => 0,
                        'distinctUsed' => $distinctUsed, 'maxModels' => $maxModels,
                        'totalUsed' => $totalUsed, 'totalRemaining' => max(0, $maxTotal - $totalUsed),
                        'maxPerTemplate' => $maxPerTemplate, 'maxTotal' => $maxTotal,
                    ],
                ]);
            }
            if ($tplUsed === 0 && $distinctUsed >= $maxModels) {
                $pdo->rollBack();
                sendJson(429, [
                    'error' => "Limite de {$maxModels} modèles différents atteinte. Utilisez vos modèles déjà entamés.",
                    'allowed' => false,
                    'quotas' => (object) $quotas,
                    'status' => [
                        'ok' => false, 'reason' => 'model_limit', 'bypassed' => false,
                        'templateUsed' => 0, 'templateRemaining' => $maxPerTemplate,
                        'distinctUsed' => $distinctUsed, 'maxModels' => $maxModels,
                        'totalUsed' => $totalUsed, 'totalRemaining' => max(0, $maxTotal - $totalUsed),
                        'maxPerTemplate' => $maxPerTemplate, 'maxTotal' => $maxTotal,
                    ],
                ]);
            }

            $nextCount = $tplUsed + 1;
            $up = $pdo->prepare('INSERT INTO user_cv_download_quotas (user_id, template_id, downloads_count, updated_at) VALUES (:uid, :tpl, :cnt, NOW()) ON CONFLICT (user_id, template_id) DO UPDATE SET downloads_count = :cnt, updated_at = NOW()');
            $up->execute([':uid' => $uid, ':tpl' => $templateId, ':cnt' => $nextCount]);
            $pdo->commit();

            $quotas[$templateId] = $nextCount;
            $nextTotal = $totalUsed + 1;
            $nextDistinct = count($quotas);
            sendJson(200, [
                'allowed' => true,
                'quotas' => (object) $quotas,
                'status' => [
                    'ok' => ($nextTotal < $maxTotal && $nextCount < $maxPerTemplate),
                    'reason' => $nextTotal >= $maxTotal ? 'total_limit' : ($nextCount >= $maxPerTemplate ? 'template_limit' : null),
                    'bypassed' => false,
                    'templateUsed' => $nextCount, 'templateRemaining' => max(0, $maxPerTemplate - $nextCount),
                    'distinctUsed' => $nextDistinct, 'maxModels' => $maxModels,
                    'totalUsed' => $nextTotal, 'totalRemaining' => max(0, $maxTotal - $nextTotal),
                    'maxPerTemplate' => $maxPerTemplate, 'maxTotal' => $maxTotal,
                ],
            ]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    // -------------------------------------------------------------------------
    // DELETE /api/db/applications/:id
    // -------------------------------------------------------------------------
    if ($method === 'DELETE' && preg_match('#^db/applications/([^/]+)$#', $route, $m)) {
        $session = requireSession();
        $pdo = requireDatabase();
        $appId = rawurldecode($m[1]);

        $deleted = deleteJobApplicationDb($pdo, (string) $session['uid'], $appId);
        if (!$deleted) {
            sendJson(404, ['error' => 'Candidature introuvable.']);
        }
        sendJson(200, ['ok' => true]);
    }

    // -------------------------------------------------------------------------
    // PUT /api/db/favorites
    // -------------------------------------------------------------------------
    if ($method === 'PUT' && $route === 'db/favorites') {
        $session = requireSession();
        $pdo = requireDatabase();
        $body = readJsonBody();

        $rawIds = $body['favoriteTemplateIds'] ?? [];
        $ids = is_array($rawIds)
            ? array_values(array_filter($rawIds, static fn(mixed $id): bool => is_string($id)))
            : [];

        updateUserFavoritesDb($pdo, (string) $session['uid'], $ids);
        sendJson(200, ['ok' => true]);
    }

    // -------------------------------------------------------------------------
    // POST /api/db/ats-analyses
    // -------------------------------------------------------------------------
    if ($method === 'POST' && $route === 'db/ats-analyses') {
        $session = requireSession();
        $pdo = requireDatabase();
        $body = readJsonBody();

        $cvId = isset($body['cvId']) && is_string($body['cvId']) ? trim($body['cvId']) : '';
        $atsScoreRaw = $body['atsScore'] ?? null;
        $jobExcerpt = isset($body['jobExcerpt']) && is_string($body['jobExcerpt']) ? $body['jobExcerpt'] : '';
        $result = $body['result'] ?? null;

        if ($cvId === '' || (!is_int($atsScoreRaw) && !is_float($atsScoreRaw)) || !is_array($result)) {
            sendJson(400, ['error' => 'Données d’analyse ATS incomplètes.']);
        }

        $savedId = saveAtsAnalysisDb($pdo, (string) $session['uid'], $cvId, (int) round((float) $atsScoreRaw), $jobExcerpt, $result);
        sendJson(201, ['id' => $savedId]);
    }

    // -------------------------------------------------------------------------
    // Admin Console Endpoints (strict live DB role + suspension check)
    // -------------------------------------------------------------------------
    if ($method === 'GET' && $route === 'admin/overview') {
        handleAdminOverviewPhp(requireDatabase());
    }
    if ($method === 'GET' && $route === 'admin/users') {
        handleAdminListUsersPhp(requireDatabase());
    }
    if ($method === 'POST' && $route === 'admin/users') {
        handleAdminCreateUserPhp(requireDatabase());
    }
    if ($method === 'GET' && preg_match('#^admin/users/([^/]+)$#', $route, $m)) {
        handleAdminGetUserDetailsPhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'PATCH' && preg_match('#^admin/users/([^/]+)$#', $route, $m)) {
        handleAdminUpdateUserPhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'POST' && preg_match('#^admin/users/([^/]+)/credits$#', $route, $m)) {
        handleAdminAdjustCreditsPhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'DELETE' && preg_match('#^admin/users/([^/]+)$#', $route, $m)) {
        handleAdminDeleteUserPhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'GET' && $route === 'admin/online-cvs') {
        handleAdminListOnlineCvsPhp(requireDatabase());
    }
    if ($method === 'PATCH' && preg_match('#^admin/online-cvs/([^/]+)$#', $route, $m)) {
        handleAdminUpdateOnlineCvPhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'DELETE' && preg_match('#^admin/online-cvs/([^/]+)$#', $route, $m)) {
        handleAdminDeleteOnlineCvPhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'GET' && $route === 'admin/payments') {
        handleAdminListPaymentsPhp(requireDatabase());
    }
    if ($method === 'GET' && $route === 'admin/messages') {
        handleAdminListMessagesPhp(requireDatabase());
    }
    if ($method === 'PATCH' && preg_match('#^admin/messages/([^/]+)$#', $route, $m)) {
        handleAdminUpdateMessagePhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'DELETE' && preg_match('#^admin/messages/([^/]+)$#', $route, $m)) {
        handleAdminDeleteMessagePhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'GET' && $route === 'admin/audit-logs') {
        handleAdminAuditLogsPhp(requireDatabase());
    }
    if ($method === 'GET' && $route === 'admin/export') {
        handleAdminExportPhp(requireDatabase());
    }
    if ($method === 'GET' && $route === 'admin/template-prices') {
        handleAdminListTemplatePricesPhp(requireDatabase());
    }
    if ($method === 'PUT' && $route === 'admin/template-prices') {
        handleAdminBulkUpdateTemplatePricesPhp(requireDatabase());
    }
    if ($method === 'PUT' && preg_match('#^admin/template-prices/([^/]+)$#', $route, $m)) {
        handleAdminUpdateTemplatePricePhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'GET' && $route === 'admin/ai-credit-costs') {
        handleAdminListAiActionCostsPhp(requireDatabase());
    }
    if ($method === 'PUT' && $route === 'admin/ai-credit-costs') {
        handleAdminBulkUpdateAiActionCostsPhp(requireDatabase());
    }
    if ($method === 'PUT' && preg_match('#^admin/ai-credit-costs/([^/]+)$#', $route, $m)) {
        handleAdminUpdateAiActionCostPhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'GET' && $route === 'admin/subscriptions/plans') {
        handleAdminListSubscriptionPlansPhp(requireDatabase());
    }
    if ($method === 'PUT' && preg_match('#^admin/subscriptions/plans/([^/]+)$#', $route, $m)) {
        handleAdminUpdateSubscriptionPlanPhp(requireDatabase(), rawurldecode($m[1]));
    }
    if ($method === 'GET' && $route === 'admin/subscriptions/users') {
        handleAdminListUserSubscriptionsPhp(requireDatabase());
    }
    if ($method === 'POST' && $route === 'admin/subscriptions/grant') {
        handleAdminGrantUserSubscriptionPhp(requireDatabase());
    }
    if ($method === 'POST' && preg_match('#^admin/subscriptions/([^/]+)/revoke$#', $route, $m)) {
        handleAdminRevokeUserSubscriptionPhp(requireDatabase(), rawurldecode($m[1]));
    }

    sendJson(404, ['error' => 'Route API introuvable.']);
} catch (Throwable $e) {
    error_log('Unhandled API error: ' . $e->getMessage());
    sendJson(500, ['error' => 'Erreur interne du serveur.']);
}
