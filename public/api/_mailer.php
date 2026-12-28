<?php
declare(strict_types=1);

function isSmtpConfigured(): bool
{
    return cfg('SMTP_HOST') !== '' && cfg('SMTP_USER') !== '' && cfg('SMTP_PASSWORD') !== '';
}

function escapeMailHtml(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function encodeMimeHeaderUtf8(string $value): string
{
    return '=?UTF-8?B?' . base64_encode($value) . '?=';
}

function smtpReadResponse($socket): array
{
    $lines = [];
    $code = 0;
    while (!feof($socket)) {
        $line = fgets($socket, 2048);
        if ($line === false) {
            break;
        }
        $lines[] = rtrim($line, "\r\n");
        if (preg_match('/^(\d{3})([ -])/', $line, $m)) {
            $code = (int) $m[1];
            if ($m[2] === ' ') {
                break;
            }
        } else {
            break;
        }
    }
    return [$code, implode("\n", $lines)];
}

function smtpExpect($socket, array $expectedCodes, string $stage): void
{
    [$code, $msg] = smtpReadResponse($socket);
    if (!in_array($code, $expectedCodes, true)) {
        throw new RuntimeException("Erreur SMTP ({$stage}, code {$code}): {$msg}");
    }
}

function smtpWrite($socket, string $command): void
{
    $written = fwrite($socket, $command . "\r\n");
    if ($written === false) {
        throw new RuntimeException('Écriture impossible sur la connexion SMTP.');
    }
}

function sendSmtpMimeEmail(string $toEmail, string $subject, string $textBody, string $htmlBody): void
{
    if (!isSmtpConfigured()) {
        throw new RuntimeException('Service SMTP non configuré.');
    }

    $host = cfg('SMTP_HOST');
    $port = (int) cfg('SMTP_PORT', '465');
    if ($port <= 0) {
        $port = 465;
    }
    $secureRaw = strtolower(cfg('SMTP_SECURE'));
    $useImplicitTls = $secureRaw === 'true' || $secureRaw === '1' || ($secureRaw !== 'false' && $secureRaw !== '0' && $port === 465);

    $smtpUser = cfg('SMTP_USER');
    $smtpPass = cfg('SMTP_PASSWORD');
    $fromHeaderRaw = cfg('SMTP_FROM');
    $fromEmail = $smtpUser;
    $fromDisplay = 'Wemantche CV Go';

    if ($fromHeaderRaw !== '' && preg_match('/^(.+?)\s*<([^>]+)>$/', $fromHeaderRaw, $m)) {
        $fromDisplay = trim($m[1], " \t\"'");
        $fromEmail = trim($m[2]);
    } elseif ($fromHeaderRaw !== '' && filter_var($fromHeaderRaw, FILTER_VALIDATE_EMAIL)) {
        $fromEmail = $fromHeaderRaw;
    }

    $remote = ($useImplicitTls ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $context = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'allow_self_signed' => false,
        ],
    ]);

    $errno = 0;
    $errstr = '';
    $socket = @stream_socket_client($remote, $errno, $errstr, 12, STREAM_CLIENT_CONNECT, $context);
    if (!$socket) {
        throw new RuntimeException("Connexion SMTP impossible ({$errno}): {$errstr}");
    }
    stream_set_timeout($socket, 15);

    try {
        smtpExpect($socket, [220], 'banner');

        $ehloHost = preg_replace('/[^a-zA-Z0-9.-]/', '', (string) ($_SERVER['SERVER_NAME'] ?? 'cv.wemantche.com')) ?: 'cv.wemantche.com';
        smtpWrite($socket, "EHLO {$ehloHost}");
        smtpExpect($socket, [250], 'EHLO');

        if (!$useImplicitTls && $port === 587) {
            smtpWrite($socket, 'STARTTLS');
            smtpExpect($socket, [220], 'STARTTLS');
            if (!@stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                throw new RuntimeException('Négociation TLS SMTP échouée.');
            }
            smtpWrite($socket, "EHLO {$ehloHost}");
            smtpExpect($socket, [250], 'EHLO post-STARTTLS');
        }

        smtpWrite($socket, 'AUTH LOGIN');
        smtpExpect($socket, [334], 'AUTH LOGIN');
        smtpWrite($socket, base64_encode($smtpUser));
        smtpExpect($socket, [334], 'AUTH USER');
        smtpWrite($socket, base64_encode($smtpPass));
        smtpExpect($socket, [235], 'AUTH PASS');

        smtpWrite($socket, "MAIL FROM:<{$fromEmail}>");
        smtpExpect($socket, [250], 'MAIL FROM');
        smtpWrite($socket, "RCPT TO:<{$toEmail}>");
        smtpExpect($socket, [250, 251], 'RCPT TO');

        smtpWrite($socket, 'DATA');
        smtpExpect($socket, [354], 'DATA');

        $boundary = 'wmcv_' . bin2hex(random_bytes(12));
        $messageId = '<' . bin2hex(random_bytes(10)) . '@' . $ehloHost . '>';
        $headers = [
            'Date: ' . gmdate('D, d M Y H:i:s +0000'),
            'Message-ID: ' . $messageId,
            'From: ' . encodeMimeHeaderUtf8($fromDisplay) . " <{$fromEmail}>",
            "To: <{$toEmail}>",
            'Subject: ' . encodeMimeHeaderUtf8($subject),
            'MIME-Version: 1.0',
            "Content-Type: multipart/alternative; boundary=\"{$boundary}\"",
        ];

        $textEncoded = chunk_split(base64_encode($textBody));
        $htmlEncoded = chunk_split(base64_encode($htmlBody));

        $body = implode("\r\n", $headers) . "\r\n\r\n"
            . "--{$boundary}\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . $textEncoded . "\r\n"
            . "--{$boundary}\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . $htmlEncoded . "\r\n"
            . "--{$boundary}--\r\n";

        $safeBody = preg_replace('/(?m)^\./', '..', $body);
        $written = fwrite($socket, $safeBody . "\r\n.\r\n");
        if ($written === false) {
            throw new RuntimeException('Échec de transmission du contenu e-mail.');
        }
        smtpExpect($socket, [250], 'DATA END');

        smtpWrite($socket, 'QUIT');
        @fclose($socket);
    } catch (Throwable $e) {
        @fclose($socket);
        throw $e;
    }
}

