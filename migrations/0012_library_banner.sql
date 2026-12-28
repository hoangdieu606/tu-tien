CREATE TABLE library_banner (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL DEFAULT 0,
  mobile TEXT CHECK (mobile IS NULL OR json_valid(mobile)),
  desktop TEXT CHECK (desktop IS NULL OR json_valid(desktop))
);
INSERT INTO library_banner(id) VALUES (1);
