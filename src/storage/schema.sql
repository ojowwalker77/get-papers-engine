CREATE TABLE IF NOT EXISTS papers (
  id TEXT PRIMARY KEY,
  openalex_id TEXT NOT NULL UNIQUE,
  doi TEXT,
  title TEXT NOT NULL,
  authors JSON NOT NULL DEFAULT '[]',
  abstract TEXT NOT NULL,
  abstract_embedding BLOB,
  published_date TEXT,
  published_year INTEGER,
  url TEXT NOT NULL,
  oa_pdf_url TEXT,
  cited_by_count INTEGER NOT NULL DEFAULT 0,
  is_open_access INTEGER NOT NULL DEFAULT 0,
  type TEXT NOT NULL DEFAULT 'article',
  tags JSON NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN (
    'pending_review',
    'approved',
    'rejected',
    'active'
  )),
  review_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_papers_openalex_id ON papers(openalex_id);
CREATE INDEX IF NOT EXISTS idx_papers_doi ON papers(doi);
CREATE INDEX IF NOT EXISTS idx_papers_status ON papers(status);
CREATE INDEX IF NOT EXISTS idx_papers_published_year ON papers(published_year);
CREATE INDEX IF NOT EXISTS idx_papers_cited_by_count ON papers(cited_by_count DESC);
CREATE INDEX IF NOT EXISTS idx_papers_created_at ON papers(created_at DESC);
