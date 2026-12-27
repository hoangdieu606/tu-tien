-- Every previous URL points straight to the current slug, even after multiple edits.
CREATE TABLE guide_aliases (
 alias TEXT PRIMARY KEY,
 slug TEXT NOT NULL REFERENCES guides(slug) ON UPDATE CASCADE ON DELETE CASCADE
) WITHOUT ROWID;
CREATE INDEX guide_aliases_target ON guide_aliases(slug);

-- Reserve old URLs for their original story, including while it is in the trash.
CREATE TRIGGER guide_reserve_insert BEFORE INSERT ON guides
WHEN EXISTS (SELECT 1 FROM guide_aliases WHERE alias=NEW.slug)
BEGIN
  SELECT RAISE(IGNORE);
END;

CREATE TRIGGER guide_reserve_update BEFORE UPDATE OF slug ON guides
WHEN EXISTS (SELECT 1 FROM guide_aliases WHERE alias=NEW.slug AND slug<>OLD.slug)
BEGIN
  SELECT RAISE(IGNORE);
END;

-- The existing heart FK checks at statement end. Moving its key does not
-- fire the insert/delete counters or change the number of hearts.
CREATE TRIGGER guide_rename AFTER UPDATE OF slug ON guides
WHEN OLD.slug<>NEW.slug
BEGIN
  UPDATE story_hearts SET slug=NEW.slug WHERE slug=OLD.slug;
  DELETE FROM guide_aliases WHERE alias=NEW.slug;
  INSERT INTO guide_aliases(alias,slug) VALUES(OLD.slug,NEW.slug);
END;

-- Also protects aliases copied in a batch while another admin is creating a story.
CREATE TRIGGER guide_alias_available BEFORE INSERT ON guide_aliases
WHEN EXISTS (SELECT 1 FROM guides WHERE slug=NEW.alias)
BEGIN
  SELECT RAISE(ABORT, 'Slug already in use');
END;
