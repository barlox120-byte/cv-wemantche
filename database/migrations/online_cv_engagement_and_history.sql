-- Migration SQL PostgreSQL : Formulaire de contact, statistiques détaillées et historique visuel du CV en ligne
-- Exécutable plusieurs fois en toute sécurité (IF NOT EXISTS).
-- Détecte automatiquement le type réel de users(id), online_cvs(id), la présence de mcp_api_tokens(id)
-- ainsi que la disponibilité de gen_random_uuid().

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

    -- 1. Ajout de la colonne source sur online_cv_views (LinkedIn, QR code, email, etc.)
    IF EXISTS (
        SELECT 1
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = current_schema()
          AND c.relname = 'online_cv_views'
    ) THEN
        ALTER TABLE online_cv_views
            ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'direct';
        CREATE INDEX IF NOT EXISTS online_cv_views_cv_viewed_idx
            ON online_cv_views (online_cv_id, viewed_at DESC);
    ELSE
        EXECUTE format($sql$
            CREATE TABLE IF NOT EXISTS online_cv_views (
                id UUID PRIMARY KEY%s,
                online_cv_id %s NOT NULL REFERENCES online_cvs(id) ON DELETE CASCADE,
                referrer TEXT,
                source TEXT NOT NULL DEFAULT 'direct',
                device_type TEXT NOT NULL DEFAULT 'desktop',
                viewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )
        $sql$, v_uuid_default, v_online_cv_id_type);

        CREATE INDEX IF NOT EXISTS online_cv_views_cv_viewed_idx
            ON online_cv_views (online_cv_id, viewed_at DESC);
    END IF;

    -- 2. Boîte de réception des messages recruteurs (formulaire de contact intégré)
    EXECUTE format($sql$
        CREATE TABLE IF NOT EXISTS online_cv_messages (
            id UUID PRIMARY KEY%s,
            online_cv_id %s NOT NULL REFERENCES online_cvs(id) ON DELETE CASCADE,
            user_id %s NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            sender_name TEXT NOT NULL,
            sender_email TEXT NOT NULL,
            company TEXT,
            subject TEXT,
            message TEXT NOT NULL,
            is_read BOOLEAN NOT NULL DEFAULT false,
            ip_hash TEXT,
            source TEXT NOT NULL DEFAULT 'web',
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    $sql$, v_uuid_default, v_online_cv_id_type, v_user_id_type);

    CREATE INDEX IF NOT EXISTS online_cv_messages_user_created_idx
        ON online_cv_messages (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS online_cv_messages_cv_created_idx
        ON online_cv_messages (online_cv_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS online_cv_messages_rate_limit_idx
        ON online_cv_messages (online_cv_id, ip_hash, created_at DESC);

    -- 3. Événements d'engagement (clics PDF, e-mail, téléphone, projets, réseaux, envoi formulaire)
    EXECUTE format($sql$
        CREATE TABLE IF NOT EXISTS online_cv_events (
            id UUID PRIMARY KEY%s,
            online_cv_id %s NOT NULL REFERENCES online_cvs(id) ON DELETE CASCADE,
            event_type TEXT NOT NULL,
            target_label TEXT,
            source TEXT NOT NULL DEFAULT 'direct',
            device_type TEXT NOT NULL DEFAULT 'desktop',
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    $sql$, v_uuid_default, v_online_cv_id_type);

    CREATE INDEX IF NOT EXISTS online_cv_events_cv_created_idx
        ON online_cv_events (online_cv_id, created_at DESC);

    -- 4. Historique des versions (si mcp_tokens_and_revisions.sql n'a pas encore été exécuté)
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

    CREATE INDEX IF NOT EXISTS portfolio_revisions_user_created_idx
        ON portfolio_revisions (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS portfolio_revisions_online_cv_created_idx
        ON portfolio_revisions (online_cv_id, created_at DESC);
END $$;
