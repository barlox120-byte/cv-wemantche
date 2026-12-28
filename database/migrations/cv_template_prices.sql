-- Migration : Tarifs fixes des modèles de CV définis par l'administrateur + déblocages utilisateur
-- Exécutez ce script dans phpPgAdmin / psql avec le compte propriétaire de la base PostgreSQL.
-- Compatible PostgreSQL 12+.

BEGIN;

-- 1. Prix fixe (en crédits ; 1 crédit = 10 FCFA) par modèle de CV
CREATE TABLE IF NOT EXISTS cv_template_prices (
  template_id TEXT PRIMARY KEY,
  price_credits INTEGER NOT NULL DEFAULT 0 CHECK (price_credits >= 0 AND price_credits <= 100000),
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Modèles de CV débloqués définitivement par utilisateur après paiement du prix fixe
CREATE TABLE IF NOT EXISTS user_unlocked_templates (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL,
  price_credits INTEGER NOT NULL DEFAULT 0,
  transaction_id TEXT,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, template_id)
);

CREATE INDEX IF NOT EXISTS user_unlocked_templates_user_idx
  ON user_unlocked_templates (user_id, unlocked_at DESC);

-- 3. Attribution résiliente des droits à l'utilisateur applicatif LWS
DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY['cv_template_prices', 'user_unlocked_templates'];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'c2723721c_enoch') THEN
    FOREACH t IN ARRAY tables LOOP
      IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
        BEGIN
          EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO "c2723721c_enoch"', t);
        EXCEPTION
          WHEN insufficient_privilege THEN
            RAISE NOTICE 'Droit ignoré sur % (propriétaire différent)', t;
        END;
      END IF;
    END LOOP;
  END IF;
END $$;

COMMIT;
