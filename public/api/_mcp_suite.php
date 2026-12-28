<?php
declare(strict_types=1);

const MCP_ACCESS_BLOCKED_MESSAGE_PHP = 'Accès ChatGPT bloqué : achetez au moins un modèle de CV (100 crédits, avec 1 modèle de lettre au choix inclus) ou activez un Pass (Portfolio 30j, Pass Sprint 30j ou Pass Recherche 90j) dans votre compte Wemantche avant d’utiliser ChatGPT.';
const MCP_CV_ACCESS_REQUIRED_MESSAGE_PHP = 'Accès refusé : achetez un modèle de CV (100 crédits, avec 1 modèle de lettre inclus) ou activez un Pass Sprint 30j / Pass Recherche 90j pour créer ou modifier des CV A4, lettres, candidatures et analyses ATS via ChatGPT.';
const MCP_PORTFOLIO_ACCESS_REQUIRED_MESSAGE_PHP = 'Accès refusé : activez Portfolio 30j (1 000 FCFA) ou Pass Recherche 90j (6 000 FCFA) pour créer ou modifier un CV en ligne / portfolio via ChatGPT.';

const MCP_VALID_LETTER_LAYOUTS_PHP = [
    'assorti-cv',
    'classique-francais',
    'executif-epure',
    'editorial-bicolonne',
    'crimson-chevron',
    'charcoal-crimson',
    'azure-frame',
    'apex-sunset',
    'lime-diagonal',
    'forest-capsule',
    'emerald-origami',
    'cyan-ribbon',
];

const MCP_VALID_LETTER_TONES_PHP = ['formel', 'moderne', 'percutant', 'academique'];
const MCP_VALID_APP_STATUSES_PHP = ['todo', 'applied', 'interview', 'offer', 'rejected'];
const MCP_VALID_CV_SECTIONS_PHP = [
    'profile',
    'experiences',
    'education',
    'skills',
    'languages',
    'certifications',
    'projects',
    'internships',
    'volunteering',
    'publications',
    'achievements',
    'interests',
    'references',
];

const MCP_CV_SUITE_TOOL_NAMES_PHP = [
    'list_cv_documents',
    'get_cv_document',
    'create_cv_document',
    'update_cv_document',
    'duplicate_cv_document',
    'delete_cv_document',
    'list_cover_letters',
    'get_cover_letter',
    'create_cover_letter',
    'update_cover_letter',
    'duplicate_cover_letter',
    'delete_cover_letter',
    'list_job_applications',
    'create_job_application',
    'update_job_application',
    'delete_job_application',
    'analyze_ats_match',
];

const MCP_OPEN_TOOL_NAMES_PHP = [
    'get_account_entitlements',
    'list_mcp_targets',
    'list_portfolio_catalog',
];

function classifyMcpToolAccessPhp(string $toolName): string
{
    if (in_array($toolName, MCP_OPEN_TOOL_NAMES_PHP, true)) {
        return 'open';
    }
    if (in_array($toolName, MCP_CV_SUITE_TOOL_NAMES_PHP, true)) {
        return 'cv_suite';
    }
    return 'portfolio';
}

function getMcpCvTemplateCatalogPhp(): array
{
    return [
        'mathew-gold' => 'Obsidienne Or',
        'jonathan-navy' => 'Arche Marine',
        'jon-waves' => 'Facettes Nuit',
        'hanif-amber' => 'Chronologie Ambre',
        'crimson-tabs' => 'Onglets Carmin',
        'sam-monochrome' => 'Dôme Graphite',
        'helene-grid' => 'Grille Créative',
        'cobalt-studio' => 'Studio Cobalt',
        'lime-bento' => 'Bento Lime',
        'confetti-bento' => 'Bento Modulaire',
        'periwinkle-dark' => 'Charbon Pervenche',
        'amber-cream' => 'Crème Abricot',
        'ethan-atelier' => 'Atelier Bronze',
        'sarah-bordeaux' => 'Atelier Bordeaux',
        'henson-sable' => 'Équerre Sable',
        'executive-bandeau' => 'Exécutif Bandeau',
        'anderson-terracotta' => 'Ruban Terracotta',
        'baxter-cyan' => 'Cadre Cyan',
        'saleh-slate' => 'Ligne Ardoise',
        'morgan-royal' => 'Exécutif Royal',
        'espresso-editorial' => 'Expresso Éditorial',
        'terracotta-wave' => 'Onde Terracotta',
        'solar-studio' => 'Studio Solaire',
        'forest-split' => 'Forêt Bicolore',
        'architect-yellow' => 'Architecte Jaune',
        'berry-editorial' => 'Éditorial Framboise',
        'slate-executive' => 'Ardoise Exécutif',
    ];
}

function getMcpPassIncludedTemplatesPhp(string $planKey): array
{
    if (function_exists('getPassIncludedTemplateIdsPhp')) {
        return getPassIncludedTemplateIdsPhp($planKey);
    }
    if ($planKey === 'pro_bundle_monthly') {
        return array_slice(array_keys(getMcpCvTemplateCatalogPhp()), 0, 13);
    }
    if ($planKey === 'ai_monthly') {
        return array_slice(array_keys(getMcpCvTemplateCatalogPhp()), 0, 5);
    }
    return [];
}

function isMcpTemplateAllowedPhp(string $templateId, array $ent): bool
{
    if (!empty($ent['isAdmin'])) {
        return true;
    }
    if (in_array($templateId, $ent['unlockedTemplateIds'] ?? [], true)) {
        return true;
    }
    if (isset($ent['passIncludedTemplateIds']) && is_array($ent['passIncludedTemplateIds'])) {
        return in_array($templateId, $ent['passIncludedTemplateIds'], true);
    }
    return !empty($ent['hasAi']);
}

function getUserMcpEntitlementsPhp(PDO $pdo, string $userId): array
{
    $catalog = getMcpCvTemplateCatalogPhp();
    $allIds = array_keys($catalog);

    $isAdmin = false;
    try {
        $stmt = $pdo->prepare('SELECT role FROM users WHERE CAST(id AS TEXT) = :uid LIMIT 1');
        $stmt->execute([':uid' => $userId]);
        $row = $stmt->fetch();
        $isAdmin = is_array($row) && (($row['role'] ?? '') === 'administrateur');
    } catch (Throwable) {
        $isAdmin = false;
    }

    $ent = [
        'hasAi' => false,
        'hasOnlineCv' => false,
        'aiExpiresAt' => null,
        'onlineCvExpiresAt' => null,
        'passIncludedTemplateIds' => [],
    ];
    if (function_exists('getUserActiveEntitlementsPhp')) {
        try {
            $ent = getUserActiveEntitlementsPhp($pdo, $userId);
        } catch (Throwable) {
            // Keep default empty entitlements
        }
    }

    $purchasedTemplates = [];
    $unlocked = [];
    try {
        $uStmt = $pdo->prepare('SELECT template_id, price_credits, unlocked_at FROM user_unlocked_templates WHERE CAST(user_id AS TEXT) = :uid ORDER BY unlocked_at DESC');
        $uStmt->execute([':uid' => $userId]);
        foreach ($uStmt->fetchAll() as $ur) {
            $tid = trim((string) ($ur['template_id'] ?? ''));
            if ($tid === '') {
                continue;
            }
            $unlocked[] = $tid;
            $purchasedTemplates[] = [
                'id' => $tid,
                'name' => $catalog[$tid] ?? $tid,
                'priceCredits' => max(0, (int) ($ur['price_credits'] ?? 0)),
                'unlockedAt' => toIsoString(isset($ur['unlocked_at']) ? (string) $ur['unlocked_at'] : null),
            ];
        }
    } catch (Throwable) {
        try {
            $uStmt = $pdo->prepare('SELECT template_id FROM user_unlocked_templates WHERE CAST(user_id AS TEXT) = :uid ORDER BY unlocked_at DESC');
            $uStmt->execute([':uid' => $userId]);
            foreach ($uStmt->fetchAll() as $ur) {
                $tid = trim((string) ($ur['template_id'] ?? ''));
                if ($tid !== '') {
                    $unlocked[] = $tid;
                    $purchasedTemplates[] = [
                        'id' => $tid,
                        'name' => $catalog[$tid] ?? $tid,
                        'priceCredits' => 100,
                        'unlockedAt' => null,
                    ];
                }
            }
        } catch (Throwable) {
            $unlocked = [];
            $purchasedTemplates = [];
        }
    }

    $balance = 0;
    try {
        $bStmt = $pdo->prepare('SELECT COALESCE(SUM(amount), 0)::int AS balance FROM credit_transactions WHERE CAST(user_id AS TEXT) = :uid');
        $bStmt->execute([':uid' => $userId]);
        $bRow = $bStmt->fetch();
        $balance = (int) ($bRow['balance'] ?? 0);
    } catch (Throwable) {
        $balance = 0;
    }

    $activePlans = [];
    $recentPastPlans = [];
    $expiredCount = 0;
    $revokedCount = 0;
    $nowTs = time();
    try {
        $pStmt = $pdo->prepare(
            "SELECT us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
                    sp.name, sp.includes_ai, sp.includes_online_cv
             FROM user_subscriptions us
             LEFT JOIN subscription_plans sp ON sp.plan_key = us.plan_key
             WHERE CAST(us.user_id AS TEXT) = :uid
             ORDER BY us.expires_at DESC, us.created_at DESC
             LIMIT 25"
        );
        $pStmt->execute([':uid' => $userId]);
        foreach ($pStmt->fetchAll() as $pr) {
            $planKey = (string) ($pr['plan_key'] ?? '');
            $status = (string) ($pr['status'] ?? 'active');
            $startsAt = toIsoString(isset($pr['starts_at']) ? (string) $pr['starts_at'] : null);
            $expiresAt = toIsoString(isset($pr['expires_at']) ? (string) $pr['expires_at'] : null);
            $expTs = $expiresAt !== null ? strtotime($expiresAt) : false;
            $isRunning = $status === 'active' && $expTs !== false && $expTs > $nowTs;
            $includedIds = getMcpPassIncludedTemplatesPhp($planKey);
            if ($isRunning) {
                $remainingDays = max(1, (int) ceil(($expTs - $nowTs) / 86400));
                $activePlans[] = [
                    'planKey' => $planKey,
                    'name' => isset($pr['name']) ? (string) $pr['name'] : null,
                    'status' => 'active',
                    'priceXof' => max(0, (int) ($pr['price_xof'] ?? 0)),
                    'startsAt' => $startsAt,
                    'expiresAt' => $expiresAt,
                    'remainingDays' => $remainingDays,
                    'includesAi' => !empty($pr['includes_ai']),
                    'includesOnlineCv' => !empty($pr['includes_online_cv']),
                    'includedCvTemplatesCount' => count($includedIds),
                    'includedCvTemplateIds' => $includedIds,
                ];
            } else {
                if ($status === 'revoked') {
                    $revokedCount++;
                } else {
                    $expiredCount++;
                }
                if (count($recentPastPlans) < 10) {
                    $recentPastPlans[] = [
                        'planKey' => $planKey,
                        'name' => isset($pr['name']) ? (string) $pr['name'] : null,
                        'status' => $status === 'revoked' ? 'revoked' : 'expired',
                        'priceXof' => max(0, (int) ($pr['price_xof'] ?? 0)),
                        'startsAt' => $startsAt,
                        'expiresAt' => $expiresAt,
                    ];
                }
            }
        }
    } catch (Throwable) {
        $activePlans = [];
    }

    $passIncludedIds = $isAdmin
        ? $allIds
        : (isset($ent['passIncludedTemplateIds']) && is_array($ent['passIncludedTemplateIds'])
            ? array_values($ent['passIncludedTemplateIds'])
            : []);
    $accessibleMap = [];
    foreach ($unlocked as $tid) {
        $accessibleMap[$tid] = true;
    }
    foreach ($passIncludedIds as $tid) {
        $accessibleMap[$tid] = true;
    }
    $accessibleIds = array_values(array_filter($allIds, static fn(string $id): bool => isset($accessibleMap[$id])));
    $lockedIds = $isAdmin
        ? []
        : array_values(array_filter($allIds, static fn(string $id): bool => !isset($accessibleMap[$id])));

    $hasAi = $isAdmin || !empty($ent['hasAi']);
    $hasOnlineCv = $isAdmin || !empty($ent['hasOnlineCv']);
    $canUseCvTools = $isAdmin || $hasAi || count($unlocked) > 0;
    $canUsePortfolioTools = $isAdmin || $hasOnlineCv;
    $canUseMcp = $isAdmin || $canUseCvTools || $canUsePortfolioTools;

    return [
        'isAdmin' => $isAdmin,
        'hasAi' => $hasAi,
        'hasOnlineCv' => $hasOnlineCv,
        'aiExpiresAt' => $ent['aiExpiresAt'] ?? null,
        'onlineCvExpiresAt' => $ent['onlineCvExpiresAt'] ?? null,
        'unlockedTemplateIds' => $unlocked,
        'purchasedTemplates' => $purchasedTemplates,
        'passTemplateLimit' => count($passIncludedIds),
        'passIncludedTemplateIds' => $passIncludedIds,
        'accessibleTemplateIds' => $accessibleIds,
        'lockedTemplateIds' => $lockedIds,
        'cvTemplatesCatalog' => [
            'total' => count($allIds),
            'accessibleCount' => count($accessibleIds),
            'purchasedCount' => count($unlocked),
            'passIncludedCount' => count($passIncludedIds),
            'lockedCount' => count($lockedIds),
            'availableLetterLayoutsCount' => count(MCP_VALID_LETTER_LAYOUTS_PHP),
        ],
        'creditsBalance' => $balance,
        'canUseMcp' => $canUseMcp,
        'canUseCvTools' => $canUseCvTools,
        'canUsePortfolioTools' => $canUsePortfolioTools,
        'mcpAccess' => [
            'toolsTotal' => 87,
            'canUseCvTools' => $canUseCvTools,
            'cvToolsCount' => 17,
            'canUsePortfolioTools' => $canUsePortfolioTools,
            'portfolioToolsCount' => 67,
            'openToolsCount' => 3,
        ],
        'activePlans' => $activePlans,
        'recentPastPlans' => $recentPastPlans,
        'subscriptionsSummary' => [
            'activeCount' => count($activePlans),
            'expiredCount' => $expiredCount,
            'revokedCount' => $revokedCount,
        ],
    ];
}

