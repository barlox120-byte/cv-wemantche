-- Migration : Tarifs en crédits des fonctionnalités IA configurables par l'administrateur
-- Exécutez ce script dans phpPgAdmin / psql avec le compte propriétaire de la base PostgreSQL.
-- Compatible PostgreSQL 12+.

BEGIN;

-- 1. Table des coûts en crédits par fonctionnalité IA (1 crédit = 10 FCFA)
CREATE TABLE IF NOT EXISTS ai_action_prices (
  action_key TEXT PRIMARY KEY,
  price_credits INTEGER NOT NULL DEFAULT 0 CHECK (price_credits >= 0 AND price_credits <= 100000),
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Valeurs par défaut des 7 fonctionnalités IA (idempotent : ne remplace pas un tarif déjà modifié par l'admin)
INSERT INTO ai_action_prices (action_key, price_credits)
VALUES
  ('ai_bullet_enhance', 2),
  ('ai_studio_refine', 4),
  ('ai_cv_import', 5),
  ('ai_cover_letter', 5),
  ('ai_ats_analysis', 5),
  ('ai_interview_prep', 5),
  ('ai_studio_generate', 10)
ON CONFLICT (action_key) DO NOTHING;

-- 3. Attribution résiliente des droits à l'utilisateur applicatif LWS
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'c2723721c_enoch') THEN
    IF to_regclass('public.ai_action_prices') IS NOT NULL THEN
      BEGIN
        EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ai_action_prices TO "c2723721c_enoch"';
      EXCEPTION
        WHEN insufficient_privilege THEN
          RAISE NOTICE 'Droit ignoré sur ai_action_prices (propriétaire différent)';
      END;
    END IF;
  END IF;
END $$;

COMMIT;
