<?php
declare(strict_types=1);

const MCP_VALID_CV_TEMPLATE_IDS = [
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
    'sarah-bordeaux',
    'henson-sable',
    'executive-bandeau',
    'anderson-terracotta',
    'baxter-cyan',
    'saleh-slate',
    'morgan-royal',
    'espresso-editorial',
    'terracotta-wave',
    'solar-studio',
    'forest-split',
    'architect-yellow',
    'berry-editorial',
    'slate-executive',
];

const MCP_EXT_STRING_LIST_KEYS = ['publications', 'achievements', 'interests', 'valuesTicker'];
const MCP_EXT_CV_COLLECTIONS = ['projects', 'experiences', 'internships', 'volunteering', 'education', 'skills', 'languages', 'certifications'];

function getExtendedMcpToolDefinitionsPhp(): array
{
    return [
        [
            'name' => 'update_portfolio_contact_links',
            'description' => 'Met à jour uniquement les coordonnées de contact (e-mail, téléphone, localisation, LinkedIn, site web) sans écraser la bio ni le titre.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'email' => ['type' => 'string', 'maxLength' => 160],
                    'phone' => ['type' => 'string', 'maxLength' => 60],
                    'location' => ['type' => 'string', 'maxLength' => 140],
                    'linkedin' => ['type' => 'string', 'maxLength' => 300],
                    'website' => ['type' => 'string', 'maxLength' => 300],
                ],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_portfolio_summary',
            'description' => 'Met à jour uniquement le résumé ou la biographie professionnelle affichée sur le CV en ligne.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'summary' => ['type' => 'string', 'maxLength' => 2000],
                ],
                'required' => ['portfolioId', 'summary'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_portfolio_social_links',
            'description' => 'Fusionne ou remplace les liens des réseaux sociaux du Héro (linkedin, github, twitter, instagram, website, behance) avec validation d’URL.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'replaceAll' => ['type' => 'boolean'],
                    'linkedin' => ['type' => 'string', 'maxLength' => 400],
                    'github' => ['type' => 'string', 'maxLength' => 400],
                    'twitter' => ['type' => 'string', 'maxLength' => 400],
                    'instagram' => ['type' => 'string', 'maxLength' => 400],
                    'website' => ['type' => 'string', 'maxLength' => 400],
                    'behance' => ['type' => 'string', 'maxLength' => 400],
                ],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_portfolio_values_ticker',
            'description' => 'Ajoute, retire ou remplace les mots-clés du bandeau défilant (valuesTicker) du portfolio.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'mode' => ['type' => 'string', 'enum' => ['replace', 'add', 'remove']],
                    'items' => ['type' => 'array', 'items' => ['type' => 'string', 'maxLength' => 60], 'maxItems' => 24],
                ],
                'required' => ['portfolioId', 'items'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_portfolio_slug_and_title',
            'description' => 'Renomme le titre affiché et/ou le lien personnalisé (slug) d’un CV en ligne avec normalisation automatique.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'title' => ['type' => 'string', 'maxLength' => 140],
                    'slug' => ['type' => 'string', 'minLength' => 3, 'maxLength' => 60],
                ],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'set_portfolio_palette',
            'description' => 'Applique une palette officielle (solaire, ambre, cobalt, emeraude, carmin, monochrome) et réinitialise optionnellement la couleur d’accent personnalisée.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'paletteId' => ['type' => 'string', 'enum' => MCP_VALID_PALETTES],
                    'clearCustomAccent' => ['type' => 'boolean'],
                ],
                'required' => ['portfolioId', 'paletteId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'set_portfolio_accent_color',
            'description' => 'Modifie uniquement la couleur d’accent hexadécimale (#RRGGBB) du portfolio (chaîne vide pour revenir à la palette).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'accentColor' => ['type' => 'string', 'maxLength' => 12],
                ],
                'required' => ['portfolioId', 'accentColor'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'set_portfolio_typography',
            'description' => 'Modifie la paire de polices (fontPairing) et/ou la densité verticale (density) du portfolio.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'fontPairing' => ['type' => 'string', 'enum' => MCP_VALID_FONTS],
                    'density' => ['type' => 'string', 'enum' => MCP_VALID_DENSITIES],
                ],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'set_portfolio_color_mode',
            'description' => 'Bascule le mode d’apparence du portfolio entre auto, light (clair) et dark (sombre).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'colorMode' => ['type' => 'string', 'enum' => MCP_VALID_COLOR_MODES],
                ],
                'required' => ['portfolioId', 'colorMode'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'set_portfolio_layout_style',
            'description' => 'Modifie les arrondis (radius), le nombre de colonnes des projets (2 ou 3) et la disposition (grid, bento, list).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'radius' => ['type' => 'string', 'enum' => MCP_VALID_RADII],
                    'gridColumns' => ['type' => 'number', 'enum' => [2, 3]],
                    'projectLayout' => ['type' => 'string', 'enum' => MCP_VALID_PROJECT_LAYOUTS],
                ],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'apply_section_animation',
            'description' => 'Applique une configuration d’animation précise (entrée, survol, ambiance, durée, délai, easing) à une section ou à toutes les sections.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'applyToAll' => ['type' => 'boolean'],
                    'animation' => ['type' => 'object'],
                ],
                'required' => ['portfolioId', 'animation'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'reset_portfolio_animations',
            'description' => 'Désactive toutes les animations globales et par section du portfolio pour un rendu statique instantané.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => ['portfolioId' => ['type' => 'string']],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'rename_navbar_item',
            'description' => 'Renomme le libellé d’un lien de section dans la barre de navigation du CV en ligne.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'label' => ['type' => 'string', 'minLength' => 1, 'maxLength' => 32],
                ],
                'required' => ['portfolioId', 'sectionId', 'label'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'toggle_navbar_item_visibility',
            'description' => 'Affiche ou masque une ancre de section dans la barre de navigation du CV en ligne.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'hidden' => ['type' => 'boolean'],
                ],
                'required' => ['portfolioId', 'sectionId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'reorder_navbar_items',
            'description' => 'Réordonne les liens de sections dans la barre de navigation selon orderedSectionIds.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'orderedSectionIds' => ['type' => 'array', 'items' => ['type' => 'string'], 'minItems' => 1],
                ],
                'required' => ['portfolioId', 'orderedSectionIds'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_section_title_subtitle',
            'description' => 'Modifie rapidement le titre et/ou le sous-titre d’une section existante.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'title' => ['type' => 'string', 'maxLength' => 120],
                    'subtitle' => ['type' => 'string', 'maxLength' => 260],
                ],
                'required' => ['portfolioId', 'sectionId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_section_visual_style',
            'description' => 'Met à jour le style visuel d’une section (fond, dégradé, couleurs, alignement, espacement, largeur, arrondis, colonnes, séparateur, eyebrow, badgeText).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'merge' => ['type' => 'boolean'],
                    'visualStyle' => ['type' => 'object'],
                ],
                'required' => ['portfolioId', 'sectionId', 'visualStyle'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_section_layout',
            'description' => 'Change uniquement la disposition (layout) d’une section existante.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'layout' => ['type' => 'string', 'enum' => MCP_VALID_SECTION_LAYOUTS],
                ],
                'required' => ['portfolioId', 'sectionId', 'layout'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'move_section_to_position',
            'description' => 'Déplace une section vers une position exacte (index 0 = tout en haut).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'position' => ['type' => 'number', 'minimum' => 0],
                ],
                'required' => ['portfolioId', 'sectionId', 'position'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'enable_only_sections',
            'description' => 'Active uniquement les sections listées dans sectionIds et masque toutes les autres sections du portfolio.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionIds' => ['type' => 'array', 'items' => ['type' => 'string'], 'minItems' => 1],
                ],
                'required' => ['portfolioId', 'sectionIds'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'reorder_collection_items',
            'description' => 'Réordonne les éléments d’une collection (projects, experiences, skills, services, stats, experts, testimonials, education, etc.) selon orderedIds.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'collection' => ['type' => 'string', 'enum' => MCP_VALID_ITEM_COLLECTIONS],
                    'orderedIds' => ['type' => 'array', 'items' => ['type' => 'string'], 'minItems' => 1],
                ],
                'required' => ['portfolioId', 'collection', 'orderedIds'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'add_string_list_entry',
            'description' => 'Ajoute une entrée dans une liste texte du portfolio (publications, achievements, interests ou valuesTicker).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'listName' => ['type' => 'string', 'enum' => MCP_EXT_STRING_LIST_KEYS],
                    'value' => ['type' => 'string', 'minLength' => 1, 'maxLength' => 300],
                    'insertAt' => ['type' => 'number', 'minimum' => 0],
                ],
                'required' => ['portfolioId', 'listName', 'value'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'remove_string_list_entry',
            'description' => 'Retire une entrée d’une liste texte (publications, achievements, interests, valuesTicker) par index ou texte exact.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'listName' => ['type' => 'string', 'enum' => MCP_EXT_STRING_LIST_KEYS],
                    'index' => ['type' => 'number', 'minimum' => 0],
                    'value' => ['type' => 'string', 'maxLength' => 300],
                ],
                'required' => ['portfolioId', 'listName'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_portfolio_references',
            'description' => 'Met à jour le texte libre de la rubrique Références du portfolio.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'references' => ['type' => 'string', 'maxLength' => 1000],
                ],
                'required' => ['portfolioId', 'references'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_project_metadata',
            'description' => 'Met à jour uniquement les métadonnées d’un projet (category, linkUrl, tags, imageId) sans modifier son titre ni sa description CV.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'projectId' => ['type' => 'string'],
                    'category' => ['type' => 'string', 'maxLength' => 80],
                    'linkUrl' => ['type' => 'string', 'maxLength' => 500],
                    'tags' => ['type' => 'array', 'items' => ['type' => 'string', 'maxLength' => 40], 'maxItems' => 10],
                    'imageId' => ['type' => 'string', 'maxLength' => 80],
                ],
                'required' => ['portfolioId', 'projectId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'bulk_upsert_skills',
            'description' => 'Ajoute ou met à jour plusieurs compétences en une seule révision atomique (fusion insensible à la casse par nom).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'skills' => ['type' => 'array', 'minItems' => 1, 'maxItems' => 40, 'items' => ['type' => 'object']],
                ],
                'required' => ['portfolioId', 'skills'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'set_portfolio_image_label',
            'description' => 'Renomme la légende (label) d’une image existante dans la galerie du portfolio.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'imageId' => ['type' => 'string'],
                    'label' => ['type' => 'string', 'minLength' => 1, 'maxLength' => 100],
                ],
                'required' => ['portfolioId', 'imageId', 'label'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'clear_portfolio_gallery',
            'description' => 'Supprime toutes les images de la galerie et nettoie les références imageId orphelines. Requiert confirmClear: true.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'confirmClear' => ['type' => 'boolean'],
                ],
                'required' => ['portfolioId', 'confirmClear'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'update_cv_document_template',
            'description' => 'Change le modèle A4 (templateId) et/ou la couleur d’accent du CV associé au snapshot (vérifie les modèles payants débloqués).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'templateId' => ['type' => 'string', 'enum' => MCP_VALID_CV_TEMPLATE_IDS],
                    'accentOverride' => ['type' => 'string', 'maxLength' => 12],
                ],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
        [
            'name' => 'mark_all_messages_read',
            'description' => 'Marque tous les messages recruteurs non lus d’un CV en ligne comme lus en une seule opération.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => ['portfolioId' => ['type' => 'string']],
                'required' => ['portfolioId'],
                'additionalProperties' => false,
            ],
        ],
    ];
}

