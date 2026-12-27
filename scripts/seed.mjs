export async function seed(db, g) {
  const { slug, title, author, hero, intro, cover, note, realms } = g;
  // Preserve all editorial changes on subsequent local setup runs.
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
