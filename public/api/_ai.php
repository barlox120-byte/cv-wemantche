<?php
declare(strict_types=1);

const GROQ_API_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_MODEL = 'qwen/qwen3.8-27b';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const FREE_GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-helium', 'gemini-4-hydrogen'];
const MAX_CV_UPLOAD_BYTES = 10 * 1024 * 1024;

class AiConfigException extends RuntimeException
{
    public int $statusCode;

    public function __construct(string $message, int $statusCode = 503)
    {
        parent::__construct($message);
        $this->statusCode = $statusCode;
    }
}

function enforceAiRateLimitPhp(string $userId, string $bucket, int $maxRequests, int $windowSeconds = 60): void
{
    $safeActor = preg_replace('/[^a-zA-Z0-9_-]/', '_', $userId !== '' ? $userId : (string) ($_SERVER['REMOTE_ADDR'] ?? 'anon'));
    $safeBucket = preg_replace('/[^a-zA-Z0-9_-]/', '_', $bucket);
    $dir = rtrim(sys_get_temp_dir(), '/\\') . '/wmcv_ai_rl';
    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }
    $file = $dir . '/' . $safeBucket . '_' . hash('sha256', (string) $safeActor) . '.json';
    $fp = @fopen($file, 'c+b');
    if ($fp === false) {
        return;
    }
    if (!@flock($fp, LOCK_EX)) {
        @fclose($fp);
        return;
    }
    $now = time();
    $cutoff = $now - $windowSeconds;
    $raw = stream_get_contents($fp);
    $timestamps = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
    if (!is_array($timestamps)) {
        $timestamps = [];
    }
    $recent = [];
    foreach ($timestamps as $ts) {
        if (is_int($ts) && $ts > $cutoff) {
            $recent[] = $ts;
        }
    }
    if (count($recent) >= $maxRequests) {
        $retryAfter = max(1, ($recent[0] + $windowSeconds) - $now);
        @flock($fp, LOCK_UN);
        @fclose($fp);
        header('Retry-After: ' . $retryAfter);
        sendJson(429, ['error' => 'Trop de requêtes IA envoyées en peu de temps. Réessayez dans quelques instants.']);
    }
    $recent[] = $now;
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, (string) json_encode($recent));
    @flock($fp, LOCK_UN);
    @fclose($fp);
}

function hasValidUploadSignaturePhp(string $filePath, string $kind): bool
{
    $fp = @fopen($filePath, 'rb');
    if ($fp === false) {
        return false;
    }
    $header = fread($fp, 512);
    fclose($fp);
    if (!is_string($header) || $header === '') {
        return false;
    }
    if ($kind === 'pdf') {
        return str_starts_with($header, '%PDF-');
    }
    if ($kind === 'docx') {
        return str_starts_with($header, "PK\x03\x04")
            || str_starts_with($header, "PK\x05\x06")
            || str_starts_with($header, "PK\x07\x08");
    }
    return !str_contains($header, "\x00");
}

function getGroqApiKeyFromRequest(): string
{
    $headerKey = '';
    if (isset($_SERVER['HTTP_X_GROQ_API_KEY']) && is_string($_SERVER['HTTP_X_GROQ_API_KEY'])) {
        $headerKey = trim($_SERVER['HTTP_X_GROQ_API_KEY']);
    }
    if ($headerKey === '' && function_exists('getallheaders')) {
        foreach (getallheaders() as $name => $val) {
            if (strtolower((string) $name) === 'x-groq-api-key') {
                $headerKey = trim((string) $val);
                break;
            }
        }
    }
    if (strlen($headerKey) >= 16) {
        return $headerKey;
    }

    $serverKey = cfg('GROQ_API_KEY');
    if ($serverKey !== '') {
        return $serverKey;
    }
    return cfg('GROQ_API');
}

function getGroqModelName(): string
{
    return cfg('GROQ_MODEL', DEFAULT_GROQ_MODEL);
}

function getDefaultGeminiModelName(): string
{
    $configured = trim(cfg('GEMINI_MODEL', DEFAULT_GEMINI_MODEL));
    return in_array($configured, FREE_GEMINI_MODELS, true) ? $configured : DEFAULT_GEMINI_MODEL;
}

function getRequestHeaderCaseInsensitive(string $target): string
{
    $serverKey = 'HTTP_' . strtoupper(str_replace('-', '_', $target));
    if (isset($_SERVER[$serverKey]) && is_string($_SERVER[$serverKey])) {
        return trim($_SERVER[$serverKey]);
    }
    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $name => $val) {
            if (strtolower((string) $name) === strtolower($target)) {
                return trim((string) $val);
            }
        }
    }
    return '';
}

function getRequestedAiModelPreference(): string
{
    $raw = getRequestHeaderCaseInsensitive('x-ai-model');
    if ($raw === 'groq' || in_array($raw, FREE_GEMINI_MODELS, true)) {
        return $raw;
    }
    return '';
}

function getUserGeminiKeysFromRequest(): array
{
    $raw = getRequestHeaderCaseInsensitive('x-gemini-api-keys');
    if ($raw === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    $candidates = is_array($decoded) ? $decoded : explode(',', $raw);
    $out = [];
    foreach ($candidates as $item) {
        if (!is_string($item)) {
            continue;
        }
        $key = trim($item);
        if (strlen($key) >= 16 && !in_array($key, $out, true)) {
            $out[] = $key;
            if (count($out) >= 3) {
                break;
            }
        }
    }
    return $out;
}

function getServerGeminiKeys(): array
{
    $out = [];
    foreach (['GEMINI_API_KEY', 'GEMINI_API_KEY_2', 'GEMINI_API_KEY_3'] as $envName) {
        $key = trim(cfg($envName));
        if (strlen($key) >= 16 && !in_array($key, $out, true)) {
            $out[] = $key;
            if (count($out) >= 3) {
                break;
            }
        }
    }
    return $out;
}

function getGeminiKeysForRequest(): array
{
    $userKeys = getUserGeminiKeysFromRequest();
    return count($userKeys) > 0 ? $userKeys : getServerGeminiKeys();
}

function parseJsonFromModelText(string $raw): array
{
    $cleaned = (string) preg_replace('#<think>[\s\S]*?</think>#i', '', $raw);
    $cleaned = trim($cleaned);
    $cleaned = (string) preg_replace('/^```(?:json)?\s*/i', '', $cleaned);
    $cleaned = (string) preg_replace('/\s*```$/', '', $cleaned);
    $cleaned = trim($cleaned);

    $decoded = json_decode($cleaned !== '' ? $cleaned : '{}', true);
    if (is_array($decoded)) {
        return $decoded;
    }

    $start = strpos($cleaned, '{');
    $end = strrpos($cleaned, '}');
    if ($start !== false && $end !== false && $end > $start) {
        $slice = substr($cleaned, $start, $end - $start + 1);
        $decoded = json_decode($slice, true);
        if (is_array($decoded)) {
            return $decoded;
        }
    }

    throw new RuntimeException('La réponse JSON renvoyée par le modèle IA est invalide.');
}

function httpPostJson(string $url, array $headers, array $body, int $timeoutSeconds = 60): array
{
    if (!function_exists('curl_init')) {
        throw new AiConfigException('Extension PHP cURL indisponible sur le serveur.', 503);
    }

    $ch = curl_init($url);
    if ($ch === false) {
        throw new AiConfigException('Impossible d’initialiser la requête HTTP vers l’API IA.', 502);
    }

    $encoded = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($encoded === false) {
        curl_close($ch);
        throw new RuntimeException('Impossible d’encoder la requête JSON.');
    }

    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_POSTFIELDS => $encoded,
        CURLOPT_CONNECTTIMEOUT => 15,
        CURLOPT_TIMEOUT => $timeoutSeconds,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ]);

    $rawResponse = curl_exec($ch);
    $curlErr = curl_error($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($rawResponse === false) {
        throw new AiConfigException('Connexion au service IA impossible : ' . ($curlErr !== '' ? $curlErr : 'erreur réseau'), 502);
    }

    $parsed = json_decode((string) $rawResponse, true);
    return [
        'status' => $status,
        'body' => is_array($parsed) ? $parsed : [],
    ];
}