function sanitizePortfolioSlugExtPhp(string $raw): string
{
    $s = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $raw);
    if (!is_string($s)) {
        $s = $raw;
    }
    $s = strtolower($s);
    $s = (string) preg_replace('/[^a-z0-9]+/', '-', $s);
    $s = trim($s, '-');
    return rtrim(substr($s, 0, 60), '-');
}

function requirePortfolioRowExtPhp(PDO $pdo, string $userId, array $args): array
{
    $id = clampStringPhp($args['portfolioId'] ?? null, 120);
    if ($id === null || $id === '') {
        throw new McpPhpToolError('Le paramètre portfolioId est requis. ' . MCP_SELECTION_REQUIRED_MESSAGE);
    }
    $row = findUserOnlineCvPhp($pdo, $userId, $id);
    if (!$row) {
        throw new McpPhpToolError('Portfolio introuvable dans votre espace.', -32004);
    }
    return $row;
}

function normalizeNavbarItemsExtPhp(array $portfolio, array $sections): array
{
    $secTitles = [];
    foreach ($sections as $s) {
        if (is_array($s) && !empty($s['id'])) {
            $secTitles[(string) $s['id']] = (string) ($s['title'] ?? 'Section');
        }
    }
    $current = is_array($portfolio['navbar'] ?? null) ? $portfolio['navbar'] : [
        'enabled' => true,
        'style' => 'floating',
        'showBrand' => true,
        'showContactButton' => true,
        'contactLabel' => 'Contact',
        'surface' => 'glass',
        'radius' => 'pill',
        'showScrollSpy' => true,
        'items' => [],
        'customLinks' => [],
    ];
    $items = [];
    $seen = [];
    $rawItems = is_array($current['items'] ?? null) ? $current['items'] : [];
    foreach ($rawItems as $it) {
        if (!is_array($it)) continue;
        $sid = trim((string) ($it['sectionId'] ?? ''));
        if ($sid === '' || isset($seen[$sid]) || !isset($secTitles[$sid])) continue;
        $seen[$sid] = true;
        $lbl = clampStringPhp($it['label'] ?? null, 32);
        $items[] = [
            'sectionId' => $sid,
            'label' => ($lbl !== null && $lbl !== '') ? $lbl : mb_substr($secTitles[$sid], 0, 32, 'UTF-8'),
            'hidden' => !empty($it['hidden']),
        ];
    }
    foreach ($secTitles as $sid => $stitle) {
        if (isset($seen[$sid])) continue;
        $items[] = [
            'sectionId' => $sid,
            'label' => mb_substr($stitle, 0, 32, 'UTF-8'),
            'hidden' => false,
        ];
    }
    $current['items'] = $items;
    return $current;
}

