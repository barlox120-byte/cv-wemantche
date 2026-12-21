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

    if (!preg_match('#^data:image/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$#i', $dataUrl, $matches)) {
        sendJson(400, ['error' => 'Format non autorisé. Seuls JPG, PNG et WebP sont acceptés.']);
    }

    $rawBase64 = preg_replace('/\s+/', '', $matches[2]);
    if (!is_string($rawBase64) || $rawBase64 === '') {
        sendJson(400, ['error' => 'Contenu image invalide.']);
    }

    $bytes = base64_decode($rawBase64, true);
    if ($bytes === false || $bytes === '') {
        sendJson(400, ['error' => 'Encodage base64 invalide.']);
    }

    $maxBytes = 2 * 1024 * 1024;
    if (strlen($bytes) > $maxBytes) {
        sendJson(413, ['error' => 'Image trop volumineuse (2 Mo maximum après compression).']);
    }

    $ext = detectImageExtensionFromMagicBytes($bytes);
    if ($ext === null) {
        sendJson(400, ['error' => 'Le contenu réel du fichier ne correspond pas à une image JPG, PNG ou WebP valide.']);
    }

    $dir = ensurePortfolioUploadsDirectory();
    if ($dir === null) {
        sendJson(500, ['error' => 'Dossier d’upload serveur indisponible.']);
    }

    try {
        $filename = 'pf-' . bin2hex(random_bytes(16)) . '.' . $ext;
    } catch (Throwable) {
        $filename = 'pf-' . uniqid('', true) . '.' . $ext;
    }

    $destPath = $dir . '/' . $filename;
    $written = @file_put_contents($destPath, $bytes, LOCK_EX);
    if ($written === false || $written !== strlen($bytes)) {
        sendJson(500, ['error' => 'Impossible d’enregistrer l’image sur le serveur.']);
    }
    @chmod($destPath, 0644);

    sendJson(201, [
        'url' => '/uploads/portfolio/' . $filename,
        'storage' => 'upload',
    ]);
}
