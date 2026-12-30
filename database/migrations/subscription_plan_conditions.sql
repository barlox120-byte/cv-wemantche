-- Migration idempotente : conditions dynamiques et formules personnalisées sur subscription_plans
-- Permet à l'administrateur de modifier, ajouter, retirer des conditions / modèles CV et créer ou supprimer des abonnements personnalisés.

ALTER TABLE subscription_plans
  ADD COLUMN IF NOT EXISTS features JSONB,
  ADD COLUMN IF NOT EXISTS included_template_ids JSONB,
  ADD COLUMN IF NOT EXISTS badge TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_highlighted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 100;

-- Pré-remplissage unique des 3 formules historiques si les colonnes sont encore NULL
UPDATE subscription_plans
SET
  features = '["5 modèles de CV & 12 en-têtes de lettres","Exports PDF A4 sans filigrane (4/modèle, 16 au total)","Rédaction & import IA inclus (PDF, Word)","Analyseur ATS ciblé par offre d’emploi","Coach de simulation d’entretien IA"]'::jsonb,
  included_template_ids = '["mathew-gold","jonathan-navy","jon-waves","hanif-amber","crimson-tabs"]'::jsonb,
  badge = CASE WHEN badge = '' THEN 'Accès intensif' ELSE badge END,
  sort_order = CASE WHEN sort_order = 100 THEN 10 ELSE sort_order END
WHERE plan_key = 'ai_monthly' AND (features IS NULL OR included_template_ids IS NULL);

UPDATE subscription_plans
SET
  features = '["13 modèles de CV & 12 en-têtes de lettres","Exports PDF A4 sans filigrane (4/modèle, 16 au total)","Suite IA incluse (ATS, lettres & entretien)","CV en ligne public hébergé 24/7","Lien personnalisé, contact recruteur & stats"]'::jsonb,
  included_template_ids = '["mathew-gold","jonathan-navy","jon-waves","hanif-amber","crimson-tabs","sam-monochrome","helene-grid","cobalt-studio","lime-bento","confetti-bento","periwinkle-dark","amber-cream","ethan-atelier"]'::jsonb,
  badge = CASE WHEN badge = '' THEN 'Recommandé · Tout inclus' ELSE badge END,
  is_highlighted = true,
  sort_order = CASE WHEN sort_order = 100 THEN 20 ELSE sort_order END
WHERE plan_key = 'pro_bundle_monthly' AND (features IS NULL OR included_template_ids IS NULL);

UPDATE subscription_plans
SET
  features = '["CV en ligne public hébergé 24/7","Lien personnalisé partageable","Formulaire de contact recruteur intégré","Statistiques de vues et clics en temps réel"]'::jsonb,
  included_template_ids = '[]'::jsonb,
  badge = CASE WHEN badge = '' THEN 'Web & Portfolio' ELSE badge END,
  sort_order = CASE WHEN sort_order = 100 THEN 30 ELSE sort_order END
WHERE plan_key = 'online_cv_monthly' AND (features IS NULL OR included_template_ids IS NULL);
