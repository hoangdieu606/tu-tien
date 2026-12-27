import { makeChart, type Person, type Level, type Major } from "../services/chart";
export interface Story {
  slug: string;
  title: string;
  author: string;
  intro: string;
  total: number;
  first: number;
}
export async function getStories(db: D1Database, q: string, after: string) {
  const key = q
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("đ", "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (q.trim() && !key) return { items: [], next: null };
  const rows = await db
    .prepare(
      `SELECT slug,title,author,intro,search_key,
 (SELECT count(*) FROM chapters WHERE story_id=s.id AND status='published') total,
 (SELECT min(number) FROM chapters WHERE story_id=s.id AND status='published') first
 FROM stories s WHERE status='published' AND search_key GLOB ? AND (search_key,slug)>(?,?)
 AND EXISTS (SELECT 1 FROM chapters WHERE story_id=s.id AND status='published')
 ORDER BY search_key,slug LIMIT 21`,
    )
    .bind(key + "*", ...cursor(after))
    .all<Story & { search_key: string }>();
  const items = rows.results.slice(0, 20).map(({ search_key, ...story }) => story);
  return {
    items,
    next: rows.results.length > 20 ? rows.results[19].search_key + "~" + items[19].slug : null,
  };
}
function cursor(after: string) {
  const [key = "", slug = ""] = after.split("~");
  return [key, slug];
}
export async function getMajors(db: D1Database, slug: string) {
  return (
    await db
      .prepare(
        `SELECT position,name FROM major_realms WHERE story_id=(
 SELECT id FROM stories WHERE slug=? AND status='published') ORDER BY position`,
      )
      .bind(slug)
      .all<Major>()
  ).results;
}
interface Header {
  chapterId: number;
  storyId: number;
  title: string;
  name: string;
  number: number;
  nav: string;
}
export async function getChapter(db: D1Database, slug: string, number: number) {
  if (!Number.isSafeInteger(number) || number < 1) return null;
  const info = await db
    .prepare(
      `SELECT c.id chapterId,s.id storyId,c.number,c.title name,s.title,
 (SELECT group_concat(number,',') FROM (SELECT number FROM chapters
 WHERE story_id=s.id AND status='published' AND number BETWEEN ? AND ? ORDER BY number)) nav
 FROM chapters c JOIN stories s ON s.id=c.story_id
 WHERE s.slug=? AND c.number=? AND s.status='published' AND c.status='published'`,
    )
    .bind(number - 100, number + 100, slug, number)
    .first<Header>();
  if (!info) return null;
  const { storyId, chapterId, title, name, nav } = info;
  const [people, levels, majors] = await db.batch<Person | Level | Major>([
    db
      .prepare(
        `SELECT h.name,h.summary,c.is_main main,a.is_breakthrough breakthrough,r.rank
 FROM appearances a JOIN characters c ON c.id=a.character_id
 JOIN character_summaries h ON h.character_id=c.id AND h.from_number=(
 SELECT max(from_number) FROM character_summaries WHERE character_id=c.id AND from_number<=?)
 LEFT JOIN realms r ON r.id=a.realm_id WHERE a.chapter_id=?
 ORDER BY c.is_main DESC,a.is_breakthrough DESC,c.importance DESC,c.id`,
      )
      .bind(number, chapterId),
    db
      .prepare(
        `SELECT r.name,r.rank,m.position FROM realms r JOIN major_realms m ON r.major_id=m.id
 WHERE r.story_id=? AND r.rank <= (SELECT max(x.rank) FROM appearances a JOIN realms x ON a.realm_id=x.id
 WHERE a.chapter_id=?) ORDER BY r.rank DESC`,
      )
      .bind(storyId, chapterId),
    db
      .prepare("SELECT name,position FROM major_realms WHERE story_id=? ORDER BY position")
      .bind(storyId),
  ]);
  return {
    slug,
    title,
    name,
    number,
    nav: nav.split(",").map(Number),
    ...makeChart(people.results as Person[], levels.results as Level[], majors.results as Major[]),
  };
}
export type Chapter = NonNullable<Awaited<ReturnType<typeof getChapter>>>;
