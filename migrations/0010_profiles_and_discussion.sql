-- Populated only from a verified Google credential on sign-in.
ALTER TABLE editors ADD COLUMN display_name TEXT;
ALTER TABLE editors ADD COLUMN avatar TEXT;

-- Keep the public counter in the same row as the page cache version.
ALTER TABLE guides ADD COLUMN comment_count INTEGER NOT NULL DEFAULT 0 CHECK(comment_count>=0);
UPDATE guides SET comment_count=(
  SELECT count(*) FROM comments WHERE comments.slug=guides.slug AND deleted_at IS NULL
);
CREATE TRIGGER comments_added AFTER INSERT ON comments WHEN NEW.deleted_at IS NULL BEGIN
  UPDATE guides SET comment_count=comment_count+1 WHERE slug=NEW.slug;
END;
CREATE TRIGGER comments_visibility AFTER UPDATE OF deleted_at ON comments
WHEN (OLD.deleted_at IS NULL)<>(NEW.deleted_at IS NULL) BEGIN
  UPDATE guides SET comment_count=comment_count+(NEW.deleted_at IS NULL)-(OLD.deleted_at IS NULL)
  WHERE slug=NEW.slug;
END;

-- Legacy proposals replace one realm's summary. New story notes are instructions
-- for the editor. Accepting one must never copy that text into a public field.
ALTER TABLE suggestions ADD COLUMN scope TEXT NOT NULL DEFAULT 'realm' CHECK(scope IN ('realm','story'));
DROP TRIGGER apply_suggestion;
CREATE TRIGGER apply_suggestion AFTER UPDATE OF status ON suggestions
WHEN NEW.scope='realm' AND OLD.status='pending' AND NEW.status='approved' BEGIN
 UPDATE guides SET realms=json_set(realms,'$['||NEW.position||'].summary',NEW.summary),
 revision=revision+1,updated_by=NEW.reviewer
 WHERE slug=NEW.slug AND revision=NEW.revision AND deleted_at IS NULL;
END;
