export type Bindings = {
  DB: D1Database;
  IMAGES: R2Bucket;
  IMAGE_ORIGIN?: string;
  GOOGLE_CLIENT_ID?: string;
  ADMIN_EMAIL?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET?: string;
};
export type Character = {
  name: string;
  faction?: string;
  desc?: string;
  image?: string;
};
export type Stage = {
  name: string;
  hanzi: string;
  info: string;
  characters: Character[];
};
export type Realm = {
  stages?: Stage[];
  name: string;
  levels: string[];
  summary: string;
  chapter: number;
  event: string;
  source: string;
  image: string;
};
export type Guide = {
  title: string;
  hero: string;
  slug: string;
  author: string;
  theme?: "jade" | "gold";
  intro: string;
  cover: string;
  realms: Realm[];
  revision: number;
};
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("đ", "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export async function getStories(db: D1Database, q: string, after: string) {
  const offset = /^\d{1,8}$/.test(after) ? Number(after) : 0;
  const search = normalize(q);
  const { results } = await db
    .prepare(
      `SELECT slug,title,hero,author,cover,revision,hearts,json_array_length(realms) count
       FROM guides WHERE deleted_at IS NULL ${search ? "AND instr(search_key,?)>0" : ""}
       ORDER BY hearts DESC,slug LIMIT 21 OFFSET ?`,
    )
    .bind(...(search ? [search, offset] : [offset]))
    .all<{
      slug: string;
      title: string;
      hero: string;
      author: string;
      cover: string;
      count: number;
      revision: number;
      hearts: number;
    }>();
  return {
    items: results.slice(0, 20).map((s, i) => ({ ...s, rank: offset + i + 1 })),
    next: results.length > 20 ? String(offset + 20) : null,
  };
}
// Only expose the current profile fields, including for guides saved by older editors.
function projectCharacters(realms: Realm[]) {
  for (const realm of realms)
    for (const stage of realm.stages ?? []) {
      stage.characters = stage.characters.map(({ name, faction, desc, image }) => ({
        name,
        faction,
        desc,
        image,
      }));
    }
  return realms;
}
type GuideRow = Omit<Guide, "realms"> & { realms: string; hearts: number; commentCount: number };
export function getGuideRow(db: D1Database, slug: string) {
  return db
    .prepare(
      "SELECT slug,title,hero,author,cover,intro,theme,hearts,revision,realms,comment_count AS commentCount FROM guides WHERE slug=? AND deleted_at IS NULL",
    )
    .bind(slug)
    .first<GuideRow>();
}
export async function getGuide(db: D1Database, slug: string) {
  const row = await getGuideRow(db, slug);
  return row ? parseGuide(row) : null;
}
export function parseGuide(row: GuideRow) {
  const realms = projectCharacters(JSON.parse(row.realms));
  return {
    ...row,
    realms,
    majorCount: realms.length,
    minorCount: realms.reduce((n, r) => n + r.levels.length, 0),
  };
}
export type Story = NonNullable<Awaited<ReturnType<typeof getGuide>>>;
export const mediaKey = /^[a-f0-9-]{36}\.(webp|png|jpg)$/;
export function validGuide(g: Guide) {
  const field = (v: unknown, max: number, optional = false) =>
    typeof v === "string" && v.length <= max && (optional || !!v.trim());
  if (
    !g ||
    !field(g.slug, 80) ||
    !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.slug) ||
    ["admin", "api", "assets", "media"].includes(g.slug)
  )
    return false;
  if (g.theme !== undefined && g.theme !== "jade" && g.theme !== "gold") return false;
  if (!field(g.title, 120) || !field(g.author, 80) || !field(g.hero, 80) || !field(g.intro, 400))
    return false;
  if (
    !field(g.cover, 80) ||
    (!["van-hai.webp", "han-lap.webp"].includes(g.cover) && !mediaKey.test(g.cover))
  )
    return false;
  if (
    !Array.isArray(g.realms) ||
    !g.realms.length ||
    g.realms.length > 30 ||
    !Number.isSafeInteger(g.revision) ||
    g.revision < 0
  )
    return false;
  let last = 0;
  const names = new Set<string>();
  for (const r of g.realms) {
    if (
      !r ||
      !field(r.name, 55) ||
      names.has(normalize(r.name)) ||
      !field(r.summary, 1200) ||
      !field(r.event, 1200, true) ||
      !field(r.source, 500, true)
    )
      return false;
    if (r.source && (!/^https:\/\//i.test(r.source) || !URL.canParse(r.source))) return false;
    if (
      !Number.isSafeInteger(r.chapter) ||
      r.chapter < 0 ||
      (r.chapter > 0 && r.chapter < last) ||
      r.chapter > 999999
    )
      return false;
    if (
      !Array.isArray(r.levels) ||
      r.levels.length > 50 ||
      r.levels.some((l) => !field(l, 50)) ||
      new Set(r.levels).size !== r.levels.length
    )
      return false;
    if (!field(r.image, 80) || (!/^orb-[0-8]$/.test(r.image) && !mediaKey.test(r.image)))
      return false;
    if (r.stages !== undefined) {
      if (!Array.isArray(r.stages) || r.stages.length > 6) return false;
      for (const stage of r.stages) {
        if (
          !stage ||
          !field(stage.name, 55) ||
          !field(stage.hanzi, 2, true) ||
          !field(stage.info, 1200, true) ||
          !Array.isArray(stage.characters) ||
          stage.characters.length > 4
        )
          return false;
        for (const person of stage.characters) {
          if (
            !person ||
            !field(person.name, 80) ||
            (person.faction !== undefined && !field(person.faction, 140, true)) ||
            (person.desc !== undefined && !field(person.desc, 1200, true)) ||
            (person.image !== undefined &&
              (!field(person.image, 80, true) ||
                (person.image !== "" && !mediaKey.test(person.image))))
          )
            return false;
        }
      }
    }
    if (r.chapter) last = r.chapter;
    names.add(normalize(r.name));
  }
  return true;
}
export async function aliasTarget(db: D1Database, slug: string) {
  return db
    .prepare(
      "SELECT g.slug FROM guide_aliases a JOIN guides g ON g.slug=a.slug WHERE a.alias=? AND g.deleted_at IS NULL",
    )
    .bind(slug)
    .first<string>("slug");
}
export async function saveGuide(db: D1Database, g: Guide, id: number, originalSlug = g.slug) {
  const values = [
    normalize(g.title),
    g.title,
    g.author,
    g.hero,
    g.intro,
    g.cover,
    g.theme ?? null,
    JSON.stringify(projectCharacters(g.realms)),
    id,
    g.slug,
  ];
  const query =
    g.revision === 0
      ? db
          .prepare(
            `INSERT INTO guides(search_key,title,author,hero,intro,cover,theme,note,realms,updated_by,slug) VALUES (?,?,?,?,?,?,coalesce(?,'jade'),'',?,?,?) ON CONFLICT(slug) DO NOTHING`,
          )
          .bind(...values)
      : db
          .prepare(
            `UPDATE guides SET search_key=?,title=?,author=?,hero=?,intro=?,cover=?,theme=coalesce(?,theme),realms=?,updated_by=?,revision=revision+1,slug=?
             WHERE slug=? AND revision=? AND deleted_at IS NULL
               AND NOT EXISTS (SELECT 1 FROM guides WHERE slug=? AND slug<>?)`,
          )
          .bind(...values, originalSlug, g.revision, g.slug, originalSlug);
  return (await query.run()).meta.changes > 0;
}
