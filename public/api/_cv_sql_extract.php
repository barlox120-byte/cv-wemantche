<?php
declare(strict_types=1);

/**
 * Extraction SQL & structurée 100% SANS IA côté PHP (hébergement mutualisé / LWS).
 * - Aucune exécution SQL dynamique (les fichiers .sql sont lus uniquement comme du texte).
 * - Supporte .sql, .json, .txt, .docx (ZipArchive -> word/document.xml), .pdf texte (gzuncompress borné)
 *   et texte/SQL brut envoyé en JSON ({ rawText, fileName }).
 */

const CV_SQL_MAX_FILE_BYTES = 10 * 1024 * 1024;
const CV_SQL_MAX_INPUT_CHARS = 200000;
const CV_SQL_MAX_INFLATED_BYTES = 2 * 1024 * 1024;

function cvSqlSafeStr(mixed $val): string
{
    if (is_string($val)) {
        return trim(str_replace("\0", '', $val));
    }
    if (is_int($val) || is_float($val)) {
        return (string) $val;
    }
    return '';
}

function cvSqlStripAccents(string $s): string
{
    $converted = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
    if ($converted !== false && $converted !== '') {
        return $converted;
    }
    return strtr($s, [
        'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e',
        'à' => 'a', 'â' => 'a', 'ä' => 'a',
        'î' => 'i', 'ï' => 'i',
        'ô' => 'o', 'ö' => 'o',
        'ù' => 'u', 'û' => 'u', 'ü' => 'u',
        'ç' => 'c',
        'É' => 'E', 'È' => 'E', 'Ê' => 'E', 'Ë' => 'E',
        'À' => 'A', 'Â' => 'A', 'Ä' => 'A',
        'Î' => 'I', 'Ï' => 'I',
        'Ô' => 'O', 'Ö' => 'O',
        'Ù' => 'U', 'Û' => 'U', 'Ü' => 'U',
        'Ç' => 'C',
    ]);
}

function cvSqlEmptyPayload(string $docTitle = 'CV importé (SQL sans IA)'): array
{
    return [
        'docTitle' => $docTitle,
        'personal' => [
            'fullName' => '',
            'title' => '',
            'email' => '',
            'phone' => '',
            'location' => '',
            'linkedin' => '',
            'website' => '',
            'summary' => '',
        ],
        'experiences' => [],
        'education' => [],
        'skills' => [],
        'languages' => [],
        'certifications' => [],
        'projects' => [],
        'internships' => [],
        'volunteering' => [],
        'publications' => [],
        'achievements' => [],
        'interests' => [],
        'references' => '',
    ];
}

function cvSqlFilledSections(array $p): array
{
    $filled = [];
    if (($p['personal']['fullName'] ?? '') !== '' || ($p['personal']['summary'] ?? '') !== '') {
        $filled[] = 'profile';
    }
    foreach (['experiences', 'education', 'skills', 'languages', 'certifications', 'projects', 'internships', 'volunteering', 'publications', 'achievements', 'interests'] as $k) {
        if (!empty($p[$k])) {
            $filled[] = $k;
        }
    }
    if (trim((string) ($p['references'] ?? '')) !== '') {
        $filled[] = 'references';
    }
    return $filled;
}