function callGeminiFreeJson(string $systemInstruction, string $prompt, ?string $preferredModel = null): array
{
    $keys = getGeminiKeysForRequest();
    if (count($keys) === 0) {
        throw new AiConfigException(
            'Aucune clé API Gemini renseignée. Ajoutez jusqu’à 3 clés Gemini (aistudio.google.com/app/apikey) dans le Studio AI ou dans Paramètres.',
            503
        );
    }

    $model = ($preferredModel !== null && in_array($preferredModel, FREE_GEMINI_MODELS, true))
        ? $preferredModel
        : getDefaultGeminiModelName();
    $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent';

    // Rotate starting key across requests
    $startIdx = count($keys) > 1 ? random_int(0, count($keys) - 1) : 0;
    $lastStatus = 502;
    $lastMsg = 'Erreur Gemini API.';

    for ($offset = 0; $offset < count($keys); $offset++) {
        $geminiKey = $keys[($startIdx + $offset) % count($keys)];
        $res = httpPostJson(
            $url,
            [
                'Content-Type: application/json',
                'x-goog-api-key: ' . $geminiKey,
            ],
            [
                'systemInstruction' => [
                    'parts' => [
                        [
                            'text' => $systemInstruction . "\n\nIMPORTANT : Réponds uniquement avec un objet JSON valide, sans texte avant ou après, sans bloc markdown.",
                        ],
                    ],
                ],
                'contents' => [
                    [
                        'parts' => [
                            ['text' => $prompt],
                        ],
                    ],
                ],
                'generationConfig' => [
                    'responseMimeType' => 'application/json',
                ],
            ],
            65
        );

        $status = $res['status'];
        $payload = $res['body'];

        if ($status >= 200 && $status < 300) {
            $textParts = [];
            $parts = $payload['candidates'][0]['content']['parts'] ?? [];
            if (is_array($parts)) {
                foreach ($parts as $part) {
                    if (is_array($part) && isset($part['text']) && is_string($part['text'])) {
                        $textParts[] = $part['text'];
                    }
                }
            }
            $content = trim(implode("\n", $textParts));
            if ($content === '') {
                throw new RuntimeException("Le modèle Gemini ({$model}) n’a renvoyé aucun contenu JSON exploitable.");
            }
            return parseJsonFromModelText($content);
        }

        $lastStatus = ($status >= 400 && $status < 600) ? $status : 502;
        if ($status === 400 || $status === 403) {
            $lastMsg = 'Clé Gemini invalide ou non autorisée. Vérifiez vos clés Gemini dans le Studio AI ou dans Paramètres.';
        } elseif ($status === 429) {
            $lastMsg = 'Quota gratuit Gemini atteint sur toutes les clés configurées (HTTP 429). Ajoutez jusqu’à 3 clés Gemini ou réessayez plus tard.';
        } else {
            $lastMsg = is_string($payload['error']['message'] ?? null)
                ? $payload['error']['message']
                : "Erreur Gemini API (HTTP {$status}) sur le modèle {$model}.";
        }

        $retryable = ($status === 400 || $status === 403 || $status === 429 || $status >= 500);
        if (!$retryable || $offset === count($keys) - 1) {
            break;
        }
    }

    throw new AiConfigException($lastMsg, $lastStatus);
}

function handleAiModels(): void
{
    requireSession();
    $geminiKeys = getGeminiKeysForRequest();
    sendJson(200, [
        'geminiConfigured' => count($geminiKeys) > 0,
        'geminiKeyCount' => count($geminiKeys),
        'groqConfigured' => getGroqApiKeyFromRequest() !== '',
        'defaultGeminiModel' => getDefaultGeminiModelName(),
        'freeGeminiModels' => [
            ['id' => 'gemini-3.5-flash-lite', 'label' => 'Gemini 3.5 Flash Lite (gratuit)', 'recommended' => true],
            ['id' => 'gemini-helium', 'label' => 'Gemini Helium (gratuit)'],
            ['id' => 'gemini-4-hydrogen', 'label' => 'Gemini 4 Hydrogen (raisonnement / OCR)'],
        ],
        'groqModel' => getGroqModelName(),
    ]);
}

function callGroqJson(string $systemInstruction, string $prompt, float $temperature = 0.3, int $maxTokens = 4096): array
{
    $preference = getRequestedAiModelPreference();
    $userGeminiKeys = getUserGeminiKeysFromRequest();
    $hasGemini = count($userGeminiKeys) > 0 || count(getServerGeminiKeys()) > 0;
    $userGroqHeader = strlen(getRequestHeaderCaseInsensitive('x-groq-api-key')) >= 16;
    $apiKey = getGroqApiKeyFromRequest();

    if ($preference !== '' && in_array($preference, FREE_GEMINI_MODELS, true)) {
        return callGeminiFreeJson($systemInstruction, $prompt, $preference);
    }

    if ($preference !== 'groq') {
        if (count($userGeminiKeys) > 0 || (!$userGroqHeader && $hasGemini)) {
            return callGeminiFreeJson($systemInstruction, $prompt, getDefaultGeminiModelName());
        }
    }

    if ($apiKey === '') {
        throw new AiConfigException(
            $preference === 'groq'
                ? 'Aucune clé API Groq renseignée. Ajoutez une clé Groq ou sélectionnez Gemini 3.5 Flash Lite (gratuit).'
                : 'Aucune clé API IA configurée. Ajoutez jusqu’à 3 clés Gemini gratuites (aistudio.google.com/app/apikey) ou une clé Groq dans le Studio AI ou Paramètres.',
            503
        );
    }

    $model = getGroqModelName();
    $res = httpPostJson(
        GROQ_API_ENDPOINT,
        [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $apiKey,
        ],
        [
            'model' => $model,
            'messages' => [
                [
                    'role' => 'system',
                    'content' => $systemInstruction . "\n\nIMPORTANT : Réponds uniquement avec un objet JSON valide, sans texte avant ou après, sans bloc markdown.",
                ],
                [
                    'role' => 'user',
                    'content' => $prompt,
                ],
            ],
            'response_format' => ['type' => 'json_object'],
            'reasoning_effort' => 'low',
            'reasoning_format' => 'parsed',
            'stream' => false,
            'temperature' => $temperature,
            'max_tokens' => $maxTokens,
        ],
        65
    );

    $status = $res['status'];
    $payload = $res['body'];

    if ($status < 200 || $status >= 300) {
        $msg = is_string($payload['error']['message'] ?? null)
            ? $payload['error']['message']
            : "Erreur Groq API (HTTP {$status}) sur le modèle {$model}.";
        $httpCode = ($status >= 400 && $status < 600) ? $status : 502;
        throw new AiConfigException($msg, $httpCode);
    }

    $content = $payload['choices'][0]['message']['content'] ?? '';
    if (!is_string($content) || trim($content) === '') {
        throw new RuntimeException('Le modèle Groq Qwen 3.8 27B n’a renvoyé aucun contenu JSON exploitable.');
    }

    return parseJsonFromModelText($content);
}

