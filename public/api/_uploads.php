<?php
declare(strict_types=1);

function detectImageExtensionFromMagicBytes(string $bytes): ?string
{
    $len = strlen($bytes);
    if ($len < 12) {
        return null;
    }
    // JPEG: FF D8 FF
    if (str_starts_with($bytes, "\xFF\xD8\xFF")) {
        return 'jpg';
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (str_starts_with($bytes, "\x89PNG\r\n\x1A\n")) {
        return 'png';
    }
    // WebP: "RIFF" + 4 bytes + "WEBP"
    if (substr($bytes, 0, 4) === 'RIFF' && substr($bytes, 8, 4) === 'WEBP') {
        return 'webp';
    }
    return null;
}

function ensurePortfolioUploadsDirectory(): ?string
{
    $publicRoot = dirname(__DIR__);
    $dir = $publicRoot . '/uploads/portfolio';

    if (!is_dir($dir)) {
        if (!@mkdir($dir, 0755, true) && !is_dir($dir)) {
            return null;
        }
    }
    if (!is_writable($dir)) {
        return null;
    }

    $htaccessPath = $dir . '/.htaccess';
    if (!file_exists($htaccessPath)) {
        $htaccessRules = implode("\n", [
            'Options -ExecCGI -Indexes',
            '<IfModule mod_php.c>',
            '    php_flag engine off',
            '</IfModule>',
            '<IfModule mod_php7.c>',
            '    php_flag engine off',
            '</IfModule>',
            '<IfModule mod_php8.c>',
            '    php_flag engine off',
            '</IfModule>',
            '<FilesMatch "\.(php|php\d|phtml|phar|sh|pl|py|cgi|asp|aspx|jsp|svg|html|htm)$">',
            '    <IfModule mod_authz_core.c>',
            '        Require all denied',
            '    </IfModule>',
            '    <IfModule !mod_authz_core.c>',
            '        Order allow,deny',
            '        Deny from all',
            '    </IfModule>',
            '</FilesMatch>',
            '<IfModule mod_headers.c>',
            '    Header set X-Content-Type-Options "nosniff"',
            '</IfModule>',
            '',
        ]);
        @file_put_contents($htaccessPath, $htaccessRules);
    }

    return $dir;
}

class PortfolioImageUploadPhpException extends RuntimeException
{
    public int $statusCode;
    public function __construct(string $message, int $statusCode = 400)
    {
        parent::__construct($message);
        $this->statusCode = $statusCode;
    }
}

const PORTFOLIO_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

function isPrivateOrReservedIpPhp(string $rawIp): bool
{
    $cleanIp = trim($rawIp);
    if ($cleanIp === '') {
        return true;
    }
    if (filter_var($cleanIp, FILTER_VALIDATE_IP) === false) {
        return true;
    }
    if (filter_var($cleanIp, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
        return true;
    }
    if (str_contains($cleanIp, ':')) {
        $lower = strtolower($cleanIp);
        if (str_starts_with($lower, '::ffff:')) {
            $mapped = substr($lower, 7);
            if (filter_var($mapped, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) !== false) {
                return isPrivateOrReservedIpPhp($mapped);
            }
        }
        if (str_starts_with($lower, 'fc') || str_starts_with($lower, 'fd') || preg_match('/^fe[89ab]/', $lower) || str_starts_with($lower, 'ff')) {
            return true;
        }
    } else {
        $parts = array_map('intval', explode('.', $cleanIp));
        if (count($parts) === 4) {
            if ($parts[0] === 0 || ($parts[0] === 100 && $parts[1] >= 64 && $parts[1] <= 127) || ($parts[0] === 169 && $parts[1] === 254) || $parts[0] >= 224) {
                return true;
            }
        }
    }
    return false;
}

function assertSafeRemoteImageUrlPhp(string $rawUrl): string
{
    $trimmed = trim($rawUrl);
    $parts = parse_url($trimmed);
    if (!is_array($parts)) {
        throw new PortfolioImageUploadPhpException('URL d’image invalide.');
    }
    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    if ($scheme !== 'https') {
        throw new PortfolioImageUploadPhpException('Seules les URL publiques en HTTPS sont autorisées pour le téléversement distant.');
    }
    if (!empty($parts['user']) || !empty($parts['pass'])) {
        throw new PortfolioImageUploadPhpException('Les URL contenant des identifiants ne sont pas autorisées.');
    }
    $host = trim((string) ($parts['host'] ?? ''), '[]');
    $hostLower = strtolower($host);
    if ($hostLower === '' || $hostLower === 'localhost' || str_ends_with($hostLower, '.local') || str_ends_with($hostLower, '.internal')) {
        throw new PortfolioImageUploadPhpException('Hôte distant non autorisé.');
    }
    if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
        if (isPrivateOrReservedIpPhp($host)) {
            throw new PortfolioImageUploadPhpException('Adresse IP privée ou réservée interdite.');
        }
        return $trimmed;
    }

    $ips = [];
    if (function_exists('dns_get_record')) {
        $recordsA = @dns_get_record($host, DNS_A);
        if (is_array($recordsA)) {
            foreach ($recordsA as $rec) {
                if (!empty($rec['ip']) && is_string($rec['ip'])) {
                    $ips[] = $rec['ip'];
                }
            }
        }
        $recordsAAAA = @dns_get_record($host, DNS_AAAA);
        if (is_array($recordsAAAA)) {
            foreach ($recordsAAAA as $rec) {
                if (!empty($rec['ipv6']) && is_string($rec['ipv6'])) {
                    $ips[] = $rec['ipv6'];
                }
            }
        }
    }
    if (empty($ips)) {
        $resolved = @gethostbynamel($host);
        if (is_array($resolved)) {
            $ips = $resolved;
        }
    }
    if (empty($ips)) {
        throw new PortfolioImageUploadPhpException('Impossible de résoudre le domaine de l’image distante.');
    }
    foreach ($ips as $ip) {
        if (isPrivateOrReservedIpPhp($ip)) {
            throw new PortfolioImageUploadPhpException('Domaine résolu vers une adresse privée ou réservée interdite.');
        }
    }
    return $trimmed;
}

function decodeBase64ImageInputPhp(?string $dataUrl, ?string $base64): string
{
    $cleanDataUrl = trim((string) ($dataUrl ?? ''));
    $cleanBase64Input = trim((string) ($base64 ?? ''));
    $rawBase64 = '';

    if ($cleanDataUrl !== '') {
        if (!preg_match('#^data:image/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$#i', $cleanDataUrl, $matches)) {
            throw new PortfolioImageUploadPhpException('Format non autorisé. Seuls JPG, PNG et WebP sont acceptés.');
        }
        $rawBase64 = (string) preg_replace('/\s+/', '', $matches[2]);
    } elseif ($cleanBase64Input !== '') {
        if (str_starts_with(strtolower($cleanBase64Input), 'data:')) {
            return decodeBase64ImageInputPhp($cleanBase64Input, null);
        }
        if (!preg_match('#^[A-Za-z0-9+/=\r\n]+$#', $cleanBase64Input)) {
            throw new PortfolioImageUploadPhpException('Encodage base64 invalide.');
        }
        $rawBase64 = (string) preg_replace('/\s+/', '', $cleanBase64Input);
    } else {
        throw new PortfolioImageUploadPhpException('Aucune image fournie (dataUrl, base64 ou sourceUrl requis).');
    }

    if ($rawBase64 === '') {
        throw new PortfolioImageUploadPhpException('Contenu image invalide.');
    }
    if (strlen($rawBase64) > (int) ceil((PORTFOLIO_IMAGE_MAX_BYTES * 4) / 3) + 64) {
        throw new PortfolioImageUploadPhpException('Image trop volumineuse (2 Mo maximum).', 413);
    }

    $bytes = base64_decode($rawBase64, true);
    if ($bytes === false || $bytes === '') {
        throw new PortfolioImageUploadPhpException('Encodage base64 invalide.');
    }
    if (strlen($bytes) > PORTFOLIO_IMAGE_MAX_BYTES) {
        throw new PortfolioImageUploadPhpException('Image trop volumineuse (2 Mo maximum).', 413);
    }
    return $bytes;
}

function savePortfolioImageBytesPhp(string $bytes): array
{
    $size = strlen($bytes);
    if ($size === 0 || $size > PORTFOLIO_IMAGE_MAX_BYTES) {
        throw new PortfolioImageUploadPhpException('Image invalide ou trop volumineuse (2 Mo maximum).', 413);
    }

    $ext = detectImageExtensionFromMagicBytes($bytes);
    if ($ext === null) {
        throw new PortfolioImageUploadPhpException('Le contenu réel du fichier ne correspond pas à une image JPG, PNG ou WebP valide.');
    }

    $dir = ensurePortfolioUploadsDirectory();
    if ($dir === null) {
        throw new PortfolioImageUploadPhpException('Dossier d’upload serveur indisponible.', 500);
    }

    try {
        $filename = 'pf-' . bin2hex(random_bytes(16)) . '.' . $ext;
    } catch (Throwable) {
        $filename = 'pf-' . uniqid('', true) . '.' . $ext;
    }

    $destPath = $dir . '/' . $filename;
    $written = @file_put_contents($destPath, $bytes, LOCK_EX);
    if ($written === false || $written !== $size) {
        throw new PortfolioImageUploadPhpException('Impossible d’enregistrer l’image sur le serveur.', 500);
    }
    @chmod($destPath, 0644);

    $mimeMap = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'];
    return [
        'url' => '/uploads/portfolio/' . $filename,
        'storage' => 'upload',
        'mimeType' => $mimeMap[$ext] ?? 'image/jpeg',
        'ext' => $ext,
        'sizeBytes' => $size,
        'filename' => $filename,
    ];
}

function downloadAndSaveRemotePortfolioImagePhp(string $sourceUrl): array
{
    if (!function_exists('curl_init')) {
        throw new PortfolioImageUploadPhpException('Extension cURL indisponible pour télécharger une image distante.', 503);
    }

    $currentUrl = assertSafeRemoteImageUrlPhp($sourceUrl);
    $maxRedirects = 3;

    for ($attempt = 0; $attempt <= $maxRedirects; $attempt++) {
        $body = '';
        $overflow = false;
        $location = '';
        $ch = curl_init($currentUrl);
        if ($ch === false) {
            throw new PortfolioImageUploadPhpException('Impossible d’initialiser le téléchargement de l’image.', 500);
        }

        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => false,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_TIMEOUT => 10,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_HTTPHEADER => [
                'Accept: image/webp,image/png,image/jpeg,image/*;q=0.8',
                'User-Agent: WemantchePortfolioFetcher/1.0',
            ],
            CURLOPT_HEADERFUNCTION => static function ($curl, string $headerLine) use (&$location): int {
                if (stripos($headerLine, 'location:') === 0) {
                    $location = trim(substr($headerLine, 9));
                }
                return strlen($headerLine);
            },
            CURLOPT_WRITEFUNCTION => static function ($curl, string $chunk) use (&$body, &$overflow): int {
                if (strlen($body) + strlen($chunk) > PORTFOLIO_IMAGE_MAX_BYTES) {
                    $overflow = true;
                    return 0;
                }
                $body .= $chunk;
                return strlen($chunk);
            },
        ]);

        $ok = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($overflow) {
            throw new PortfolioImageUploadPhpException('Image distante trop volumineuse (2 Mo maximum).', 413);
        }

        if ($httpCode >= 300 && $httpCode < 400) {
            if ($location === '' || $attempt >= $maxRedirects) {
                throw new PortfolioImageUploadPhpException('Trop de redirections ou redirection invalide pour l’image distante.');
            }
            if (preg_match('#^https?://#i', $location)) {
                $nextUrl = $location;
            } else {
                $base = parse_url($currentUrl);
                $origin = ($base['scheme'] ?? 'https') . '://' . ($base['host'] ?? '') . (isset($base['port']) ? ':' . $base['port'] : '');
                if (str_starts_with($location, '/')) {
                    $nextUrl = $origin . $location;
                } else {
                    $basePath = dirname((string) ($base['path'] ?? '/'));
                    $nextUrl = $origin . rtrim($basePath, '/') . '/' . $location;
                }
            }
            $currentUrl = assertSafeRemoteImageUrlPhp($nextUrl);
            continue;
        }

        if ($ok === false || $httpCode < 200 || $httpCode >= 300) {
            throw new PortfolioImageUploadPhpException('Impossible de récupérer l’image distante (HTTP ' . $httpCode . ').', 502);
        }

        return savePortfolioImageBytesPhp($body);
    }

    throw new PortfolioImageUploadPhpException('Trop de redirections lors du téléchargement de l’image.');
}