function cvSqlNormalizePayload(mixed $parsed, string $fallbackTitle = 'CV importé (SQL sans IA)'): array
{
    $obj = is_array($parsed) ? $parsed : [];
    $personalRaw = isset($obj['personal']) && is_array($obj['personal']) ? $obj['personal'] : [];

    $getFrom = static function (array $arr, array $keys): string {
        foreach ($keys as $k) {
            if (isset($arr[$k]) && $arr[$k] !== null && $arr[$k] !== '') {
                return cvSqlSafeStr($arr[$k]);
            }
        }
        return '';
    };

    $mapExp = static function (mixed $arr) use ($getFrom): array {
        if (!is_array($arr)) {
            return [];
        }
        $out = [];
        foreach ($arr as $item) {
            if (!is_array($item)) {
                continue;
            }
            $row = [
                'role' => $getFrom($item, ['role', 'title', 'position', 'poste']),
                'company' => $getFrom($item, ['company', 'organization', 'employer', 'entreprise']),
                'location' => $getFrom($item, ['location', 'city', 'lieu', 'ville']),
                'period' => $getFrom($item, ['period', 'dates', 'periode', 'duration']),
                'description' => $getFrom($item, ['description', 'summary', 'missions', 'details']),
            ];
            if ($row['role'] !== '' || $row['company'] !== '' || $row['description'] !== '') {
                $out[] = $row;
            }
        }
        return $out;
    };

    $mapStrList = static function (mixed $arr): array {
        if (!is_array($arr)) {
            return [];
        }
        $out = [];
        foreach ($arr as $item) {
            $s = cvSqlSafeStr($item);
            if ($s !== '') {
                $out[] = $s;
            }
        }
        return $out;
    };

    $fullName = $getFrom($personalRaw, ['fullName', 'full_name', 'name']);
    if ($fullName === '') {
        $fullName = $getFrom($obj, ['fullName', 'full_name']);
    }

    $docTitle = $getFrom($obj, ['docTitle', 'doc_title']);
    if ($docTitle === '') {
        $docTitle = $fullName !== '' ? "CV — {$fullName}" : $fallbackTitle;
    }

    $education = [];
    if (isset($obj['education']) && is_array($obj['education'])) {
        foreach ($obj['education'] as $item) {
            if (!is_array($item)) {
                continue;
            }
            $row = [
                'degree' => $getFrom($item, ['degree', 'diploma', 'title', 'diplome']),
                'school' => $getFrom($item, ['school', 'institution', 'university', 'ecole']),
                'year' => $getFrom($item, ['year', 'period', 'dates', 'annee']),
                'details' => $getFrom($item, ['details', 'description', 'mention']),
            ];
            if ($row['degree'] !== '' || $row['school'] !== '') {
                $education[] = $row;
            }
        }
    }

    $skills = [];
    if (isset($obj['skills']) && is_array($obj['skills'])) {
        foreach ($obj['skills'] as $item) {
            if (is_string($item)) {
                $name = cvSqlSafeStr($item);
                if ($name !== '') {
                    $skills[] = ['name' => $name, 'level' => 4];
                }
            } elseif (is_array($item)) {
                $name = $getFrom($item, ['name', 'skill', 'label', 'competence']);
                if ($name !== '') {
                    $lvl = (int) round((float) ($item['level'] ?? 4));
                    $skills[] = ['name' => $name, 'level' => max(1, min(5, $lvl > 0 ? $lvl : 4))];
                }
            }
        }
    }

    $languages = [];
    if (isset($obj['languages']) && is_array($obj['languages'])) {
        foreach ($obj['languages'] as $item) {
            if (is_string($item)) {
                $name = cvSqlSafeStr($item);
                if ($name !== '') {
                    $languages[] = ['name' => $name, 'level' => ''];
                }
            } elseif (is_array($item)) {
                $name = $getFrom($item, ['name', 'language', 'langue']);
                if ($name !== '') {
                    $languages[] = [
                        'name' => $name,
                        'level' => $getFrom($item, ['level', 'proficiency', 'niveau']),
                    ];
                }
            }
        }
    }

    $certifications = [];
    if (isset($obj['certifications']) && is_array($obj['certifications'])) {
        foreach ($obj['certifications'] as $item) {
            if (!is_array($item)) {
                continue;
            }
            $row = [
                'title' => $getFrom($item, ['title', 'name', 'titre']),
                'issuer' => $getFrom($item, ['issuer', 'organization', 'organisme']),
                'year' => $getFrom($item, ['year', 'date', 'annee']),
            ];
            if ($row['title'] !== '' || $row['issuer'] !== '') {
                $certifications[] = $row;
            }
        }
    }

    $projects = [];
    if (isset($obj['projects']) && is_array($obj['projects'])) {
        foreach ($obj['projects'] as $item) {
            if (!is_array($item)) {
                continue;
            }
            $row = [
                'title' => $getFrom($item, ['title', 'name', 'titre']),
                'role' => $getFrom($item, ['role', 'poste']),
                'period' => $getFrom($item, ['period', 'dates', 'year']),
                'description' => $getFrom($item, ['description', 'summary']),
            ];
            if ($row['title'] !== '' || $row['description'] !== '') {
                $projects[] = $row;
            }
        }
    }

    return [
        'docTitle' => $docTitle,
        'personal' => [
            'fullName' => $fullName,
            'title' => $getFrom($personalRaw, ['title', 'headline', 'poste']) ?: $getFrom($obj, ['title']),
            'email' => $getFrom($personalRaw, ['email']) ?: $getFrom($obj, ['email']),
            'phone' => $getFrom($personalRaw, ['phone', 'telephone', 'tel']) ?: $getFrom($obj, ['phone']),
            'location' => $getFrom($personalRaw, ['location', 'city', 'address', 'ville']) ?: $getFrom($obj, ['location']),
            'linkedin' => $getFrom($personalRaw, ['linkedin']) ?: $getFrom($obj, ['linkedin']),
            'website' => $getFrom($personalRaw, ['website', 'portfolio']) ?: $getFrom($obj, ['website']),
            'summary' => $getFrom($personalRaw, ['summary', 'bio', 'about', 'profil']) ?: $getFrom($obj, ['summary']),
        ],
        'experiences' => $mapExp($obj['experiences'] ?? []),
        'education' => $education,
        'skills' => $skills,
        'languages' => $languages,
        'certifications' => $certifications,
        'projects' => $projects,
        'internships' => $mapExp($obj['internships'] ?? []),
        'volunteering' => $mapExp($obj['volunteering'] ?? []),
        'publications' => $mapStrList($obj['publications'] ?? []),
        'achievements' => $mapStrList($obj['achievements'] ?? []),
        'interests' => $mapStrList($obj['interests'] ?? []),
        'references' => $getFrom($obj, ['references', 'referencesText', 'references_text']),
    ];
}

function cvSqlEscapeLiteral(string $value): string
{
    return "'" . str_replace(["\0", "'"], ['', "''"], $value) . "'";
}

function cvSqlGenerateInsertPreview(array $payload): string
{
    $slug = strtolower((string) preg_replace('/[^a-zA-Z0-9]+/', '_', (string) ($payload['personal']['fullName'] ?? '')));
    $slug = trim($slug, '_');
    $safeId = 'cv_sql_' . ($slug !== '' ? substr($slug, 0, 24) : 'import');
    $jsonCol = static fn (mixed $v): string => cvSqlEscapeLiteral((string) json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) . '::jsonb';

    return implode("\n", [
        '-- Aperçu SQL PostgreSQL généré sans IA (aucune exécution directe)',
        'INSERT INTO cv_documents (',
        '  id, doc_title, template_id, personal, experiences, education,',
        '  skills, languages, certifications, projects, internships,',
        '  volunteering, publications, achievements, interests, references_text',
        ') VALUES (',
        '  ' . cvSqlEscapeLiteral($safeId) . ',',
        '  ' . cvSqlEscapeLiteral((string) ($payload['docTitle'] ?? 'CV importé (SQL sans IA)')) . ',',
        "  'mathew-gold',",
        '  ' . $jsonCol($payload['personal'] ?? []) . ',',
        '  ' . $jsonCol($payload['experiences'] ?? []) . ',',
        '  ' . $jsonCol($payload['education'] ?? []) . ',',
        '  ' . $jsonCol($payload['skills'] ?? []) . ',',
        '  ' . $jsonCol($payload['languages'] ?? []) . ',',
        '  ' . $jsonCol($payload['certifications'] ?? []) . ',',
        '  ' . $jsonCol($payload['projects'] ?? []) . ',',
        '  ' . $jsonCol($payload['internships'] ?? []) . ',',
        '  ' . $jsonCol($payload['volunteering'] ?? []) . ',',
        '  ' . $jsonCol($payload['publications'] ?? []) . ',',
        '  ' . $jsonCol($payload['achievements'] ?? []) . ',',
        '  ' . $jsonCol($payload['interests'] ?? []) . ',',
        '  ' . cvSqlEscapeLiteral((string) ($payload['references'] ?? '')),
        ');',
    ]);
}

