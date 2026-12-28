-- Migration : Modèle business 100% payant par Pass (sans plan gratuit, sans prélèvement auto)
-- Exécutez ce script dans phpPgAdmin / psql avec le compte propriétaire de la base PostgreSQL.
-- Compatible PostgreSQL 12+.

BEGIN;

-- 1. Mettre à jour les 3 formules dans subscription_plans (réutilise les plan_key existants)
INSERT INTO subscription_plans (
  plan_key, name, description, price_xof, duration_days, includes_ai, includes_online_cv, is_active, updated_at
)
VALUES
  (
    'ai_monthly',
    'Pass Sprint 30j',
    '5 modèles de CV & 12 en-têtes de lettres + jusqu’à 4 PDF/modèle (16 au total) + outils IA + connecteur MCP (3 compte + 17 suite CV/lettres/candidatures/ATS = 20 outils) pendant 30 jours. Paiement unique, sans prélèvement automatique.',
    3000,
    30,
    true,
    false,
    true,
    now()
  ),
  (
    'online_cv_monthly',
    'Portfolio 30j',
    'Publication et mise à jour de votre CV en ligne public (lien personnalisé, formulaire recruteur, statistiques) + connecteur MCP CV en ligne (3 compte + 67 portfolio = 70 outils : ChatGPT, Claude, Gemini) pendant 30 jours. Paiement unique.',
    1000,
    30,
    false,
    true,
    true,
    now()
  ),
  (
    'pro_bundle_monthly',
    'Pass Recherche 90j',
    'Tout inclus pendant 90 jours : 13 modèles de CV & 12 en-têtes de lettres, jusqu’à 4 PDF/modèle (16 au total), IA complète, CV en ligne public hébergé et connecteur MCP complet (3 + 17 + 67 = 87 outils : ChatGPT, Claude, Gemini). Paiement unique, sans engagement.',
    6000,
    90,
    true,
    true,
    true,
    now()
  )
ON CONFLICT (plan_key) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  price_xof = EXCLUDED.price_xof,
  duration_days = EXCLUDED.duration_days,
  includes_ai = EXCLUDED.includes_ai,
  includes_online_cv = EXCLUDED.includes_online_cv,
  is_active = EXCLUDED.is_active,
  updated_at = now();

-- 2. Fixer le prix unitaire par défaut de tous les 20 modèles de CV à 1 000 FCFA (100 crédits)
--    Ne remplace pas un prix personnalisé > 0 déjà fixé par l'administrateur.
INSERT INTO cv_template_prices (template_id, price_credits, updated_at)
VALUES
  ('mathew-gold', 100, now()),
  ('jonathan-navy', 100, now()),
  ('jon-waves', 100, now()),
  ('hanif-amber', 100, now()),
  ('crimson-tabs', 100, now()),
  ('sam-monochrome', 100, now()),
  ('helene-grid', 100, now()),
  ('cobalt-studio', 100, now()),
  ('lime-bento', 100, now()),
  ('confetti-bento', 100, now()),
  ('periwinkle-dark', 100, now()),
  ('amber-cream', 100, now()),
  ('ethan-atelier', 100, now()),
  ('sarah-bordeaux', 100, now()),
  ('henson-sable', 100, now()),
  ('executive-bandeau', 100, now()),
  ('anderson-terracotta', 100, now()),
  ('baxter-cyan', 100, now()),
  ('saleh-slate', 100, now()),
  ('morgan-royal', 100, now())
ON CONFLICT (template_id) DO UPDATE SET
  price_credits = CASE
    WHEN cv_template_prices.price_credits <= 0 THEN EXCLUDED.price_credits
    ELSE cv_template_prices.price_credits
  END,
  updated_at = now();

-- 3. Attribution résiliente des droits à l'utilisateur applicatif LWS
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
    IF to_regclass('public.cv_template_prices') IS NOT NULL THEN
      BEGIN
        EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cv_template_prices TO "c2723721c_enoch"';
      EXCEPTION
        WHEN insufficient_privilege THEN
          RAISE NOTICE 'Droit ignoré sur cv_template_prices (propriétaire différent)';
      END;
    END IF;
    IF to_regclass('public.user_unlocked_templates') IS NOT NULL THEN
      BEGIN
        EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_unlocked_templates TO "c2723721c_enoch"';
      EXCEPTION
        WHEN insufficient_privilege THEN
          RAISE NOTICE 'Droit ignoré sur user_unlocked_templates (propriétaire différent)';
      END;
    END IF;
  END IF;
END $$;

COMMIT;