function safeStr(mixed $val): string
{
    return is_string($val) ? trim($val) : '';
}

function cleanStringArray(mixed $arr): array
{
    if (!is_array($arr)) {
        return [];
    }
    $out = [];
    foreach ($arr as $item) {
        $s = safeStr($item);
        if ($s !== '') {
            $out[] = $s;
        }
    }
    return $out;
}

function sanitizeExpList(mixed $arr): array
{
    if (!is_array($arr)) {
        return [];
    }
    $out = [];
    foreach ($arr as $item) {
        if (!is_array($item)) {
            continue;
        }
        $entry = [
            'role' => safeStr($item['role'] ?? ''),
            'company' => safeStr($item['company'] ?? ''),
            'location' => safeStr($item['location'] ?? ''),
            'period' => safeStr($item['period'] ?? ''),
            'description' => safeStr($item['description'] ?? ''),
        ];
        if ($entry['role'] !== '' || $entry['company'] !== '' || $entry['description'] !== '') {
            $out[] = $entry;
        }
    }
    return $out;
}

function sanitizeStructuredCvPayload(array $parsed, string $fallbackTitle = 'CV importé'): array
{
    $personalRaw = is_array($parsed['personal'] ?? null) ? $parsed['personal'] : [];
    $fullName = safeStr($personalRaw['fullName'] ?? '');
    $docTitle = safeStr($parsed['docTitle'] ?? '');
    if ($docTitle === '') {
        $docTitle = $fullName !== '' ? "CV — {$fullName}" : $fallbackTitle;
    }

    $education = [];
    if (is_array($parsed['education'] ?? null)) {
        foreach ($parsed['education'] as $item) {
            if (!is_array($item)) {
                continue;
            }
            $entry = [
                'degree' => safeStr($item['degree'] ?? ''),
                'school' => safeStr($item['school'] ?? ''),
                'year' => safeStr($item['year'] ?? ''),
                'details' => safeStr($item['details'] ?? ''),
            ];
            if ($entry['degree'] !== '' || $entry['school'] !== '') {
                $education[] = $entry;
            }
        }
    }

    $skills = [];
    if (is_array($parsed['skills'] ?? null)) {
        foreach ($parsed['skills'] as $item) {
            if (!is_array($item)) {
                continue;
            }
            $name = safeStr($item['name'] ?? '');
            if ($name === '') {
                continue;
            }
            $rawLevel = $item['level'] ?? 4;
            $level = is_numeric($rawLevel) ? (int) round((float) $rawLevel) : 4;
            $level = min(5, max(1, $level));
            $skills[] = ['name' => $name, 'level' => $level];
        }
    }

    $languages = [];
    if (is_array($parsed['languages'] ?? null)) {
        foreach ($parsed['languages'] as $item) {
            if (!is_array($item)) {
                continue;
            }
            $name = safeStr($item['name'] ?? '');
            if ($name === '') {
                continue;
            }
            $languages[] = [
                'name' => $name,
                'level' => safeStr($item['level'] ?? ''),
            ];
        }
    }

    $certifications = [];
    if (is_array($parsed['certifications'] ?? null)) {
        foreach ($parsed['certifications'] as $item) {
            if (!is_array($item)) {
                continue;
            }
            $entry = [
                'title' => safeStr($item['title'] ?? ''),
                'issuer' => safeStr($item['issuer'] ?? ''),
                'year' => safeStr($item['year'] ?? ''),
            ];
            if ($entry['title'] !== '' || $entry['issuer'] !== '') {
                $certifications[] = $entry;
            }
        }
    }

    $projects = [];
    if (is_array($parsed['projects'] ?? null)) {
        foreach ($parsed['projects'] as $item) {
            if (!is_array($item)) {
                continue;
            }
            $entry = [
                'title' => safeStr($item['title'] ?? ''),
                'role' => safeStr($item['role'] ?? ''),
                'period' => safeStr($item['period'] ?? ''),
                'description' => safeStr($item['description'] ?? ''),
            ];
            if ($entry['title'] !== '' || $entry['description'] !== '') {
                $projects[] = $entry;
            }
        }
    }

    $structuredCv = [
        'docTitle' => $docTitle,
        'personal' => [
            'fullName' => $fullName,
            'title' => safeStr($personalRaw['title'] ?? ''),
            'email' => safeStr($personalRaw['email'] ?? ''),
            'phone' => safeStr($personalRaw['phone'] ?? ''),
            'location' => safeStr($personalRaw['location'] ?? ''),
            'linkedin' => safeStr($personalRaw['linkedin'] ?? ''),
            'website' => safeStr($personalRaw['website'] ?? ''),
            'summary' => safeStr($personalRaw['summary'] ?? ''),
        ],
        'experiences' => sanitizeExpList($parsed['experiences'] ?? []),
        'education' => $education,
        'skills' => $skills,
        'languages' => $languages,
        'certifications' => $certifications,
        'projects' => $projects,
        'internships' => sanitizeExpList($parsed['internships'] ?? []),
        'volunteering' => sanitizeExpList($parsed['volunteering'] ?? []),
        'publications' => cleanStringArray($parsed['publications'] ?? []),
        'achievements' => cleanStringArray($parsed['achievements'] ?? []),
        'interests' => cleanStringArray($parsed['interests'] ?? []),
        'references' => safeStr($parsed['references'] ?? ''),
    ];

    $filledSections = [];
    if ($structuredCv['personal']['fullName'] !== '' || $structuredCv['personal']['summary'] !== '') {
        $filledSections[] = 'profile';
    }
    foreach (['experiences', 'education', 'skills', 'languages', 'certifications', 'projects', 'internships', 'volunteering', 'publications', 'achievements', 'interests'] as $key) {
        if (count($structuredCv[$key]) > 0) {
            $filledSections[] = $key;
        }
    }
    if ($structuredCv['references'] !== '') {
        $filledSections[] = 'references';
    }

    return [
        'structuredCv' => $structuredCv,
        'filledSections' => $filledSections,
    ];
}