function cvSqlStripComments(string $sql): string
{
    $out = '';
    $len = strlen($sql);
    $inSingle = false;
    for ($i = 0; $i < $len; $i++) {
        $ch = $sql[$i];
        $next = $i + 1 < $len ? $sql[$i + 1] : '';
        if ($inSingle) {
            $out .= $ch;
            if ($ch === '\\' && $next !== '') {
                $out .= $next;
                $i++;
                continue;
            }
            if ($ch === "'" && $next === "'") {
                $out .= $next;
                $i++;
                continue;
            }
            if ($ch === "'") {
                $inSingle = false;
            }
            continue;
        }
        if ($ch === "'") {
            $inSingle = true;
            $out .= $ch;
            continue;
        }
        if ($ch === '-' && $next === '-') {
            while ($i < $len && $sql[$i] !== "\n") {
                $i++;
            }
            continue;
        }
        if ($ch === '/' && $next === '*') {
            $i += 2;
            while ($i + 1 < $len && !($sql[$i] === '*' && $sql[$i + 1] === '/')) {
                $i++;
            }
            $i++;
            continue;
        }
        $out .= $ch;
    }
    return $out;
}

function cvSqlParseValueToken(string $raw): mixed
{
    $trimmed = trim($raw);
    if ($trimmed === '' || preg_match('/^null$/i', $trimmed)) {
        return null;
    }
    if (preg_match('/^true$/i', $trimmed)) {
        return true;
    }
    if (preg_match('/^false$/i', $trimmed)) {
        return false;
    }
    $withoutCast = trim((string) preg_replace('/::[a-zA-Z0-9_.\s\[\]]+$/', '', $trimmed));
    if (preg_match("/^(?:[eE])?'([\s\S]*)'$/", $withoutCast, $m)) {
        $inner = str_replace(
            ["''", "\\'", '\\n', '\\r', '\\t', '\\\\'],
            ["'", "'", "\n", "\r", "\t", '\\'],
            $m[1]
        );
        $t = trim($inner);
        if ((str_starts_with($t, '{') && str_ends_with($t, '}')) || (str_starts_with($t, '[') && str_ends_with($t, ']'))) {
            $decoded = json_decode($t, true);
            if (json_last_error() === JSON_ERROR_NONE) {
                return $decoded;
            }
        }
        return $inner;
    }
    if (preg_match('/^-?\d+(?:\.\d+)?$/', $withoutCast)) {
        return str_contains($withoutCast, '.') ? (float) $withoutCast : (int) $withoutCast;
    }
    return $withoutCast;
}

function cvSqlSplitTopLevel(string $input): array
{
    $parts = [];
    $buf = '';
    $depth = 0;
    $inSingle = false;
    $len = strlen($input);

    for ($i = 0; $i < $len; $i++) {
        $ch = $input[$i];
        $next = $i + 1 < $len ? $input[$i + 1] : '';
        if ($inSingle) {
            $buf .= $ch;
            if ($ch === '\\' && $next !== '') {
                $buf .= $next;
                $i++;
                continue;
            }
            if ($ch === "'" && $next === "'") {
                $buf .= $next;
                $i++;
                continue;
            }
            if ($ch === "'") {
                $inSingle = false;
            }
            continue;
        }
        if ($ch === "'") {
            $inSingle = true;
            $buf .= $ch;
            continue;
        }
        if ($ch === '(') {
            $depth++;
            $buf .= $ch;
            continue;
        }
        if ($ch === ')') {
            $depth = max(0, $depth - 1);
            $buf .= $ch;
            continue;
        }
        if ($ch === ',' && $depth === 0) {
            $parts[] = trim($buf);
            $buf = '';
            continue;
        }
        $buf .= $ch;
    }
    if (trim($buf) !== '') {
        $parts[] = trim($buf);
    }
    return $parts;
}

function cvSqlExtractTuples(string $valuesSegment): array
{
    $rows = [];
    $len = strlen($valuesSegment);
    $i = 0;
    while ($i < $len) {
        while ($i < $len && $valuesSegment[$i] !== '(') {
            if ($valuesSegment[$i] === ';') {
                return $rows;
            }
            $i++;
        }
        if ($i >= $len) {
            break;
        }
        $i++;
        $start = $i;
        $depth = 1;
        $inSingle = false;
        while ($i < $len && $depth > 0) {
            $ch = $valuesSegment[$i];
            $next = $i + 1 < $len ? $valuesSegment[$i + 1] : '';
            if ($inSingle) {
                if ($ch === '\\' && $next !== '') {
                    $i += 2;
                    continue;
                }
                if ($ch === "'" && $next === "'") {
                    $i += 2;
                    continue;
                }
                if ($ch === "'") {
                    $inSingle = false;
                }
                $i++;
                continue;
            }
            if ($ch === "'") {
                $inSingle = true;
                $i++;
                continue;
            }
            if ($ch === '(') {
                $depth++;
            } elseif ($ch === ')') {
                $depth--;
            }
            $i++;
        }
        $body = substr($valuesSegment, $start, max(0, $i - $start - 1));
        $tokens = cvSqlSplitTopLevel($body);
        $rows[] = array_map('cvSqlParseValueToken', $tokens);
    }
    return $rows;
}

function cvSqlParseInserts(string $sqlText): array
{
    $cleaned = cvSqlStripComments(substr($sqlText, 0, CV_SQL_MAX_INPUT_CHARS));
    $results = [];
    $offset = 0;
    $pattern = '/INSERT\s+(?:IGNORE\s+|OR\s+REPLACE\s+)?INTO\s+[`"]?(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+)[`"]?\s*\(([^)]+)\)\s*VALUES\s*/i';
    $len = strlen($cleaned);

    while (preg_match($pattern, $cleaned, $m, PREG_OFFSET_CAPTURE, $offset)) {
        $table = strtolower($m[1][0]);
        $columnsRaw = explode(',', $m[2][0]);
        $columns = [];
        foreach ($columnsRaw as $c) {
            $cleanCol = strtolower((string) preg_replace('/[`"\s]/', '', $c));
            if ($cleanCol !== '') {
                $columns[] = $cleanCol;
            }
        }
        $valStart = (int) $m[0][1] + strlen($m[0][0]);
        $i = $valStart;
        $inSingle = false;
        while ($i < $len) {
            $ch = $cleaned[$i];
            $next = $i + 1 < $len ? $cleaned[$i + 1] : '';
            if ($inSingle) {
                if ($ch === '\\' && $next !== '') {
                    $i += 2;
                    continue;
                }
                if ($ch === "'" && $next === "'") {
                    $i += 2;
                    continue;
                }
                if ($ch === "'") {
                    $inSingle = false;
                }
                $i++;
                continue;
            }
            if ($ch === "'") {
                $inSingle = true;
                $i++;
                continue;
            }
            if ($ch === ';') {
                break;
            }
            $i++;
        }
        $segment = substr($cleaned, $valStart, $i - $valStart);
        $tuples = cvSqlExtractTuples($segment);
        $rows = [];
        foreach ($tuples as $vals) {
            $row = [];
            foreach ($columns as $idx => $col) {
                $row[$col] = array_key_exists($idx, $vals) ? $vals[$idx] : null;
            }
            $rows[] = $row;
        }
        if (!empty($rows)) {
            $results[] = ['table' => $table, 'columns' => $columns, 'rows' => $rows];
        }
        $offset = min($len, $i + 1);
        if ($offset >= $len) {
            break;
        }
    }
    return $results;
}