function wrapWemantcheEmailLayout(string $title, string $preheader, string $bodyHtml): string
{
    $safeTitle = escapeMailHtml($title);
    $safePreheader = escapeMailHtml($preheader);
    $supportMail = escapeMailHtml(cfg('SMTP_USER', 'contact@wemantche.com'));

    return '<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>' . $safeTitle . '</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F8FC;font-family:\'Segoe UI\',Arial,sans-serif;color:#0B1F33;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">' . $safePreheader . '</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F8FC;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #DCE7F0;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#063B73 0%,#0057B8 100%);padding:24px 28px;color:#FFFFFF;">
              <div style="font-size:18px;font-weight:800;letter-spacing:-0.02em;">Wemantche CV Go</div>
              <div style="font-size:12px;opacity:0.88;margin-top:4px;">Studio CV A4 &amp; Assistants Carrière IA</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">' . $bodyHtml . '</td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background-color:#F4F8FC;border-top:1px solid #DCE7F0;font-size:11px;color:#5B7083;line-height:1.5;">
              Cet e-mail a été envoyé automatiquement par <strong>Wemantche CV Go</strong> (' . $supportMail . ').<br />
              Si vous n\'êtes pas à l\'origine de cette demande, ignorez simplement ce message.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>';
}

function sendOtpEmail(string $to, string $fullName, string $code, string $purpose): void
{
    $safeName = escapeMailHtml(trim($fullName) !== '' ? trim($fullName) : 'Candidat');
    $safeCode = escapeMailHtml($code);
    $isSignup = $purpose === 'signup';

    $subject = $isSignup
        ? "{$code} — Code de confirmation Wemantche CV Go"
        : "{$code} — Réinitialisation de mot de passe Wemantche CV Go";

    $heading = $isSignup ? 'Confirmez votre adresse e-mail' : 'Réinitialisez votre mot de passe';
    $intro = $isSignup
        ? "Bonjour {$safeName}, utilisez le code ci-dessous pour finaliser la création de votre compte Wemantche CV Go et recevoir vos 50 crédits de bienvenue :"
        : "Bonjour {$safeName}, utilisez le code ci-dessous pour choisir un nouveau mot de passe sur votre compte Wemantche CV Go :";

    $bodyHtml = '<h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0B1F33;">' . $heading . '</h1>'
        . '<p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#334155;">' . $intro . '</p>'
        . '<div style="margin:0 0 22px;padding:18px 20px;background-color:#EAF2F8;border:1px solid #DCE7F0;border-radius:14px;text-align:center;">'
        . '<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:#0057B8;margin-bottom:8px;">Code de vérification</div>'
        . '<div style="font-family:\'Courier New\',monospace;font-size:32px;font-weight:800;letter-spacing:0.24em;color:#063B73;">' . $safeCode . '</div>'
        . '</div>'
        . '<p style="margin:0;font-size:12px;line-height:1.6;color:#5B7083;">Ce code expire dans <strong>10 minutes</strong>. Ne le partagez avec personne.</p>';

    $html = wrapWemantcheEmailLayout($subject, "Votre code de vérification est {$code} (valable 10 minutes).", $bodyHtml);
    $text = "{$heading}\n\nVotre code de vérification Wemantche CV Go : {$code}\nCe code est valable 10 minutes.";

    sendSmtpMimeEmail($to, $subject, $text, $html);
}

