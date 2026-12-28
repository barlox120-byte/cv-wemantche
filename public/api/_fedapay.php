<?php
declare(strict_types=1);

const FEDAPAY_LIVE_BASE = 'https://api.fedapay.com/v1';
const FEDAPAY_SANDBOX_BASE = 'https://sandbox-api.fedapay.com/v1';

function getFedapayPackCatalog(): array
{
    return [
        'p50' => ['id' => 'p50', 'credits' => 50, 'price' => 500, 'label' => 'Découverte'],
        'p100' => ['id' => 'p100', 'credits' => 100, 'price' => 1000, 'label' => 'Essentiel'],
        'p200' => ['id' => 'p200', 'credits' => 200, 'price' => 2000, 'label' => 'Candidature'],
        'p500' => ['id' => 'p500', 'credits' => 500, 'price' => 5000, 'label' => 'Recherche'],
        'p1000' => ['id' => 'p1000', 'credits' => 1000, 'price' => 10000, 'label' => 'Intensif'],
    ];
}

function getFedapayEnv(): string
{
    $env = strtolower(cfg('FEDAPAY_ENV', 'live'));
    return $env === 'sandbox' ? 'sandbox' : 'live';
}

function getFedapayApiBase(): string
{
    return getFedapayEnv() === 'sandbox' ? FEDAPAY_SANDBOX_BASE : FEDAPAY_LIVE_BASE;
}

function getFedapaySecretKey(): string
{
    return cfg('FEDAPAY_SECRET_KEY');
}