function cvSqlGetField(array $row, array $keys): mixed
{
    foreach ($keys as $k) {
        if (array_key_exists($k, $row) && $row[$k] !== null && $row[$k] !== '') {
            return $row[$k];
        }
    }
    return '';
}

function cvSqlMaybeJsonArray(mixed $val): array
{
    if (is_array($val)) {
        return $val;
    }
    if (is_string($val)) {
        $t = trim($val);
        if (str_starts_with($t, '[')) {
            $dec = json_decode($t, true);
            return is_array($dec) ? $dec : [];
        }
        return array_values(array_filter(array_map('trim', preg_split('/[,;\n]/', $t) ?: [])));
    }
    return [];
}

function cvSqlExtractFromSqlText(string $sqlText): array
{
    $inserts = cvSqlParseInserts($sqlText);
    $warnings = [];
    $tables = array_values(array_unique(array_column($inserts, 'table')));

    if (empty($inserts)) {
        $empty = cvSqlEmptyPayload();
        return [
            'structuredCv' => $empty,
            'filledSections' => [],
            'mode' => 'sql-insert',
            'detectedTables' => [],
            'sqlPreview' => cvSqlGenerateInsertPreview($empty),
            'warnings' => ['Aucune instruction INSERT INTO (...) VALUES (...) exploitable détectée dans le contenu SQL.'],
        ];
    }

    foreach ($inserts as $ins) {
        if (in_array($ins['table'], ['cv_documents', 'cvs', 'resumes'], true)) {
            $row = $ins['rows'][0];
            $personalVal = isset($row['personal']) && is_array($row['personal']) ? $row['personal'] : $row;
            $normalized = cvSqlNormalizePayload([
                'docTitle' => cvSqlGetField($row, ['doc_title', 'doctitle', 'title', 'label']),
                'personal' => $personalVal,
                'experiences' => cvSqlMaybeJsonArray(cvSqlGetField($row, ['experiences', 'experience'])),
                'education' => cvSqlMaybeJsonArray(cvSqlGetField($row, ['education', 'formations'])),
                'skills' => cvSqlMaybeJsonArray(cvSqlGetField($row, ['skills', 'competences'])),
                'languages' => cvSqlMaybeJsonArray(cvSqlGetField($row, ['languages', 'langues'])),
                'certifications' => cvSqlMaybeJsonArray(cvSqlGetField($row, ['certifications'])),
                'projects' => cvSqlMaybeJsonArray(cvSqlGetField($row, ['projects', 'projets'])),
                'internships' => cvSqlMaybeJsonArray(cvSqlGetField($row, ['internships', 'stages'])),
                'volunteering' => cvSqlMaybeJsonArray(cvSqlGetField($row, ['volunteering', 'benevolat'])),
                'publications' => cvSqlMaybeJsonArray(cvSqlGetField($row, ['publications'])),
                'achievements' => cvSqlMaybeJsonArray(cvSqlGetField($row, ['achievements', 'realisations'])),
                'interests' => cvSqlMaybeJsonArray(cvSqlGetField($row, ['interests', 'loisirs'])),
                'references' => cvSqlSafeStr(cvSqlGetField($row, ['references_text', 'references', 'referencestext'])),
            ]);
            if (count($ins['rows']) > 1) {
                $warnings[] = count($ins['rows']) . " lignes trouvées dans « {$ins['table']} » : seule la première a été importée.";
            }
            return [
                'structuredCv' => $normalized,
                'filledSections' => cvSqlFilledSections($normalized),
                'mode' => 'sql-insert',
                'detectedTables' => $tables,
                'sqlPreview' => cvSqlGenerateInsertPreview($normalized),
                'warnings' => $warnings,
            ];
        }
    }

    $payload = cvSqlEmptyPayload();
    foreach ($inserts as $ins) {
        $t = $ins['table'];
        if (preg_match('/^(candidates?|candidats?|profiles?|profils?|users?|utilisateurs?|personnes?|persons?|contacts?)$/', $t)) {
            $r = $ins['rows'][0];
            $first = cvSqlSafeStr(cvSqlGetField($r, ['first_name', 'firstname', 'prenom']));
            $last = cvSqlSafeStr(cvSqlGetField($r, ['last_name', 'lastname', 'nom']));
            $payload['personal']['fullName'] = cvSqlSafeStr(cvSqlGetField($r, ['full_name', 'fullname', 'name', 'nom_complet']))
                ?: trim("{$first} {$last}");
            $payload['personal']['title'] = cvSqlSafeStr(cvSqlGetField($r, ['title', 'headline', 'poste', 'job_title', 'role', 'titre']));
            $payload['personal']['email'] = cvSqlSafeStr(cvSqlGetField($r, ['email', 'mail', 'courriel']));
            $payload['personal']['phone'] = cvSqlSafeStr(cvSqlGetField($r, ['phone', 'telephone', 'tel', 'mobile']));
            $payload['personal']['location'] = cvSqlSafeStr(cvSqlGetField($r, ['location', 'city', 'ville', 'address', 'adresse', 'country', 'pays']));
            $payload['personal']['linkedin'] = cvSqlSafeStr(cvSqlGetField($r, ['linkedin', 'linkedin_url']));
            $payload['personal']['website'] = cvSqlSafeStr(cvSqlGetField($r, ['website', 'portfolio', 'url', 'site_web']));
            $payload['personal']['summary'] = cvSqlSafeStr(cvSqlGetField($r, ['summary', 'bio', 'about', 'profil', 'resume', 'description']));
            if ($payload['personal']['fullName'] !== '') {
                $payload['docTitle'] = 'CV — ' . $payload['personal']['fullName'];
            }
        } elseif (preg_match('/^(experiences?|jobs?|emplois?|work_experiences?|parcours)$/', $t)) {
            foreach ($ins['rows'] as $r) {
                $period = cvSqlSafeStr(cvSqlGetField($r, ['period', 'periode', 'dates']));
                if ($period === '') {
                    $period = implode(' – ', array_filter([
                        cvSqlSafeStr(cvSqlGetField($r, ['start_date', 'debut'])),
                        cvSqlSafeStr(cvSqlGetField($r, ['end_date', 'fin'])),
                    ]));
                }
                $exp = [
                    'role' => cvSqlSafeStr(cvSqlGetField($r, ['role', 'title', 'position', 'poste', 'job_title'])),
                    'company' => cvSqlSafeStr(cvSqlGetField($r, ['company', 'entreprise', 'employer', 'organization', 'societe'])),
                    'location' => cvSqlSafeStr(cvSqlGetField($r, ['location', 'city', 'ville', 'lieu'])),
                    'period' => $period,
                    'description' => cvSqlSafeStr(cvSqlGetField($r, ['description', 'missions', 'details', 'summary'])),
                ];
                if ($exp['role'] !== '' || $exp['company'] !== '' || $exp['description'] !== '') {
                    $payload['experiences'][] = $exp;
                }
            }
        } elseif (preg_match('/^(educations?|formations?|diplomes?|degrees?|schools?)$/', $t)) {
            foreach ($ins['rows'] as $r) {
                $edu = [
                    'degree' => cvSqlSafeStr(cvSqlGetField($r, ['degree', 'diploma', 'diplome', 'title', 'titre'])),
                    'school' => cvSqlSafeStr(cvSqlGetField($r, ['school', 'ecole', 'university', 'universite', 'institution'])),
                    'year' => cvSqlSafeStr(cvSqlGetField($r, ['year', 'annee', 'period', 'dates', 'end_year'])),
                    'details' => cvSqlSafeStr(cvSqlGetField($r, ['details', 'description', 'mention', 'field'])),
                ];
                if ($edu['degree'] !== '' || $edu['school'] !== '') {
                    $payload['education'][] = $edu;
                }
            }
        } elseif (preg_match('/^(skills?|competences?|technologies?|tech_stack)$/', $t)) {
            foreach ($ins['rows'] as $r) {
                $name = cvSqlSafeStr(cvSqlGetField($r, ['name', 'skill', 'label', 'competence', 'nom', 'title']));
                if ($name === '') {
                    continue;
                }
                $lvlRaw = (float) cvSqlGetField($r, ['level', 'niveau', 'rating', 'score']);
                $lvl = $lvlRaw > 0 ? max(1, min(5, (int) round($lvlRaw > 5 ? $lvlRaw / 20 : $lvlRaw))) : 4;
                $payload['skills'][] = ['name' => $name, 'level' => $lvl];
            }
        } elseif (preg_match('/^(languages?|langues?)$/', $t)) {
            foreach ($ins['rows'] as $r) {
                $name = cvSqlSafeStr(cvSqlGetField($r, ['name', 'language', 'langue', 'nom']));
                if ($name !== '') {
                    $payload['languages'][] = [
                        'name' => $name,
                        'level' => cvSqlSafeStr(cvSqlGetField($r, ['level', 'niveau', 'proficiency'])),
                    ];
                }
            }
        } elseif (preg_match('/^(certifications?|certificates?|certificats?)$/', $t)) {
            foreach ($ins['rows'] as $r) {
                $cert = [
                    'title' => cvSqlSafeStr(cvSqlGetField($r, ['title', 'name', 'titre', 'nom'])),
                    'issuer' => cvSqlSafeStr(cvSqlGetField($r, ['issuer', 'organisme', 'organization', 'provider'])),
                    'year' => cvSqlSafeStr(cvSqlGetField($r, ['year', 'annee', 'date'])),
                ];
                if ($cert['title'] !== '' || $cert['issuer'] !== '') {
                    $payload['certifications'][] = $cert;
                }
            }
        } elseif (preg_match('/^(projects?|projets?)$/', $t)) {
            foreach ($ins['rows'] as $r) {
                $proj = [
                    'title' => cvSqlSafeStr(cvSqlGetField($r, ['title', 'name', 'titre', 'nom'])),
                    'role' => cvSqlSafeStr(cvSqlGetField($r, ['role', 'poste'])),
                    'period' => cvSqlSafeStr(cvSqlGetField($r, ['period', 'periode', 'dates', 'year'])),
                    'description' => cvSqlSafeStr(cvSqlGetField($r, ['description', 'summary', 'details'])),
                ];
                if ($proj['title'] !== '' || $proj['description'] !== '') {
                    $payload['projects'][] = $proj;
                }
            }
        } elseif (preg_match('/^(interests?|loisirs?|hobbies?|centres_interet)$/', $t)) {
            foreach ($ins['rows'] as $r) {
                $val = cvSqlSafeStr(cvSqlGetField($r, ['name', 'label', 'interest', 'hobby', 'nom']));
                if ($val !== '') {
                    $payload['interests'][] = $val;
                }
            }
        }
    }

    return [
        'structuredCv' => $payload,
        'filledSections' => cvSqlFilledSections($payload),
        'mode' => 'sql-insert',
        'detectedTables' => $tables,
        'sqlPreview' => cvSqlGenerateInsertPreview($payload),
        'warnings' => $warnings,
    ];
}

