-- Applications contain private data. Keep them out of session and public story queries.
CREATE TABLE editor_applications (
  editor_id INTEGER PRIMARY KEY REFERENCES editors(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK(length(trim(full_name)) BETWEEN 1 AND 100),
  age INTEGER NOT NULL CHECK(typeof(age)='integer' AND age BETWEEN 1 AND 120),
  gender TEXT NOT NULL CHECK(gender IN ('Nam','Nữ','Khác','Không muốn chia sẻ')),
  reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 1000),
  submitted_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX editors_requests ON editors(approved, id DESC) WHERE requested=1;

-- Older requests had no form. Allow those readers to complete their application.
CREATE TRIGGER editor_application_submitted AFTER INSERT ON editor_applications BEGIN
  UPDATE editors SET requested=1 WHERE id=NEW.editor_id;
END;
