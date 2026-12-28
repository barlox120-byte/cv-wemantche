-- Migration SQL PostgreSQL : Schéma unifié des CV en ligne (zéro perte entre modèles)
--
-- Architecture :
--   Tous les modèles de CV en ligne (agency-yellow, designer-amber, dev-minimal,
--   uiux-sunny, classic-a4) partagent UNE SEULE table `online_cvs` et une colonne
--   JSONB unifiée `snapshot` (CVDocument + portfolioData schemaVersion = 2),
--   ainsi que `portfolio_revisions` pour l'historique / retour arrière.
--   Aucune table SQL séparée par modèle n'est nécessaire : passer d'un modèle à
--   un autre change uniquement `themeId` / `portfolioTheme` tout en conservant
--   100 % des textes, images, projets, services, chiffres, témoignages, experts,
--   sections personnalisées, blocs, animations, barre de navigation, pied de page,
--   favicon et personnalisations de style.
--
-- Exécutable plusieurs fois en toute sécurité (idempotent).

DO $$
BEGIN
    IF to_regclass('online_cvs') IS NULL THEN
        RAISE NOTICE 'Table online_cvs introuvable : exécutez d''abord fedapay_and_online_cv.sql.';
        RETURN;
    END IF;

    -- Assure que snapshot.portfolioData existe et porte schemaVersion = 2
    -- sans jamais écraser les textes, images, sections ou réglages existants.
    UPDATE online_cvs
    SET snapshot = jsonb_set(
        snapshot,
        '{portfolioData}',
        jsonb_build_object(
            'schemaVersion', 2,
            'themeId', COALESCE(
                NULLIF(snapshot->>'portfolioTheme', ''),
                'agency-yellow'
            )
        ),
        true
    )
    WHERE jsonb_typeof(snapshot) = 'object'
      AND (
          snapshot->'portfolioData' IS NULL
          OR jsonb_typeof(snapshot->'portfolioData') <> 'object'
      );

    -- Ajoute schemaVersion = 2 si absent sur portfolioData existant
    UPDATE online_cvs
    SET snapshot = jsonb_set(
        snapshot,
        '{portfolioData,schemaVersion}',
        '2'::jsonb,
        true
    )
    WHERE jsonb_typeof(snapshot->'portfolioData') = 'object'
      AND (
          snapshot->'portfolioData'->'schemaVersion' IS NULL
          OR (snapshot->'portfolioData'->>'schemaVersion') <> '2'
      );

    -- Synchronise portfolioData.themeId avec portfolioTheme si manquant
    UPDATE online_cvs
    SET snapshot = jsonb_set(
        snapshot,
        '{portfolioData,themeId}',
        to_jsonb(COALESCE(NULLIF(snapshot->>'portfolioTheme', ''), 'agency-yellow')),
        true
    )
    WHERE jsonb_typeof(snapshot->'portfolioData') = 'object'
      AND (
          snapshot->'portfolioData'->>'themeId' IS NULL
          OR NULLIF(snapshot->'portfolioData'->>'themeId', '') IS NULL
      );

    -- Synchronise portfolioTheme à la racine du snapshot si manquant
    UPDATE online_cvs
    SET snapshot = jsonb_set(
        snapshot,
        '{portfolioTheme}',
        to_jsonb(COALESCE(NULLIF(snapshot->'portfolioData'->>'themeId', ''), 'agency-yellow')),
        true
    )
    WHERE jsonb_typeof(snapshot) = 'object'
      AND (
          snapshot->>'portfolioTheme' IS NULL
          OR NULLIF(snapshot->>'portfolioTheme', '') IS NULL
      );
END $$;
