CREATE TABLE local_tickets (
 digest TEXT PRIMARY KEY,
 editor_id INTEGER NOT NULL REFERENCES editors(id),
 expires INTEGER NOT NULL
);