function sendWelcomeEmail(string $to, string $fullName, int $welcomeCredits = 50): void
{
    if (!isSmtpConfigured()) {
        return;
    }
    $safeName = escapeMailHtml(trim($fullName) !== '' ? trim($fullName) : 'Candidat');
    $appUrl = cfg('APP_URL', 'https://cv.wemantche.com');
    $safeUrl = escapeMailHtml($appUrl);
    $subject = 'Bienvenue sur Wemantche CV Go — Compte confirmé';

    $bodyHtml = '<h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0B1F33;">Bienvenue, ' . $safeName . ' !</h1>'
        . '<p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">Votre adresse e-mail est confirmée et votre espace personnel <strong>Wemantche CV Go</strong> est prêt.</p>'
        . '<div style="margin:0 0 20px;padding:16px 18px;background-color:#EAF2F8;border:1px solid #DCE7F0;border-radius:14px;">'
        . '<div style="font-size:13px;font-weight:700;color:#063B73;">+' . $welcomeCredits . ' crédits IA offerts</div>'
        . '<div style="font-size:12px;color:#5B7083;margin-top:4px;line-height:1.5;">Utilisez vos crédits pour l\'import PDF/Word, l\'analyseur de score ATS, l\'amélioration d\'expériences et la préparation d\'entretien.</div>'
        . '</div>'
        . '<p style="margin:0 0 20px;font-size:13px;line-height:1.6;color:#334155;">Vous disposez également de <strong>20 modèles de CV A4 100 % gratuits</strong> avec 13 rubriques modulables et export PDF fidèle.</p>'
        . '<a href="' . $safeUrl . '" style="display:inline-block;padding:12px 22px;background-color:#0057B8;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;border-radius:10px;">Accéder à mon espace</a>';

    $html = wrapWemantcheEmailLayout($subject, "Votre compte est activé avec {$welcomeCredits} crédits IA offerts.", $bodyHtml);
    $text = "Bienvenue {$fullName} !\n\nVotre compte Wemantche CV Go est confirmé avec +{$welcomeCredits} crédits IA offerts.\nAccéder à l'application : {$appUrl}";

    sendSmtpMimeEmail($to, $subject, $text, $html);
}

function sendPasswordResetSuccessEmail(string $to, string $fullName): void
{
    if (!isSmtpConfigured()) {
        return;
    }
    $safeName = escapeMailHtml(trim($fullName) !== '' ? trim($fullName) : 'Candidat');
    $supportMail = escapeMailHtml(cfg('SMTP_USER', 'contact@wemantche.com'));
    $subject = 'Mot de passe mis à jour — Wemantche CV Go';

    $bodyHtml = '<h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0B1F33;">Mot de passe mis à jour</h1>'
        . '<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">Bonjour ' . $safeName . ', votre mot de passe sur <strong>Wemantche CV Go</strong> a bien été réinitialisé.</p>'
        . '<p style="margin:0;font-size:12px;line-height:1.6;color:#5B7083;">Si vous n\'êtes pas à l\'origine de ce changement, contactez-nous immédiatement à ' . $supportMail . '.</p>';

    $html = wrapWemantcheEmailLayout($subject, 'Le mot de passe de votre compte Wemantche CV Go vient d’être modifié.', $bodyHtml);
    $text = "Bonjour {$fullName}, votre mot de passe Wemantche CV Go a bien été réinitialisé.";

    sendSmtpMimeEmail($to, $subject, $text, $html);
}