function cvSqlDetectHeading(string $line): ?string
{
    $clean = strtolower(trim((string) preg_replace('/\s+/', ' ', (string) preg_replace('/[:\-–—_•*]+$/u', '', (string) preg_replace('/^#+\s*/', '', cvSqlStripAccents($line))))));
    if ($clean === '' || strlen($clean) > 48) {
        return null;
    }
    $map = [
        'profile' => '/^(profil|a propos|resume|resume professionnel|presentation|objectif|objectif professionnel|summary|about|about me|profile|professional summary)$/',
        'experiences' => '/^(experiences?|experience professionnelle|experiences professionnelles|parcours|parcours professionnel|work experience|professional experience|employment|career history)$/',
        'internships' => '/^(stages?|internships?)$/',
        'volunteering' => '/^(benevolat|engagements?|engagement associatif|activites associatives|volunteering|volunteer experience)$/',
        'education' => '/^(formation|formations|education|etudes|diplomes?|parcours academique|academic background)$/',
        'skills' => '/^(competences?|competences techniques|competences cles|savoir[- ]faire|outils|technologies|stack|skills|technical skills|core competencies)$/',
        'languages' => '/^(langues?|languages?)$/',
        'certifications' => '/^(certifications?|certificats?|certificates?|licenses?|accreditations?)$/',
        'projects' => '/^(projets?|projets cles|projets realises|portfolio|projects?|key projects)$/',
        'publications' => '/^(publications?|articles?|papers?)$/',
        'achievements' => '/^(realisations?|distinctions?|prix|recompenses?|achievements?|awards?|honors?)$/',
        'interests' => "/^(centres d'?interet|loisirs?|hobbies?|interets?|interests?)$/",
        'references' => '/^(references?|recommandations?)$/',
    ];
    foreach ($map as $id => $re) {
        if (preg_match($re, $clean)) {
            return $id;
        }
    }
    return null;
}

