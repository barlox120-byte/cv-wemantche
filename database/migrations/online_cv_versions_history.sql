-- Migration SQL PostgreSQL : Historique de versions & retour arrière (style commits Git)
-- Pour le CV en ligne (portfolio_revisions).
-- Exécutable plusieurs fois en toute sécurité (idempotent / IF NOT EXISTS).
-- Détecte automatiquement le type réel de users(id), online_cvs(id),
-- la présence éventuelle de mcp_api_tokens(id) et la disponibilité de gen_random_uuid().

DO $$
DECLARE
    v_user_id_type TEXT;
    v_online_cv_id_type TEXT;
    v_token_id_type TEXT;
    v_token_fk_clause TEXT := '';
    v_has_gen_uuid BOOLEAN := false;
    v_uuid_default TEXT := '';
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM pg_proc WHERE proname = 'gen_random_uuid'
    ) INTO v_has_gen_uuid;

    IF v_has_gen_uuid THEN
        v_uuid_default := ' DEFAULT gen_random_uuid()';
    END IF;

    SELECT format_type(a.atttypid, a.atttypmod)
    INTO v_user_id_type
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = current_schema()
      AND c.relname = 'users'
      AND a.attname = 'id'
      AND a.attnum > 0
      AND NOT a.attisdropped;

    IF v_user_id_type IS NULL THEN
        RAISE EXCEPTION 'La table users(id) est introuvable dans le schéma %', current_schema();
    END IF;

    SELECT format_type(a.atttypid, a.atttypmod)
    INTO v_online_cv_id_type
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = current_schema()
      AND c.relname = 'online_cvs'
      AND a.attname = 'id'
      AND a.attnum > 0
      AND NOT a.attisdropped;

    IF v_online_cv_id_type IS NULL THEN
        RAISE EXCEPTION 'La table online_cvs(id) est introuvable. Exécutez d''abord fedapay_and_online_cv.sql.';
    END IF;

    SELECT format_type(a.atttypid, a.atttypmod)
    INTO v_token_id_type
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = current_schema()
      AND c.relname = 'mcp_api_tokens'
      AND a.attname = 'id'
      AND a.attnum > 0
      AND NOT a.attisdropped;

    IF v_token_id_type IS NOT NULL THEN
        v_token_fk_clause := ' REFERENCES mcp_api_tokens(id) ON DELETE SET NULL';
    ELSE
        v_token_id_type := 'UUID';
    END IF;

    -- Table principale d'historique (chaque ligne = 1 commit / point de restauration)
    EXECUTE format($sql$
        CREATE TABLE IF NOT EXISTS portfolio_revisions (
            id UUID PRIMARY KEY%s,
            online_cv_id %s NOT NULL REFERENCES online_cvs(id) ON DELETE CASCADE,
            user_id %s NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            token_id %s%s,
            action TEXT NOT NULL,
            summary TEXT NOT NULL,
            previous_snapshot JSONB NOT NULL,
            previous_meta JSONB NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    $sql$, v_uuid_default, v_online_cv_id_type, v_user_id_type, v_token_id_type, v_token_fk_clause);

    -- S'assure que toutes les colonnes existent si une ancienne version de la table existait déjà
    ALTER TABLE portfolio_revisions ADD COLUMN IF NOT EXISTS action TEXT NOT NULL DEFAULT 'dashboard.update';
    ALTER TABLE portfolio_revisions ADD COLUMN IF NOT EXISTS summary TEXT NOT NULL DEFAULT 'Version enregistrée';
    ALTER TABLE portfolio_revisions ADD COLUMN IF NOT EXISTS previous_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE portfolio_revisions ADD COLUMN IF NOT EXISTS previous_meta JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE portfolio_revisions ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

    -- Index pour un affichage rapide du fil de commits par CV en ligne et par utilisateur
    CREATE INDEX IF NOT EXISTS portfolio_revisions_user_created_idx
        ON portfolio_revisions (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS portfolio_revisions_online_cv_created_idx
        ON portfolio_revisions (online_cv_id, created_at DESC);

    -- Point de départ initial pour les CV en ligne déjà publiés qui n'ont pas encore de révision
    IF v_has_gen_uuid THEN
        INSERT INTO portfolio_revisions (
            id,
            online_cv_id,
            user_id,
            token_id,
            action,
            summary,
            previous_snapshot,
            previous_meta,
            created_at
        )
        SELECT
            gen_random_uuid(),
            o.id,
            o.user_id,
            NULL,
            'dashboard.commit',
            'Version initiale enregistrée',
            o.snapshot,
            jsonb_build_object(
                'slug', o.slug,
                'title', o.title,
                'isPublic', o.is_public,
                'showContact', o.show_contact,
                'allowPdfDownload', o.allow_pdf_download
            ),
            COALESCE(o.updated_at, o.published_at, now())
        FROM online_cvs o
        WHERE NOT EXISTS (
            SELECT 1
            FROM portfolio_revisions r
            WHERE r.online_cv_id = o.id
        );
    END IF;
END $$;