function sendCreditPurchaseEmail(string $to, string $fullName, int $creditsAdded, string $label, int $balanceAfter): void
{
    if (!isSmtpConfigured()) {
        return;
    }
    $safeName = escapeMailHtml(trim($fullName) !== '' ? trim($fullName) : 'Candidat');
    $safeLabel = escapeMailHtml($label);
    $subject = "Confirmation de recharge (+{$creditsAdded} crédits) — Wemantche CV Go";

    $bodyHtml = '<h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0B1F33;">Recharge de crédits confirmée</h1>'
        . '<p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">Bonjour ' . $safeName . ', votre opération <strong>' . $safeLabel . '</strong> a bien été enregistrée.</p>'
        . '<div style="padding:14px 18px;background-color:#EAF2F8;border:1px solid #DCE7F0;border-radius:12px;font-size:13px;color:#0B1F33;">'
        . '<div>Crédits ajoutés : <strong>+' . $creditsAdded . ' crédits</strong></div>'
        . '<div style="margin-top:4px;">Nouveau solde : <strong>' . $balanceAfter . ' crédits</strong></div>'
        . '</div>';

    $html = wrapWemantcheEmailLayout($subject, "Votre solde Wemantche CV Go est désormais de {$balanceAfter} crédits.", $bodyHtml);
    $text = "Bonjour {$fullName}, votre recharge ({$label}) de +{$creditsAdded} crédits est confirmée. Nouveau solde : {$balanceAfter} crédits.";

    sendSmtpMimeEmail($to, $subject, $text, $html);
}

function sendOnlineCvContactNotificationEmailPhp(
    string $to,
    string $ownerName,
    string $portfolioTitle,
    string $senderName,
    string $senderEmail,
    ?string $company,
    ?string $subjectLine,
    string $message
): void {
    if (!isSmtpConfigured()) {
        return;
    }
    $safeOwner = escapeMailHtml(trim($ownerName) !== '' ? trim($ownerName) : 'Candidat');
    $safeTitle = escapeMailHtml($portfolioTitle);
    $safeSender = escapeMailHtml($senderName);
    $safeSenderEmail = escapeMailHtml($senderEmail);
    $safeCompany = $company !== null && $company !== '' ? escapeMailHtml($company) : '';
    $safeSubjectLine = $subjectLine !== null && $subjectLine !== '' ? escapeMailHtml($subjectLine) : '';
    $safeMessage = nl2br(escapeMailHtml($message), false);
    $subject = "Nouveau message sur votre CV en ligne « {$portfolioTitle} »";

    $bodyHtml = '<h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0B1F33;">Nouveau message recruteur</h1>'
        . '<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">Bonjour ' . $safeOwner . ', vous avez reçu un nouveau message depuis votre CV en ligne <strong>' . $safeTitle . '</strong>.</p>'
        . '<div style="padding:14px 18px;background-color:#F4F8FC;border:1px solid #DCE7F0;border-radius:12px;font-size:13px;color:#0B1F33;">'
        . '<div><strong>De :</strong> ' . $safeSender . ' (' . $safeSenderEmail . ')</div>'
        . ($safeCompany !== '' ? '<div style="margin-top:4px;"><strong>Entreprise :</strong> ' . $safeCompany . '</div>' : '')
        . ($safeSubjectLine !== '' ? '<div style="margin-top:4px;"><strong>Objet :</strong> ' . $safeSubjectLine . '</div>' : '')
        . '<div style="margin-top:10px;padding-top:10px;border-top:1px solid #DCE7F0;line-height:1.6;color:#1E293B;">' . $safeMessage . '</div>'
        . '</div>';

    $html = wrapWemantcheEmailLayout($subject, "{$senderName} vous a écrit depuis votre CV en ligne.", $bodyHtml);
    $text = "Nouveau message de {$senderName} ({$senderEmail})" . ($company ? " - {$company}" : '') . " :\n\n{$message}";

    sendSmtpMimeEmail($to, $subject, $text, $html);
}