function cvSqlExtractFromPlainText(string $rawText, string $fileName = ''): array
{
    $normalized = str_replace("\r\n", "\n", substr($rawText, 0, CV_SQL_MAX_INPUT_CHARS));
    $rawLines = preg_split('/\n/', $normalized) ?: [];
    $lines = [];
    foreach ($rawLines as $l) {
        $t = trim($l);
        if ($t !== '') {
            $lines[] = $t;
        }
    }

    $titleBase = $fileName !== '' ? 'CV — ' . pathinfo($fileName, PATHINFO_FILENAME) : 'CV importé (SQL sans IA)';
    $payload = cvSqlEmptyPayload($titleBase);

    if (preg_match('/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/', $normalized, $em)) {
        $payload['personal']['email'] = $em[0];
    }
    if (preg_match('/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i', $normalized, $li)) {
        $payload['personal']['linkedin'] = str_starts_with(strtolower($li[0]), 'http') ? $li[0] : 'https://' . $li[0];
    }

    $buckets = ['header' => []];
    $current = 'header';
    foreach ($lines as $line) {
        $heading = cvSqlDetectHeading($line);
        if ($heading !== null) {
            $current = $heading;
            if (!isset($buckets[$current])) {
                $buckets[$current] = [];
            }
            continue;
        }
        $buckets[$current][] = $line;
    }

    $headerLines = $buckets['header'];
    $headerText = implode("\n", $headerLines);
    if (preg_match('/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){3,5}\d{2,4}/', $headerText !== '' ? $headerText : $normalized, $ph)) {
        $digits = preg_replace('/\D/', '', $ph[0]) ?? '';
        if (strlen($digits) >= 8 && strlen($digits) <= 15) {
            $payload['personal']['phone'] = trim($ph[0]);
        }
    }

    $identity = [];
    foreach ($headerLines as $cand) {
        if (str_contains($cand, '@') || stripos($cand, 'linkedin.com') !== false) {
            continue;
        }
        if (preg_match_all('/\d/', $cand) >= 7) {
            continue;
        }
        if (strlen($cand) >= 3 && strlen($cand) <= 75) {
            $identity[] = $cand;
        }
    }
    if (isset($identity[0])) {
        $payload['personal']['fullName'] = $identity[0];
        $payload['docTitle'] = 'CV — ' . $identity[0];
    }
    if (isset($identity[1])) {
        $payload['personal']['title'] = $identity[1];
    }
    if (isset($identity[2])) {
        $payload['personal']['location'] = $identity[2];
    }

    if (!empty($buckets['profile'])) {
        $payload['personal']['summary'] = implode(' ', $buckets['profile']);
    }

    $dateRangeRe = '/((?:\d{2}\/)?(?:19|20)\d{2})\s*(?:[-–—àa\/]|to)\s*((?:\d{2}\/)?(?:19|20)\d{2}|present|présent|actuel(?:lement)?|current|now|en cours)/iu';
    $parseExp = static function (array $blockLines) use ($dateRangeRe): array {
        $out = [];
        $cur = null;
        $flush = static function () use (&$cur, &$out): void {
            if ($cur === null) {
                return;
            }
            $desc = trim(implode("\n", $cur['bullets']));
            if ($cur['role'] !== '' || $cur['company'] !== '' || $desc !== '') {
                $out[] = [
                    'role' => $cur['role'],
                    'company' => $cur['company'],
                    'location' => $cur['location'],
                    'period' => $cur['period'],
                    'description' => $desc,
                ];
            }
            $cur = null;
        };
        foreach ($blockLines as $line) {
            if (preg_match('/^([•\-–—*▪◦·]|(\d+\.))\s+(.+)$/u', $line, $bm)) {
                if ($cur === null) {
                    $cur = ['role' => '', 'company' => '', 'location' => '', 'period' => '', 'bullets' => []];
                }
                $cur['bullets'][] = trim($bm[3]);
                continue;
            }
            $hasRange = preg_match($dateRangeRe, $line, $rm) === 1;
            if ($hasRange || $cur === null) {
                if ($cur !== null && ($cur['role'] !== '' || $cur['company'] !== '' || !empty($cur['bullets']))) {
                    $flush();
                }
                $period = $hasRange ? trim($rm[0]) : '';
                $clean = $period !== '' ? trim(str_replace($period, '', $line)) : $line;
                $parts = array_values(array_filter(array_map(
                    static fn (string $p): string => trim($p, " -–—|,()"),
                    preg_split('/\s*[|·]\s*|\s+[–—-]\s+|\s+@\s+|\s+chez\s+/iu', $clean) ?: []
                )));
                $cur = [
                    'role' => $parts[0] ?? '',
                    'company' => $parts[1] ?? '',
                    'location' => $parts[2] ?? '',
                    'period' => $period,
                    'bullets' => [],
                ];
            } else {
                $cur['bullets'][] = $line;
            }
        }
        $flush();
        return $out;
    };

    $payload['experiences'] = $parseExp($buckets['experiences'] ?? []);
    $payload['internships'] = $parseExp($buckets['internships'] ?? []);
    $payload['volunteering'] = $parseExp($buckets['volunteering'] ?? []);

    foreach ($buckets['education'] ?? [] as $line) {
        $year = '';
        if (preg_match($dateRangeRe, $line, $rm) || preg_match('/\b((?:19|20)\d{2})\b/', $line, $rm)) {
            $year = trim($rm[0]);
        }
        $clean = $year !== '' ? trim(str_replace($year, '', $line)) : $line;
        $parts = array_values(array_filter(array_map(
            static fn (string $p): string => trim($p, " -–—|,()"),
            preg_split('/\s*[|·]\s*|\s+[–—-]\s+/u', $clean) ?: []
        )));
        if (!empty($parts)) {
            $payload['education'][] = [
                'degree' => $parts[0] ?? '',
                'school' => $parts[1] ?? '',
                'year' => $year,
                'details' => implode(' · ', array_slice($parts, 2)),
            ];
        }
    }

    $seenSkills = [];
    foreach ($buckets['skills'] ?? [] as $line) {
        $clean = trim((string) preg_replace('/^[•\-–—*▪◦·]\s*/u', '', $line));
        $tokens = preg_split('/[,;|•·\/]+/u', $clean) ?: [];
        foreach ($tokens as $tok) {
            $name = trim($tok);
            if (strlen($name) < 2 || strlen($name) > 50) {
                continue;
            }
            $k = strtolower($name);
            if (isset($seenSkills[$k])) {
                continue;
            }
            $seenSkills[$k] = true;
            $payload['skills'][] = ['name' => $name, 'level' => 4];
            if (count($payload['skills']) >= 40) {
                break 2;
            }
        }
    }

    foreach ($buckets['languages'] ?? [] as $line) {
        $parts = preg_split('/[,;|•·]+/u', (string) preg_replace('/^[•\-–—*▪◦·]\s*/u', '', $line)) ?: [];
        foreach ($parts as $p) {
            $p = trim($p);
            if (preg_match('/^([^(:\-–—]+?)(?:\s*[:\-–—(]\s*([^)]+?)\s*\)?)?$/u', $p, $lm)) {
                $name = trim($lm[1]);
                if ($name !== '' && strlen($name) <= 32) {
                    $payload['languages'][] = ['name' => $name, 'level' => trim($lm[2] ?? '')];
                }
            }
        }
    }

    foreach ($buckets['certifications'] ?? [] as $line) {
        $clean = trim((string) preg_replace('/^[•\-–—*▪◦·]\s*/u', '', $line));
        $year = preg_match('/\b((?:19|20)\d{2})\b/', $clean, $ym) ? $ym[1] : '';
        $parts = array_values(array_filter(array_map('trim', preg_split('/\s*[|·]\s*|\s+[–—-]\s+/u', str_replace($year, '', $clean)) ?: [])));
        if (!empty($parts)) {
            $payload['certifications'][] = ['title' => $parts[0] ?? '', 'issuer' => $parts[1] ?? '', 'year' => $year];
        }
    }

    foreach ($buckets['interests'] ?? [] as $line) {
        $parts = preg_split('/[,;|•·]+/u', (string) preg_replace('/^[•\-–—*▪◦·]\s*/u', '', $line)) ?: [];
        foreach ($parts as $p) {
            $p = trim($p);
            if ($p !== '') {
                $payload['interests'][] = $p;
            }
        }
    }

    $warnings = [];
    if ($payload['personal']['fullName'] === '' && empty($payload['experiences']) && empty($payload['skills'])) {
        $warnings[] = 'Peu de rubriques standard détectées automatiquement. Vérifiez les champs ci-dessous avant de créer le CV.';
    }

    return [
        'structuredCv' => $payload,
        'filledSections' => cvSqlFilledSections($payload),
        'mode' => 'text-rules',
        'detectedTables' => ['cv_documents (text-rules)'],
        'sqlPreview' => cvSqlGenerateInsertPreview($payload),
        'warnings' => $warnings,
    ];
}