function savePortfolioImageFromInputPhp(array $input): array
{
    $dataUrl = isset($input['dataUrl']) && is_string($input['dataUrl']) ? trim($input['dataUrl']) : '';
    $base64 = isset($input['base64']) && is_string($input['base64']) ? trim($input['base64']) : '';
    $sourceUrl = isset($input['sourceUrl']) && is_string($input['sourceUrl']) ? trim($input['sourceUrl']) : '';

    if ($dataUrl !== '' || $base64 !== '') {
        $bytes = decodeBase64ImageInputPhp($dataUrl, $base64);
        return savePortfolioImageBytesPhp($bytes);
    }
    if ($sourceUrl !== '') {
        return downloadAndSaveRemotePortfolioImagePhp($sourceUrl);
    }
    throw new PortfolioImageUploadPhpException('Fournissez une image via dataUrl, base64 ou sourceUrl (https://...).');
}

function handleUploadPortfolioImage(): void
{
    $session = requireSession();
    $userId = (string) ($session['uid'] ?? '');
    if ($userId === '') {
        sendJson(401, ['error' => 'Session invalide.']);
    }

    $body = readJsonBody();
    $dataUrl = isset($body['dataUrl']) && is_string($body['dataUrl']) ? trim($body['dataUrl']) : '';
    if ($dataUrl === '') {
        sendJson(400, ['error' => 'Aucune image fournie.']);
    }

    try {
        $stored = savePortfolioImageFromInputPhp(['dataUrl' => $dataUrl]);
        sendJson(201, [
            'url' => $stored['url'],
            'storage' => $stored['storage'],
        ]);
    } catch (PortfolioImageUploadPhpException $e) {
        sendJson($e->statusCode, ['error' => $e->getMessage()]);
    }
}