function reorderByIdsExtPhp(array $items, array $orderedIds): array
{
    $byId = [];
    foreach ($items as $item) {
        if (is_array($item) && isset($item['id'])) {
            $byId[(string) $item['id']] = $item;
        }
    }
    $result = [];
    $used = [];
    foreach ($orderedIds as $rawId) {
        if (!is_string($rawId)) continue;
        if (isset($used[$rawId]) || !isset($byId[$rawId])) continue;
        $result[] = $byId[$rawId];
        $used[$rawId] = true;
    }
    foreach ($items as $item) {
        if (!is_array($item) || !isset($item['id'])) continue;
        $id = (string) $item['id'];
        if (!isset($used[$id])) {
            $result[] = $item;
        }
    }
    return $result;
}

function executeExtendedMcpToolPhp(
    PDO $pdo,
    string $userId,
    ?string $tokenId,
    string $toolName,
    array $args
): ?array {
    switch ($toolName) {
        case 'update_portfolio_contact_links': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $ctx = getPortfolioContextPhp($row);
            $personal = is_array($ctx['snapshot']['personal'] ?? null) ? $ctx['snapshot']['personal'] : [];
            if (array_key_exists('email', $args)) $personal['email'] = clampStringPhp($args['email'], 160) ?? '';
            if (array_key_exists('phone', $args)) $personal['phone'] = clampStringPhp($args['phone'], 60) ?? '';
            if (array_key_exists('location', $args)) $personal['location'] = clampStringPhp($args['location'], 140) ?? '';
            if (array_key_exists('linkedin', $args)) $personal['linkedin'] = sanitizeSafeHttpUrlPhp($args['linkedin']) ?? '';
            if (array_key_exists('website', $args)) $personal['website'] = sanitizeSafeHttpUrlPhp($args['website']) ?? '';
            $ctx['snapshot']['personal'] = $personal;
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_contact_links', 'Coordonnées de contact mises à jour', $ctx['snapshot']);
            return [
                'updated' => true,
                'revisionId' => $saved['revisionId'],
                'contact' => [
                    'email' => (string) ($personal['email'] ?? ''),
                    'phone' => (string) ($personal['phone'] ?? ''),
                    'location' => (string) ($personal['location'] ?? ''),
                    'linkedin' => (string) ($personal['linkedin'] ?? ''),
                    'website' => (string) ($personal['website'] ?? ''),
                ],
            ];
        }

        case 'update_portfolio_summary': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $ctx = getPortfolioContextPhp($row);
            $summary = clampStringPhp($args['summary'] ?? '', 2000) ?? '';
            $personal = is_array($ctx['snapshot']['personal'] ?? null) ? $ctx['snapshot']['personal'] : [];
            $personal['summary'] = $summary;
            $ctx['snapshot']['personal'] = $personal;
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_summary', 'Résumé professionnel mis à jour', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'summary' => $summary];
        }

        case 'update_portfolio_social_links': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $ctx = getPortfolioContextPhp($row);
            $social = ($args['replaceAll'] ?? false) === true
                ? []
                : (is_array($ctx['portfolio']['socialLinks'] ?? null) ? $ctx['portfolio']['socialLinks'] : []);
            foreach (['linkedin', 'github', 'twitter', 'instagram', 'website', 'behance'] as $k) {
                if (array_key_exists($k, $args)) {
                    $clean = sanitizeSafeHttpUrlPhp($args[$k]);
                    if ($clean !== null && $clean !== '') {
                        $social[$k] = $clean;
                    } else {
                        unset($social[$k]);
                    }
                }
            }
            $ctx['portfolio']['socialLinks'] = $social;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_social_links', 'Liens sociaux mis à jour', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'socialLinks' => $social];
        }

        case 'update_portfolio_values_ticker': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $ctx = getPortfolioContextPhp($row);
            $mode = in_array($args['mode'] ?? 'replace', ['replace', 'add', 'remove'], true) ? (string) $args['mode'] : 'replace';
            $incoming = clampStringListPhp($args['items'] ?? [], 24, 60);
            $current = is_array($ctx['portfolio']['valuesTicker'] ?? null) ? array_values($ctx['portfolio']['valuesTicker']) : [];
            if ($mode === 'add') {
                $seen = [];
                foreach ($current as $c) $seen[strtolower((string) $c)] = true;
                foreach ($incoming as $it) {
                    $lk = strtolower($it);
                    if (!isset($seen[$lk])) {
                        $current[] = $it;
                        $seen[$lk] = true;
                    }
                }
                $next = array_slice($current, 0, 24);
            } elseif ($mode === 'remove') {
                $drop = [];
                foreach ($incoming as $it) $drop[strtolower($it)] = true;
                $next = array_values(array_filter($current, static fn ($c): bool => !isset($drop[strtolower((string) $c)])));
            } else {
                $next = $incoming;
            }
            $ctx['portfolio']['valuesTicker'] = $next;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_values_ticker', "Bandeau valeurs mis à jour ({$mode})", $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'valuesTicker' => $next];
        }

        case 'update_portfolio_slug_and_title': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $ctx = getPortfolioContextPhp($row);
            $nextMeta = [];
            if (isset($args['title']) && is_string($args['title'])) {
                $cleanTitle = clampStringPhp($args['title'], 140);
                if ($cleanTitle === null || $cleanTitle === '') {
                    throw new McpPhpToolError('Le titre ne peut pas être vide.');
                }
                $nextMeta['title'] = $cleanTitle;
                $ctx['snapshot']['docTitle'] = $cleanTitle;
            }
            if (isset($args['slug']) && is_string($args['slug'])) {
                $cleanSlug = sanitizePortfolioSlugExtPhp($args['slug']);
                if (strlen($cleanSlug) < 3) {
                    throw new McpPhpToolError('Le slug doit contenir au moins 3 caractères alphanumériques.');
                }
                $nextMeta['slug'] = $cleanSlug;
            }
            if (empty($nextMeta)) {
                throw new McpPhpToolError('Fournissez au moins title ou slug.');
            }
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_slug_and_title', 'Identifiant mis à jour', $ctx['snapshot'], $nextMeta);
            return [
                'updated' => true,
                'revisionId' => $saved['revisionId'],
                'portfolio' => formatPortfolioSummaryPhp($saved['onlineCv']),
            ];
        }

        case 'set_portfolio_palette': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $paletteId = (string) ($args['paletteId'] ?? '');
            if (!in_array($paletteId, MCP_VALID_PALETTES, true)) {
                throw new McpPhpToolError('Palette invalide.');
            }
            $ctx = getPortfolioContextPhp($row);
            $style = is_array($ctx['portfolio']['style'] ?? null) ? $ctx['portfolio']['style'] : [];
            $style['paletteId'] = $paletteId;
            if (($args['clearCustomAccent'] ?? false) === true) {
                unset($style['accentColor']);
            }
            $ctx['portfolio']['style'] = $style;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'set_palette', "Palette définie : {$paletteId}", $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'style' => $style];
        }

        case 'set_portfolio_accent_color': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $raw = trim((string) ($args['accentColor'] ?? ''));
            $cleanHex = null;
            if ($raw !== '') {
                $cleanHex = normalizeHexColorPhp($raw);
                if ($cleanHex === null) {
                    throw new McpPhpToolError('Couleur hexadécimale invalide (format attendu : #RRGGBB).');
                }
            }
            $ctx = getPortfolioContextPhp($row);
            $style = is_array($ctx['portfolio']['style'] ?? null) ? $ctx['portfolio']['style'] : [];
            if ($cleanHex !== null) {
                $style['accentColor'] = $cleanHex;
            } else {
                unset($style['accentColor']);
            }
            $ctx['portfolio']['style'] = $style;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'set_accent_color', $cleanHex ? "Couleur d’accent : {$cleanHex}" : 'Couleur d’accent réinitialisée', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'accentColor' => $cleanHex, 'style' => $style];
        }

        case 'set_portfolio_typography': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $ctx = getPortfolioContextPhp($row);
            $style = is_array($ctx['portfolio']['style'] ?? null) ? $ctx['portfolio']['style'] : [];
            $changed = false;
            if (array_key_exists('fontPairing', $args)) {
                $fp = (string) $args['fontPairing'];
                if (!in_array($fp, MCP_VALID_FONTS, true)) throw new McpPhpToolError('Paire de polices invalide.');
                $style['fontPairing'] = $fp;
                $changed = true;
            }
            if (array_key_exists('density', $args)) {
                $d = (string) $args['density'];
                if (!in_array($d, MCP_VALID_DENSITIES, true)) throw new McpPhpToolError('Densité invalide.');
                $style['density'] = $d;
                $changed = true;
            }
            if (!$changed) throw new McpPhpToolError('Fournissez fontPairing et/ou density.');
            $ctx['portfolio']['style'] = $style;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'set_typography', 'Typographie et densité mises à jour', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'style' => $style];
        }

        case 'set_portfolio_color_mode': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $mode = (string) ($args['colorMode'] ?? '');
            if (!in_array($mode, MCP_VALID_COLOR_MODES, true)) {
                throw new McpPhpToolError('Mode de couleur invalide (auto, light ou dark).');
            }
            $ctx = getPortfolioContextPhp($row);
            $style = is_array($ctx['portfolio']['style'] ?? null) ? $ctx['portfolio']['style'] : [];
            $style['colorMode'] = $mode;
            $ctx['portfolio']['style'] = $style;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'set_color_mode', "Mode couleur : {$mode}", $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'colorMode' => $mode, 'style' => $style];
        }

        case 'set_portfolio_layout_style': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $ctx = getPortfolioContextPhp($row);
            $style = is_array($ctx['portfolio']['style'] ?? null) ? $ctx['portfolio']['style'] : [];
            $changed = false;
            if (array_key_exists('radius', $args)) {
                $r = (string) $args['radius'];
                if (!in_array($r, MCP_VALID_RADII, true)) throw new McpPhpToolError('Arrondis invalides.');
                $style['radius'] = $r;
                $changed = true;
            }
            if (array_key_exists('gridColumns', $args)) {
                $cols = (int) $args['gridColumns'];
                if ($cols !== 2 && $cols !== 3) throw new McpPhpToolError('gridColumns doit être 2 ou 3.');
                $style['gridColumns'] = $cols;
                $changed = true;
            }
            if (array_key_exists('projectLayout', $args)) {
                $pl = (string) $args['projectLayout'];
                if (!in_array($pl, MCP_VALID_PROJECT_LAYOUTS, true)) throw new McpPhpToolError('Disposition projets invalide.');
                $style['projectLayout'] = $pl;
                $changed = true;
            }
            if (!$changed) throw new McpPhpToolError('Fournissez radius, gridColumns ou projectLayout.');
            $ctx['portfolio']['style'] = $style;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'set_layout_style', 'Style de grille et arrondis mis à jour', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'style' => $style];
        }

        case 'apply_section_animation': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $anim = sanitizeSectionAnimationPhp($args['animation'] ?? null);
            if ($anim === null) throw new McpPhpToolError('Configuration d’animation invalide ou vide.');
            $applyAll = ($args['applyToAll'] ?? false) === true;
            $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
            if (!$applyAll && ($sectionId === null || $sectionId === '')) {
                throw new McpPhpToolError('Fournissez sectionId ou applyToAll=true.');
            }
            $ctx = getPortfolioContextPhp($row);
            $touched = 0;
            foreach ($ctx['sections'] as &$sec) {
                if ($applyAll || (string) ($sec['id'] ?? '') === $sectionId) {
                    $existingAnim = is_array($sec['animation'] ?? null) ? $sec['animation'] : [];
                    $sec['animation'] = array_merge($existingAnim, $anim);
                    $touched++;
                }
            }
            unset($sec);
            if ($touched === 0) throw new McpPhpToolError('Section introuvable.', -32004);
            $ctx['portfolio']['sections'] = $ctx['sections'];
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'apply_section_animation', 'Animation de section appliquée', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'updatedSectionsCount' => $touched, 'animation' => $anim];
        }

        case 'reset_portfolio_animations': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $ctx = getPortfolioContextPhp($row);
            $motion = [
                'preset' => 'none',
                'defaultEntrance' => 'none',
                'defaultHover' => 'none',
                'scrollProgressBar' => false,
                'ambientBackground' => 'none',
            ];
            $ctx['portfolio']['motion'] = $motion;
            foreach ($ctx['sections'] as &$sec) {
                $sec['animation'] = ['entrance' => 'none', 'hover' => 'none', 'ambient' => 'none'];
            }
            unset($sec);
            $ctx['portfolio']['sections'] = $ctx['sections'];
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'reset_animations', 'Toutes les animations désactivées', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'motion' => $motion];
        }

        case 'rename_navbar_item': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
            $label = clampStringPhp($args['label'] ?? null, 32);
            if ($sectionId === null || $sectionId === '' || $label === null || $label === '') {
                throw new McpPhpToolError('Les paramètres sectionId et label sont requis.');
            }
            $ctx = getPortfolioContextPhp($row);
            $nav = normalizeNavbarItemsExtPhp($ctx['portfolio'], $ctx['sections']);
            $found = false;
            foreach ($nav['items'] as &$it) {
                if ((string) $it['sectionId'] === $sectionId) {
                    $it['label'] = $label;
                    $found = true;
                }
            }
            unset($it);
            if (!$found) throw new McpPhpToolError('Section introuvable dans ce portfolio.', -32004);
            $ctx['portfolio']['navbar'] = $nav;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'rename_navbar_item', "Lien de menu renommé : {$label}", $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'navbar' => $nav];
        }

        case 'toggle_navbar_item_visibility': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
            if ($sectionId === null || $sectionId === '') throw new McpPhpToolError('Le paramètre sectionId est requis.');
            $ctx = getPortfolioContextPhp($row);
            $nav = normalizeNavbarItemsExtPhp($ctx['portfolio'], $ctx['sections']);
            $found = false;
            $nextHidden = false;
            foreach ($nav['items'] as &$it) {
                if ((string) $it['sectionId'] === $sectionId) {
                    $nextHidden = array_key_exists('hidden', $args) ? (bool) $args['hidden'] : empty($it['hidden']);
                    $it['hidden'] = $nextHidden;
                    $found = true;
                }
            }
            unset($it);
            if (!$found) throw new McpPhpToolError('Section introuvable dans ce portfolio.', -32004);
            $ctx['portfolio']['navbar'] = $nav;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'toggle_navbar_item_visibility', $nextHidden ? 'Lien masqué' : 'Lien affiché', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'sectionId' => $sectionId, 'hidden' => $nextHidden, 'navbar' => $nav];
        }

        case 'reorder_navbar_items': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $ordered = is_array($args['orderedSectionIds'] ?? null) ? $args['orderedSectionIds'] : [];
            if (empty($ordered)) throw new McpPhpToolError('Fournissez orderedSectionIds.');
            $ctx = getPortfolioContextPhp($row);
            $nav = normalizeNavbarItemsExtPhp($ctx['portfolio'], $ctx['sections']);
            $bySec = [];
            foreach ($nav['items'] as $it) $bySec[(string) $it['sectionId']] = $it;
            $nextItems = [];
            $seen = [];
            foreach ($ordered as $sid) {
                if (!is_string($sid) || isset($seen[$sid]) || !isset($bySec[$sid])) continue;
                $nextItems[] = $bySec[$sid];
                $seen[$sid] = true;
            }
            foreach ($nav['items'] as $it) {
                $sid = (string) $it['sectionId'];
                if (!isset($seen[$sid])) $nextItems[] = $it;
            }
            $nav['items'] = $nextItems;
            $ctx['portfolio']['navbar'] = $nav;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'reorder_navbar_items', 'Liens du menu réordonnés', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'navbar' => $nav];
        }

        case 'update_section_title_subtitle': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
            if ($sectionId === null || $sectionId === '') throw new McpPhpToolError('sectionId requis.');
            if (!array_key_exists('title', $args) && !array_key_exists('subtitle', $args)) {
                throw new McpPhpToolError('Fournissez title et/ou subtitle.');
            }
            $ctx = getPortfolioContextPhp($row);
            $updatedSec = null;
            foreach ($ctx['sections'] as &$sec) {
                if ((string) ($sec['id'] ?? '') === $sectionId) {
                    if (array_key_exists('title', $args)) {
                        $t = clampStringPhp($args['title'], 120);
                        if ($t !== null && $t !== '') $sec['title'] = $t;
                    }
                    if (array_key_exists('subtitle', $args)) {
                        $sec['subtitle'] = clampStringPhp($args['subtitle'], 260) ?? '';
                    }
                    $updatedSec = $sec;
                }
            }
            unset($sec);
            if ($updatedSec === null) throw new McpPhpToolError('Section introuvable.', -32004);
            $ctx['portfolio']['sections'] = $ctx['sections'];
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_section_title_subtitle', 'Titre/sous-titre de section mis à jour', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'section' => $updatedSec];
        }

        case 'update_section_visual_style': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
            $stylePatch = sanitizeSectionVisualStylePhp($args['visualStyle'] ?? null);
            if ($sectionId === null || $sectionId === '' || $stylePatch === null) {
                throw new McpPhpToolError('sectionId et visualStyle valide requis.');
            }
            $merge = ($args['merge'] ?? true) !== false;
            $ctx = getPortfolioContextPhp($row);
            $updatedSec = null;
            foreach ($ctx['sections'] as &$sec) {
                if ((string) ($sec['id'] ?? '') === $sectionId) {
                    $existingVs = is_array($sec['visualStyle'] ?? null) ? $sec['visualStyle'] : [];
                    $sec['visualStyle'] = $merge ? array_merge($existingVs, $stylePatch) : $stylePatch;
                    $updatedSec = $sec;
                }
            }
            unset($sec);
            if ($updatedSec === null) throw new McpPhpToolError('Section introuvable.', -32004);
            $ctx['portfolio']['sections'] = $ctx['sections'];
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_section_visual_style', 'Style visuel de section mis à jour', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'section' => $updatedSec];
        }

        case 'update_section_layout': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
            $layout = (string) ($args['layout'] ?? '');
            if ($sectionId === null || $sectionId === '' || !in_array($layout, MCP_VALID_SECTION_LAYOUTS, true)) {
                throw new McpPhpToolError('sectionId et layout valide requis.');
            }
            $ctx = getPortfolioContextPhp($row);
            $updatedSec = null;
            foreach ($ctx['sections'] as &$sec) {
                if ((string) ($sec['id'] ?? '') === $sectionId) {
                    $sec['layout'] = $layout;
                    $updatedSec = $sec;
                }
            }
            unset($sec);
            if ($updatedSec === null) throw new McpPhpToolError('Section introuvable.', -32004);
            $ctx['portfolio']['sections'] = $ctx['sections'];
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_section_layout', "Disposition de section : {$layout}", $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'section' => $updatedSec];
        }

        case 'move_section_to_position': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $sectionId = clampStringPhp($args['sectionId'] ?? null, 120);
            if ($sectionId === null || $sectionId === '' || !is_numeric($args['position'] ?? null)) {
                throw new McpPhpToolError('sectionId et position numérique requis.');
            }
            $ctx = getPortfolioContextPhp($row);
            $sections = $ctx['sections'];
            $idx = -1;
            foreach ($sections as $i => $s) {
                if ((string) ($s['id'] ?? '') === $sectionId) {
                    $idx = $i;
                    break;
                }
            }
            if ($idx < 0) throw new McpPhpToolError('Section introuvable.', -32004);
            $moved = $sections[$idx];
            array_splice($sections, $idx, 1);
            $target = max(0, min(count($sections), (int) floor((float) $args['position'])));
            array_splice($sections, $target, 0, [$moved]);
            $order = [];
            foreach ($sections as $i => &$sec) {
                $sec['order'] = $i;
                $order[] = ['id' => (string) $sec['id'], 'title' => (string) ($sec['title'] ?? ''), 'order' => $i];
            }
            unset($sec);
            $ctx['portfolio']['sections'] = $sections;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'move_section_to_position', "Section déplacée à la position {$target}", $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'sectionId' => $sectionId, 'position' => $target, 'order' => $order];
        }

        case 'enable_only_sections': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $rawIds = is_array($args['sectionIds'] ?? null) ? $args['sectionIds'] : [];
            $allow = [];
            foreach ($rawIds as $sid) {
                if (is_string($sid) && $sid !== '') $allow[$sid] = true;
            }
            if (empty($allow)) throw new McpPhpToolError('Fournissez au moins un identifiant dans sectionIds.');
            $ctx = getPortfolioContextPhp($row);
            $enabledIds = [];
            $hiddenIds = [];
            foreach ($ctx['sections'] as &$sec) {
                $sid = (string) ($sec['id'] ?? '');
                $isOn = isset($allow[$sid]);
                $sec['enabled'] = $isOn;
                if ($isOn) $enabledIds[] = $sid;
                else $hiddenIds[] = $sid;
            }
            unset($sec);
            $ctx['portfolio']['sections'] = $ctx['sections'];
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'enable_only_sections', count($enabledIds) . ' section(s) affichée(s)', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'enabledIds' => $enabledIds, 'hiddenIds' => $hiddenIds];
        }

        case 'reorder_collection_items': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $collection = (string) ($args['collection'] ?? '');
            if (!in_array($collection, MCP_VALID_ITEM_COLLECTIONS, true)) throw new McpPhpToolError('Collection invalide.');
            $orderedIds = is_array($args['orderedIds'] ?? null) ? $args['orderedIds'] : [];
            if (empty($orderedIds)) throw new McpPhpToolError('Fournissez orderedIds.');
            $ctx = getPortfolioContextPhp($row);
            if (in_array($collection, MCP_EXT_CV_COLLECTIONS, true)) {
                $list = is_array($ctx['snapshot'][$collection] ?? null) ? $ctx['snapshot'][$collection] : [];
                $reordered = reorderByIdsExtPhp($list, $orderedIds);
                $ctx['snapshot'][$collection] = $reordered;
            } else {
                $list = is_array($ctx['portfolio'][$collection] ?? null) ? $ctx['portfolio'][$collection] : [];
                $reordered = reorderByIdsExtPhp($list, $orderedIds);
                $ctx['portfolio'][$collection] = $reordered;
            }
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'reorder_collection_items', "Éléments réordonnés : {$collection}", $ctx['snapshot']);
            $nextIds = array_map(static fn ($x): string => (string) ($x['id'] ?? ''), $reordered);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'collection' => $collection, 'orderedIds' => $nextIds];
        }

        case 'add_string_list_entry': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $listName = (string) ($args['listName'] ?? '');
            $value = clampStringPhp($args['value'] ?? null, 300);
            if (!in_array($listName, MCP_EXT_STRING_LIST_KEYS, true) || $value === null || $value === '') {
                throw new McpPhpToolError('listName valide et value non vide requis.');
            }
            $ctx = getPortfolioContextPhp($row);
            $current = $listName === 'valuesTicker'
                ? (is_array($ctx['portfolio']['valuesTicker'] ?? null) ? array_values($ctx['portfolio']['valuesTicker']) : [])
                : (is_array($ctx['snapshot'][$listName] ?? null) ? array_values($ctx['snapshot'][$listName]) : []);
            if (is_numeric($args['insertAt'] ?? null)) {
                $pos = max(0, min(count($current), (int) floor((float) $args['insertAt'])));
                array_splice($current, $pos, 0, [$value]);
            } else {
                $current[] = $value;
            }
            $limited = array_slice($current, 0, 40);
            if ($listName === 'valuesTicker') {
                $ctx['portfolio']['valuesTicker'] = $limited;
            } else {
                $ctx['snapshot'][$listName] = $limited;
            }
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'add_string_list_entry', "Ajout dans {$listName}", $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'listName' => $listName, 'items' => $limited];
        }

        case 'remove_string_list_entry': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $listName = (string) ($args['listName'] ?? '');
            if (!in_array($listName, MCP_EXT_STRING_LIST_KEYS, true)) throw new McpPhpToolError('listName invalide.');
            $ctx = getPortfolioContextPhp($row);
            $current = $listName === 'valuesTicker'
                ? (is_array($ctx['portfolio']['valuesTicker'] ?? null) ? array_values($ctx['portfolio']['valuesTicker']) : [])
                : (is_array($ctx['snapshot'][$listName] ?? null) ? array_values($ctx['snapshot'][$listName]) : []);
            if (is_numeric($args['index'] ?? null)) {
                $idx = (int) floor((float) $args['index']);
                if ($idx < 0 || $idx >= count($current)) throw new McpPhpToolError('Index hors limites.');
                array_splice($current, $idx, 1);
            } elseif (isset($args['value']) && is_string($args['value']) && trim($args['value']) !== '') {
                $target = strtolower(trim($args['value']));
                $idx = -1;
                foreach ($current as $i => $item) {
                    if (strtolower(trim((string) $item)) === $target) {
                        $idx = $i;
                        break;
                    }
                }
                if ($idx < 0) throw new McpPhpToolError('Entrée introuvable dans cette liste.', -32004);
                array_splice($current, $idx, 1);
            } else {
                throw new McpPhpToolError('Fournissez index ou value.');
            }
            if ($listName === 'valuesTicker') {
                $ctx['portfolio']['valuesTicker'] = $current;
            } else {
                $ctx['snapshot'][$listName] = $current;
            }
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'remove_string_list_entry', "Retrait dans {$listName}", $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'listName' => $listName, 'items' => $current];
        }

        case 'update_portfolio_references': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $ctx = getPortfolioContextPhp($row);
            $refs = clampStringPhp($args['references'] ?? '', 1000) ?? '';
            $ctx['snapshot']['references'] = $refs;
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_references', 'Rubrique Références mise à jour', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'references' => $refs];
        }

        case 'update_project_metadata': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $projectId = clampStringPhp($args['projectId'] ?? null, 120);
            if ($projectId === null || $projectId === '') throw new McpPhpToolError('projectId requis.');
            $ctx = getPortfolioContextPhp($row);
            $projects = is_array($ctx['snapshot']['projects'] ?? null) ? $ctx['snapshot']['projects'] : [];
            $exists = false;
            foreach ($projects as $p) {
                if (is_array($p) && (string) ($p['id'] ?? '') === $projectId) {
                    $exists = true;
                    break;
                }
            }
            if (!$exists) throw new McpPhpToolError('Projet introuvable dans ce portfolio.', -32004);
            $pmap = is_array($ctx['portfolio']['projectMeta'] ?? null) ? $ctx['portfolio']['projectMeta'] : [];
            $meta = is_array($pmap[$projectId] ?? null) ? $pmap[$projectId] : ['projectId' => $projectId, 'category' => 'Projet'];
            $meta['projectId'] = $projectId;
            if (array_key_exists('category', $args)) $meta['category'] = clampStringPhp($args['category'], 80) ?: 'Projet';
            if (array_key_exists('linkUrl', $args)) {
                $cleanUrl = sanitizeSafeHttpUrlPhp($args['linkUrl']);
                if ($cleanUrl !== null && $cleanUrl !== '') $meta['linkUrl'] = $cleanUrl;
                else unset($meta['linkUrl']);
            }
            if (array_key_exists('tags', $args)) $meta['tags'] = clampStringListPhp($args['tags'], 10, 40);
            if (array_key_exists('imageId', $args)) {
                $img = clampStringPhp($args['imageId'], 80);
                if ($img !== null && $img !== '') $meta['imageId'] = $img;
                else unset($meta['imageId']);
            }
            $pmap[$projectId] = $meta;
            $ctx['portfolio']['projectMeta'] = $pmap;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_project_metadata', 'Métadonnées projet mises à jour', $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'projectMeta' => $meta];
        }

        case 'bulk_upsert_skills': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $rawSkills = is_array($args['skills'] ?? null) ? $args['skills'] : [];
            if (empty($rawSkills)) throw new McpPhpToolError('Fournissez au moins une compétence.');
            $ctx = getPortfolioContextPhp($row);
            $skills = is_array($ctx['snapshot']['skills'] ?? null) ? array_values($ctx['snapshot']['skills']) : [];
            $added = 0;
            $updatedCount = 0;
            foreach (array_slice($rawSkills, 0, 40) as $entry) {
                if (!is_array($entry)) continue;
                $name = clampStringPhp($entry['name'] ?? null, 80);
                if ($name === null || $name === '') continue;
                $level = is_numeric($entry['level'] ?? null) ? max(1, min(5, (int) round((float) $entry['level']))) : 4;
                $foundIdx = -1;
                foreach ($skills as $i => $s) {
                    if (is_array($s) && strtolower(trim((string) ($s['name'] ?? ''))) === strtolower($name)) {
                        $foundIdx = $i;
                        break;
                    }
                }
                if ($foundIdx >= 0) {
                    $skills[$foundIdx]['name'] = $name;
                    $skills[$foundIdx]['level'] = $level;
                    $updatedCount++;
                } elseif (count($skills) < 60) {
                    $skills[] = [
                        'id' => 'skl-' . substr(bin2hex(random_bytes(4)), 0, 8),
                        'name' => $name,
                        'level' => $level,
                    ];
                    $added++;
                }
            }
            $ctx['snapshot']['skills'] = $skills;
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'bulk_upsert_skills', "Compétences mises à jour (+{$added}, ~{$updatedCount})", $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'added' => $added, 'updatedCount' => $updatedCount, 'totalSkills' => count($skills), 'skills' => $skills];
        }

        case 'set_portfolio_image_label': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $imageId = clampStringPhp($args['imageId'] ?? null, 80);
            $label = clampStringPhp($args['label'] ?? null, 100);
            if ($imageId === null || $imageId === '' || $label === null || $label === '') {
                throw new McpPhpToolError('imageId et label requis.');
            }
            $ctx = getPortfolioContextPhp($row);
            $images = is_array($ctx['portfolio']['galleryImages'] ?? null) ? array_values($ctx['portfolio']['galleryImages']) : [];
            $found = null;
            foreach ($images as &$img) {
                if (is_array($img) && (string) ($img['id'] ?? '') === $imageId) {
                    $img['label'] = $label;
                    $found = $img;
                    break;
                }
            }
            unset($img);
            if ($found === null) throw new McpPhpToolError('Image introuvable dans la galerie.', -32004);
            $ctx['portfolio']['galleryImages'] = $images;
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'set_image_label', "Légende d’image renommée : {$label}", $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'image' => $found];
        }

        case 'clear_portfolio_gallery': {
            if (($args['confirmClear'] ?? false) !== true) {
                throw new McpPhpToolError('Confirmation requise : passez confirmClear=true pour vider la galerie.');
            }
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            $ctx = getPortfolioContextPhp($row);
            $existingImgs = is_array($ctx['portfolio']['galleryImages'] ?? null) ? $ctx['portfolio']['galleryImages'] : [];
            $removedCount = count($existingImgs);
            $ctx['portfolio']['galleryImages'] = [];
            if (is_array($ctx['portfolio']['projectMeta'] ?? null)) {
                foreach ($ctx['portfolio']['projectMeta'] as $pid => &$pm) {
                    if (is_array($pm)) unset($pm['imageId']);
                }
                unset($pm);
            }
            if (is_array($ctx['portfolio']['experts'] ?? null)) {
                foreach ($ctx['portfolio']['experts'] as &$ex) {
                    if (is_array($ex)) unset($ex['imageId']);
                }
                unset($ex);
            }
            if (is_array($ctx['portfolio']['testimonials'] ?? null)) {
                foreach ($ctx['portfolio']['testimonials'] as &$ts) {
                    if (is_array($ts)) unset($ts['imageId']);
                }
                unset($ts);
            }
            $ctx['snapshot']['portfolioData'] = $ctx['portfolio'];
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'clear_gallery', "Galerie vidée ({$removedCount} image(s))", $ctx['snapshot']);
            return ['updated' => true, 'revisionId' => $saved['revisionId'], 'removedCount' => $removedCount];
        }

        case 'update_cv_document_template': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            if (!array_key_exists('templateId', $args) && !array_key_exists('accentOverride', $args)) {
                throw new McpPhpToolError('Fournissez templateId et/ou accentOverride.');
            }
            $ctx = getPortfolioContextPhp($row);
            if (array_key_exists('templateId', $args)) {
                $tplId = (string) ($args['templateId'] ?? '');
                if (!in_array($tplId, MCP_VALID_CV_TEMPLATE_IDS, true)) {
                    throw new McpPhpToolError('Modèle CV invalide.');
                }
                if (function_exists('ensureTemplatePricingSchemaPhp')) {
                    ensureTemplatePricingSchemaPhp($pdo);
                    $pStmt = $pdo->prepare('SELECT price_credits FROM cv_template_prices WHERE template_id = :tid LIMIT 1');
                    $pStmt->execute([':tid' => $tplId]);
                    $priceCredits = max(0, (int) (($pStmt->fetch() ?: [])['price_credits'] ?? 0));
                    if ($priceCredits > 0) {
                        $rStmt = $pdo->prepare('SELECT role FROM users WHERE CAST(id AS TEXT) = :uid LIMIT 1');
                        $rStmt->execute([':uid' => $userId]);
                        $isAdmin = (($rStmt->fetch() ?: [])['role'] ?? '') === 'administrateur';
                        if (!$isAdmin) {
                            $unlocked = function_exists('fetchUserUnlockedTemplatesPhp') ? fetchUserUnlockedTemplatesPhp($pdo, $userId) : [];
                            if (!in_array($tplId, $unlocked, true)) {
                                $creditUnit = $priceCredits > 1 ? 'crédits' : 'crédit';
                                throw new McpPhpToolError("Ce modèle CV coûte {$priceCredits} {$creditUnit}. Débloquez-le depuis la galerie ou le Studio CV avant de l’appliquer.", -32003);
                            }
                        }
                    }
                }
                $ctx['snapshot']['templateId'] = $tplId;
            }
            if (array_key_exists('accentOverride', $args)) {
                $rawHex = trim((string) ($args['accentOverride'] ?? ''));
                if ($rawHex === '') {
                    unset($ctx['snapshot']['accentOverride']);
                } else {
                    $cleanHex = normalizeHexColorPhp($rawHex);
                    if ($cleanHex === null) throw new McpPhpToolError('Couleur accentOverride invalide (format attendu : #RRGGBB).');
                    $ctx['snapshot']['accentOverride'] = $cleanHex;
                }
            }
            $saved = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_cv_template', 'Modèle A4 mis à jour', $ctx['snapshot']);
            return [
                'updated' => true,
                'revisionId' => $saved['revisionId'],
                'templateId' => (string) ($ctx['snapshot']['templateId'] ?? ''),
                'accentOverride' => $ctx['snapshot']['accentOverride'] ?? null,
            ];
        }

        case 'mark_all_messages_read': {
            $row = requirePortfolioRowExtPhp($pdo, $userId, $args);
            ensureOnlineCvEngagementTablesPhp($pdo);
            $stmt = $pdo->prepare('UPDATE online_cv_messages SET is_read = true WHERE CAST(user_id AS TEXT) = :uid AND CAST(online_cv_id AS TEXT) = :oid AND is_read = false');
            $stmt->execute([':uid' => $userId, ':oid' => (string) $row['id']]);
            return ['ok' => true, 'updated' => true, 'updatedCount' => $stmt->rowCount()];
        }

        default:
            return null;
    }
}
