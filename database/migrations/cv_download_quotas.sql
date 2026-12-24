-- Migration : Quotas de téléchargement PDF CV côté serveur (4 par modèle, 16 au total)
-- Compatible PostgreSQL 12+.

BEGIN;

CREATE TABLE IF NOT EXISTS user_cv_download_quotas (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL,
  downloads_count INTEGER NOT NULL DEFAULT 0 CHECK (downloads_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, template_id)
);

CREATE INDEX IF NOT EXISTS user_cv_download_quotas_user_idx
  ON user_cv_download_quotas (user_id);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'c2723721c_enoch') THEN
    IF to_regclass('public.user_cv_download_quotas') IS NOT NULL THEN
      BEGIN
        EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_cv_download_quotas TO "c2723721c_enoch"';
      EXCEPTION
        WHEN insufficient_privilege THEN
          RAISE NOTICE 'Droit ignoré sur user_cv_download_quotas (propriétaire différent)';
      END;
    END IF;
  END IF;
END $$;

COMMIT;