function getSuiteMcpToolDefinitionsPhp(): array
{
    $emptyObj = ['type' => 'object', 'properties' => new stdClass()];
    return [
        [
            'name' => 'get_account_entitlements',
            'description' => 'Retourne l’état complet du compte connecté : abonnements/Pass actifs (dates d’expiration, jours restants, prix, modèles inclus), historique récent des Pass expirés/révoqués, modèles de CV achetés à l’unité (avec prix et date), modèles inclus par le Pass (5 pour Pass Sprint 30j, 13 pour Pass Recherche 90j), modèles accessibles/verrouillés, solde de crédits IA et outils MCP autorisés.',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => $emptyObj,
        ],
        [
            'name' => 'list_cv_documents',
            'description' => 'Liste tous les CV A4 (PDF) enregistrés dans le compte Wemantche.',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => $emptyObj,
        ],
        [
            'name' => 'get_cv_document',
            'description' => 'Lit l’intégralité d’un CV A4 (coordonnées, expériences, formations, compétences, ordre et visibilité des rubriques).',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => ['type' => 'object', 'properties' => ['cvId' => ['type' => 'string']], 'required' => ['cvId']],
        ],
        [
            'name' => 'create_cv_document',
            'description' => 'Crée et enregistre obligatoirement un nouveau CV A4 dans Wemantche (ne génère jamais le CV en texte libre, PDF, Word ou HTML hors de Wemantche). Le modèle choisi doit être acheté à l’unité ou inclus dans le Pass actif (5 pour Pass Sprint 30j, 13 pour Pass Recherche 90j).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'docTitle' => ['type' => 'string'],
                    'templateId' => ['type' => 'string'],
                    'accentOverride' => ['type' => 'string'],
                    'personal' => ['type' => 'object'],
                    'experiences' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'education' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'skills' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'languages' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'certifications' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'projects' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'internships' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'volunteering' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'publications' => ['type' => 'array', 'items' => ['type' => 'string']],
                    'achievements' => ['type' => 'array', 'items' => ['type' => 'string']],
                    'interests' => ['type' => 'array', 'items' => ['type' => 'string']],
                    'references' => ['type' => 'string'],
                    'sectionOrder' => ['type' => 'array', 'items' => ['type' => 'string']],
                    'hiddenSections' => ['type' => 'array', 'items' => ['type' => 'string']],
                ],
            ],
        ],
        [
            'name' => 'update_cv_document',
            'description' => 'Met à jour directement un CV A4 existant dans Wemantche (titre, modèle autorisé, couleur d’accent, coordonnées, rubriques, ordre et masquage). Ne réécris pas un CV complet hors de cet outil.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'cvId' => ['type' => 'string'],
                    'docTitle' => ['type' => 'string'],
                    'templateId' => ['type' => 'string'],
                    'accentOverride' => ['type' => 'string'],
                    'personal' => ['type' => 'object'],
                    'experiences' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'education' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'skills' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'languages' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'certifications' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'projects' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'internships' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'volunteering' => ['type' => 'array', 'items' => ['type' => 'object']],
                    'publications' => ['type' => 'array', 'items' => ['type' => 'string']],
                    'achievements' => ['type' => 'array', 'items' => ['type' => 'string']],
                    'interests' => ['type' => 'array', 'items' => ['type' => 'string']],
                    'references' => ['type' => 'string'],
                    'sectionOrder' => ['type' => 'array', 'items' => ['type' => 'string']],
                    'hiddenSections' => ['type' => 'array', 'items' => ['type' => 'string']],
                ],
                'required' => ['cvId'],
            ],
        ],
        [
            'name' => 'duplicate_cv_document',
            'description' => 'Duplique un CV A4 existant avec un nouveau titre optionnel.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => ['type' => 'object', 'properties' => ['cvId' => ['type' => 'string'], 'newTitle' => ['type' => 'string']], 'required' => ['cvId']],
        ],
        [
            'name' => 'delete_cv_document',
            'description' => 'Supprime définitivement un CV A4 (confirmDelete=true requis).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => ['type' => 'object', 'properties' => ['cvId' => ['type' => 'string'], 'confirmDelete' => ['type' => 'boolean']], 'required' => ['cvId', 'confirmDelete']],
        ],
        [
            'name' => 'list_cover_letters',
            'description' => 'Liste toutes les lettres de motivation du compte connecté.',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => $emptyObj,
        ],
        [
            'name' => 'get_cover_letter',
            'description' => 'Lit le contenu complet d’une lettre de motivation.',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => ['type' => 'object', 'properties' => ['letterId' => ['type' => 'string']], 'required' => ['letterId']],
        ],
        [
            'name' => 'create_cover_letter',
            'description' => 'Crée et enregistre obligatoirement une nouvelle lettre de motivation dans Wemantche (parmi les 12 en-têtes/styles), éventuellement pré-remplie depuis un CV lié. Ne rédige jamais la lettre uniquement dans le chat ou en fichier local.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'docTitle' => ['type' => 'string'],
                    'linkedCvId' => ['type' => 'string'],
                    'templateId' => ['type' => 'string'],
                    'accentOverride' => ['type' => 'string'],
                    'layoutStyle' => ['type' => 'string', 'enum' => MCP_VALID_LETTER_LAYOUTS_PHP],
                    'tone' => ['type' => 'string', 'enum' => MCP_VALID_LETTER_TONES_PHP],
                    'sender' => ['type' => 'object'],
                    'recipient' => ['type' => 'object'],
                    'meta' => ['type' => 'object'],
                    'content' => ['type' => 'object'],
                ],
            ],
        ],
        [
            'name' => 'update_cover_letter',
            'description' => 'Modifie directement une lettre de motivation existante dans Wemantche (en-tête parmi 12 styles, ton, expéditeur, destinataire, objet, paragraphes). Ne livre pas la version réécrite hors de Wemantche.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'letterId' => ['type' => 'string'],
                    'docTitle' => ['type' => 'string'],
                    'linkedCvId' => ['type' => 'string'],
                    'templateId' => ['type' => 'string'],
                    'accentOverride' => ['type' => 'string'],
                    'layoutStyle' => ['type' => 'string', 'enum' => MCP_VALID_LETTER_LAYOUTS_PHP],
                    'tone' => ['type' => 'string', 'enum' => MCP_VALID_LETTER_TONES_PHP],
                    'sender' => ['type' => 'object'],
                    'recipient' => ['type' => 'object'],
                    'meta' => ['type' => 'object'],
                    'content' => ['type' => 'object'],
                ],
                'required' => ['letterId'],
            ],
        ],
        [
            'name' => 'duplicate_cover_letter',
            'description' => 'Duplique une lettre de motivation existante.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => ['type' => 'object', 'properties' => ['letterId' => ['type' => 'string'], 'newTitle' => ['type' => 'string']], 'required' => ['letterId']],
        ],
        [
            'name' => 'delete_cover_letter',
            'description' => 'Supprime définitivement une lettre de motivation (confirmDelete=true requis).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => ['type' => 'object', 'properties' => ['letterId' => ['type' => 'string'], 'confirmDelete' => ['type' => 'boolean']], 'required' => ['letterId', 'confirmDelete']],
        ],
        [
            'name' => 'list_job_applications',
            'description' => 'Liste les candidatures suivies (filtrable par statut : todo, applied, interview, offer, rejected).',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => ['type' => 'object', 'properties' => ['status' => ['type' => 'string', 'enum' => MCP_VALID_APP_STATUSES_PHP]]],
        ],
        [
            'name' => 'create_job_application',
            'description' => 'Ajoute une nouvelle candidature dans le tableau de suivi.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'company' => ['type' => 'string'],
                    'role' => ['type' => 'string'],
                    'cvId' => ['type' => 'string'],
                    'location' => ['type' => 'string'],
                    'salary' => ['type' => 'string'],
                    'status' => ['type' => 'string', 'enum' => MCP_VALID_APP_STATUSES_PHP],
                    'appliedAt' => ['type' => 'string'],
                    'jobUrl' => ['type' => 'string'],
                    'notes' => ['type' => 'string'],
                ],
                'required' => ['company', 'role'],
            ],
        ],
        [
            'name' => 'update_job_application',
            'description' => 'Met à jour le statut, les notes, le salaire, la date ou le lien d’une candidature.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'applicationId' => ['type' => 'string'],
                    'company' => ['type' => 'string'],
                    'role' => ['type' => 'string'],
                    'cvId' => ['type' => 'string'],
                    'location' => ['type' => 'string'],
                    'salary' => ['type' => 'string'],
                    'status' => ['type' => 'string', 'enum' => MCP_VALID_APP_STATUSES_PHP],
                    'appliedAt' => ['type' => 'string'],
                    'jobUrl' => ['type' => 'string'],
                    'notes' => ['type' => 'string'],
                ],
                'required' => ['applicationId'],
            ],
        ],
        [
            'name' => 'delete_job_application',
            'description' => 'Supprime une candidature du suivi (confirmDelete=true requis).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => ['type' => 'object', 'properties' => ['applicationId' => ['type' => 'string'], 'confirmDelete' => ['type' => 'boolean']], 'required' => ['applicationId', 'confirmDelete']],
        ],
        [
            'name' => 'analyze_ats_match',
            'description' => 'Analyse la compatibilité ATS d’un CV A4 (et optionnellement d’une lettre de motivation) face à une fiche de poste et archive obligatoirement le résultat dans Wemantche.',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'cvId' => ['type' => 'string'],
                    'letterId' => ['type' => 'string'],
                    'jobDescription' => ['type' => 'string'],
                ],
                'required' => ['cvId', 'jobDescription'],
            ],
        ],
        [
            'name' => 'update_portfolio_favicon',
            'description' => 'Configure le favicon du portfolio en ligne (default, preset ou customUrl).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'mode' => ['type' => 'string', 'enum' => ['default', 'preset', 'custom']],
                    'presetId' => ['type' => 'string'],
                    'customUrl' => ['type' => 'string'],
                ],
                'required' => ['portfolioId', 'mode'],
            ],
        ],
        [
            'name' => 'update_portfolio_seo',
            'description' => 'Configure le SEO / OpenGraph du portfolio en ligne (metaTitle, metaDescription, ogImageUrl, keywords, canonicalUrl).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'metaTitle' => ['type' => 'string'],
                    'metaDescription' => ['type' => 'string'],
                    'ogImageUrl' => ['type' => 'string'],
                    'keywords' => ['type' => 'array', 'items' => ['type' => 'string']],
                    'canonicalUrl' => ['type' => 'string'],
                ],
                'required' => ['portfolioId'],
            ],
        ],
        [
            'name' => 'get_portfolio_revision',
            'description' => 'Lit les détails complets d’une révision (avant rollback) afin de comparer l’ancien état avec la version actuelle.',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => ['type' => 'object', 'properties' => ['revisionId' => ['type' => 'string']], 'required' => ['revisionId']],
        ],
        [
            'name' => 'manage_portfolio_structured_section',
            'description' => 'Gère les éléments FAQ, Tarifs (pricing) ou Récompenses (awards) d’une section personnalisée du portfolio.',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'sectionId' => ['type' => 'string'],
                    'kind' => ['type' => 'string', 'enum' => ['faq', 'pricing', 'awards']],
                    'action' => ['type' => 'string', 'enum' => ['add', 'update', 'remove', 'replace']],
                    'item' => ['type' => 'object'],
                    'itemId' => ['type' => 'string'],
                    'items' => ['type' => 'array', 'items' => ['type' => 'object']],
                ],
                'required' => ['portfolioId', 'kind', 'action'],
            ],
        ],
        [
            'name' => 'export_portfolio_json',
            'description' => 'Exporte la sauvegarde JSON complète d’un portfolio.',
            'requiredScope' => 'portfolio:read',
            'inputSchema' => ['type' => 'object', 'properties' => ['portfolioId' => ['type' => 'string']], 'required' => ['portfolioId']],
        ],
        [
            'name' => 'import_portfolio_json',
            'description' => 'Restaure ou met à jour un portfolio existant à partir d’un export JSON (crée une révision avant modification).',
            'requiredScope' => 'portfolio:write',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'portfolioId' => ['type' => 'string'],
                    'snapshot' => ['type' => 'object'],
                    'title' => ['type' => 'string'],
                    'summary' => ['type' => 'string'],
                ],
                'required' => ['portfolioId', 'snapshot'],
            ],
        ],
    ];
}