function extractXmlWordText(string $xmlContent): string
{
    $dom = new DOMDocument();
    $prevErrors = libxml_use_internal_errors(true);
    $loaded = $dom->loadXML($xmlContent, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
    libxml_clear_errors();
    libxml_use_internal_errors($prevErrors);

    if (!$loaded) {
        return '';
    }

    $xpath = new DOMXPath($dom);
    $xpath->registerNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main');

    $paragraphs = $xpath->query('//w:p');
    if ($paragraphs === false) {
        return '';
    }

    $lines = [];
    foreach ($paragraphs as $p) {
        $nodes = $xpath->query('.//w:t | .//w:tab | .//w:br', $p);
        if ($nodes === false) {
            continue;
        }
        $line = '';
        foreach ($nodes as $node) {
            $local = $node->localName;
            if ($local === 't') {
                $line .= $node->textContent;
            } elseif ($local === 'tab') {
                $line .= "\t";
            } elseif ($local === 'br') {
                $line .= "\n";
            }
        }
        $trimmed = trim($line);
        if ($trimmed !== '') {
            $lines[] = $trimmed;
        }
    }

    return implode("\n", $lines);
}

function extractTextFromDocxFile(string $filePath): string
{
    if (!class_exists('ZipArchive')) {
        throw new AiConfigException(
            'La lecture des fichiers Word (.docx) nécessite l’extension PHP ZipArchive sur le serveur. Essayez un fichier .txt ou décrivez votre parcours dans le Studio AI.',
            503
        );
    }

    $zip = new ZipArchive();
    $opened = $zip->open($filePath);
    if ($opened !== true) {
        throw new RuntimeException('Impossible d’ouvrir ce fichier Word (.docx). Vérifiez qu’il n’est pas corrompu ou protégé par mot de passe.');
    }

    $headers = [];
    $footers = [];
    for ($i = 0; $i < $zip->numFiles; $i++) {
        $name = (string) $zip->getNameIndex($i);
        if (preg_match('#^word/header\d*\.xml$#i', $name)) {
            $headers[] = $name;
        } elseif (preg_match('#^word/footer\d*\.xml$#i', $name)) {
            $footers[] = $name;
        }
    }
    sort($headers);
    sort($footers);

    $parts = [];
    foreach ($headers as $entry) {
        $xml = $zip->getFromName($entry);
        if (is_string($xml) && $xml !== '') {
            $text = extractXmlWordText($xml);
            if ($text !== '') {
                $parts[] = $text;
            }
        }
    }

    $bodyXml = $zip->getFromName('word/document.xml');
    if (is_string($bodyXml) && $bodyXml !== '') {
        $bodyText = extractXmlWordText($bodyXml);
        if ($bodyText !== '') {
            $parts[] = $bodyText;
        }
    }

    foreach ($footers as $entry) {
        $xml = $zip->getFromName($entry);
        if (is_string($xml) && $xml !== '') {
            $text = extractXmlWordText($xml);
            if ($text !== '') {
                $parts[] = $text;
            }
        }
    }

    $zip->close();
    return trim(implode("\n\n", $parts));
}

function extractTextFromPdfWithGemini(string $filePath): string
{
    $geminiKey = cfg('GEMINI_API_KEY');
    if ($geminiKey === '') {
        throw new AiConfigException(
            'La lecture directe de PDF nécessite GEMINI_API_KEY (Groq Qwen 3.8 27B traite uniquement le texte). Importez votre CV au format Word (.docx) ou texte (.txt), ou décrivez votre parcours dans le Studio AI.',
            503
        );
    }

    $rawPdf = file_get_contents($filePath);
    if ($rawPdf === false || $rawPdf === '') {
        throw new RuntimeException('Impossible de lire le fichier PDF envoyé.');
    }

    $model = cfg('GEMINI_PDF_MODEL', 'gemini-4-hydrogen');
    $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent';

    $res = httpPostJson(
        $url,
        [
            'Content-Type: application/json',
            'x-goog-api-key: ' . $geminiKey,
        ],
        [
            'systemInstruction' => [
                'parts' => [
                    [
                        'text' => "Tu es l'Agent Extracteur de texte de Wemantche. Transcris mot pour mot uniquement le texte visible dans le PDF, sans résumer, sans reformuler, sans corriger et sans rien ajouter d'autre.",
                    ],
                ],
            ],
            'contents' => [
                [
                    'parts' => [
                        [
                            'inlineData' => [
                                'mimeType' => 'application/pdf',
                                'data' => base64_encode($rawPdf),
                            ],
                        ],
                        [
                            'text' => 'Extrais intégralement et mot pour mot tout le texte lisible contenu dans ce document PDF dans son ordre de lecture naturel.',
                        ],
                    ],
                ],
            ],
        ],
        65
    );

    if ($res['status'] < 200 || $res['status'] >= 300) {
        $msg = is_string($res['body']['error']['message'] ?? null)
            ? $res['body']['error']['message']
            : "Erreur lors de l'extraction PDF (HTTP {$res['status']}).";
        throw new AiConfigException($msg, ($res['status'] >= 400 && $res['status'] < 600) ? $res['status'] : 502);
    }

    $textParts = [];
    $parts = $res['body']['candidates'][0]['content']['parts'] ?? [];
    if (is_array($parts)) {
        foreach ($parts as $part) {
            if (is_string($part['text'] ?? null)) {
                $textParts[] = $part['text'];
            }
        }
    }

    return trim(implode("\n", $textParts));
}

function handleAiCvImportExtract(): never
{
    $session = requireSession();
    enforceAiRateLimitPhp((string) ($session['uid'] ?? ''), 'ai-std', 30, 60);
    try {
        if (!isset($_FILES['file']) || !is_array($_FILES['file'])) {
            sendJson(400, ['error' => 'Aucun fichier reçu.']);
        }

        $file = $_FILES['file'];
        $errCode = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($errCode === UPLOAD_ERR_INI_SIZE || $errCode === UPLOAD_ERR_FORM_SIZE) {
            sendJson(413, ['error' => 'Le fichier dépasse la taille maximale autorisée par le serveur (10 Mo).']);
        }
        if ($errCode === UPLOAD_ERR_NO_FILE) {
            sendJson(400, ['error' => 'Aucun fichier reçu.']);
        }
        if ($errCode !== UPLOAD_ERR_OK) {
            sendJson(400, ['error' => 'Erreur lors de la réception du fichier.']);
        }

        $tmpPath = (string) ($file['tmp_name'] ?? '');
        $size = (int) ($file['size'] ?? 0);
        if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
            sendJson(400, ['error' => 'Fichier téléversé invalide.']);
        }
        if ($size > MAX_CV_UPLOAD_BYTES) {
            sendJson(413, ['error' => 'Le fichier dépasse la taille maximale autorisée de 10 Mo.']);
        }

        $originalName = trim((string) ($file['name'] ?? 'cv-importe'));
        if ($originalName === '') {
            $originalName = 'cv-importe';
        }
        $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
        $mime = strtolower(trim((string) ($file['type'] ?? '')));

        if ($ext === 'doc') {
            sendJson(422, [
                'error' => 'Le format Word ancien (.doc) n’est pas pris en charge directement. Enregistrez votre document en .docx ou .pdf puis réessayez.',
            ]);
        }

        $isPdf = $ext === 'pdf' || $mime === 'application/pdf';
        $isDocx = $ext === 'docx' || $mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        $isTxt = $ext === 'txt' || $mime === 'text/plain';

        if (!$isPdf && !$isDocx && !$isTxt) {
            sendJson(415, [
                'error' => 'Format non pris en charge. Importez un fichier PDF (.pdf), Word (.docx) ou texte (.txt).',
            ]);
        }

        $extractedText = '';
        $sourceFormat = 'Document';

        if ($isTxt) {
            if (!hasValidUploadSignaturePhp($tmpPath, 'txt')) {
                sendJson(415, ['error' => 'Fichier texte invalide ou contenu binaire non autorisé.']);
            }
            $sourceFormat = 'Texte (.txt)';
            $raw = file_get_contents($tmpPath);
            $extractedText = is_string($raw) ? trim((string) preg_replace('/^\xEF\xBB\xBF/', '', $raw)) : '';
        } elseif ($isDocx) {
            if (!hasValidUploadSignaturePhp($tmpPath, 'docx')) {
                sendJson(415, ['error' => 'Le fichier envoyé n’est pas un document Word (.docx) valide.']);
            }
            $sourceFormat = 'Word (.docx)';
            $extractedText = extractTextFromDocxFile($tmpPath);
        } else {
            if (!hasValidUploadSignaturePhp($tmpPath, 'pdf')) {
                sendJson(415, ['error' => 'Le fichier envoyé n’est pas un document PDF valide.']);
            }
            $sourceFormat = 'PDF';
            $extractedText = extractTextFromPdfWithGemini($tmpPath);
        }

        $charCount = mb_strlen($extractedText, 'UTF-8');
        if ($extractedText === '' || $charCount < 15) {
            sendJson(422, [
                'error' => "Aucun texte lisible n'a pu être extrait de ce document. Vérifiez que le fichier n'est pas vide ou protégé par mot de passe.",
            ]);
        }

        $rawLines = preg_split('/\r?\n/', $extractedText) ?: [];
        $lineCount = 0;
        foreach ($rawLines as $line) {
            if (trim($line) !== '') {
                $lineCount++;
            }
        }

        sendJson(200, [
            'extractedText' => $extractedText,
            'fileName' => $originalName,
            'sourceFormat' => $sourceFormat,
            'charCount' => $charCount,
            'lineCount' => $lineCount,
        ]);
    } catch (AiConfigException $e) {
        sendJson($e->statusCode, ['error' => $e->getMessage()]);
    } catch (Throwable $e) {
        error_log('CV extract agent error: ' . $e->getMessage());
        sendJson(500, ['error' => "Erreur interne de l'Agent Extracteur lors de la lecture du document."]);
    }
}

