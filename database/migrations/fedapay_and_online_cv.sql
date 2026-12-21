-- Migration SQL PostgreSQL : Paiements FedaPay, suivi IA et CV en ligne
-- Exécutable en toute sécurité plusieurs fois (IF NOT EXISTS).
-- Détecte automatiquement le type réel de users(id) (TEXT ou UUID)
-- et n'ajoute la clé étrangère vers cv_documents que si cette table existe.

DO $$
DECLARE
    v_user_id_type TEXT;
    v_cv_id_type TEXT;
    v_online_cv_id_type TEXT;
    v_has_cv_documents BOOLEAN := false;
    v_cv_fk_clause TEXT := '';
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
    INTO v_cv_id_type
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = current_schema()
      AND c.relname = 'cv_documents'
      AND a.attname = 'id'
      AND a.attnum > 0
      AND NOT a.attisdropped;

    IF v_cv_id_type IS NOT NULL THEN
        v_has_cv_documents := true;
        v_cv_fk_clause := 'REFERENCES cv_documents(id) ON DELETE CASCADE';
    ELSE
        v_cv_id_type := 'text';
        RAISE NOTICE 'La table cv_documents n''existe pas encore dans ce schéma : online_cvs est créée sans contrainte FK sur cv_id.';
    END IF;

    EXECUTE format($sql$
        CREATE TABLE IF NOT EXISTS fedapay_payments (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id %s NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            fedapay_tx_id TEXT NOT NULL,
            pack_id TEXT NOT NULL,
            credits INTEGER NOT NULL,
            amount_xof INTEGER NOT NULL,
            currency TEXT NOT NULL DEFAULT 'XOF',
            status TEXT NOT NULL DEFAULT 'pending',
            payment_mode TEXT,
            checkout_url TEXT,
            credited_tx_id TEXT,
            failure_reason TEXT,
            raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
            paid_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    $sql$, v_user_id_type);

    CREATE UNIQUE INDEX IF NOT EXISTS fedapay_payments_tx_id_unique_idx ON fedapay_payments (fedapay_tx_id);
    CREATE INDEX IF NOT EXISTS fedapay_payments_user_created_idx ON fedapay_payments (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS fedapay_payments_status_idx ON fedapay_payments (status);

    EXECUTE format($sql$
        CREATE TABLE IF NOT EXISTS ai_usage_logs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id %s NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            action_type TEXT NOT NULL,
            studio TEXT NOT NULL DEFAULT 'Studio',
            credits_spent INTEGER NOT NULL DEFAULT 0,
            label TEXT NOT NULL,
            cv_id %s,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    $sql$, v_user_id_type, v_cv_id_type);

    CREATE INDEX IF NOT EXISTS ai_usage_logs_user_created_idx ON ai_usage_logs (user_id, created_at DESC);

    EXECUTE format($sql$
        CREATE TABLE IF NOT EXISTS online_cvs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id %s NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            cv_id %s NOT NULL %s,
            slug TEXT NOT NULL,
            title TEXT NOT NULL,
            is_public BOOLEAN NOT NULL DEFAULT true,
            show_contact BOOLEAN NOT NULL DEFAULT true,
            allow_pdf_download BOOLEAN NOT NULL DEFAULT true,
            snapshot JSONB NOT NULL,
            views_count INTEGER NOT NULL DEFAULT 0,
            last_viewed_at TIMESTAMPTZ,
            published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    $sql$, v_user_id_type, v_cv_id_type, v_cv_fk_clause);

    CREATE UNIQUE INDEX IF NOT EXISTS online_cvs_slug_unique_idx ON online_cvs (slug);
    CREATE UNIQUE INDEX IF NOT EXISTS online_cvs_cv_id_unique_idx ON online_cvs (cv_id);
    CREATE INDEX IF NOT EXISTS online_cvs_user_updated_idx ON online_cvs (user_id, updated_at DESC);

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

    EXECUTE format($sql$
        CREATE TABLE IF NOT EXISTS online_cv_views (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            online_cv_id %s NOT NULL REFERENCES online_cvs(id) ON DELETE CASCADE,
            referrer TEXT,
            device_type TEXT NOT NULL DEFAULT 'desktop',
            viewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    $sql$, COALESCE(v_online_cv_id_type, 'uuid'));

    CREATE INDEX IF NOT EXISTS online_cv_views_cv_viewed_idx ON online_cv_views (online_cv_id, viewed_at DESC);
END $$;