function getMcpResourcesPhp(): array
{
    return [
        ['uri' => 'wemantche://catalog/cv-templates', 'name' => 'Catalogue des 27 modèles CV A4', 'description' => 'Liste des modèles de CV A4 disponibles.', 'mimeType' => 'application/json'],
        ['uri' => 'wemantche://catalog/letter-layouts', 'name' => 'Catalogue des 12 en-têtes de lettres', 'description' => 'Liste des 12 mises en page de lettres de motivation.', 'mimeType' => 'application/json'],
        ['uri' => 'wemantche://account/entitlements', 'name' => 'Droits et crédits du compte', 'description' => 'Solde, Pass actifs, modèles débloqués et accès ChatGPT.', 'mimeType' => 'application/json'],
        ['uri' => 'wemantche://cvs', 'name' => 'Mes CV A4', 'description' => 'Liste des CV A4 du compte connecté.', 'mimeType' => 'application/json'],
        ['uri' => 'wemantche://letters', 'name' => 'Mes lettres de motivation', 'description' => 'Liste des lettres de motivation du compte connecté.', 'mimeType' => 'application/json'],
        ['uri' => 'wemantche://portfolios', 'name' => 'Mes portfolios / CV en ligne', 'description' => 'Liste des CV en ligne du compte connecté.', 'mimeType' => 'application/json'],
        ['uri' => 'wemantche://applications', 'name' => 'Mes candidatures', 'description' => 'Tableau de suivi des candidatures.', 'mimeType' => 'application/json'],
    ];
}

function getMcpPromptsPhp(): array
{
    return [
        [
            'name' => 'create-portfolio-from-cv',
            'description' => 'Guide l’assistant pour sélectionner un CV et créer un portfolio en ligne complet.',
            'arguments' => [['name' => 'style', 'description' => 'Style souhaité (minimal, executive, creative, dark)', 'required' => false]],
        ],
        [
            'name' => 'optimize-cv-for-offer',
            'description' => 'Analyse ATS d’un CV face à une offre puis propose les améliorations concrètes.',
            'arguments' => [
                ['name' => 'cvId', 'description' => 'Identifiant du CV A4 à optimiser', 'required' => true],
                ['name' => 'jobDescription', 'description' => 'Texte complet de l’offre d’emploi', 'required' => true],
            ],
        ],
        [
            'name' => 'write-cover-letter',
            'description' => 'Rédige et enregistre une lettre de motivation ciblée liée à un CV existant.',
            'arguments' => [
                ['name' => 'cvId', 'description' => 'Identifiant du CV lié', 'required' => true],
                ['name' => 'company', 'description' => 'Entreprise ciblée', 'required' => true],
                ['name' => 'role', 'description' => 'Poste visé', 'required' => true],
            ],
        ],
        [
            'name' => 'audit-portfolio-seo',
            'description' => 'Audite un portfolio en ligne (héros, sections, favicon, SEO OpenGraph, CTA contact).',
            'arguments' => [['name' => 'portfolioId', 'description' => 'ID ou slug du portfolio', 'required' => true]],
        ],
    ];
}

function readMcpResourcePhp(PDO $pdo, string $userId, string $uri): ?array
{
    $wrap = static fn(mixed $data): array => [
        'uri' => $uri,
        'mimeType' => 'application/json',
        'text' => json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}',
    ];

    switch ($uri) {
        case 'wemantche://catalog/cv-templates': {
            $sprintIds = getMcpPassIncludedTemplatesPhp('ai_monthly');
            $researchIds = getMcpPassIncludedTemplatesPhp('pro_bundle_monthly');
            $items = [];
            foreach (getMcpCvTemplateCatalogPhp() as $tid => $tname) {
                $items[] = [
                    'id' => $tid,
                    'name' => $tname,
                    'includedInSprintPass' => in_array($tid, $sprintIds, true),
                    'includedInResearchPass' => in_array($tid, $researchIds, true),
                ];
            }
            return $wrap($items);
        }
        case 'wemantche://catalog/letter-layouts':
            return $wrap(array_map(static fn(string $id): array => ['id' => $id], MCP_VALID_LETTER_LAYOUTS_PHP));
        case 'wemantche://account/entitlements':
            return $wrap(getUserMcpEntitlementsPhp($pdo, $userId));
        case 'wemantche://cvs': {
            $stmt = $pdo->prepare('SELECT id, doc_title, template_id, personal, updated_at FROM cv_documents WHERE CAST(user_id AS TEXT) = :uid ORDER BY updated_at DESC');
            $stmt->execute([':uid' => $userId]);
            $out = [];
            foreach ($stmt->fetchAll() as $r) {
                $p = decodeJsonColumn($r['personal'] ?? null, []);
                $out[] = [
                    'id' => (string) $r['id'],
                    'docTitle' => (string) ($r['doc_title'] ?? ''),
                    'templateId' => (string) ($r['template_id'] ?? ''),
                    'fullName' => (string) ($p['fullName'] ?? ''),
                    'title' => (string) ($p['title'] ?? ''),
                    'updatedAt' => toIsoString(isset($r['updated_at']) ? (string) $r['updated_at'] : null),
                ];
            }
            return $wrap($out);
        }
        case 'wemantche://letters': {
            $stmt = $pdo->prepare('SELECT id, doc_title, linked_cv_id, layout_style, recipient, meta, updated_at FROM cover_letters WHERE CAST(user_id AS TEXT) = :uid ORDER BY updated_at DESC');
            $stmt->execute([':uid' => $userId]);
            $out = [];
            foreach ($stmt->fetchAll() as $r) {
                $rec = decodeJsonColumn($r['recipient'] ?? null, []);
                $meta = decodeJsonColumn($r['meta'] ?? null, []);
                $out[] = [
                    'id' => (string) $r['id'],
                    'docTitle' => (string) ($r['doc_title'] ?? ''),
                    'linkedCvId' => (string) ($r['linked_cv_id'] ?? ''),
                    'layoutStyle' => (string) ($r['layout_style'] ?? 'assorti-cv'),
                    'company' => (string) ($rec['company'] ?? ''),
                    'objectLine' => (string) ($meta['objectLine'] ?? ''),
                    'updatedAt' => toIsoString(isset($r['updated_at']) ? (string) $r['updated_at'] : null),
                ];
            }
            return $wrap($out);
        }
        case 'wemantche://portfolios': {
            $stmt = $pdo->prepare('SELECT id, cv_id, slug, title, is_public, views_count, updated_at FROM online_cvs WHERE CAST(user_id AS TEXT) = :uid ORDER BY updated_at DESC');
            $stmt->execute([':uid' => $userId]);
            $rows = $stmt->fetchAll();
            return $wrap(array_map(static fn(array $r): array => [
                'id' => (string) ($r['id'] ?? ''),
                'cvId' => (string) ($r['cv_id'] ?? ''),
                'slug' => (string) ($r['slug'] ?? ''),
                'title' => (string) ($r['title'] ?? ''),
                'isPublic' => (bool) ($r['is_public'] ?? false),
                'viewsCount' => (int) ($r['views_count'] ?? 0),
                'updatedAt' => toIsoString(isset($r['updated_at']) ? (string) $r['updated_at'] : null),
            ], $rows));
        }
        case 'wemantche://applications': {
            $stmt = $pdo->prepare('SELECT * FROM job_applications WHERE CAST(user_id AS TEXT) = :uid ORDER BY created_at DESC');
            $stmt->execute([':uid' => $userId]);
            $out = [];
            foreach ($stmt->fetchAll() as $r) {
                $out[] = [
                    'id' => (string) $r['id'],
                    'cvId' => (string) ($r['cv_id'] ?? ''),
                    'company' => (string) ($r['company'] ?? ''),
                    'role' => (string) ($r['role'] ?? ''),
                    'location' => $r['location'] ?? null,
                    'salary' => $r['salary'] ?? null,
                    'status' => (string) ($r['status'] ?? 'todo'),
                    'appliedAt' => (string) ($r['applied_at'] ?? ''),
                    'jobUrl' => $r['job_url'] ?? null,
                    'notes' => $r['notes'] ?? null,
                ];
            }
            return $wrap($out);
        }
        default:
            return null;
    }
}