function handleAiCvImportFill(): never
{
    $session = requireSession();
    enforceAiRateLimitPhp((string) ($session['uid'] ?? ''), 'ai-std', 30, 60);
    try {
        $body = readJsonBody();
        $rawText = safeStr($body['extractedText'] ?? '');
        $fileName = safeStr($body['fileName'] ?? '');

        if ($rawText === '' || mb_strlen($rawText, 'UTF-8') < 15) {
            sendJson(400, ['error' => 'Texte extrait requis pour alimenter l’Agent Remplisseur JSON.']);
        }

        $boundedText = mb_substr($rawText, 0, 80000, 'UTF-8');
        $docLabel = $fileName !== '' ? $fileName : 'document';

        $parsed = callGroqJson(
            "Tu es l'Agent Remplisseur JSON de Wemantche. Ta mission unique est de trier, classer et ranger fidèlement les informations du texte source dans les champs du schéma JSON.\nRÈGLES STRICTES :\n1. N'AJOUTE, n'invente, ne reformule avec de faux détails et n'extrapole JAMAIS aucune information absente du texte fourni.\n2. Si une rubrique ou un champ est absent du texte source, laisse impérativement une chaîne vide \"\" ou un tableau vide [].\n3. Pour skills.level (entier de 1 à 5), utilise 4 si aucun niveau chiffré n'est mentionné.\n4. Pour docTitle, utilise simplement le nom ou le titre du poste trouvé dans le CV (ou \"CV importé\" si absent).",
            "Voici le texte brut extrait du CV ({$docLabel}).\nRange chaque information exactement dans le schéma JSON suivant sans rien ajouter d'autre :\n\n{\n  \"docTitle\": \"\",\n  \"personal\": { \"fullName\": \"\", \"title\": \"\", \"email\": \"\", \"phone\": \"\", \"location\": \"\", \"linkedin\": \"\", \"website\": \"\", \"summary\": \"\" },\n  \"experiences\": [{ \"role\": \"\", \"company\": \"\", \"location\": \"\", \"period\": \"\", \"description\": \"\" }],\n  \"education\": [{ \"degree\": \"\", \"school\": \"\", \"year\": \"\", \"details\": \"\" }],\n  \"skills\": [{ \"name\": \"\", \"level\": 4 }],\n  \"languages\": [{ \"name\": \"\", \"level\": \"\" }],\n  \"certifications\": [{ \"title\": \"\", \"issuer\": \"\", \"year\": \"\" }],\n  \"projects\": [{ \"title\": \"\", \"role\": \"\", \"period\": \"\", \"description\": \"\" }],\n  \"internships\": [{ \"role\": \"\", \"company\": \"\", \"location\": \"\", \"period\": \"\", \"description\": \"\" }],\n  \"volunteering\": [{ \"role\": \"\", \"company\": \"\", \"location\": \"\", \"period\": \"\", \"description\": \"\" }],\n  \"publications\": [],\n  \"achievements\": [],\n  \"interests\": [],\n  \"references\": \"\"\n}\n\n---\n{$boundedText}\n---",
            0.1
        );

        $fallbackTitle = (string) preg_replace('/\.[^.]+$/', '', $fileName);
        if ($fallbackTitle === '') {
            $fallbackTitle = 'CV importé';
        }

        $result = sanitizeStructuredCvPayload($parsed, $fallbackTitle);
        sendJson(200, $result);
    } catch (AiConfigException $e) {
        sendJson($e->statusCode, ['error' => $e->getMessage()]);
    } catch (Throwable $e) {
        error_log('CV fill agent error: ' . $e->getMessage());
        sendJson(500, ['error' => "Erreur interne de l'Agent Remplisseur JSON lors de la structuration du CV."]);
    }
}

