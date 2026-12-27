-- Keep the original chapter catalog intact during the transition.
CREATE TABLE editors (
 id INTEGER PRIMARY KEY,
 subject TEXT UNIQUE NOT NULL,
 email TEXT NOT NULL,
 approved INTEGER NOT NULL DEFAULT 0 CHECK(approved IN (0,1)),
 reviewed_by INTEGER REFERENCES editors(id),
 reviewed_at INTEGER
);
CREATE TABLE editor_sessions (
 digest TEXT PRIMARY KEY,
 editor_id INTEGER NOT NULL REFERENCES editors(id) ON DELETE CASCADE,
 expires INTEGER NOT NULL
);
CREATE INDEX session_expiry ON editor_sessions(expires);
CREATE TABLE guides (
 slug TEXT PRIMARY KEY,
 search_key TEXT NOT NULL,
 title TEXT NOT NULL,
 author TEXT NOT NULL,
 hero TEXT NOT NULL,
 intro TEXT NOT NULL,
 cover TEXT NOT NULL,
 note TEXT NOT NULL,
 realms TEXT NOT NULL CHECK(json_valid(realms) AND json_array_length(realms) BETWEEN 1 AND 30),
 revision INTEGER NOT NULL DEFAULT 1,
 updated_by INTEGER REFERENCES editors(id)
);
CREATE INDEX guide_search ON guides(search_key, slug);
