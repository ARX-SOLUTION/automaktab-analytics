-- Additive: trusted source links a public browser visit (anonymous/session id) to a school.
-- Public events keep company_id NULL; reporting joins these links at query time.
CREATE TABLE IF NOT EXISTS analytics_visit_links (
 source text NOT NULL, environment text NOT NULL, event_id text NOT NULL,
 company_id text NOT NULL, anonymous_id text, session_id text,
 linked_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(source,environment,event_id),
 CHECK(anonymous_id IS NOT NULL OR session_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS analytics_visit_links_anonymous ON analytics_visit_links(environment,anonymous_id);
CREATE INDEX IF NOT EXISTS analytics_visit_links_session ON analytics_visit_links(environment,session_id);
