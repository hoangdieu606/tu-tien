-- A reply belongs directly to a top-level comment. Keep removed parents for their replies.
CREATE TABLE comments (
 id INTEGER PRIMARY KEY,
 slug TEXT NOT NULL REFERENCES guides(slug) ON UPDATE CASCADE,
 author INTEGER NOT NULL REFERENCES editors(id),
 parent INTEGER REFERENCES comments(id),
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 1500),
 spoiler INTEGER NOT NULL CHECK(spoiler IN (0,1)),
 request_key TEXT NOT NULL,
 created INTEGER NOT NULL DEFAULT(unixepoch()),
 deleted_at INTEGER,
 removed_by INTEGER REFERENCES editors(id),
 likes INTEGER NOT NULL DEFAULT 0 CHECK(likes>=0),
 UNIQUE(author,request_key)
);
CREATE INDEX comments_page ON comments(slug,parent,id DESC);
CREATE INDEX comments_thread ON comments(parent,deleted_at);
CREATE INDEX comments_rate ON comments(author,created);
CREATE TABLE comment_likes (
 id INTEGER PRIMARY KEY,
 comment_id INTEGER NOT NULL REFERENCES comments(id),
 actor INTEGER NOT NULL REFERENCES editors(id),
 request_key TEXT NOT NULL,
 created INTEGER NOT NULL DEFAULT(unixepoch()),
 removed_at INTEGER,
 UNIQUE(actor,request_key)
);
CREATE UNIQUE INDEX one_comment_like ON comment_likes(comment_id,actor) WHERE removed_at IS NULL;
CREATE INDEX likes_rate ON comment_likes(actor,created);
CREATE TRIGGER count_comment_like AFTER INSERT ON comment_likes BEGIN
 UPDATE comments SET likes=likes+1 WHERE id=NEW.comment_id;
END;
CREATE TRIGGER uncount_comment_like AFTER UPDATE OF removed_at ON comment_likes
WHEN OLD.removed_at IS NULL AND NEW.removed_at IS NOT NULL BEGIN
 UPDATE comments SET likes=likes-1 WHERE id=NEW.comment_id;
END;
CREATE TRIGGER remove_comment AFTER UPDATE OF deleted_at ON comments
WHEN OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL BEGIN
 UPDATE comment_likes SET removed_at=NEW.deleted_at WHERE comment_id=NEW.id AND removed_at IS NULL;
 UPDATE reports SET status='removed',reviewer=NEW.removed_by,reviewed_at=NEW.deleted_at
 WHERE comment_id=NEW.id AND status='pending';
END;
CREATE TABLE reports (
 id INTEGER PRIMARY KEY,
 comment_id INTEGER NOT NULL REFERENCES comments(id),
 author INTEGER NOT NULL REFERENCES editors(id),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 400),
 created INTEGER NOT NULL DEFAULT(unixepoch()),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','dismissed','removed')),
 reviewer INTEGER REFERENCES editors(id),
 reviewed_at INTEGER,
 UNIQUE(comment_id,author)
);
CREATE INDEX reports_queue ON reports(status,id);
CREATE INDEX reports_rate ON reports(author,created);
CREATE TABLE suggestions (
 id INTEGER PRIMARY KEY,
 slug TEXT NOT NULL REFERENCES guides(slug) ON UPDATE CASCADE,
 author INTEGER NOT NULL REFERENCES editors(id),
 revision INTEGER NOT NULL,
 position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 29),
 summary TEXT NOT NULL CHECK(length(summary) BETWEEN 1 AND 1200),
 request_key TEXT NOT NULL,
 created INTEGER NOT NULL DEFAULT(unixepoch()),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 reviewer INTEGER REFERENCES editors(id),
 reviewed_at INTEGER,
 UNIQUE(author,request_key)
);
CREATE INDEX suggestions_guide ON suggestions(slug);
CREATE INDEX suggestions_queue ON suggestions(status,id);
CREATE INDEX suggestions_rate ON suggestions(author,created);
-- Approval and the new public revision commit together.
CREATE TRIGGER apply_suggestion AFTER UPDATE OF status ON suggestions
WHEN OLD.status='pending' AND NEW.status='approved' BEGIN
 UPDATE guides SET realms=json_set(realms,'$['||NEW.position||'].summary',NEW.summary),
 revision=revision+1,updated_by=NEW.reviewer
 WHERE slug=NEW.slug AND revision=NEW.revision AND deleted_at IS NULL;
END;
