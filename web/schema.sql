-- One row per published chapter. A withdrawn chapter keeps its row, so its id can never be published twice.
CREATE TABLE IF NOT EXISTS chapter (
  id TEXT PRIMARY KEY, series_id TEXT NOT NULL, series_title TEXT NOT NULL, series_logline TEXT NOT NULL,
  number INTEGER NOT NULL, title TEXT NOT NULL, logline TEXT NOT NULL,
  pages_json TEXT NOT NULL, content_sha256 TEXT NOT NULL, manifest_cid TEXT NOT NULL,
  published_at TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'published' CHECK (state IN ('published','withdrawn')),
  record_json TEXT, UNIQUE (series_id, number)
);
CREATE TABLE IF NOT EXISTS run (
  id TEXT PRIMARY KEY, trigger TEXT NOT NULL, started_at TEXT NOT NULL, finished_at TEXT,
  outcome TEXT NOT NULL, chapter_id TEXT, detail TEXT NOT NULL DEFAULT ''
);
-- A published chapter in a language other than the default one (AWAI-4883). The chapter row stays as it is.
CREATE TABLE IF NOT EXISTS chapter_edition (
  chapter_id TEXT NOT NULL REFERENCES chapter (id), tag TEXT NOT NULL, series_title TEXT NOT NULL, series_logline TEXT NOT NULL,
  title TEXT NOT NULL, logline TEXT NOT NULL, pages_json TEXT NOT NULL, content_sha256 TEXT NOT NULL, manifest_cid TEXT NOT NULL,
  published_at TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'published' CHECK (state IN ('published','withdrawn')),
  record_json TEXT, PRIMARY KEY (chapter_id, tag)
);