function cvSqlExtractDocxText(string $tmpPath): string
{
    if (!class_exists('ZipArchive')) {
        return '';
    }
    $zip = new ZipArchive();
    if ($zip->open($tmpPath) !== true) {
        return '';
    }
    $xml = $zip->getFromName('word/document.xml');
    $zip->close();
    if (!is_string($xml) || $xml === '') {
        return '';
    }
    $xml = (string) preg_replace('/<\/w:p>/i', "\n", $xml);
    $xml = (string) preg_replace('/<w:tab\/>/i', "\t", $xml);
    $xml = (string) preg_replace('/<w:br[^>]*\/>/i', "\n", $xml);
    return trim(html_entity_decode(strip_tags($xml), ENT_QUOTES | ENT_XML1, 'UTF-8'));
}

function cvSqlExtractPdfText(string $buffer): string
{
    $chunks = [];
    $offset = 0;
    $len = strlen($buffer);
    while (preg_match('/stream\r?\n/', $buffer, $m, PREG_OFFSET_CAPTURE, $offset)) {
        $start = (int) $m[0][1] + strlen($m[0][0]);
        $end = strpos($buffer, 'endstream', $start);
        if ($end === false) {
            break;
        }
        $rawEnd = $end;
        while ($rawEnd > $start && ($buffer[$rawEnd - 1] === "\n" || $buffer[$rawEnd - 1] === "\r")) {
            $rawEnd--;
        }
        $headerSlice = substr($buffer, max(0, (int) $m[0][1] - 256), 256);
        $slice = substr($buffer, $start, $rawEnd - $start);
        $content = str_contains($headerSlice, '/FlateDecode')
            ? @gzuncompress($slice, CV_SQL_MAX_INFLATED_BYTES)
            : $slice;
        if (is_string($content) && str_contains($content, 'BT') && str_contains($content, 'ET')) {
            if (preg_match_all('/\((?:[^()\\\\]|\\\\.)*\)\s*Tj|\[(?:[^\]\\\\]|\\\\.)*\]\s*TJ/', $content, $ops)) {
                $line = '';
                foreach ($ops[0] as $op) {
                    if (preg_match_all('/\(([^()\\\\]*(?:\\\\.[^()\\\\]*)*)\)/', $op, $lits)) {
                        $line .= implode('', $lits[1]) . ' ';
                    }
                }
                $line = trim((string) preg_replace('/\s+/', ' ', str_replace(['\\(', '\\)', '\\\\'], ['(', ')', '\\'], $line)));
                if ($line !== '') {
                    $chunks[] = $line;
                }
            }
        }
        $offset = $end + 9;
    }
    return trim(str_replace("\0", '', implode("\n", $chunks)));
}