function getMcpPromptPhp(string $name, array $args = []): ?array
{
    switch ($name) {
        case 'create-portfolio-from-cv': {
            $style = trim((string) ($args['style'] ?? 'moderne')) ?: 'moderne';
            return [
                'description' => 'Créer un CV en ligne / portfolio à partir d’un CV existant.',
                'messages' => [['role' => 'user', 'content' => ['type' => 'text', 'text' => "Appelle list_mcp_targets, présente-moi mes CV disponibles et mes portfolios existants, puis après mon choix crée un CV en ligne au style {$style} avec un héros fort, un favicon et le SEO OpenGraph configuré."]]],
            ];
        }
        case 'optimize-cv-for-offer': {
            $cvId = (string) ($args['cvId'] ?? '');
            $job = (string) ($args['jobDescription'] ?? '');
            return [
                'description' => 'Analyse ATS puis optimisation ciblée du CV.',
                'messages' => [['role' => 'user', 'content' => ['type' => 'text', 'text' => "Lance analyze_ats_match sur le CV \"{$cvId}\" avec l’offre suivante :\n\n{$job}\n\nEnsuite explique les mots-clés manquants et applique les modifications directement sur Wemantche via update_cv_document (ne génère jamais de CV dans ton environnement ni en fichier local)."]]],
            ];
        }
        case 'write-cover-letter': {
            $cvId = (string) ($args['cvId'] ?? '');
            $company = (string) ($args['company'] ?? '');
            $role = (string) ($args['role'] ?? '');
            return [
                'description' => 'Rédiger et enregistrer une lettre de motivation ciblée.',
                'messages' => [['role' => 'user', 'content' => ['type' => 'text', 'text' => "Lis mon CV \"{$cvId}\" via get_cv_document, puis rédige et sauvegarde obligatoirement sur Wemantche via create_cover_letter une lettre de motivation convaincante pour le poste \"{$role}\" chez \"{$company}\" en choisissant un en-tête professionnel (ne génère ni ne recopie la lettre dans ton environnement ni en fichier local)."]]],
            ];
        }
        case 'audit-portfolio-seo': {
            $portfolioId = (string) ($args['portfolioId'] ?? '');
            return [
                'description' => 'Auditer le SEO, le favicon et la structure d’un portfolio.',
                'messages' => [['role' => 'user', 'content' => ['type' => 'text', 'text' => "Inspecte le portfolio \"{$portfolioId}\" avec get_portfolio et get_portfolio_analytics, puis propose un plan d’amélioration couvrant le héros, les sections visibles, le favicon (update_portfolio_favicon) et le SEO OpenGraph (update_portfolio_seo)."]]],
            ];
        }
        default:
            return null;
    }
}

function mcpSuiteNormalizePersonalPhp($raw, array $base = []): array
{
    $defaults = [
        'fullName' => '',
        'title' => '',
        'email' => '',
        'phone' => '',
        'location' => '',
        'linkedin' => '',
        'website' => '',
        'summary' => '',
    ];
    $out = array_merge($defaults, $base);
    if (is_array($raw)) {
        foreach (array_keys($defaults) as $k) {
            if (array_key_exists($k, $raw) && $raw[$k] !== null) {
                $out[$k] = (string) $raw[$k];
            }
        }
        if (isset($raw['photoUrl']) && is_string($raw['photoUrl']) && $raw['photoUrl'] !== '') {
            $out['photoUrl'] = $raw['photoUrl'];
        }
    }
    return $out;
}

function mcpSuiteMapCvRowPhp(array $row): array
{
    return [
        'id' => (string) $row['id'],
        'docTitle' => (string) ($row['doc_title'] ?? ''),
        'templateId' => (string) ($row['template_id'] ?? 'mathew-gold'),
        'accentOverride' => isset($row['accent_override']) && $row['accent_override'] !== null ? (string) $row['accent_override'] : null,
        'personal' => mcpSuiteNormalizePersonalPhp(decodeJsonColumn($row['personal'] ?? null, [])),
        'experiences' => decodeJsonColumn($row['experiences'] ?? null, []),
        'education' => decodeJsonColumn($row['education'] ?? null, []),
        'skills' => decodeJsonColumn($row['skills'] ?? null, []),
        'languages' => decodeJsonColumn($row['languages'] ?? null, []),
        'certifications' => decodeJsonColumn($row['certifications'] ?? null, []),
        'projects' => decodeJsonColumn($row['projects'] ?? null, []),
        'internships' => decodeJsonColumn($row['internships'] ?? null, []),
        'volunteering' => decodeJsonColumn($row['volunteering'] ?? null, []),
        'publications' => decodeJsonColumn($row['publications'] ?? null, []),
        'achievements' => decodeJsonColumn($row['achievements'] ?? null, []),
        'interests' => decodeJsonColumn($row['interests'] ?? null, []),
        'references' => (string) ($row['references_text'] ?? ''),
        'sectionOrder' => decodeJsonColumn($row['section_order'] ?? null, MCP_VALID_CV_SECTIONS_PHP),
        'hiddenSections' => decodeJsonColumn($row['hidden_sections'] ?? null, []),
        'updatedAt' => toIsoString(isset($row['updated_at']) ? (string) $row['updated_at'] : null),
    ];
}

function mcpSuiteMapLetterRowPhp(array $row): array
{
    return [
        'id' => (string) $row['id'],
        'docTitle' => (string) ($row['doc_title'] ?? ''),
        'linkedCvId' => (string) ($row['linked_cv_id'] ?? ''),
        'templateId' => (string) ($row['template_id'] ?? 'mathew-gold'),
        'accentOverride' => isset($row['accent_override']) && $row['accent_override'] !== null ? (string) $row['accent_override'] : null,
        'layoutStyle' => (string) ($row['layout_style'] ?? 'assorti-cv'),
        'tone' => (string) ($row['tone'] ?? 'moderne'),
        'sender' => decodeJsonColumn($row['sender'] ?? null, []),
        'recipient' => decodeJsonColumn($row['recipient'] ?? null, []),
        'meta' => decodeJsonColumn($row['meta'] ?? null, []),
        'content' => decodeJsonColumn($row['content'] ?? null, []),
        'updatedAt' => toIsoString(isset($row['updated_at']) ? (string) $row['updated_at'] : null),
    ];
}

function mcpSuiteNormalizeTextPhp(string $raw): string
{
    $lower = mb_strtolower($raw, 'UTF-8');
    $ascii = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $lower);
    $clean = is_string($ascii) ? $ascii : $lower;
    return preg_replace('/[^a-z0-9+#.\s-]/', ' ', $clean) ?? $clean;
}

function mcpSuiteExtractKeywordsPhp(string $raw, int $limit = 22): array
{
    $stop = ['pour', 'avec', 'dans', 'sans', 'plus', 'nous', 'vous', 'votre', 'notre', 'leur', 'leurs', 'elle', 'elles', 'sont', 'etre', 'avoir', 'faire', 'tout', 'tous', 'toute', 'toutes', 'cette', 'cela', 'ceux', 'ainsi', 'donc', 'mais', 'comme', 'entre', 'chez', 'vers', 'sous', 'sur', 'par', 'les', 'des', 'une', 'aux', 'qui', 'que', 'quoi', 'dont', 'est', 'poste', 'mission', 'missions', 'profil', 'entreprise', 'equipe', 'travail', 'experience', 'experiences', 'competences', 'candidat', 'candidature', 'annee', 'annees', 'ans', 'niveau', 'minimum', 'requis', 'souhaite', 'recherche', 'recherchons', 'rejoindre', 'with', 'from', 'that', 'this', 'your', 'have', 'will', 'about', 'into', 'team', 'work', 'role', 'years', 'skills', 'required', 'preferred', 'strong', 'good', 'looking'];
    $tokens = preg_split('/\s+/', mcpSuiteNormalizeTextPhp($raw)) ?: [];
    $counts = [];
    foreach ($tokens as $tok) {
        $clean = trim($tok, '.-');
        if (strlen($clean) < 3 || ctype_digit($clean) || in_array($clean, $stop, true)) {
            continue;
        }
        $counts[$clean] = ($counts[$clean] ?? 0) + 1;
    }
    arsort($counts);
    return array_slice(array_keys($counts), 0, $limit);
}

