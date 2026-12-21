-- Migration SQL PostgreSQL : Jetons MCP (ChatGPT) et historique de révisions des portfolios
-- Exécutable plusieurs fois en toute sécurité (IF NOT EXISTS).
-- Détecte automatiquement le type réel de users(id) et online_cvs(id).

DO $$
DECLARE
    v_user_id_type TEXT;
    v_online_cv_id_type TEXT;
BEGIN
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

    EXECUTE format($sql$
        CREATE TABLE IF NOT EXISTS mcp_api_tokens (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id %s NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            token_prefix TEXT NOT NULL,
            token_hash TEXT NOT NULL,
            scopes JSONB NOT NULL DEFAULT '["portfolio:read","portfolio:write"]'::jsonb,
            last_used_at TIMESTAMPTZ,
            expires_at TIMESTAMPTZ,
            revoked_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    $sql$, v_user_id_type);

    CREATE UNIQUE INDEX IF NOT EXISTS mcp_api_tokens_hash_unique_idx ON mcp_api_tokens (token_hash);
    CREATE INDEX IF NOT EXISTS mcp_api_tokens_user_created_idx ON mcp_api_tokens (user_id, created_at DESC);

    EXECUTE format($sql$
        CREATE TABLE IF NOT EXISTS portfolio_revisions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            online_cv_id %s NOT NULL REFERENCES online_cvs(id) ON DELETE CASCADE,
            user_id %s NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            token_id UUID REFERENCES mcp_api_tokens(id) ON DELETE SET NULL,
            action TEXT NOT NULL,
            summary TEXT NOT NULL,
            previous_snapshot JSONB NOT NULL,
            previous_meta JSONB NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    $sql$, v_online_cv_id_type, v_user_id_type);

    CREATE INDEX IF NOT EXISTS portfolio_revisions_user_created_idx ON portfolio_revisions (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS portfolio_revisions_online_cv_created_idx ON portfolio_revisions (online_cv_id, created_at DESC);
END $$;