function handleCvSqlExtract(): never
{
    $contentType = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
    $isMultipart = str_contains($contentType, 'multipart/form-data');

    $rawText = '';
    $fileName = 'saisie-directe';
    $sourceFormat = 'Texte / SQL collé (Sans IA)';

    if (!$isMultipart) {
        $body = readJsonBody();
        $rawText = isset($body['rawText']) && is_string($body['rawText']) ? $body['rawText'] : '';
        $fileName = isset($body['fileName']) && is_string($body['fileName']) && trim($body['fileName']) !== ''
            ? basename(trim($body['fileName']))
            : 'saisie-directe';
        $lower = strtolower($fileName);
        if (str_ends_with($lower, '.sql')) {
            $sourceFormat = 'SQL (.sql · Sans IA)';
        } elseif (str_ends_with($lower, '.json')) {
            $sourceFormat = 'JSON (.json · Sans IA)';
        }
    } else {
        if (!isset($_FILES['file']) || !is_array($_FILES['file'])) {
            sendJson(400, ['error' => 'Aucun fichier reçu.']);
        }
        $file = $_FILES['file'];
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            sendJson(400, ['error' => 'Erreur lors de la réception du fichier.']);
        }
        $size = (int) ($file['size'] ?? 0);
        if ($size > CV_SQL_MAX_FILE_BYTES) {
            sendJson(413, ['error' => 'Le fichier dépasse la taille maximale autorisée de 10 Mo.']);
        }
        $tmpPath = (string) ($file['tmp_name'] ?? '');
        $fileName = basename((string) ($file['name'] ?? 'cv-importe'));
        $ext = strtolower((string) pathinfo($fileName, PATHINFO_EXTENSION));

        if ($ext === 'doc') {
            sendJson(422, ['error' => 'Le format Word ancien (.doc) n’est pas lisible directement. Enregistrez-le en .docx, .pdf texte, .txt ou .sql.']);
        }
        if (!in_array($ext, ['sql', 'json', 'txt', 'docx', 'pdf'], true)) {
            sendJson(415, ['error' => 'Format non pris en charge sans IA. Importez un fichier .sql, .json, .txt, .docx ou .pdf texte.']);
        }

        if ($ext === 'docx') {
            $rawText = cvSqlExtractDocxText($tmpPath);
            $sourceFormat = 'Word (.docx · Sans IA)';
        } elseif ($ext === 'pdf') {
            $buf = @file_get_contents($tmpPath);
            $rawText = is_string($buf) ? cvSqlExtractPdfText($buf) : '';
            $sourceFormat = 'PDF texte (Sans IA)';
            if (strlen(trim($rawText)) < 20) {
                sendJson(422, ['error' => 'Ce PDF semble scanné (image sans texte intégrable) ou protégé. Utilisez un fichier .docx / .sql / .txt ou passez sur l’onglet « Agents IA (OCR & Groq) ».']);
            }
        } else {
            $buf = @file_get_contents($tmpPath);
            $rawText = is_string($buf) ? $buf : '';
            $sourceFormat = match ($ext) {
                'sql' => 'SQL (.sql · Sans IA)',
                'json' => 'JSON (.json · Sans IA)',
                default => 'Texte (.txt · Sans IA)',
            };
        }
    }

    $trimmed = trim($rawText);
    if (strlen($trimmed) < 10) {
        sendJson(400, ['error' => 'Aucun contenu exploitable trouvé. Fournissez un fichier lisible (.sql, .json, .txt, .docx, .pdf texte) ou collez votre CV/SQL.']);
    }

    $lowerName = strtolower($fileName);
    if (str_ends_with($lowerName, '.json') || (str_starts_with($trimmed, '{') && str_ends_with($trimmed, '}'))) {
        $decoded = json_decode(substr($trimmed, 0, CV_SQL_MAX_INPUT_CHARS), true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            $candidate = isset($decoded['structuredCv']) && is_array($decoded['structuredCv']) ? $decoded['structuredCv'] : $decoded;
            $norm = cvSqlNormalizePayload($candidate);
            $result = [
                'structuredCv' => $norm,
                'filledSections' => cvSqlFilledSections($norm),
                'mode' => 'json',
                'detectedTables' => ['cv_documents (json)'],
                'sqlPreview' => cvSqlGenerateInsertPreview($norm),
                'warnings' => [],
            ];
        } else {
            $result = cvSqlExtractFromPlainText($trimmed, $fileName);
        }
    } elseif (
        str_ends_with($lowerName, '.sql')
        || preg_match('/\bINSERT\s+(?:IGNORE\s+|OR\s+REPLACE\s+)?INTO\s+[`"]?[a-zA-Z0-9_.]+[`"]?\s*\([^)]+\)\s*VALUES\s*\(/i', $trimmed)
    ) {
        $result = cvSqlExtractFromSqlText($trimmed);
    } else {
        $result = cvSqlExtractFromPlainText($trimmed, $fileName);
    }

    $lines = array_filter(preg_split('/\r?\n/', $trimmed) ?: [], static fn (string $l): bool => trim($l) !== '');

    sendJson(200, [
        'extractedText' => substr($trimmed, 0, 100000),
        'fileName' => $fileName,
        'sourceFormat' => $sourceFormat,
        'charCount' => strlen($trimmed),
        'lineCount' => count($lines),
        'extractionMode' => $result['mode'],
        'detectedTables' => $result['detectedTables'],
        'sqlPreview' => $result['sqlPreview'],
        'warnings' => $result['warnings'],
        'structuredCv' => $result['structuredCv'],
        'filledSections' => $result['filledSections'],
        'aiUsed' => false,
    ]);
}