function computeAtsMatchReportPhp(array $cv, ?array $letter, string $jobDescription): array
{
    $p = is_array($cv['personal'] ?? null) ? $cv['personal'] : [];
    $parts = [(string) ($p['title'] ?? ''), (string) ($p['summary'] ?? '')];
    foreach (($cv['experiences'] ?? []) as $e) {
        $parts[] = ($e['role'] ?? '') . ' ' . ($e['company'] ?? '') . ' ' . (string) ($e['description'] ?? '');
    }
    foreach (($cv['education'] ?? []) as $ed) {
        $parts[] = ($ed['degree'] ?? '') . ' ' . ($ed['school'] ?? '');
    }
    foreach (($cv['skills'] ?? []) as $sk) {
        $parts[] = (string) ($sk['name'] ?? '');
    }
    foreach (($cv['languages'] ?? []) as $lg) {
        $parts[] = (string) ($lg['name'] ?? '');
    }
    foreach (($cv['certifications'] ?? []) as $ce) {
        $parts[] = ($ce['title'] ?? $ce['name'] ?? '') . ' ' . ($ce['issuer'] ?? '');
    }
    foreach (($cv['projects'] ?? []) as $pr) {
        $parts[] = ($pr['title'] ?? $pr['name'] ?? '') . ' ' . ($pr['description'] ?? '');
    }
    $cvText = mcpSuiteNormalizeTextPhp(implode(' ', $parts));

    $letterText = '';
    if ($letter !== null) {
        $lc = is_array($letter['content'] ?? null) ? $letter['content'] : [];
        $lm = is_array($letter['meta'] ?? null) ? $letter['meta'] : [];
        $letterText = mcpSuiteNormalizeTextPhp(implode(' ', [
            (string) ($lm['objectLine'] ?? ''),
            (string) ($lc['hook'] ?? ''),
            (string) ($lc['valuePitch'] ?? ''),
            (string) ($lc['companyFit'] ?? ''),
            implode(' ', is_array($lc['extraParagraphs'] ?? null) ? $lc['extraParagraphs'] : []),
            (string) ($lc['closing'] ?? ''),
        ]));
    }

    $jobKw = mcpSuiteExtractKeywordsPhp($jobDescription, 22);
    $cvMatched = [];
    $letterMatched = [];
    $missing = [];
    foreach ($jobKw as $k) {
        $inCv = str_contains($cvText, $k);
        $inLetter = $letter !== null && str_contains($letterText, $k);
        if ($inCv) {
            $cvMatched[] = $k;
        }
        if ($inLetter) {
            $letterMatched[] = $k;
        }
        if (!$inCv && !$inLetter) {
            $missing[] = $k;
        }
    }

    $totalKw = max(1, count($jobKw));
    $kwRatio = count($jobKw) > 0 ? count($cvMatched) / count($jobKw) : 0.5;
    $checks = [
        trim((string) ($p['fullName'] ?? '')) !== '',
        trim((string) ($p['title'] ?? '')) !== '',
        trim((string) ($p['email'] ?? '')) !== '',
        strlen(trim((string) ($p['summary'] ?? ''))) >= 40,
        count($cv['experiences'] ?? []) >= 1,
        count($cv['education'] ?? []) >= 1,
        count($cv['skills'] ?? []) >= 3,
        count($cv['languages'] ?? []) >= 1,
    ];
    $compPct = count(array_filter($checks)) / count($checks);
    $cvScore = max(15, min(100, (int) round($kwRatio * 65 + $compPct * 35)));

    $letterScore = 0;
    if ($letter !== null) {
        $lc = is_array($letter['content'] ?? null) ? $letter['content'] : [];
        $len = strlen(trim((string) ($lc['hook'] ?? '') . ' ' . (string) ($lc['valuePitch'] ?? '') . ' ' . (string) ($lc['companyFit'] ?? '')));
        $lRatio = count($jobKw) > 0 ? count($letterMatched) / count($jobKw) : 0;
        $letterScore = max(20, min(100, (int) round($lRatio * 60 + ($len >= 250 ? 40 : 18))));
    }

    $union = array_unique(array_merge($cvMatched, $letterMatched));
    $alignmentScore = $letter !== null ? max(20, min(100, (int) round((count($union) / $totalKw) * 100))) : $cvScore;
    $atsScore = $letter !== null ? (int) round($cvScore * 0.6 + $letterScore * 0.25 + $alignmentScore * 0.15) : $cvScore;

    $strengths = [];
    if (count($cvMatched) > 0) {
        $strengths[] = count($cvMatched) . '/' . count($jobKw) . ' mots-clés clés présents dans le CV.';
    }
    if ($compPct >= 0.75) {
        $strengths[] = 'Structure du CV complète.';
    }
    $weaknesses = [];
    if (count($missing) > 0) {
        $weaknesses[] = 'Mots-clés absents : ' . implode(', ', array_slice($missing, 0, 8)) . '.';
    }
    if ($letter === null) {
        $weaknesses[] = 'Aucune lettre de motivation jointe à cette analyse.';
    }
    $cvRecs = count($missing) > 0
        ? ['Intégrez naturellement ces mots-clés dans vos expériences/compétences : ' . implode(', ', array_slice($missing, 0, 6)) . '.']
        : ['Ajoutez des résultats chiffrés supplémentaires dans vos expériences clés.'];
    $letterRecs = $letter !== null
        ? (count($missing) > 0 ? ['Mentionnez ' . implode(', ', array_slice($missing, 0, 4)) . ' dans le paragraphe d’adéquation.'] : ['Personnalisez davantage l’accroche.'])
        : ['Créez une lettre de motivation ciblée liée à ce CV pour renforcer l’alignement ATS.'];

    return [
        'atsScore' => $atsScore,
        'cvScore' => $cvScore,
        'letterScore' => $letterScore,
        'alignmentScore' => $alignmentScore,
        'hasCoverLetter' => $letter !== null,
        'summary' => "Compatibilité ATS globale estimée à {$atsScore}/100 (" . count($cvMatched) . '/' . count($jobKw) . ' mots-clés détectés dans le CV' . ($letter !== null ? ', ' . count($letterMatched) . ' dans la lettre' : '') . ').',
        'strengths' => $strengths,
        'weaknesses' => $weaknesses,
        'cvKeywordsMatched' => $cvMatched,
        'letterKeywordsMatched' => $letterMatched,
        'missingKeywords' => $missing,
        'cvRecommendations' => $cvRecs,
        'letterRecommendations' => $letterRecs,
        'recommendations' => array_merge($cvRecs, $letterRecs),
    ];
}

function mcpSuiteUpsertCvPhp(PDO $pdo, string $userId, array $doc): array
{
    $id = (string) $doc['id'];
    $chk = $pdo->prepare('SELECT user_id FROM cv_documents WHERE id = :id LIMIT 1');
    $chk->execute([':id' => $id]);
    $ex = $chk->fetch();
    if ($ex && (string) $ex['user_id'] !== $userId) {
        throw new McpPhpToolError('Accès non autorisé à ce CV.', -32003);
    }
    $stmt = $pdo->prepare(
        'INSERT INTO cv_documents (id, user_id, doc_title, template_id, accent_override, personal, experiences, education, skills, languages, certifications, projects, internships, volunteering, publications, achievements, interests, references_text, section_order, hidden_sections, updated_at)
         VALUES (:id, :uid, :title, :tpl, :accent, CAST(:personal AS jsonb), CAST(:exp AS jsonb), CAST(:edu AS jsonb), CAST(:skills AS jsonb), CAST(:langs AS jsonb), CAST(:certs AS jsonb), CAST(:proj AS jsonb), CAST(:intern AS jsonb), CAST(:vol AS jsonb), CAST(:pub AS jsonb), CAST(:ach AS jsonb), CAST(:int AS jsonb), :ref, CAST(:order AS jsonb), CAST(:hidden AS jsonb), now())
         ON CONFLICT (id) DO UPDATE SET
           doc_title = EXCLUDED.doc_title,
           template_id = EXCLUDED.template_id,
           accent_override = EXCLUDED.accent_override,
           personal = EXCLUDED.personal,
           experiences = EXCLUDED.experiences,
           education = EXCLUDED.education,
           skills = EXCLUDED.skills,
           languages = EXCLUDED.languages,
           certifications = EXCLUDED.certifications,
           projects = EXCLUDED.projects,
           internships = EXCLUDED.internships,
           volunteering = EXCLUDED.volunteering,
           publications = EXCLUDED.publications,
           achievements = EXCLUDED.achievements,
           interests = EXCLUDED.interests,
           references_text = EXCLUDED.references_text,
           section_order = EXCLUDED.section_order,
           hidden_sections = EXCLUDED.hidden_sections,
           updated_at = now()
         RETURNING *'
    );
    $stmt->execute([
        ':id' => $id,
        ':uid' => $userId,
        ':title' => (string) ($doc['docTitle'] ?? 'Nouveau CV A4'),
        ':tpl' => (string) ($doc['templateId'] ?? 'mathew-gold'),
        ':accent' => isset($doc['accentOverride']) && $doc['accentOverride'] !== '' ? (string) $doc['accentOverride'] : null,
        ':personal' => json_encode($doc['personal'] ?? [], JSON_UNESCAPED_UNICODE),
        ':exp' => json_encode($doc['experiences'] ?? [], JSON_UNESCAPED_UNICODE),
        ':edu' => json_encode($doc['education'] ?? [], JSON_UNESCAPED_UNICODE),
        ':skills' => json_encode($doc['skills'] ?? [], JSON_UNESCAPED_UNICODE),
        ':langs' => json_encode($doc['languages'] ?? [], JSON_UNESCAPED_UNICODE),
        ':certs' => json_encode($doc['certifications'] ?? [], JSON_UNESCAPED_UNICODE),
        ':proj' => json_encode($doc['projects'] ?? [], JSON_UNESCAPED_UNICODE),
        ':intern' => json_encode($doc['internships'] ?? [], JSON_UNESCAPED_UNICODE),
        ':vol' => json_encode($doc['volunteering'] ?? [], JSON_UNESCAPED_UNICODE),
        ':pub' => json_encode($doc['publications'] ?? [], JSON_UNESCAPED_UNICODE),
        ':ach' => json_encode($doc['achievements'] ?? [], JSON_UNESCAPED_UNICODE),
        ':int' => json_encode($doc['interests'] ?? [], JSON_UNESCAPED_UNICODE),
        ':ref' => (string) ($doc['references'] ?? ''),
        ':order' => json_encode($doc['sectionOrder'] ?? MCP_VALID_CV_SECTIONS_PHP, JSON_UNESCAPED_UNICODE),
        ':hidden' => json_encode($doc['hiddenSections'] ?? [], JSON_UNESCAPED_UNICODE),
    ]);
    $saved = $stmt->fetch();
    return mcpSuiteMapCvRowPhp(is_array($saved) ? $saved : $doc);
}

function mcpSuiteUpsertLetterPhp(PDO $pdo, string $userId, array $letter): array
{
    $id = (string) $letter['id'];
    $chk = $pdo->prepare('SELECT user_id FROM cover_letters WHERE id = :id LIMIT 1');
    $chk->execute([':id' => $id]);
    $ex = $chk->fetch();
    if ($ex && (string) $ex['user_id'] !== $userId) {
        throw new McpPhpToolError('Accès non autorisé à cette lettre.', -32003);
    }
    $stmt = $pdo->prepare(
        'INSERT INTO cover_letters (id, user_id, doc_title, linked_cv_id, template_id, accent_override, layout_style, tone, sender, recipient, meta, content, updated_at)
         VALUES (:id, :uid, :title, :lcv, :tpl, :accent, :layout, :tone, CAST(:sender AS jsonb), CAST(:rec AS jsonb), CAST(:meta AS jsonb), CAST(:content AS jsonb), now())
         ON CONFLICT (id) DO UPDATE SET
           doc_title = EXCLUDED.doc_title,
           linked_cv_id = EXCLUDED.linked_cv_id,
           template_id = EXCLUDED.template_id,
           accent_override = EXCLUDED.accent_override,
           layout_style = EXCLUDED.layout_style,
           tone = EXCLUDED.tone,
           sender = EXCLUDED.sender,
           recipient = EXCLUDED.recipient,
           meta = EXCLUDED.meta,
           content = EXCLUDED.content,
           updated_at = now()
         RETURNING *'
    );
    $stmt->execute([
        ':id' => $id,
        ':uid' => $userId,
        ':title' => (string) ($letter['docTitle'] ?? 'Nouvelle lettre'),
        ':lcv' => (string) ($letter['linkedCvId'] ?? ''),
        ':tpl' => (string) ($letter['templateId'] ?? 'mathew-gold'),
        ':accent' => isset($letter['accentOverride']) && $letter['accentOverride'] !== '' ? (string) $letter['accentOverride'] : null,
        ':layout' => (string) ($letter['layoutStyle'] ?? 'assorti-cv'),
        ':tone' => (string) ($letter['tone'] ?? 'moderne'),
        ':sender' => json_encode($letter['sender'] ?? [], JSON_UNESCAPED_UNICODE),
        ':rec' => json_encode($letter['recipient'] ?? [], JSON_UNESCAPED_UNICODE),
        ':meta' => json_encode($letter['meta'] ?? [], JSON_UNESCAPED_UNICODE),
        ':content' => json_encode($letter['content'] ?? [], JSON_UNESCAPED_UNICODE),
    ]);
    $saved = $stmt->fetch();
    return mcpSuiteMapLetterRowPhp(is_array($saved) ? $saved : $letter);
}

