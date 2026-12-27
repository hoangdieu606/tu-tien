import assert from "node:assert/strict";

export async function seed(DB, story, chapters) {
  const { slug, title, author, intro, edition, majors, levels } = story;
  const key = slug.replaceAll("-", " ");
  const cast = new Map();
  const versions = [];
  const seen = new Set();
  for (const [i, ch] of chapters.entries()) {
    assert.equal(ch.number, i + 1);
    assert.ok(ch.source && ch.title && ch.people.length);
    for (const p of ch.people) {
      const pair = ch.number + "-" + p.key;
      assert(!seen.has(pair) && p.summary && p.name);
      seen.add(pair);
      assert(p.rank === null || levels[p.rank]);
      const last = cast.get(p.key);
      if (!last || last.name !== p.name || last.summary !== p.summary) versions.push([ch, p]);
      cast.set(p.key, p);
    }
  }
  for (const [position] of levels) assert(majors[position]);
  const sql = (s, ...values) => DB.prepare(s).bind(...values);
  const result = await sql(
    `INSERT INTO stories(slug,title,author,intro,edition,search_key,status)
 VALUES (?,?,?,?,?,?,'published') ON CONFLICT(slug) DO UPDATE SET
 title=excluded.title,author=excluded.author,intro=excluded.intro,edition=excluded.edition,search_key=excluded.search_key RETURNING id`,
    slug,
    title,
    author,
    intro,
    edition,
    key,
  ).first();
  const id = result.id;
  async function batch(statements) {
    for (let i = 0; i < statements.length; i += 80) await DB.batch(statements.slice(i, i + 80));
  }
  await batch([
    ...majors.map((name, pos) =>
      sql(
        "INSERT INTO major_realms(story_id,position,name) VALUES (?,?,?) ON CONFLICT(story_id,position) DO UPDATE SET name=excluded.name",
        id,
        pos,
        name,
      ),
    ),
    ...levels.map(([pos, name], rank) =>
      sql(
        "INSERT INTO realms(story_id,rank,major_id,name) VALUES (?,?,(SELECT id FROM major_realms WHERE story_id=? AND position=?),?) ON CONFLICT(story_id,rank) DO UPDATE SET name=excluded.name,major_id=excluded.major_id",
        id,
        rank,
        id,
        pos,
        name,
      ),
    ),
    ...chapters.map((ch) =>
      sql(
        `INSERT INTO chapters(story_id,number,title,source_ref,status) VALUES (?,?,?,?,'published')
 ON CONFLICT(story_id,number) DO UPDATE SET title=excluded.title,source_ref=excluded.source_ref`,
        id,
        ch.number,
        ch.title,
        ch.source,
      ),
    ),
    ...Array.from(cast.values(), (p) =>
      sql(
        "INSERT INTO characters(story_id,slug,name,importance,is_main) VALUES (?,?,?,?,?) ON CONFLICT(story_id,slug) DO UPDATE SET name=excluded.name,importance=excluded.importance,is_main=excluded.is_main",
        id,
        p.key,
        p.name,
        p.importance,
        +p.main,
      ),
    ),
    ...chapters.flatMap((ch) => [
      sql(
        "DELETE FROM appearances WHERE chapter_id=(SELECT id FROM chapters WHERE story_id=? AND number=? AND source_ref=?)",
        id,
        ch.number,
        ch.source,
      ),
      sql(
        "DELETE FROM character_summaries WHERE story_id=? AND from_number=? AND source_ref=?",
        id,
        ch.number,
        ch.source,
      ),
    ]),
    ...versions.map(([ch, p]) =>
      sql(
        `INSERT INTO character_summaries(story_id,character_id,from_number,name,summary,source_ref)
 VALUES (?,(SELECT id FROM characters WHERE story_id=? AND slug=?),?,?,?,?)
 ON CONFLICT(character_id,from_number) DO UPDATE SET name=excluded.name,summary=excluded.summary,source_ref=excluded.source_ref`,
        id,
        id,
        p.key,
        ch.number,
        p.name,
        p.summary,
        ch.source,
      ),
    ),
    ...chapters.flatMap((ch) =>
      ch.people.map((p) =>
        sql(
          `INSERT INTO appearances(story_id,chapter_id,character_id,realm_id,is_breakthrough)
 VALUES (?,(SELECT id FROM chapters WHERE story_id=? AND number=?),(SELECT id FROM characters WHERE story_id=? AND slug=?),(SELECT id FROM realms WHERE story_id=? AND rank=?),?)
 ON CONFLICT(chapter_id,character_id) DO UPDATE SET realm_id=excluded.realm_id,is_breakthrough=excluded.is_breakthrough`,
          id,
          id,
          ch.number,
          id,
          p.key,
          id,
          p.rank,
          +p.breakthrough,
        ),
      ),
    ),
  ]);
  return { chapters: chapters.length, characters: cast.size, appearances: seen.size };
}
