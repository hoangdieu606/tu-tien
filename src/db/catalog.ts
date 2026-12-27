export type Bindings = {
  DB: D1Database;
  IMAGES: R2Bucket;
  GOOGLE_CLIENT_ID?: string;
  ADMIN_EMAIL?: string;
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
  intro: string;
  note: string;
  cover: string;
  realms: Realm[];
  revision: number;
};
export const featured = "pham-nhan-tu-tien";
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("đ", "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export async function getStories(db: D1Database, q: string, after: string) {
  const { results } = await db
    .prepare(
      `SELECT slug,title,hero,author,cover,json_array_length(realms) count FROM guides
 WHERE slug>? AND instr(search_key,?)>0 ORDER BY slug LIMIT 21`,
    )
    .bind(after, normalize(q))
    .all<{
      slug: string;
      title: string;
      hero: string;
      author: string;
      cover: string;
      count: number;
    }>();
  return { items: results.slice(0, 20), next: results.length > 20 ? results[19].slug : null };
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
export async function getGuide(db: D1Database, slug: string) {
  const row = await db
    .prepare(
      "SELECT slug,title,hero,author,cover,intro,note,revision,realms FROM guides WHERE slug=?",
    )
    .bind(slug)
    .first<Omit<Guide, "realms"> & { realms: string }>();
  if (!row) return null;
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
  if (
    !field(g.title, 120) ||
    !field(g.author, 80) ||
    !field(g.hero, 80) ||
    !field(g.intro, 400) ||
    !field(g.note, 1200, true)
  )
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
      if (!Array.isArray(r.stages) || r.stages.length > 10) return false;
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
export async function saveGuide(db: D1Database, g: Guide, id: number) {
  const values = [
    normalize(g.title),
    g.title,
    g.author,
    g.hero,
    g.intro,
    g.cover,
    g.note,
    JSON.stringify(projectCharacters(g.realms)),
    id,
    g.slug,
  ];
  const query =
    g.revision === 0
      ? db
          .prepare(
            `INSERT INTO guides(search_key,title,author,hero,intro,cover,note,realms,updated_by,slug) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(slug) DO NOTHING`,
          )
          .bind(...values)
      : db
          .prepare(
            `UPDATE guides SET search_key=?,title=?,author=?,hero=?,intro=?,cover=?,note=?,realms=?,updated_by=?,revision=revision+1 WHERE slug=? AND revision=?`,
          )
          .bind(...values, g.revision);
  return (await query.run()).meta.changes === 1;
}