function executeSuiteMcpToolPhp(PDO $pdo, string $userId, string $tokenId, string $toolName, array $args): ?array
{
    switch ($toolName) {
        case 'get_account_entitlements': {
            $ent = getUserMcpEntitlementsPhp($pdo, $userId);
            $ent['availableCvTemplatesCount'] = 20;
            $ent['availableLetterLayoutsCount'] = count(MCP_VALID_LETTER_LAYOUTS_PHP);
            return $ent;
        }

        case 'list_cv_documents': {
            $stmt = $pdo->prepare('SELECT * FROM cv_documents WHERE CAST(user_id AS TEXT) = :uid ORDER BY updated_at DESC');
            $stmt->execute([':uid' => $userId]);
            $cvs = [];
            foreach ($stmt->fetchAll() as $r) {
                $m = mcpSuiteMapCvRowPhp($r);
                $cvs[] = [
                    'id' => $m['id'],
                    'docTitle' => $m['docTitle'],
                    'templateId' => $m['templateId'],
                    'fullName' => (string) ($m['personal']['fullName'] ?? ''),
                    'title' => (string) ($m['personal']['title'] ?? ''),
                    'experiencesCount' => count($m['experiences']),
                    'educationCount' => count($m['education']),
                    'skillsCount' => count($m['skills']),
                    'updatedAt' => $m['updatedAt'],
                ];
            }
            return ['count' => count($cvs), 'cvs' => $cvs];
        }

        case 'get_cv_document': {
            $cvId = trim((string) ($args['cvId'] ?? ''));
            if ($cvId === '') {
                throw new McpPhpToolError('Identifiant cvId requis.');
            }
            $stmt = $pdo->prepare('SELECT * FROM cv_documents WHERE id = :id AND CAST(user_id AS TEXT) = :uid LIMIT 1');
            $stmt->execute([':id' => $cvId, ':uid' => $userId]);
            $row = $stmt->fetch();
            if (!is_array($row)) {
                throw new McpPhpToolError('CV A4 introuvable.', -32004);
            }
            return ['cv' => mcpSuiteMapCvRowPhp($row)];
        }

        case 'create_cv_document': {
            $ent = getUserMcpEntitlementsPhp($pdo, $userId);
            $tpl = trim((string) ($args['templateId'] ?? ''));
            if ($tpl === '' || !isMcpTemplateAllowedPhp($tpl, $ent)) {
                if (count($ent['unlockedTemplateIds']) > 0) {
                    $tpl = $ent['unlockedTemplateIds'][0];
                } elseif (!empty($ent['passIncludedTemplateIds'])) {
                    $tpl = $ent['passIncludedTemplateIds'][0];
                } else {
                    $tpl = 'mathew-gold';
                }
            }
            $doc = [
                'id' => 'cv_' . substr(bin2hex(random_bytes(6)), 0, 10),
                'docTitle' => trim((string) ($args['docTitle'] ?? '')) ?: 'Nouveau CV A4',
                'templateId' => $tpl,
                'accentOverride' => isset($args['accentOverride']) ? (string) $args['accentOverride'] : null,
                'personal' => mcpSuiteNormalizePersonalPhp($args['personal'] ?? null),
                'experiences' => is_array($args['experiences'] ?? null) ? $args['experiences'] : [],
                'education' => is_array($args['education'] ?? null) ? $args['education'] : [],
                'skills' => is_array($args['skills'] ?? null) ? $args['skills'] : [],
                'languages' => is_array($args['languages'] ?? null) ? $args['languages'] : [],
                'certifications' => is_array($args['certifications'] ?? null) ? $args['certifications'] : [],
                'projects' => is_array($args['projects'] ?? null) ? $args['projects'] : [],
                'internships' => is_array($args['internships'] ?? null) ? $args['internships'] : [],
                'volunteering' => is_array($args['volunteering'] ?? null) ? $args['volunteering'] : [],
                'publications' => is_array($args['publications'] ?? null) ? $args['publications'] : [],
                'achievements' => is_array($args['achievements'] ?? null) ? $args['achievements'] : [],
                'interests' => is_array($args['interests'] ?? null) ? $args['interests'] : [],
                'references' => (string) ($args['references'] ?? ''),
                'sectionOrder' => is_array($args['sectionOrder'] ?? null) ? $args['sectionOrder'] : MCP_VALID_CV_SECTIONS_PHP,
                'hiddenSections' => is_array($args['hiddenSections'] ?? null) ? $args['hiddenSections'] : [],
            ];
            return [
                'ok' => true,
                'cv' => mcpSuiteUpsertCvPhp($pdo, $userId, $doc),
                'assistantNotice' => 'CV enregistré sur Wemantche (https://cv.wemantche.com). Confirme de façon concise sans recopier tout le CV ni générer de fichier PDF/Word/HTML dans ton environnement : invite l’utilisateur à ouvrir son espace Wemantche pour prévisualiser et exporter.',
            ];
        }

        case 'update_cv_document': {
            $cvId = trim((string) ($args['cvId'] ?? ''));
            $stmt = $pdo->prepare('SELECT * FROM cv_documents WHERE id = :id AND CAST(user_id AS TEXT) = :uid LIMIT 1');
            $stmt->execute([':id' => $cvId, ':uid' => $userId]);
            $row = $stmt->fetch();
            if (!is_array($row)) {
                throw new McpPhpToolError('CV A4 introuvable.', -32004);
            }
            $ex = mcpSuiteMapCvRowPhp($row);
            $ent = getUserMcpEntitlementsPhp($pdo, $userId);
            if (isset($args['templateId']) && is_string($args['templateId'])) {
                $reqTpl = trim($args['templateId']);
                if ($reqTpl !== '' && !isMcpTemplateAllowedPhp($reqTpl, $ent)) {
                    throw new McpPhpToolError("Le modèle « {$reqTpl} » n’est pas inclus dans votre Pass actif ni acheté à l’unité. Débloquez-le (100 crédits) ou passez au Pass Recherche 90j (13 modèles inclus).", -32003);
                }
                if ($reqTpl !== '') {
                    $ex['templateId'] = $reqTpl;
                }
            }
            if (isset($args['docTitle'])) $ex['docTitle'] = trim((string) $args['docTitle']) ?: $ex['docTitle'];
            if (array_key_exists('accentOverride', $args)) $ex['accentOverride'] = $args['accentOverride'] ? (string) $args['accentOverride'] : null;
            if (is_array($args['personal'] ?? null)) $ex['personal'] = mcpSuiteNormalizePersonalPhp($args['personal'], $ex['personal']);
            foreach (['experiences', 'education', 'skills', 'languages', 'certifications', 'projects', 'internships', 'volunteering', 'publications', 'achievements', 'interests', 'sectionOrder', 'hiddenSections'] as $k) {
                if (is_array($args[$k] ?? null)) {
                    $ex[$k] = $args[$k];
                }
            }
            if (array_key_exists('references', $args)) $ex['references'] = (string) $args['references'];
            return [
                'ok' => true,
                'cv' => mcpSuiteUpsertCvPhp($pdo, $userId, $ex),
                'assistantNotice' => 'CV mis à jour sur Wemantche (https://cv.wemantche.com). Confirme de façon concise sans recopier tout le CV ni générer de fichier dans ton environnement.',
            ];
        }

        case 'duplicate_cv_document': {
            $cvId = trim((string) ($args['cvId'] ?? ''));
            $stmt = $pdo->prepare('SELECT * FROM cv_documents WHERE id = :id AND CAST(user_id AS TEXT) = :uid LIMIT 1');
            $stmt->execute([':id' => $cvId, ':uid' => $userId]);
            $row = $stmt->fetch();
            if (!is_array($row)) {
                throw new McpPhpToolError('CV A4 introuvable.', -32004);
            }
            $copy = mcpSuiteMapCvRowPhp($row);
            $copy['id'] = 'cv_' . substr(bin2hex(random_bytes(6)), 0, 10);
            $copy['docTitle'] = trim((string) ($args['newTitle'] ?? '')) ?: ($copy['docTitle'] . ' (Copie)');
            return ['ok' => true, 'cv' => mcpSuiteUpsertCvPhp($pdo, $userId, $copy)];
        }

        case 'delete_cv_document': {
            if (($args['confirmDelete'] ?? false) !== true) {
                throw new McpPhpToolError('Confirmation requise : passez confirmDelete=true.');
            }
            $cvId = trim((string) ($args['cvId'] ?? ''));
            $stmt = $pdo->prepare('DELETE FROM cv_documents WHERE id = :id AND CAST(user_id AS TEXT) = :uid RETURNING id');
            $stmt->execute([':id' => $cvId, ':uid' => $userId]);
            if (!$stmt->fetch()) {
                throw new McpPhpToolError('CV A4 introuvable.', -32004);
            }
            return ['ok' => true, 'cvId' => $cvId, 'deleted' => true];
        }

        case 'list_cover_letters': {
            $stmt = $pdo->prepare('SELECT * FROM cover_letters WHERE CAST(user_id AS TEXT) = :uid ORDER BY updated_at DESC');
            $stmt->execute([':uid' => $userId]);
            $letters = [];
            foreach ($stmt->fetchAll() as $r) {
                $m = mcpSuiteMapLetterRowPhp($r);
                $letters[] = [
                    'id' => $m['id'],
                    'docTitle' => $m['docTitle'],
                    'linkedCvId' => $m['linkedCvId'],
                    'layoutStyle' => $m['layoutStyle'],
                    'tone' => $m['tone'],
                    'company' => (string) ($m['recipient']['company'] ?? ''),
                    'objectLine' => (string) ($m['meta']['objectLine'] ?? ''),
                    'updatedAt' => $m['updatedAt'],
                ];
            }
            return ['count' => count($letters), 'letters' => $letters];
        }

        case 'get_cover_letter': {
            $id = trim((string) ($args['letterId'] ?? ''));
            $stmt = $pdo->prepare('SELECT * FROM cover_letters WHERE id = :id AND CAST(user_id AS TEXT) = :uid LIMIT 1');
            $stmt->execute([':id' => $id, ':uid' => $userId]);
            $row = $stmt->fetch();
            if (!is_array($row)) {
                throw new McpPhpToolError('Lettre de motivation introuvable.', -32004);
            }
            return ['letter' => mcpSuiteMapLetterRowPhp($row)];
        }

        case 'create_cover_letter': {
            $layout = (string) ($args['layoutStyle'] ?? 'assorti-cv');
            if (!in_array($layout, MCP_VALID_LETTER_LAYOUTS_PHP, true)) $layout = 'assorti-cv';
            $tone = (string) ($args['tone'] ?? 'moderne');
            if (!in_array($tone, MCP_VALID_LETTER_TONES_PHP, true)) $tone = 'moderne';
            $letter = [
                'id' => 'lm_' . substr(bin2hex(random_bytes(6)), 0, 10),
                'docTitle' => trim((string) ($args['docTitle'] ?? '')) ?: 'Nouvelle lettre de motivation',
                'linkedCvId' => (string) ($args['linkedCvId'] ?? ''),
                'templateId' => (string) ($args['templateId'] ?? 'mathew-gold'),
                'accentOverride' => isset($args['accentOverride']) ? (string) $args['accentOverride'] : null,
                'layoutStyle' => $layout,
                'tone' => $tone,
                'sender' => is_array($args['sender'] ?? null) ? $args['sender'] : [],
                'recipient' => is_array($args['recipient'] ?? null) ? $args['recipient'] : [],
                'meta' => is_array($args['meta'] ?? null) ? $args['meta'] : ['cityDate' => gmdate('Y-m-d'), 'objectLine' => 'Candidature'],
                'content' => is_array($args['content'] ?? null) ? $args['content'] : ['salutation' => 'Madame, Monsieur,', 'hook' => '', 'valuePitch' => '', 'companyFit' => '', 'closing' => '', 'signatureName' => ''],
            ];
            return [
                'ok' => true,
                'letter' => mcpSuiteUpsertLetterPhp($pdo, $userId, $letter),
                'assistantNotice' => 'Lettre enregistrée sur Wemantche (https://cv.wemantche.com). Confirme de façon concise sans recopier toute la lettre ni générer de fichier PDF/Word/HTML dans ton environnement : invite l’utilisateur à ouvrir son espace Wemantche pour prévisualiser et exporter.',
            ];
        }

        case 'update_cover_letter': {
            $id = trim((string) ($args['letterId'] ?? ''));
            $stmt = $pdo->prepare('SELECT * FROM cover_letters WHERE id = :id AND CAST(user_id AS TEXT) = :uid LIMIT 1');
            $stmt->execute([':id' => $id, ':uid' => $userId]);
            $row = $stmt->fetch();
            if (!is_array($row)) {
                throw new McpPhpToolError('Lettre de motivation introuvable.', -32004);
            }
            $ex = mcpSuiteMapLetterRowPhp($row);
            if (isset($args['docTitle'])) $ex['docTitle'] = trim((string) $args['docTitle']) ?: $ex['docTitle'];
            if (isset($args['linkedCvId'])) $ex['linkedCvId'] = (string) $args['linkedCvId'];
            if (isset($args['templateId'])) $ex['templateId'] = (string) $args['templateId'];
            if (array_key_exists('accentOverride', $args)) $ex['accentOverride'] = $args['accentOverride'] ? (string) $args['accentOverride'] : null;
            if (isset($args['layoutStyle']) && in_array((string) $args['layoutStyle'], MCP_VALID_LETTER_LAYOUTS_PHP, true)) $ex['layoutStyle'] = (string) $args['layoutStyle'];
            if (isset($args['tone']) && in_array((string) $args['tone'], MCP_VALID_LETTER_TONES_PHP, true)) $ex['tone'] = (string) $args['tone'];
            foreach (['sender', 'recipient', 'meta', 'content'] as $k) {
                if (is_array($args[$k] ?? null)) {
                    $ex[$k] = array_merge($ex[$k], $args[$k]);
                }
            }
            return [
                'ok' => true,
                'letter' => mcpSuiteUpsertLetterPhp($pdo, $userId, $ex),
                'assistantNotice' => 'Lettre mise à jour sur Wemantche (https://cv.wemantche.com). Confirme de façon concise sans recopier toute la lettre ni générer de fichier dans ton environnement.',
            ];
        }

        case 'duplicate_cover_letter': {
            $id = trim((string) ($args['letterId'] ?? ''));
            $stmt = $pdo->prepare('SELECT * FROM cover_letters WHERE id = :id AND CAST(user_id AS TEXT) = :uid LIMIT 1');
            $stmt->execute([':id' => $id, ':uid' => $userId]);
            $row = $stmt->fetch();
            if (!is_array($row)) {
                throw new McpPhpToolError('Lettre de motivation introuvable.', -32004);
            }
            $copy = mcpSuiteMapLetterRowPhp($row);
            $copy['id'] = 'lm_' . substr(bin2hex(random_bytes(6)), 0, 10);
            $copy['docTitle'] = trim((string) ($args['newTitle'] ?? '')) ?: ($copy['docTitle'] . ' (Copie)');
            return ['ok' => true, 'letter' => mcpSuiteUpsertLetterPhp($pdo, $userId, $copy)];
        }

        case 'delete_cover_letter': {
            if (($args['confirmDelete'] ?? false) !== true) {
                throw new McpPhpToolError('Confirmation requise : passez confirmDelete=true.');
            }
            $id = trim((string) ($args['letterId'] ?? ''));
            $stmt = $pdo->prepare('DELETE FROM cover_letters WHERE id = :id AND CAST(user_id AS TEXT) = :uid RETURNING id');
            $stmt->execute([':id' => $id, ':uid' => $userId]);
            if (!$stmt->fetch()) {
                throw new McpPhpToolError('Lettre de motivation introuvable.', -32004);
            }
            return ['ok' => true, 'letterId' => $id, 'deleted' => true];
        }

        case 'list_job_applications': {
            $stmt = $pdo->prepare('SELECT * FROM job_applications WHERE CAST(user_id AS TEXT) = :uid ORDER BY created_at DESC');
            $stmt->execute([':uid' => $userId]);
            $statusFilter = isset($args['status']) ? (string) $args['status'] : '';
            $apps = [];
            foreach ($stmt->fetchAll() as $r) {
                if ($statusFilter !== '' && (string) ($r['status'] ?? '') !== $statusFilter) continue;
                $apps[] = [
                    'id' => (string) $r['id'],
                    'cvId' => (string) ($r['cv_id'] ?? ''),
                    'company' => (string) ($r['company'] ?? ''),
                    'role' => (string) ($r['role'] ?? ''),
                    'location' => $r['location'] ?? null,
                    'salary' => $r['salary'] ?? null,
                    'status' => (string) ($r['status'] ?? 'todo'),
                    'appliedAt' => (string) ($r['applied_at'] ?? ''),
                    'jobUrl' => $r['job_url'] ?? null,
                    'notes' => $r['notes'] ?? null,
                ];
            }
            return ['count' => count($apps), 'applications' => $apps];
        }

        case 'create_job_application': {
            $company = trim((string) ($args['company'] ?? ''));
            $role = trim((string) ($args['role'] ?? ''));
            if ($company === '' || $role === '') {
                throw new McpPhpToolError('Champs company et role requis.');
            }
            $status = in_array((string) ($args['status'] ?? ''), MCP_VALID_APP_STATUSES_PHP, true) ? (string) $args['status'] : 'todo';
            $id = 'app_' . substr(bin2hex(random_bytes(6)), 0, 10);
            $stmt = $pdo->prepare(
                'INSERT INTO job_applications (id, user_id, cv_id, company, role, location, salary, status, applied_at, job_url, notes)
                 VALUES (:id, :uid, :cv, :company, :role, :loc, :sal, :status, :applied, :url, :notes)
                 RETURNING *'
            );
            $stmt->execute([
                ':id' => $id,
                ':uid' => $userId,
                ':cv' => (string) ($args['cvId'] ?? ''),
                ':company' => $company,
                ':role' => $role,
                ':loc' => isset($args['location']) ? (string) $args['location'] : null,
                ':sal' => isset($args['salary']) ? (string) $args['salary'] : null,
                ':status' => $status,
                ':applied' => trim((string) ($args['appliedAt'] ?? '')) ?: gmdate('Y-m-d'),
                ':url' => isset($args['jobUrl']) ? (string) $args['jobUrl'] : null,
                ':notes' => isset($args['notes']) ? (string) $args['notes'] : null,
            ]);
            $r = $stmt->fetch();
            return ['ok' => true, 'application' => is_array($r) ? ['id' => (string) $r['id'], 'company' => (string) $r['company'], 'role' => (string) $r['role'], 'status' => (string) $r['status'], 'appliedAt' => (string) $r['applied_at']] : ['id' => $id]];
        }

        case 'update_job_application': {
            $id = trim((string) ($args['applicationId'] ?? ''));
            if ($id === '') throw new McpPhpToolError('Identifiant applicationId requis.');
            $sets = [];
            $params = [':id' => $id, ':uid' => $userId];
            $map = ['company' => 'company', 'role' => 'role', 'cvId' => 'cv_id', 'location' => 'location', 'salary' => 'salary', 'appliedAt' => 'applied_at', 'jobUrl' => 'job_url', 'notes' => 'notes'];
            foreach ($map as $ak => $col) {
                if (array_key_exists($ak, $args)) {
                    $sets[] = "{$col} = :{$ak}";
                    $params[":{$ak}"] = $args[$ak] !== '' ? (string) $args[$ak] : null;
                }
            }
            if (isset($args['status'])) {
                $st = (string) $args['status'];
                if (!in_array($st, MCP_VALID_APP_STATUSES_PHP, true)) throw new McpPhpToolError('Statut invalide.');
                $sets[] = 'status = :status';
                $params[':status'] = $st;
            }
            if (count($sets) === 0) throw new McpPhpToolError('Aucun champ à mettre à jour.');
            $stmt = $pdo->prepare('UPDATE job_applications SET ' . implode(', ', $sets) . ' WHERE id = :id AND CAST(user_id AS TEXT) = :uid RETURNING *');
            $stmt->execute($params);
            $r = $stmt->fetch();
            if (!is_array($r)) throw new McpPhpToolError('Candidature introuvable.', -32004);
            return ['ok' => true, 'application' => ['id' => (string) $r['id'], 'company' => (string) $r['company'], 'role' => (string) $r['role'], 'status' => (string) $r['status'], 'notes' => $r['notes'] ?? null]];
        }

        case 'delete_job_application': {
            if (($args['confirmDelete'] ?? false) !== true) {
                throw new McpPhpToolError('Confirmation requise : passez confirmDelete=true.');
            }
            $id = trim((string) ($args['applicationId'] ?? ''));
            $stmt = $pdo->prepare('DELETE FROM job_applications WHERE id = :id AND CAST(user_id AS TEXT) = :uid RETURNING id');
            $stmt->execute([':id' => $id, ':uid' => $userId]);
            if (!$stmt->fetch()) throw new McpPhpToolError('Candidature introuvable.', -32004);
            return ['ok' => true, 'applicationId' => $id, 'deleted' => true];
        }

        case 'analyze_ats_match': {
            $cvId = trim((string) ($args['cvId'] ?? ''));
            $job = trim((string) ($args['jobDescription'] ?? ''));
            if ($cvId === '' || $job === '') throw new McpPhpToolError('Paramètres cvId et jobDescription requis.');
            $stmt = $pdo->prepare('SELECT * FROM cv_documents WHERE id = :id AND CAST(user_id AS TEXT) = :uid LIMIT 1');
            $stmt->execute([':id' => $cvId, ':uid' => $userId]);
            $cvRow = $stmt->fetch();
            if (!is_array($cvRow)) throw new McpPhpToolError('CV A4 introuvable.', -32004);
            $cv = mcpSuiteMapCvRowPhp($cvRow);
            $letter = null;
            $letterId = trim((string) ($args['letterId'] ?? ''));
            if ($letterId !== '') {
                $ls = $pdo->prepare('SELECT * FROM cover_letters WHERE id = :id AND CAST(user_id AS TEXT) = :uid LIMIT 1');
                $ls->execute([':id' => $letterId, ':uid' => $userId]);
                $lr = $ls->fetch();
                if (is_array($lr)) $letter = mcpSuiteMapLetterRowPhp($lr);
            }
            $report = computeAtsMatchReportPhp($cv, $letter, $job);
            try {
                $ins = $pdo->prepare('INSERT INTO ats_analyses (user_id, cv_id, ats_score, job_excerpt, result) VALUES (:uid, :cv, :score, :excerpt, CAST(:result AS jsonb))');
                $ins->execute([':uid' => $userId, ':cv' => $cvId, ':score' => $report['atsScore'], ':excerpt' => mb_substr($job, 0, 500, 'UTF-8'), ':result' => json_encode($report, JSON_UNESCAPED_UNICODE)]);
            } catch (Throwable) {
                // Non-blocking history write
            }
            return ['ok' => true, 'cvId' => $cvId, 'letterId' => $letter['id'] ?? null, 'analysis' => $report];
        }

        case 'update_portfolio_favicon': {
            $id = trim((string) ($args['portfolioId'] ?? ''));
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) throw new McpPhpToolError('Portfolio introuvable.', -32004);
            $mode = (string) ($args['mode'] ?? '');
            if (!in_array($mode, ['default', 'preset', 'custom'], true)) {
                throw new McpPhpToolError('mode invalide (default, preset ou custom).');
            }
            $favicon = ['mode' => $mode];
            if ($mode === 'preset') $favicon['presetId'] = trim((string) ($args['presetId'] ?? 'monogram')) ?: 'monogram';
            if ($mode === 'custom') $favicon['customUrl'] = trim((string) ($args['customUrl'] ?? ''));
            $snapshot = decodeJsonColumn($row['snapshot'] ?? null, []);
            $pd = is_array($snapshot['portfolioData'] ?? null) ? $snapshot['portfolioData'] : [];
            $pd['favicon'] = $favicon;
            $snapshot['portfolioData'] = $pd;
            $res = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_favicon', 'Favicon mis à jour (' . $mode . ')', $snapshot, []);
            return ['ok' => true, 'revisionId' => $res['revisionId'], 'favicon' => $favicon];
        }

        case 'update_portfolio_seo': {
            $id = trim((string) ($args['portfolioId'] ?? ''));
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) throw new McpPhpToolError('Portfolio introuvable.', -32004);
            $snapshot = decodeJsonColumn($row['snapshot'] ?? null, []);
            $pd = is_array($snapshot['portfolioData'] ?? null) ? $snapshot['portfolioData'] : [];
            $seo = is_array($pd['seo'] ?? null) ? $pd['seo'] : [];
            foreach (['metaTitle', 'metaDescription', 'ogImageUrl', 'canonicalUrl'] as $k) {
                if (array_key_exists($k, $args)) $seo[$k] = trim((string) $args[$k]);
            }
            if (is_array($args['keywords'] ?? null)) $seo['keywords'] = array_values(array_slice(array_map('strval', $args['keywords']), 0, 20));
            $pd['seo'] = $seo;
            $snapshot['portfolioData'] = $pd;
            $res = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'update_seo', 'SEO / OpenGraph mis à jour', $snapshot, []);
            return ['ok' => true, 'revisionId' => $res['revisionId'], 'seo' => $seo];
        }

        case 'get_portfolio_revision': {
            $revId = trim((string) ($args['revisionId'] ?? ''));
            if ($revId === '') throw new McpPhpToolError('Identifiant revisionId requis.');
            $stmt = $pdo->prepare(
                'SELECT pr.*, oc.slug AS portfolio_slug, oc.title AS portfolio_title
                 FROM portfolio_revisions pr
                 LEFT JOIN online_cvs oc ON oc.id = pr.online_cv_id
                 WHERE CAST(pr.id AS TEXT) = :id AND CAST(pr.user_id AS TEXT) = :uid LIMIT 1'
            );
            $stmt->execute([':id' => $revId, ':uid' => $userId]);
            $r = $stmt->fetch();
            if (!is_array($r)) throw new McpPhpToolError('Révision introuvable.', -32004);
            return ['revision' => [
                'id' => (string) $r['id'],
                'onlineCvId' => (string) $r['online_cv_id'],
                'portfolioSlug' => (string) ($r['portfolio_slug'] ?? ''),
                'portfolioTitle' => (string) ($r['portfolio_title'] ?? ''),
                'action' => (string) ($r['action'] ?? ''),
                'summary' => (string) ($r['summary'] ?? ''),
                'createdAt' => toIsoString(isset($r['created_at']) ? (string) $r['created_at'] : null),
                'previousMeta' => decodeJsonColumn($r['previous_meta'] ?? null, []),
                'previousSnapshot' => decodeJsonColumn($r['previous_snapshot'] ?? null, []),
            ]];
        }

        case 'manage_portfolio_structured_section': {
            $id = trim((string) ($args['portfolioId'] ?? ''));
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) throw new McpPhpToolError('Portfolio introuvable.', -32004);
            $kind = (string) ($args['kind'] ?? '');
            $action = (string) ($args['action'] ?? '');
            if (!in_array($kind, ['faq', 'pricing', 'awards'], true) || !in_array($action, ['add', 'update', 'remove', 'replace'], true)) {
                throw new McpPhpToolError('kind ou action invalide.');
            }
            $snapshot = decodeJsonColumn($row['snapshot'] ?? null, []);
            $pd = is_array($snapshot['portfolioData'] ?? null) ? $snapshot['portfolioData'] : [];
            $sections = is_array($pd['sections'] ?? null) ? $pd['sections'] : [];
            $sectionId = trim((string) ($args['sectionId'] ?? ''));
            $idx = -1;
            foreach ($sections as $i => $sec) {
                if ($sectionId !== '' ? (($sec['id'] ?? '') === $sectionId) : (($sec['type'] ?? '') === 'custom')) {
                    $idx = $i;
                    break;
                }
            }
            if ($idx === -1) {
                $sections[] = ['id' => $sectionId !== '' ? $sectionId : ('sec_' . bin2hex(random_bytes(4))), 'type' => 'custom', 'title' => strtoupper($kind), 'enabled' => true, 'order' => count($sections), 'data' => ['customData' => []]];
                $idx = count($sections) - 1;
            }
            $cd = is_array($sections[$idx]['data']['customData'] ?? null) ? $sections[$idx]['data']['customData'] : [];
            $items = is_array($cd[$kind] ?? null) ? $cd[$kind] : [];
            if ($action === 'replace') {
                $items = is_array($args['items'] ?? null) ? array_values($args['items']) : [];
            } elseif ($action === 'add') {
                $item = is_array($args['item'] ?? null) ? $args['item'] : [];
                if (empty($item['id'])) $item['id'] = $kind . '_' . bin2hex(random_bytes(4));
                $items[] = $item;
            } elseif ($action === 'update') {
                $itemId = trim((string) ($args['itemId'] ?? ''));
                $patch = is_array($args['item'] ?? null) ? $args['item'] : [];
                $items = array_map(static fn(array $it): array => (($it['id'] ?? '') === $itemId) ? array_merge($it, $patch, ['id' => $itemId]) : $it, $items);
            } elseif ($action === 'remove') {
                $itemId = trim((string) ($args['itemId'] ?? ''));
                $items = array_values(array_filter($items, static fn(array $it): bool => (($it['id'] ?? '') !== $itemId)));
            }
            $cd[$kind] = $items;
            $sections[$idx]['data']['customData'] = $cd;
            $pd['sections'] = $sections;
            $snapshot['portfolioData'] = $pd;
            $res = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'manage_' . $kind, "Section {$kind} mise à jour ({$action})", $snapshot, []);
            return ['ok' => true, 'revisionId' => $res['revisionId'], 'kind' => $kind, 'itemsCount' => count($items), 'items' => $items];
        }

        case 'export_portfolio_json': {
            $id = trim((string) ($args['portfolioId'] ?? ''));
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) throw new McpPhpToolError('Portfolio introuvable.', -32004);
            return [
                'exportedAt' => gmdate('Y-m-d\TH:i:s\Z'),
                'version' => 1,
                'meta' => [
                    'id' => (string) $row['id'],
                    'cvId' => (string) ($row['cv_id'] ?? ''),
                    'slug' => (string) ($row['slug'] ?? ''),
                    'title' => (string) ($row['title'] ?? ''),
                    'isPublic' => (bool) ($row['is_public'] ?? false),
                    'showContact' => (bool) ($row['show_contact'] ?? true),
                    'allowPdfDownload' => (bool) ($row['allow_pdf_download'] ?? true),
                ],
                'snapshot' => decodeJsonColumn($row['snapshot'] ?? null, []),
            ];
        }

        case 'import_portfolio_json': {
            $id = trim((string) ($args['portfolioId'] ?? ''));
            $row = findUserOnlineCvPhp($pdo, $userId, $id);
            if (!$row) throw new McpPhpToolError('Portfolio introuvable.', -32004);
            if (!is_array($args['snapshot'] ?? null)) throw new McpPhpToolError('Paramètre snapshot JSON invalide.');
            $current = decodeJsonColumn($row['snapshot'] ?? null, []);
            $merged = array_merge($current, $args['snapshot']);
            $merged['id'] = $current['id'] ?? ($merged['id'] ?? '');
            $meta = isset($args['title']) && trim((string) $args['title']) !== '' ? ['title' => trim((string) $args['title'])] : [];
            $res = applyPortfolioMutationPhp($pdo, $userId, (string) $row['id'], $tokenId, 'import_json', trim((string) ($args['summary'] ?? '')) ?: 'Import JSON complet du portfolio', $merged, $meta);
            return ['ok' => true, 'revisionId' => $res['revisionId']];
        }

        default:
            return null;
    }
}
