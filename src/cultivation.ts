const defaults = [
  "Luyện Khí",
  "Trúc Cơ",
  "Kết Đan",
  "Nguyên Anh",
  "Hóa Thần",
  "Luyện Hư",
  "Hợp Thể",
  "Đại Thừa",
  "Độ Kiếp",
];

export function validThresholds(values: unknown, count: number): values is number[] {
  return (
    Array.isArray(values) &&
    values.length === count + 1 &&
    values[0] === 0 &&
    values[1] >= 10 &&
    values[1] <= 20 &&
    values.every(
      (v, i, a) =>
        Number.isSafeInteger(v) && v <= 1000000000 && (i < 2 || v - a[i - 1] > a[i - 1] - a[i - 2]),
    )
  );
}
export async function ladder(db: D1Database, slug: string) {
  let names = defaults,
    thresholds: number[] | null = null,
    revision = 0,
    commentCount = 0;
  if (slug) {
    const row = await db
      .prepare(
        `SELECT revision,thresholds,comment_count AS commentCount,(SELECT json_group_array(value->>'name') FROM json_each(realms)) AS names
 FROM guides WHERE slug=? AND deleted_at IS NULL`,
      )
      .bind(slug)
      .first<{
        revision: number;
        commentCount: number;
        thresholds: string | null;
        names: string;
      }>();
    if (!row) return null;
    names = JSON.parse(row.names);
    revision = row.revision;
    commentCount = row.commentCount;
    if (row.thresholds) thresholds = JSON.parse(row.thresholds);
  }
  names = ["Phàm Nhân", ...names];
  if (!validThresholds(thresholds, names.length - 1)) {
    thresholds = [0, 15, 50, 120, 250, 500, 950, 1700, 2900, 4800].slice(0, names.length);
    while (thresholds.length < names.length) thresholds.push(Math.ceil(thresholds.at(-1)! * 1.5));
  }
  return { names, thresholds, revision, commentCount };
}
export type Ladder = NonNullable<Awaited<ReturnType<typeof ladder>>>;
export function rank(levels: Ladder, total: number) {
  let i = 0;
  while (levels.thresholds[i + 1] <= total) i++;
  return {
    name: levels.names[i],
    floor: levels.thresholds[i],
    next: levels.thresholds[i + 1] ?? null,
  };
}
export async function profile(db: D1Database, id: number, levels: Ladder, before: number) {
  // Read and acknowledge the last change atomically. Never replay a promotion on reload.
  const first = before === Number.MAX_SAFE_INTEGER;
  const [state, events] = await db.batch<Record<string, number | null>>([
    db.prepare("SELECT total_points,pending_from FROM editors WHERE id=?").bind(id),
    db
      .prepare(
        "SELECT id,kind,delta,created FROM point_events WHERE user_id=? AND id<? ORDER BY id DESC LIMIT 16",
      )
      .bind(id, before),
    ...(first
      ? [
          db
            .prepare("UPDATE editors SET pending_from=NULL WHERE id=? AND pending_from IS NOT NULL")
            .bind(id),
        ]
      : []),
  ]);
  const { total_points: total, pending_from: from } = state.results[0] as {
    total_points: number;
    pending_from: number | null;
  };
  const current = rank(levels, total);
  return {
    total,
    ...current,
    nextName: levels.names[levels.names.indexOf(current.name) + 1],
    breakthrough: first && from !== null && current.floor > from,
    events: events.results.slice(0, 15),
    nextPage: events.results.length > 15 ? events.results[14].id : null,
  };
}
