DROP INDEX story_search;
CREATE INDEX story_search ON stories(status, search_key, slug);
