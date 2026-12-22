-- Migration : Abonnements mensuels (IA & CV en ligne) pour le modèle business Wemantche
-- Exécutez ce script dans phpPgAdmin / psql avec le compte propriétaire de la base PostgreSQL.
-- Compatible PostgreSQL 12+.

BEGIN;

-- 1. Catalogue des formules d'abonnement mensuel configurables par l'administrateur
CREATE TABLE IF NOT EXISTS subscription_plans (
  plan_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_xof INTEGER NOT NULL DEFAULT 0 CHECK (price_xof >= 0 AND price_xof <= 10000000),
  duration_days INTEGER NOT NULL DEFAULT 30 CHECK (duration_days >= 1 AND duration_days <= 365),
  includes_ai BOOLEAN NOT NULL DEFAULT false,
  includes_online_cv BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Abonnements utilisateurs (payés via FedaPay ou accordés par l'administrateur)
CREATE TABLE IF NOT EXISTS user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_key TEXT NOT NULL REFERENCES subscription_plans(plan_key),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked')),
  price_xof INTEGER NOT NULL DEFAULT 0 CHECK (price_xof >= 0 AND price_xof <= 10000000),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  fedapay_tx_id TEXT,
  granted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_subscriptions_user_idx
  ON user_subscriptions (user_id, expires_at DESC);

CREATE INDEX IF NOT EXISTS user_subscriptions_status_expires_idx
  ON user_subscriptions (status, expires_at DESC);

-- Unicité idempotente sur la transaction FedaPay pour empêcher tout double renouvellement
CREATE UNIQUE INDEX IF NOT EXISTS user_subscriptions_fedapay_tx_unique_idx
  ON user_subscriptions (fedapay_tx_id)
  WHERE fedapay_tx_id IS NOT NULL;

-- 3. Formules mensuelles par défaut (idempotent : ne remplace pas les tarifs déjà modifiés par l'admin)
INSERT INTO subscription_plans (
  plan_key, name, description, price_xof, duration_days, includes_ai, includes_online_cv, is_active
)
VALUES
  (
    'ai_monthly',
    'Pack IA Mensuel',
    'Modifications IA illimitées : Studio AI, reformulation, import IA, lettres de motivation, analyse ATS et préparation d’entretien.',
    2000,
    30,
    true,
    false,
    true
  ),
  (
    'online_cv_monthly',
    'CV en ligne Mensuel',
    'Publication et mise à jour de votre CV en ligne public (portfolio, lien personnalisé, contact recruteur et statistiques).',
    1500,
    30,
    false,
    true,
    true
  ),
  (
    'pro_bundle_monthly',
    'Pack Complet Mensuel',
    'Tout inclus chaque mois : modifications IA illimitées + publication et hébergement de votre CV en ligne public.',
    3000,
    30,
    true,
    true,
    true
  )
ON CONFLICT (plan_key) DO NOTHING;

-- 4. Attribution résiliente des droits à l'utilisateur applicatif LWS
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'c2723721c_enoch') THEN
    IF to_regclass('public.subscription_plans') IS NOT NULL THEN
      BEGIN
        EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.subscription_plans TO "c2723721c_enoch"';
      EXCEPTION
        WHEN insufficient_privilege THEN
          RAISE NOTICE 'Droit ignoré sur subscription_plans (propriétaire différent)';
      END;
    END IF;
    IF to_regclass('public.user_subscriptions') IS NOT NULL THEN
      BEGIN
        EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_subscriptions TO "c2723721c_enoch"';
      EXCEPTION
        WHEN insufficient_privilege THEN
          RAISE NOTICE 'Droit ignoré sur user_subscriptions (propriétaire différent)';
      END;
    END IF;
  END IF;
END $$;

COMMIT;
