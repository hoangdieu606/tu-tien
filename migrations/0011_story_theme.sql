ALTER TABLE guides ADD COLUMN theme TEXT NOT NULL DEFAULT 'jade' CHECK(theme IN ('jade','gold'));
