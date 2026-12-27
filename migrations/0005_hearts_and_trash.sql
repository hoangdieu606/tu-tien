ALTER TABLE guides ADD COLUMN deleted_at INTEGER;
ALTER TABLE guides ADD COLUMN hearts INTEGER NOT NULL DEFAULT 0 CHECK(hearts >= 0);
CREATE INDEX guides_ranking ON guides(hearts DESC,slug) WHERE deleted_at IS NULL;
CREATE INDEX guides_trash ON guides(deleted_at DESC) WHERE deleted_at IS NOT NULL;

-- Readers use the same Google subject as editors, without requesting edit access.
ALTER TABLE editors ADD COLUMN requested INTEGER NOT NULL DEFAULT 1;
ALTER TABLE editors ADD COLUMN trusted_email INTEGER NOT NULL DEFAULT 0;
CREATE TABLE story_hearts (
  account_id INTEGER NOT NULL REFERENCES editors(id) ON DELETE CASCADE,
  slug TEXT NOT NULL REFERENCES guides(slug) ON DELETE CASCADE,
  PRIMARY KEY (account_id, slug)
) WITHOUT ROWID;
CREATE INDEX story_hearts_story ON story_hearts(slug);

CREATE TRIGGER story_heart_added AFTER INSERT ON story_hearts BEGIN
  UPDATE guides SET hearts = hearts + 1 WHERE slug = NEW.slug;
END;
CREATE TRIGGER story_heart_removed AFTER DELETE ON story_hearts BEGIN
  UPDATE guides SET hearts = hearts - 1 WHERE slug = OLD.slug;
END;
