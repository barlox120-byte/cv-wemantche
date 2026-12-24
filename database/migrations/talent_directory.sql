-- Migration SQL PostgreSQL : Annuaire Talents / Recherche de travailleurs par les entreprises
-- Exécutable plusieurs fois en toute sécurité (IF NOT EXISTS).

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = current_schema()
          AND c.relname = 'online_cvs'
    ) THEN
        RAISE EXCEPTION 'La table online_cvs est introuvable. Exécutez d''abord fedapay_and_online_cv.sql.';
    END IF;

    ALTER TABLE online_cvs
        ADD COLUMN IF NOT EXISTS is_open_to_work BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS availability_status TEXT NOT NULL DEFAULT 'immediate',
        ADD COLUMN IF NOT EXISTS preferred_work_modes JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS experience_years INTEGER,
        ADD COLUMN IF NOT EXISTS target_sector TEXT,
        ADD COLUMN IF NOT EXISTS salary_expectation TEXT;

    CREATE INDEX IF NOT EXISTS online_cvs_directory_idx
        ON online_cvs (is_public, is_open_to_work, updated_at DESC);

    CREATE INDEX IF NOT EXISTS online_cvs_sector_idx
        ON online_cvs (target_sector)
        WHERE is_public = true AND is_open_to_work = true;
END $$;