function handleAiFillCvJson(): never
{
    $session = requireSession();
    enforceAiRateLimitPhp((string) ($session['uid'] ?? ''), 'ai-std', 30, 60);
    try {
        $body = readJsonBody();
        $modeRaw = $body['mode'] ?? 'create';
        $mode = ($modeRaw === 'enrich' || $modeRaw === 'tailor') ? $modeRaw : 'create';
        $prompt = safeStr($body['prompt'] ?? '');
        $jobDescription = safeStr($body['jobDescription'] ?? '');
        $currentCv = is_array($body['currentCv'] ?? null) ? $body['currentCv'] : null;

        if ($mode === 'create' && mb_strlen($prompt, 'UTF-8') < 15) {
            sendJson(400, ['error' => 'Décrivez votre parcours, vos expériences ou vos compétences (au moins 15 caractères).']);
        }
        if ($mode === 'tailor' && mb_strlen($jobDescription, 'UTF-8') < 15 && mb_strlen($prompt, 'UTF-8') < 10) {
            sendJson(400, ['error' => 'Collez l’offre d’emploi cible ou précisez vos consignes d’adaptation.']);
        }
        if ($mode === 'enrich' && $currentCv === null && mb_strlen($prompt, 'UTF-8') < 10) {
            sendJson(400, ['error' => 'Fournissez un CV existant ou des consignes pour l’enrichir.']);
        }

        if ($mode === 'create') {
            $modeDirective = "Construis le JSON complet du CV à partir des notes du candidat. Organise chaque information dans la bonne rubrique, rédige un résumé professionnel clair et des descriptions orientées résultats avec verbes d'action sans jamais inventer de diplômes, d'entreprises, de dates ou de chiffres fictifs.";
        } elseif ($mode === 'tailor') {
            $modeDirective = "Adapte le CV actuel (JSON) à l'offre d'emploi cible en mettant en valeur les expériences, réalisations et compétences déjà réelles du candidat qui correspondent le mieux à l'annonce, et en intégrant les consignes du candidat. N'invente aucun diplôme, employeur ou compétence non soutenue par le profil.";
        } else {
            $modeDirective = "Enrichis le CV actuel (JSON) en améliorant la clarté, l'impact des descriptions (verbes d'action) et la structuration des rubriques, tout en intégrant les ajouts fournis dans les consignes du candidat. Préserve tous les faits réels existants.";
        }

        $notesBlock = $prompt !== '' ? $prompt : 'Aucune consigne supplémentaire.';
        $offerBlock = $jobDescription !== '' ? "Offre d'emploi cible :\n" . mb_substr($jobDescription, 0, 20000, 'UTF-8') . "\n" : '';
        $cvBlock = $currentCv !== null
            ? "CV actuel (JSON) :\n" . mb_substr((string) json_encode($currentCv, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 0, 40000, 'UTF-8')
            : '';

        $parsed = callGroqJson(
            "Tu es l'architecte JSON du Studio CV IA de Wemantche. Tu remplis et perfectionnes des CV professionnels francophones au format JSON structuré.\n{$modeDirective}\nRÈGLES :\n1. Ne jamais inventer d'employeurs, de diplômes, de certifications ni de coordonnées.\n2. Si une information n'est pas fournie et absente du CV actuel, laisse \"\" ou [].\n3. Pour skills.level (1 à 5), reste cohérent et réaliste (4 par défaut).\n4. Écris dans un français professionnel naturel et percutant.",
            "Mode : {$mode}\nConsignes / Notes du candidat :\n{$notesBlock}\n\n{$offerBlock}\n{$cvBlock}\n\nRenvoie strictement ce schéma JSON :\n{\n  \"structuredCv\": {\n    \"docTitle\": \"\",\n    \"personal\": { \"fullName\": \"\", \"title\": \"\", \"email\": \"\", \"phone\": \"\", \"location\": \"\", \"linkedin\": \"\", \"website\": \"\", \"summary\": \"\" },\n    \"experiences\": [{ \"role\": \"\", \"company\": \"\", \"location\": \"\", \"period\": \"\", \"description\": \"\" }],\n    \"education\": [{ \"degree\": \"\", \"school\": \"\", \"year\": \"\", \"details\": \"\" }],\n    \"skills\": [{ \"name\": \"\", \"level\": 4 }],\n    \"languages\": [{ \"name\": \"\", \"level\": \"\" }],\n    \"certifications\": [{ \"title\": \"\", \"issuer\": \"\", \"year\": \"\" }],\n    \"projects\": [{ \"title\": \"\", \"role\": \"\", \"period\": \"\", \"description\": \"\" }],\n    \"internships\": [{ \"role\": \"\", \"company\": \"\", \"location\": \"\", \"period\": \"\", \"description\": \"\" }],\n    \"volunteering\": [{ \"role\": \"\", \"company\": \"\", \"location\": \"\", \"period\": \"\", \"description\": \"\" }],\n    \"publications\": [],\n    \"achievements\": [],\n    \"interests\": [],\n    \"references\": \"\"\n  },\n  \"summary\": \"Court résumé en français (1-2 phrases)\",\n  \"changesApplied\": [\"Amélioration 1\", \"Amélioration 2\"]\n}",
            0.3
        );

        $cvSource = is_array($parsed['structuredCv'] ?? null) ? $parsed['structuredCv'] : $parsed;
        $sanitized = sanitizeStructuredCvPayload($cvSource, 'CV IA');
        $summary = safeStr($parsed['summary'] ?? '');

        sendJson(200, [
            'structuredCv' => $sanitized['structuredCv'],
            'filledSections' => $sanitized['filledSections'],
            'summary' => $summary !== '' ? $summary : 'JSON structuré mis à jour par l’IA.',
            'changesApplied' => cleanStringArray($parsed['changesApplied'] ?? []),
        ]);
    } catch (AiConfigException $e) {
        sendJson($e->statusCode, ['error' => $e->getMessage()]);
    } catch (Throwable $e) {
        error_log('Studio AI JSON error: ' . $e->getMessage());
        sendJson(500, ['error' => 'Erreur interne lors de la génération du JSON structuré par l’IA.']);
    }
}

function handleAiEnhanceBullet(): never
{
    $session = requireSession();
    enforceAiRateLimitPhp((string) ($session['uid'] ?? ''), 'ai-std', 30, 60);
    try {
        $body = readJsonBody();
        $text = safeStr($body['text'] ?? '');
        $role = safeStr($body['role'] ?? '');
        if ($text === '') {
            sendJson(400, ['error' => 'Texte requis']);
        }
        $roleLabel = $role !== '' ? $role : 'Professionnel';

        $result = callGroqJson(
            'Tu es un expert en recrutement et rédaction professionnelle de CV (standard international et marché francophone/africain). Tu renvoies strictement un objet JSON avec les clés enhancedText (string) et keyHighlight (string).',
            "Améliore cette description de tâche ou d'expérience pour le poste de \"{$roleLabel}\".\nRends-la percutante, orientée résultats avec des verbes d'action forts et des métriques suggérées si pertinent.\nTexte original : \"{$text}\"\n\nSchéma JSON exact attendu :\n{\n  \"enhancedText\": \"Le texte amélioré et percutant\",\n  \"keyHighlight\": \"Point fort mis en avant\"\n}",
            0.4
        );

        sendJson(200, [
            'enhancedText' => safeStr($result['enhancedText'] ?? ''),
            'keyHighlight' => safeStr($result['keyHighlight'] ?? ''),
        ]);
    } catch (AiConfigException $e) {
        sendJson($e->statusCode, ['error' => $e->getMessage()]);
    } catch (Throwable $e) {
        error_log('Enhance bullet error: ' . $e->getMessage());
        sendJson(500, ['error' => "Erreur interne lors de l'amélioration par IA."]);
    }
}

function handleAiInterviewPrep(): never
{
    $session = requireSession();
    enforceAiRateLimitPhp((string) ($session['uid'] ?? ''), 'ai-std', 30, 60);
    try {
        $body = readJsonBody();
        $targetJob = safeStr($body['targetJob'] ?? '');
        $cvSummary = safeStr($body['cvSummary'] ?? '');

        $result = callGroqJson(
            'Tu es un coach senior en recrutement francophone. Tu renvoies strictement un objet JSON avec la clé questions (tableau de 5 objets ayant question, intention, advice).',
            "Génère 5 questions d'entretien d'embauche pertinentes et des conseils pour y répondre pour le poste de \"{$targetJob}\", en tenant compte du profil : {$cvSummary}.\n\nSchéma JSON exact attendu :\n{\n  \"questions\": [\n    {\n      \"question\": \"Question 1\",\n      \"intention\": \"Ce que cherche à évaluer le recruteur\",\n      \"advice\": \"Conseil concret pour réussir sa réponse\"\n    }\n  ]\n}",
            0.5
        );

        sendJson(200, [
            'questions' => is_array($result['questions'] ?? null) ? $result['questions'] : [],
        ]);
    } catch (AiConfigException $e) {
        sendJson($e->statusCode, ['error' => $e->getMessage()]);
    } catch (Throwable $e) {
        error_log('Interview prep error: ' . $e->getMessage());
        sendJson(500, ['error' => "Erreur interne lors de la préparation d'entretien."]);
    }
}

function handleAiCoverLetter(): never
{
    $session = requireSession();
    enforceAiRateLimitPhp((string) ($session['uid'] ?? ''), 'ai-std', 30, 60);
    try {
        $body = readJsonBody();
        $cvData = is_array($body['cvData'] ?? null) ? $body['cvData'] : [];
        $cleanRole = safeStr($body['targetRole'] ?? '');
        $cleanCompany = safeStr($body['company'] ?? '');
        $cleanTone = safeStr($body['tone'] ?? 'moderne');
        if ($cleanTone === '') {
            $cleanTone = 'moderne';
        }
        $cleanJobDesc = safeStr($body['jobDescription'] ?? '');
        $cleanRecipient = safeStr($body['recipientName'] ?? '');

        if ($cleanRole === '' && $cleanCompany === '' && $cleanJobDesc === '') {
            sendJson(400, ['error' => 'Précisez au moins le poste ciblé, l’entreprise ou l’offre d’emploi.']);
        }

        $cvJson = (string) json_encode($cvData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $roleLabel = $cleanRole !== '' ? $cleanRole : 'Selon profil du CV';
        $companyLabel = $cleanCompany !== '' ? $cleanCompany : 'Entreprise ciblée';
        $recipientLabel = $cleanRecipient !== '' ? $cleanRecipient : 'Direction des Ressources Humaines';
        $jobLabel = $cleanJobDesc !== '' ? $cleanJobDesc : 'Non précisé';

        $result = callGroqJson(
            "Tu es un rédacteur exécutif francophone spécialisé en lettres de motivation A4. Tu n'inventes jamais de diplômes, employeurs ou chiffres absents de cvData, et tu ne laisses aucun texte entre crochets.",
            "Rédige une lettre de motivation professionnelle en français (format A4, 240 à 320 mots au total, sans aucun texte entre crochets ni variables à remplacer) adaptée au marché francophone et international.\n\nDonnées réelles du candidat (CV) :\n{$cvJson}\n\nCible de la candidature :\n- Poste visé : {$roleLabel}\n- Entreprise : {$companyLabel}\n- Destinataire : {$recipientLabel}\n- Ton souhaité : {$cleanTone} (formel | moderne | percutant | academique)\n- Offre d'emploi / Contexte : {$jobLabel}\n\nSchéma JSON exact attendu :\n{\n  \"objectLine\": \"Candidature au poste de ...\",\n  \"salutation\": \"Madame, Monsieur,\",\n  \"hook\": \"Paragraphe d'accroche\",\n  \"valuePitch\": \"Paragraphe sur les compétences et réalisations prouvées\",\n  \"companyFit\": \"Paragraphe sur l'adéquation avec l'entreprise et l'offre\",\n  \"closing\": \"Formule de clôture et de politesse professionnelle\"\n}",
            0.45
        );

        sendJson(200, [
            'objectLine' => safeStr($result['objectLine'] ?? ''),
            'salutation' => safeStr($result['salutation'] ?? ''),
            'hook' => safeStr($result['hook'] ?? ''),
            'valuePitch' => safeStr($result['valuePitch'] ?? ''),
            'companyFit' => safeStr($result['companyFit'] ?? ''),
            'closing' => safeStr($result['closing'] ?? ''),
        ]);
    } catch (AiConfigException $e) {
        sendJson($e->statusCode, ['error' => $e->getMessage()]);
    } catch (Throwable $e) {
        error_log('Cover letter AI error: ' . $e->getMessage());
        sendJson(500, ['error' => 'Erreur interne lors de la rédaction de la lettre par IA.']);
    }
}

function handleAiAtsAnalysis(): never
{
    $session = requireSession();
    enforceAiRateLimitPhp((string) ($session['uid'] ?? ''), 'ai-std', 30, 60);
    try {
        $body = readJsonBody();
        $cvData = is_array($body['cvData'] ?? null) ? $body['cvData'] : [];
        $coverLetterData = is_array($body['coverLetterData'] ?? null) ? $body['coverLetterData'] : null;
        $cleanJob = safeStr($body['jobDescription'] ?? '');
        $targetRole = safeStr($body['targetRole'] ?? '');
        $company = safeStr($body['company'] ?? '');

        if ($cleanJob === '' || mb_strlen($cleanJob, 'UTF-8') < 15) {
            sendJson(400, ['error' => 'Collez le texte complet de l’offre d’emploi (au moins 15 caractères).']);
        }

        $hasCoverLetter = $coverLetterData !== null && (
            safeStr($coverLetterData['content']['hook'] ?? '') !== '' ||
            safeStr($coverLetterData['content']['valuePitch'] ?? '') !== '' ||
            safeStr($coverLetterData['content']['companyFit'] ?? '') !== '' ||
            safeStr($coverLetterData['meta']['objectLine'] ?? '') !== ''
        );

        $clampScore = static function (mixed $val): int {
            $n = is_numeric($val) ? (int) round((float) $val) : 0;
            return min(100, max(0, $n));
        };

        if ($hasCoverLetter && $coverLetterData !== null) {
            $letterPayload = json_encode([
                'objectLine' => safeStr($coverLetterData['meta']['objectLine'] ?? ''),
                'company' => safeStr($coverLetterData['recipient']['company'] ?? ''),
                'recipientName' => safeStr($coverLetterData['recipient']['recipientName'] ?? ''),
                'tone' => safeStr($coverLetterData['tone'] ?? ''),
                'salutation' => safeStr($coverLetterData['content']['salutation'] ?? ''),
                'hook' => safeStr($coverLetterData['content']['hook'] ?? ''),
                'valuePitch' => safeStr($coverLetterData['content']['valuePitch'] ?? ''),
                'companyFit' => safeStr($coverLetterData['content']['companyFit'] ?? ''),
                'extraParagraphs' => is_array($coverLetterData['content']['extraParagraphs'] ?? null)
                    ? $coverLetterData['content']['extraParagraphs']
                    : [],
                'closing' => safeStr($coverLetterData['content']['closing'] ?? ''),
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $letterBlock = 'Lettre de motivation (JSON) : ' . (string) $letterPayload;
        } else {
            $letterBlock = 'Lettre de motivation : NON FOURNIE (évalue uniquement le CV, mets letterScore et alignmentScore à 0).';
        }

        $cvJson = (string) json_encode($cvData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $roleLabel = $targetRole !== '' ? $targetRole : 'Déduire de l’offre';
        $companyLabel = $company !== '' ? $company : 'Déduire de l’offre';
        $letterIntro = $hasCoverLetter ? ', la lettre de motivation' : '';
        $scoreRule = $hasCoverLetter
            ? ' combinant le CV (55%), la lettre de motivation (25%) et la cohérence CV↔Lettre↔Offre (20%).'
            : ' basé sur le CV.';
        $letterScoreRule = $hasCoverLetter ? '' : ', mets 0';
        $alignScoreRule = $hasCoverLetter
            ? ', cohérence faits/ton/arguments entre le CV, la lettre et l’offre'
            : ', mets 0';

        $parsed = callGroqJson(
            "Tu es un expert senior en recrutement et systèmes ATS (marché francophone & international). Tu renvoies strictement un objet JSON valide en français respectant exactement le schéma demandé, sans inventer de diplômes ni d'expériences inexistants.",
            "Analyse conjointement le CV{$letterIntro} et l'offre d'emploi ci-dessous.\n\nContexte cible :\n- Poste visé : {$roleLabel}\n- Entreprise : {$companyLabel}\n\nCV (JSON) : {$cvJson}\n{$letterBlock}\nOffre d'emploi : {$cleanJob}\n\nConsignes :\n- Calcule un score ATS global (\"atsScore\", entier 0-100){$scoreRule}\n- Donne \"cvScore\" (entier 0-100), \"letterScore\" (entier 0-100{$letterScoreRule}), \"alignmentScore\" (entier 0-100{$alignScoreRule}).\n- Liste les mots-clés trouvés dans le CV (\"cvKeywordsMatched\"), dans la lettre (\"letterKeywordsMatched\"), et les mots-clés critiques manquants (\"missingKeywords\").\n- Sépare clairement les recommandations concrètes pour le CV (\"cvRecommendations\") et pour la lettre de motivation (\"letterRecommendations\").\n\nSchéma JSON exact attendu :\n{\n  \"atsScore\": 78,\n  \"cvScore\": 80,\n  \"letterScore\": 75,\n  \"alignmentScore\": 76,\n  \"summary\": \"Résumé clair en français\",\n  \"strengths\": [\"Force 1\"],\n  \"weaknesses\": [\"Lacune 1\"],\n  \"cvKeywordsMatched\": [\"Mot-clé CV\"],\n  \"letterKeywordsMatched\": [\"Mot-clé lettre\"],\n  \"missingKeywords\": [\"Mot-clé manquant\"],\n  \"cvRecommendations\": [\"Action CV\"],\n  \"letterRecommendations\": [\"Action lettre\"],\n  \"recommendations\": [\"Action globale\"]\n}",
            0.25
        );

        $cvRecommendations = cleanStringArray($parsed['cvRecommendations'] ?? []);
        $letterRecommendations = cleanStringArray($parsed['letterRecommendations'] ?? []);
        $recommendations = cleanStringArray($parsed['recommendations'] ?? []);

        sendJson(200, [
            'atsScore' => $clampScore($parsed['atsScore'] ?? 0),
            'cvScore' => $clampScore($parsed['cvScore'] ?? 0),
            'letterScore' => $hasCoverLetter ? $clampScore($parsed['letterScore'] ?? 0) : 0,
            'alignmentScore' => $hasCoverLetter ? $clampScore($parsed['alignmentScore'] ?? 0) : 0,
            'hasCoverLetter' => $hasCoverLetter,
            'summary' => safeStr($parsed['summary'] ?? ''),
            'strengths' => cleanStringArray($parsed['strengths'] ?? []),
            'weaknesses' => cleanStringArray($parsed['weaknesses'] ?? []),
            'cvKeywordsMatched' => cleanStringArray($parsed['cvKeywordsMatched'] ?? []),
            'letterKeywordsMatched' => $hasCoverLetter ? cleanStringArray($parsed['letterKeywordsMatched'] ?? []) : [],
            'missingKeywords' => cleanStringArray($parsed['missingKeywords'] ?? []),
            'cvRecommendations' => $cvRecommendations,
            'letterRecommendations' => $hasCoverLetter ? $letterRecommendations : [],
            'recommendations' => count($recommendations) > 0
                ? $recommendations
                : array_merge($cvRecommendations, $hasCoverLetter ? $letterRecommendations : []),
        ]);
    } catch (AiConfigException $e) {
        sendJson($e->statusCode, ['error' => $e->getMessage()]);
    } catch (Throwable $e) {
        error_log('ATS Analysis error: ' . $e->getMessage());
        sendJson(500, ['error' => "Erreur interne lors de l'analyse ATS."]);
    }
}