function fedapayHttpRequest(string $method, string $path, ?array $payload = null): array
{
    $secretKey = getFedapaySecretKey();
    if ($secretKey === '') {
        throw new RuntimeException('FedaPay non configuré sur le serveur (FEDAPAY_SECRET_KEY manquant).', 503);
    }
    if (!function_exists('curl_init')) {
        throw new RuntimeException('Extension PHP cURL indisponible sur le serveur.', 503);
    }

    $url = getFedapayApiBase() . $path;
    $ch = curl_init($url);
    if ($ch === false) {
        throw new RuntimeException('Impossible d’initialiser la requête FedaPay.', 502);
    }

    $headers = [
        'Authorization: Bearer ' . $secretKey,
        'Accept: application/json',
    ];

    $opts = [
        CURLOPT_CUSTOMREQUEST => strtoupper($method),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 15,
        CURLOPT_TIMEOUT => 30,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ];

    if ($payload !== null) {
        $encoded = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($encoded === false) {
            curl_close($ch);
            throw new RuntimeException('Impossible d’encoder la requête FedaPay.', 500);
        }
        $headers[] = 'Content-Type: application/json';
        $opts[CURLOPT_POSTFIELDS] = $encoded;
    }

    $opts[CURLOPT_HTTPHEADER] = $headers;
    curl_setopt_array($ch, $opts);

    $raw = curl_exec($ch);
    $curlErr = curl_error($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($raw === false) {
        throw new RuntimeException('Erreur réseau FedaPay : ' . ($curlErr !== '' ? $curlErr : 'connexion impossible'), 502);
    }

    $decoded = json_decode((string) $raw, true);
    return [
        'status' => $status,
        'body' => is_array($decoded) ? $decoded : [],
    ];
}

function unwrapFedapayTransaction(array $body): array
{
    if (isset($body['v1/transaction']) && is_array($body['v1/transaction'])) {
        return $body['v1/transaction'];
    }
    if (isset($body['transaction']) && is_array($body['transaction'])) {
        return $body['transaction'];
    }
    return $body;
}

function isValidFedapayCheckoutUrl(string $url): bool
{
    $parts = parse_url($url);
    if (!is_array($parts)) {
        return false;
    }
    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    $host = strtolower((string) ($parts['host'] ?? ''));
    if ($scheme !== 'https' || $host === '') {
        return false;
    }
    return $host === 'fedapay.com' || str_ends_with($host, '.fedapay.com');
}

function resolveSafeCallbackUrl(): string
{
    $allowed = ['https://cv.wemantche.com'];
    $appUrl = cfg('APP_URL');
    if ($appUrl !== '' && preg_match('#^https?://#i', $appUrl)) {
        $allowed[] = rtrim($appUrl, '/');
    }
    $corsRaw = cfg('CORS_ORIGIN');
    if ($corsRaw !== '') {
        foreach (explode(',', $corsRaw) as $item) {
            $clean = rtrim(trim($item), '/');
            if ($clean !== '' && preg_match('#^https?://#i', $clean)) {
                $allowed[] = $clean;
            }
        }
    }

    $originHeader = rtrim(trim((string) ($_SERVER['HTTP_ORIGIN'] ?? '')), '/');
    if ($originHeader !== '' && in_array($originHeader, $allowed, true)) {
        return $originHeader . '/?fedapay=return';
    }

    return ($appUrl !== '' && preg_match('#^https?://#i', $appUrl))
        ? rtrim($appUrl, '/') . '/?fedapay=return'
        : 'https://cv.wemantche.com/?fedapay=return';
}

function splitCustomerName(string $fullName): array
{
    $clean = trim((string) preg_replace('/\s+/', ' ', $fullName));
    if ($clean === '') {
        return ['firstname' => 'Candidat', 'lastname' => 'Wemantche'];
    }
    $parts = explode(' ', $clean, 2);
    return [
        'firstname' => $parts[0],
        'lastname' => isset($parts[1]) && trim($parts[1]) !== '' ? trim($parts[1]) : 'Wemantche',
    ];
}

function creditVerifiedFedapayTransaction(PDO $pdo, array $tx, ?string $expectedUserId = null): array
{
    $txId = $tx['id'] ?? null;
    if (!is_numeric($txId) && (!is_string($txId) || !preg_match('/^\d+$/', $txId))) {
        return ['credited' => false, 'status' => 'invalid', 'error' => 'Identifiant de transaction FedaPay invalide.'];
    }
    $txIdStr = (string) $txId;
    $status = strtolower(trim((string) ($tx['status'] ?? '')));

    if ($status !== 'approved') {
        $metaNonApproved = is_array($tx['custom_metadata'] ?? null) ? $tx['custom_metadata'] : [];
        $nonAppUserId = is_string($metaNonApproved['user_id'] ?? null) ? trim($metaNonApproved['user_id']) : '';
        $nonAppPackId = is_string($metaNonApproved['pack_id'] ?? null) ? trim($metaNonApproved['pack_id']) : '';
        $nonAppPlanKey = function_exists('parseSubscriptionPlanKeyFromPackIdPhp')
            ? parseSubscriptionPlanKeyFromPackIdPhp($nonAppPackId)
            : null;
        $catalog = getFedapayPackCatalog();
        if ($nonAppUserId !== '' && $nonAppPlanKey !== null && function_exists('findSubscriptionPlanPhp')) {
            $nonAppPlan = findSubscriptionPlanPhp($pdo, $nonAppPlanKey);
            if ($nonAppPlan) {
                $modeRaw = is_string($tx['mode'] ?? null) ? trim($tx['mode']) : null;
                try {
                    upsertFedapayPaymentDb($pdo, [
                        'userId' => $nonAppUserId,
                        'fedapayTxId' => $txIdStr,
                        'packId' => 'sub:' . $nonAppPlan['planKey'],
                        'credits' => 0,
                        'amountXof' => (int) $nonAppPlan['priceXof'],
                        'currency' => 'XOF',
                        'status' => $status !== '' ? $status : 'pending',
                        'paymentMode' => $modeRaw,
                        'failureReason' => in_array($status, ['declined', 'canceled', 'refunded'], true)
                            ? "Transaction {$status}"
                            : null,
                        'rawMetadata' => $metaNonApproved,
                    ]);
                } catch (Throwable $dbErr) {
                    error_log('FedaPay subscription status log error: ' . $dbErr->getMessage());
                }
            }
        } elseif ($nonAppUserId !== '' && isset($catalog[$nonAppPackId])) {
            $nonAppPack = $catalog[$nonAppPackId];
            $modeRaw = is_string($tx['mode'] ?? null) ? trim($tx['mode']) : null;
            try {
                upsertFedapayPaymentDb($pdo, [
                    'userId' => $nonAppUserId,
                    'fedapayTxId' => $txIdStr,
                    'packId' => $nonAppPack['id'],
                    'credits' => (int) $nonAppPack['credits'],
                    'amountXof' => (int) $nonAppPack['price'],
                    'currency' => 'XOF',
                    'status' => $status !== '' ? $status : 'pending',
                    'paymentMode' => $modeRaw,
                    'failureReason' => in_array($status, ['declined', 'canceled', 'refunded'], true)
                        ? "Transaction {$status}"
                        : null,
                    'rawMetadata' => $metaNonApproved,
                ]);
            } catch (Throwable $dbErr) {
                error_log('FedaPay payment status log error: ' . $dbErr->getMessage());
            }
        }
        return [
            'credited' => false,
            'alreadyCredited' => false,
            'status' => $status !== '' ? $status : 'pending',
            'transactionId' => $txIdStr,
        ];
    }

    $metadata = is_array($tx['custom_metadata'] ?? null) ? $tx['custom_metadata'] : [];
    $userId = is_string($metadata['user_id'] ?? null) ? trim($metadata['user_id']) : '';
    $packId = is_string($metadata['pack_id'] ?? null) ? trim($metadata['pack_id']) : '';

    if ($userId === '' || $packId === '') {
        return [
            'credited' => false,
            'status' => 'invalid_metadata',
            'error' => 'Métadonnées de commande absentes sur la transaction FedaPay.',
        ];
    }

    if ($expectedUserId !== null && !hash_equals($expectedUserId, $userId)) {
        return [
            'credited' => false,
            'status' => 'forbidden',
            'error' => 'Cette transaction ne correspond pas à votre compte.',
        ];
    }

    $subPlanKey = function_exists('parseSubscriptionPlanKeyFromPackIdPhp')
        ? parseSubscriptionPlanKeyFromPackIdPhp($packId)
        : null;
    if ($subPlanKey !== null && function_exists('findSubscriptionPlanPhp') && function_exists('activateOrExtendSubscriptionPhp')) {
        $plan = findSubscriptionPlanPhp($pdo, $subPlanKey);
        if (!$plan) {
            return [
                'credited' => false,
                'status' => 'invalid_plan',
                'error' => 'Formule d’abonnement inconnue.',
            ];
        }
        $paidAmount = is_numeric($tx['amount'] ?? null) ? (int) round((float) $tx['amount']) : 0;
        if ($paidAmount !== (int) $plan['priceXof']) {
            return [
                'credited' => false,
                'status' => 'amount_mismatch',
                'error' => 'Le montant payé ne correspond pas à la formule d’abonnement.',
            ];
        }
        $currencyIso = '';
        if (is_array($tx['currency'] ?? null) && is_string($tx['currency']['iso'] ?? null)) {
            $currencyIso = strtoupper(trim($tx['currency']['iso']));
        }
        if ($currencyIso !== '' && $currencyIso !== 'XOF') {
            return [
                'credited' => false,
                'status' => 'currency_mismatch',
                'error' => 'Devise de paiement invalide.',
            ];
        }
        $subOutcome = activateOrExtendSubscriptionPhp(
            $pdo,
            $userId,
            (string) $plan['planKey'],
            (int) $plan['priceXof'],
            (int) $plan['durationDays'],
            $txIdStr,
            null
        );
        $paymentMode = is_string($tx['mode'] ?? null) ? trim($tx['mode']) : null;
        try {
            upsertFedapayPaymentDb($pdo, [
                'userId' => $userId,
                'fedapayTxId' => $txIdStr,
                'packId' => 'sub:' . $plan['planKey'],
                'credits' => 0,
                'amountXof' => (int) $plan['priceXof'],
                'currency' => $currencyIso !== '' ? $currencyIso : 'XOF',
                'status' => 'approved',
                'paymentMode' => $paymentMode,
                'creditedTxId' => 'sub_' . (string) ($subOutcome['subscription']['id'] ?? $txIdStr),
                'rawMetadata' => $metadata,
                'paidAt' => gmdate('c'),
            ]);
        } catch (Throwable $dbErr) {
            error_log('FedaPay approved subscription log error: ' . $dbErr->getMessage());
        }
        return [
            'credited' => true,
            'kind' => 'subscription',
            'alreadyCredited' => (bool) ($subOutcome['alreadyActivated'] ?? false),
            'status' => 'approved',
            'transactionId' => $txIdStr,
            'plan' => $plan,
            'subscription' => $subOutcome['subscription'],
            'entitlements' => $subOutcome['entitlements'],
        ];
    }

    $catalog = getFedapayPackCatalog();
    if (!isset($catalog[$packId])) {
        return [
            'credited' => false,
            'status' => 'invalid_pack',
            'error' => 'Pack de crédits inconnu.',
        ];
    }
    $pack = $catalog[$packId];

    $paidAmount = is_numeric($tx['amount'] ?? null) ? (int) round((float) $tx['amount']) : 0;
    if ($paidAmount !== (int) $pack['price']) {
        return [
            'credited' => false,
            'status' => 'amount_mismatch',
            'error' => 'Le montant payé ne correspond pas au pack sélectionné.',
        ];
    }

    $currencyIso = '';
    if (is_array($tx['currency'] ?? null) && is_string($tx['currency']['iso'] ?? null)) {
        $currencyIso = strtoupper(trim($tx['currency']['iso']));
    }
    if ($currencyIso !== '' && $currencyIso !== 'XOF') {
        return [
            'credited' => false,
            'status' => 'currency_mismatch',
            'error' => 'Devise de paiement invalide.',
        ];
    }

    $label = sprintf(
        'Pack %s FedaPay (#%s · %s FCFA)',
        $pack['label'],
        $txIdStr,
        number_format((int) $pack['price'], 0, ',', ' ')
    );

    $result = recordCreditMovement(
        $pdo,
        $userId,
        'credit.purchase',
        (int) $pack['credits'],
        $label,
        'fedapay_' . $txIdStr
    );

    $paymentMode = is_string($tx['mode'] ?? null) ? trim($tx['mode']) : null;
    try {
        upsertFedapayPaymentDb($pdo, [
            'userId' => $userId,
            'fedapayTxId' => $txIdStr,
            'packId' => $pack['id'],
            'credits' => (int) $pack['credits'],
            'amountXof' => (int) $pack['price'],
            'currency' => $currencyIso !== '' ? $currencyIso : 'XOF',
            'status' => 'approved',
            'paymentMode' => $paymentMode,
            'creditedTxId' => 'fedapay_' . $txIdStr,
            'rawMetadata' => $metadata,
            'paidAt' => gmdate('c'),
        ]);
    } catch (Throwable $dbErr) {
        error_log('FedaPay approved payment log error: ' . $dbErr->getMessage());
    }

    $alreadyCredited = (bool) ($result['alreadyCredited'] ?? false);
    if (!$alreadyCredited) {
        try {
            $userRow = findUserById($pdo, $userId);
            if ($userRow) {
                sendCreditPurchaseEmail(
                    (string) $userRow['email'],
                    (string) ($userRow['full_name'] ?? 'Candidat'),
                    (int) $pack['credits'],
                    $label,
                    (int) $result['balanceAfter']
                );
            }
        } catch (Throwable $mailErr) {
            error_log('FedaPay credit email error: ' . $mailErr->getMessage());
        }
    }

    return [
        'credited' => true,
        'alreadyCredited' => $alreadyCredited,
        'status' => 'approved',
        'transactionId' => $txIdStr,
        'pack' => $pack,
        'transaction' => $result['transaction'],
        'balanceAfter' => $result['balanceAfter'],
    ];
}

function verifyFedapayWebhookSignature(string $rawBody, string $signatureHeader, string $secret): bool
{
    if ($secret === '' || preg_match('#^https?://#i', $secret)) {
        // Signing secret not configured as a secret string — caller still re-fetches from FedaPay API.
        return true;
    }
    if ($signatureHeader === '') {
        return false;
    }

    $timestamp = '';
    $signatures = [];
    foreach (explode(',', $signatureHeader) as $part) {
        $kv = explode('=', trim($part), 2);
        if (count($kv) !== 2) {
            continue;
        }
        $k = trim($kv[0]);
        $v = trim($kv[1]);
        if ($k === 't') {
            $timestamp = $v;
        } elseif ($k === 's') {
            $signatures[] = $v;
        }
    }

    if ($timestamp === '' || count($signatures) === 0) {
        return false;
    }

    $expected = hash_hmac('sha256', $timestamp . '.' . $rawBody, $secret);
    foreach ($signatures as $candidate) {
        if (hash_equals($expected, $candidate)) {
            return true;
        }
    }
    return false;
}

function handleFedapayStatus(): never
{
    sendJson(200, [
        'configured' => getFedapaySecretKey() !== '',
        'env' => getFedapayEnv(),
    ]);
}

function handleFedapayListPayments(): never
{
    $session = requireSession();
    $pdo = requireDatabase();
    $payments = listFedapayPaymentsDb($pdo, (string) $session['uid']);
    sendJson(200, ['payments' => $payments]);
}

function handleFedapayCheckout(): never
{
    $session = requireSession();
    $pdo = requireDatabase();

    if (getFedapaySecretKey() === '') {
        sendJson(503, [
            'error' => 'Le paiement FedaPay n’est pas encore configuré sur le serveur (FEDAPAY_SECRET_KEY manquant).',
        ]);
    }

    $body = readJsonBody();
    $rawPlanKey = is_string($body['planKey'] ?? null) ? trim($body['planKey']) : '';
    $packId = is_string($body['packId'] ?? null) ? trim($body['packId']) : '';
    $subPlanKey = null;
    if (function_exists('isValidSubscriptionPlanKeyPhp') && isValidSubscriptionPlanKeyPhp($rawPlanKey)) {
        $subPlanKey = $rawPlanKey;
    } elseif (function_exists('parseSubscriptionPlanKeyFromPackIdPhp')) {
        $subPlanKey = parseSubscriptionPlanKeyFromPackIdPhp($packId);
    }

    $userRow = findUserById($pdo, (string) $session['uid']);
    if (!$userRow) {
        sendJson(404, ['error' => 'Compte utilisateur introuvable.']);
    }

    $nameParts = splitCustomerName((string) ($userRow['full_name'] ?? 'Candidat'));
    $callbackUrl = resolveSafeCallbackUrl();

    if ($subPlanKey !== null && function_exists('findSubscriptionPlanPhp')) {
        $plan = findSubscriptionPlanPhp($pdo, $subPlanKey);
        if (!$plan || empty($plan['isActive'])) {
            sendJson(400, ['error' => 'Cette formule d’abonnement est indisponible.']);
        }
        if ((int) $plan['priceXof'] <= 0) {
            sendJson(400, ['error' => 'Cette formule est gratuite et ne nécessite pas de paiement.']);
        }
        $subPackId = 'sub:' . $plan['planKey'];
        try {
            $createRes = fedapayHttpRequest('POST', '/transactions', [
                'description' => sprintf(
                    'Abonnement Wemantche — %s (%d jours)',
                    $plan['name'],
                    (int) $plan['durationDays']
                ),
                'amount' => (int) $plan['priceXof'],
                'currency' => ['iso' => 'XOF'],
                'callback_url' => $callbackUrl,
                'customer' => [
                    'firstname' => $nameParts['firstname'],
                    'lastname' => $nameParts['lastname'],
                    'email' => (string) $userRow['email'],
                ],
                'custom_metadata' => [
                    'user_id' => (string) $session['uid'],
                    'pack_id' => $subPackId,
                    'plan_key' => $plan['planKey'],
                    'credits' => 0,
                ],
            ]);
            if ($createRes['status'] < 200 || $createRes['status'] >= 300) {
                $errMsg = is_string($createRes['body']['message'] ?? null)
                    ? $createRes['body']['message']
                    : 'Impossible d’initialiser la transaction FedaPay.';
                sendJson(502, ['error' => $errMsg]);
            }
            $tx = unwrapFedapayTransaction($createRes['body']);
            $txId = $tx['id'] ?? null;
            if (!is_numeric($txId) && (!is_string($txId) || !preg_match('/^\d+$/', $txId))) {
                sendJson(502, ['error' => 'Réponse FedaPay incomplète.']);
            }
            $txIdStr = (string) $txId;
            $tokenRes = fedapayHttpRequest('POST', '/transactions/' . rawurlencode($txIdStr) . '/token', []);
            if ($tokenRes['status'] < 200 || $tokenRes['status'] >= 300) {
                sendJson(502, ['error' => 'Impossible de générer le lien de paiement FedaPay.']);
            }
            $checkoutUrl = is_string($tokenRes['body']['url'] ?? null) ? trim($tokenRes['body']['url']) : '';
            if (!isValidFedapayCheckoutUrl($checkoutUrl)) {
                sendJson(502, ['error' => 'URL de paiement FedaPay invalide.']);
            }
            try {
                upsertFedapayPaymentDb($pdo, [
                    'userId' => (string) $session['uid'],
                    'fedapayTxId' => $txIdStr,
                    'packId' => $subPackId,
                    'credits' => 0,
                    'amountXof' => (int) $plan['priceXof'],
                    'currency' => 'XOF',
                    'status' => 'pending',
                    'checkoutUrl' => $checkoutUrl,
                    'rawMetadata' => [
                        'user_id' => (string) $session['uid'],
                        'pack_id' => $subPackId,
                        'plan_key' => $plan['planKey'],
                        'credits' => 0,
                    ],
                ]);
            } catch (Throwable $dbErr) {
                error_log('FedaPay pending subscription log error: ' . $dbErr->getMessage());
            }
            sendJson(200, [
                'transactionId' => $txIdStr,
                'checkoutUrl' => $checkoutUrl,
                'plan' => $plan,
            ]);
        } catch (Throwable $e) {
            error_log('FedaPay subscription checkout error: ' . $e->getMessage());
            $code = $e->getCode();
            $httpCode = (is_int($code) && $code >= 400 && $code < 600) ? $code : 502;
            sendJson($httpCode, ['error' => $e->getMessage() ?: 'Erreur lors de la création du paiement.']);
        }
    }

    $catalog = getFedapayPackCatalog();
    if (!isset($catalog[$packId])) {
        sendJson(400, ['error' => 'Pack de crédits ou formule invalide.']);
    }
    $pack = $catalog[$packId];

    try {
        $createRes = fedapayHttpRequest('POST', '/transactions', [
            'description' => sprintf(
                'Recharge Wemantche CV Go — Pack %s (%d crédits)',
                $pack['label'],
                (int) $pack['credits']
            ),
            'amount' => (int) $pack['price'],
            'currency' => ['iso' => 'XOF'],
            'callback_url' => $callbackUrl,
            'customer' => [
                'firstname' => $nameParts['firstname'],
                'lastname' => $nameParts['lastname'],
                'email' => (string) $userRow['email'],
            ],
            'custom_metadata' => [
                'user_id' => (string) $session['uid'],
                'pack_id' => $pack['id'],
                'credits' => (int) $pack['credits'],
            ],
        ]);

        if ($createRes['status'] < 200 || $createRes['status'] >= 300) {
            $errMsg = is_string($createRes['body']['message'] ?? null)
                ? $createRes['body']['message']
                : 'Impossible d’initialiser la transaction FedaPay.';
            error_log('FedaPay create tx failed: HTTP ' . $createRes['status']);
            sendJson(502, ['error' => $errMsg]);
        }

        $tx = unwrapFedapayTransaction($createRes['body']);
        $txId = $tx['id'] ?? null;
        if (!is_numeric($txId) && (!is_string($txId) || !preg_match('/^\d+$/', $txId))) {
            sendJson(502, ['error' => 'Réponse FedaPay incomplète (ID de transaction absent).']);
        }
        $txIdStr = (string) $txId;

        $tokenRes = fedapayHttpRequest('POST', '/transactions/' . rawurlencode($txIdStr) . '/token', []);
        if ($tokenRes['status'] < 200 || $tokenRes['status'] >= 300) {
            error_log('FedaPay token failed: HTTP ' . $tokenRes['status']);
            sendJson(502, ['error' => 'Impossible de générer le lien de paiement FedaPay.']);
        }

        $checkoutUrl = is_string($tokenRes['body']['url'] ?? null) ? trim($tokenRes['body']['url']) : '';
        if (!isValidFedapayCheckoutUrl($checkoutUrl)) {
            sendJson(502, ['error' => 'URL de paiement FedaPay invalide.']);
        }

        try {
            upsertFedapayPaymentDb($pdo, [
                'userId' => (string) $session['uid'],
                'fedapayTxId' => $txIdStr,
                'packId' => $pack['id'],
                'credits' => (int) $pack['credits'],
                'amountXof' => (int) $pack['price'],
                'currency' => 'XOF',
                'status' => 'pending',
                'checkoutUrl' => $checkoutUrl,
                'rawMetadata' => [
                    'user_id' => (string) $session['uid'],
                    'pack_id' => $pack['id'],
                    'credits' => (int) $pack['credits'],
                ],
            ]);
        } catch (Throwable $dbErr) {
            error_log('FedaPay pending payment log error: ' . $dbErr->getMessage());
        }

        sendJson(200, [
            'transactionId' => $txIdStr,
            'checkoutUrl' => $checkoutUrl,
            'pack' => $pack,
        ]);
    } catch (Throwable $e) {
        error_log('FedaPay checkout error: ' . $e->getMessage());
        $code = $e->getCode();
        $httpCode = (is_int($code) && $code >= 400 && $code < 600) ? $code : 502;
        sendJson($httpCode, ['error' => $e->getMessage() ?: 'Erreur lors de la création du paiement FedaPay.']);
    }
}

function handleFedapayVerify(): never
{
    $session = requireSession();
    $pdo = requireDatabase();

    $body = readJsonBody();
    $rawId = $body['transactionId'] ?? '';
    $txId = is_int($rawId) ? (string) $rawId : (is_string($rawId) ? trim($rawId) : '');
    if (!preg_match('/^\d+$/', $txId)) {
        sendJson(400, ['error' => 'Identifiant de transaction FedaPay invalide.']);
    }

    try {
        $fetchRes = fedapayHttpRequest('GET', '/transactions/' . rawurlencode($txId));
        if ($fetchRes['status'] < 200 || $fetchRes['status'] >= 300) {
            sendJson(502, ['error' => 'Impossible de vérifier cette transaction auprès de FedaPay.']);
        }

        $tx = unwrapFedapayTransaction($fetchRes['body']);
        $outcome = creditVerifiedFedapayTransaction($pdo, $tx, (string) $session['uid']);
        if (($outcome['status'] ?? '') === 'forbidden') {
            sendJson(403, ['error' => $outcome['error']]);
        }
        if (isset($outcome['error'])) {
            sendJson(400, ['error' => $outcome['error'], 'status' => $outcome['status'] ?? 'error']);
        }

        sendJson(200, $outcome);
    } catch (Throwable $e) {
        error_log('FedaPay verify error: ' . $e->getMessage());
        $code = $e->getCode();
        $httpCode = (is_int($code) && $code >= 400 && $code < 600) ? $code : 502;
        sendJson($httpCode, ['error' => $e->getMessage() ?: 'Erreur lors de la vérification du paiement.']);
    }
}

function handleFedapayWebhook(): never
{
    $pdo = requireDatabase();
    $rawBody = (string) (file_get_contents('php://input') ?: '');
    $sigHeader = '';
    if (isset($_SERVER['HTTP_X_FEDAPAY_SIGNATURE']) && is_string($_SERVER['HTTP_X_FEDAPAY_SIGNATURE'])) {
        $sigHeader = trim($_SERVER['HTTP_X_FEDAPAY_SIGNATURE']);
    }

    $webhookSecret = cfg('FEDAPAY_WEBHOOK_SECRET');
    if (!verifyFedapayWebhookSignature($rawBody, $sigHeader, $webhookSecret)) {
        sendJson(401, ['error' => 'Signature webhook FedaPay invalide.']);
    }

    $event = json_decode($rawBody, true);
    if (!is_array($event)) {
        sendJson(400, ['error' => 'Corps webhook invalide.']);
    }

    $entity = is_array($event['entity'] ?? null) ? $event['entity'] : [];
    $txId = $entity['id'] ?? $event['data']['id'] ?? $event['transaction']['id'] ?? null;
    if (!is_numeric($txId) && (!is_string($txId) || !preg_match('/^\d+$/', $txId))) {
        sendJson(200, ['ok' => true, 'ignored' => true]);
    }
    $txIdStr = (string) $txId;

    try {
        // Always re-fetch authoritative state from FedaPay REST API before crediting
        $fetchRes = fedapayHttpRequest('GET', '/transactions/' . rawurlencode($txIdStr));
        if ($fetchRes['status'] < 200 || $fetchRes['status'] >= 300) {
            error_log('FedaPay webhook re-fetch failed: HTTP ' . $fetchRes['status']);
            sendJson(502, ['error' => 'Vérification FedaPay impossible.']);
        }

        $tx = unwrapFedapayTransaction($fetchRes['body']);
        $outcome = creditVerifiedFedapayTransaction($pdo, $tx, null);
        sendJson(200, ['ok' => true, 'result' => $outcome]);
    } catch (Throwable $e) {
        error_log('FedaPay webhook error: ' . $e->getMessage());
        sendJson(500, ['error' => 'Erreur interne lors du traitement du webhook.']);
    }
}
