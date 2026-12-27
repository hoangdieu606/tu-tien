CREATE TABLE stories (
 id INTEGER PRIMARY KEY,
 slug TEXT NOT NULL UNIQUE,
 title TEXT NOT NULL,
 author TEXT NOT NULL,
 search_key TEXT NOT NULL,
 intro TEXT NOT NULL,
 edition TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('published','draft'))
);
CREATE INDEX story_search ON stories(status, search_key, id);
CREATE TABLE chapters (
 id INTEGER PRIMARY KEY,
 story_id INTEGER NOT NULL REFERENCES stories(id),
 number INTEGER NOT NULL CHECK(number>0),
 title TEXT NOT NULL,
 source_ref TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('published','draft')),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(story_id,number), UNIQUE(story_id,id)
);
CREATE INDEX chapter_nav ON chapters(story_id,status,number);
CREATE TABLE major_realms (
 id INTEGER PRIMARY KEY,
 story_id INTEGER NOT NULL REFERENCES stories(id),
 position INTEGER NOT NULL CHECK(position>=0),
 name TEXT NOT NULL,
 UNIQUE(story_id,position), UNIQUE(story_id,id)
);
CREATE TABLE realms (
 id INTEGER PRIMARY KEY,
 story_id INTEGER NOT NULL,
 major_id INTEGER NOT NULL,
 rank INTEGER NOT NULL CHECK(rank>=0),
 name TEXT NOT NULL,
 FOREIGN KEY(story_id,major_id) REFERENCES major_realms(story_id,id),
 UNIQUE(story_id,rank), UNIQUE(story_id,id)
);
CREATE INDEX realm_order ON realms(major_id,rank);
CREATE TABLE characters (
 id INTEGER PRIMARY KEY,
 story_id INTEGER NOT NULL REFERENCES stories(id),
 slug TEXT NOT NULL,
 name TEXT NOT NULL,
 importance INTEGER NOT NULL DEFAULT 0,
 is_main INTEGER NOT NULL DEFAULT 0 CHECK(is_main IN (0,1)),
 image_key TEXT,
 UNIQUE(story_id,slug), UNIQUE(story_id,id)
);
CREATE TABLE appearances (
 story_id INTEGER NOT NULL,
 chapter_id INTEGER NOT NULL,
 character_id INTEGER NOT NULL,
 realm_id INTEGER,
 is_breakthrough INTEGER NOT NULL DEFAULT 0 CHECK(is_breakthrough IN (0,1)),
 source_note TEXT,
 FOREIGN KEY(story_id,chapter_id) REFERENCES chapters(story_id,id),
 FOREIGN KEY(story_id,character_id) REFERENCES characters(story_id,id),
 FOREIGN KEY(story_id,realm_id) REFERENCES realms(story_id,id),
 PRIMARY KEY(chapter_id,character_id)
);
CREATE INDEX appearance_rank ON appearances(chapter_id,realm_id);
CREATE INDEX appearance_history ON appearances(character_id,chapter_id);
CREATE INDEX appearance_realm ON appearances(realm_id);
CREATE TABLE character_summaries (
 story_id INTEGER NOT NULL,
 character_id INTEGER NOT NULL,
 from_number INTEGER NOT NULL,
 name TEXT NOT NULL,
 summary TEXT NOT NULL,
 source_ref TEXT NOT NULL,
 FOREIGN KEY(story_id,character_id) REFERENCES characters(story_id,id),
 FOREIGN KEY(story_id,from_number) REFERENCES chapters(story_id,number),
 PRIMARY KEY(character_id,from_number)
);
CREATE INDEX summaries_source ON character_summaries(story_id,from_number);
