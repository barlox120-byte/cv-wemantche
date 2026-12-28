<?php
declare(strict_types=1);

/**
 * Copiez ce fichier vers "config.php" dans le dossier /api/ sur votre hébergement LWS
 * et renseignez vos identifiants réels. Ne jamais commiter "config.php" dans Git.
 */
return [
    // Clé secrète longue (minimum 32 caractères aléatoires) pour signer les sessions et codes OTP
    'SESSION_SECRET' => '',

    // Base de données PostgreSQL LWS
    'PGHOST' => 'localhost',
    'PGPORT' => '5432',
    'PGDATABASE' => 'c2723721c_cv',
    'PGUSER' => 'c2723721c_enoch',
    'PGPASSWORD' => '',
    'PGSSL' => 'false',

    // Serveur SMTP LWS
    'SMTP_HOST' => 'mail.wemantche.com',
    'SMTP_PORT' => '465',
    'SMTP_SECURE' => 'true',
    'SMTP_USER' => 'contact@wemantche.com',
    'SMTP_PASSWORD' => '',
    'SMTP_FROM' => 'Wemantche CV Go <contact@wemantche.com>',

    // FedaPay (paiement Mobile Money & Carte — ne jamais commiter de vraie clé)
    'FEDAPAY_SECRET_KEY' => '',
    'FEDAPAY_ENV' => 'live',
    'FEDAPAY_WEBHOOK_SECRET' => '',

    // URL publique de l'application
    'APP_URL' => 'https://cv.wemantche.com',
    'CORS_ORIGIN' => 'https://cv.wemantche.com',
];
