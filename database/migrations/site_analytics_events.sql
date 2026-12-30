-- Migration idempotente : suivi analytique temps réel, pays, CTR modèles et prédictions
CREATE TABLE IF NOT EXISTS site_analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  path TEXT NOT NULL DEFAULT '/',
  referrer_host TEXT NOT NULL DEFAULT 'direct',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  country_code TEXT NOT NULL DEFAULT 'XX',
  region TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  device_type TEXT NOT NULL DEFAULT 'desktop',
  browser TEXT NOT NULL DEFAULT 'Autre',
  os TEXT NOT NULL DEFAULT 'Autre',
  template_id TEXT,
  template_group TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS site_analytics_created_idx
  ON site_analytics_events (created_at DESC);

CREATE INDEX IF NOT EXISTS site_analytics_type_created_idx
  ON site_analytics_events (event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS site_analytics_country_created_idx
  ON site_analytics_events (country_code, created_at DESC);

CREATE INDEX IF NOT EXISTS site_analytics_template_idx
  ON site_analytics_events (template_id, event_type, created_at DESC)
  WHERE template_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS site_analytics_visitor_idx
  ON site_analytics_events (visitor_id, created_at DESC);
