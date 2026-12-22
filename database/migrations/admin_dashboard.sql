-- Migration : Tableau de bord Administrateur + Journal d'audit + 1er compte administrateur
-- Exécutez ce script dans phpPgAdmin / psql avec le compte propriétaire de la base PostgreSQL.
-- Compatible PostgreSQL 12+ (ne dépend pas obligatoirement de pgcrypto / gen_random_uuid).

BEGIN;

-- 1. Colonnes de modération & suivi de connexion sur la table users
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

-- 2. Table du journal d'audit administrateur
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY,
  admin_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_idx
  ON admin_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS admin_audit_logs_admin_idx
  ON admin_audit_logs (admin_user_id, created_at DESC);

-- 3. Création / promotion du 1er compte administrateur (mot de passe stocké uniquement sous forme de hash bcrypt)
-- IMPORTANT : Changez le mot de passe dès votre première connexion.
INSERT INTO users (
  id,
  email,
  username,
  full_name,
  password_hash,
  email_verified,
  role,
  is_suspended,
  favorite_template_ids,
  created_at,
  updated_at
)
VALUES (
  '00000000-0000-4000-8000-00000000ad01'::uuid,
  'admincv@wemantche.com',
  'admincv',
  'Administrateur Wemantche',
  '$2y$10$Tnfvj.ZyhUv4IwIV/CSnI.vf7TQLqU8yKO/60NQO4fpEWNIFsGL1y',
  true,
  'administrateur',
  false,
  '["mathew-gold","jonathan-navy","crimson-tabs"]'::jsonb,
  now(),
  now()
)
ON CONFLICT (email) DO UPDATE SET
  role = 'administrateur',
  password_hash = EXCLUDED.password_hash,
  email_verified = true,
  is_suspended = false,
  updated_at = now();

-- 4. Crédits de bienvenue initiaux pour l'administrateur s'il n'a aucune transaction
INSERT INTO credit_transactions (
  id,
  user_id,
  type,
  amount,
  label,
  balance_after,
  created_at
)
SELECT
  'tx-admin-init-' || substr(md5(u.id::text), 1, 12),
  u.id,
  'credit.signup',
  500,
  'Dotation initiale compte administrateur',
  500,
  now()
FROM users u
WHERE u.email = 'admincv@wemantche.com'
  AND NOT EXISTS (
    SELECT 1 FROM credit_transactions ct WHERE ct.user_id = u.id
  );

-- 5. Attribution automatique et tolérante des droits à l'utilisateur applicatif LWS s'il existe
-- (Ignore les tables détenues par un autre rôle PostgreSQL afin d'éviter un rollback global.)
DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'admin_audit_logs',
    'users',
    'credit_transactions',
    'cv_documents',
    'cover_letters',
    'job_applications',
    'ats_analyses',
    'fedapay_payments',
    'ai_usage_logs',
    'online_cvs',
    'online_cv_views',
    'online_cv_messages',
    'online_cv_events',
    'portfolio_revisions'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'c2723721c_enoch') THEN
    FOREACH t IN ARRAY tbls LOOP
      IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
        BEGIN
          EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I TO "c2723721c_enoch"', t);
        EXCEPTION WHEN insufficient_privilege THEN
          RAISE NOTICE 'Droit ignoré sur % (table détenue par un autre rôle).', t;
        END;
      END IF;
    END LOOP;
  END IF;
END $$;

COMMIT;
