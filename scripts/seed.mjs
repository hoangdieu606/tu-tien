export async function seed(db, g) {
  const { slug, title, author, hero, intro, cover, note, realms } = g;
  // Only fill missing timeline data on older installations. Never replace editorial changes.
  const existing = await db
    .prepare("SELECT realms,revision FROM guides WHERE slug=?")
    .bind(slug)
    .first();
  if (existing) {
    const saved = JSON.parse(existing.realms);
    let changed = false;
    for (const r of saved) {
      if (r.stages !== undefined) continue;
      const stages = realms.find((item) => item.name === r.name)?.stages;
      if (stages) {
        r.stages = stages;
        changed = true;
      }
    }
    if (!changed) return;
    const update = await db
      .prepare("UPDATE guides SET realms=?,revision=revision+1 WHERE slug=? AND revision=?")
      .bind(JSON.stringify(saved), slug, existing.revision)
      .run();
    if (!update.meta.changes) throw Error("Truyện vừa thay đổi. Hãy chạy lại lệnh nhập dữ liệu.");
    return update;
  }
  return db
    .prepare(
      `INSERT INTO guides(slug,search_key,title,author,hero,intro,cover,note,realms)
 VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(slug) DO NOTHING`,
    )
    .bind(
      slug,
      slug.replaceAll("-", " "),
      title,
      author,
      hero,
      intro,
      cover,
      note,
      JSON.stringify(realms),
    )
    .run();
}
