import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy, unstable_splitSqlQuery } from "wrangler";
import { guide } from "../data/pham-nhan-tu-tien.mjs";
import { seed } from "../scripts/seed.mjs";
import { remoteConfig, transfer } from "../scripts/cloudflare-transfer.mjs";
import { getGuide } from "../src/db/catalog.ts";

async function sandbox(t) {
  const proxy = await getPlatformProxy({
    persist: false,
    remoteBindings: false,
    configPath: "wrangler.jsonc",
  });
  t.after(() => proxy.dispose());
  const { DB } = proxy.env;
  for (const file of readdirSync("migrations").sort()) {
    const sql = readFileSync("migrations/" + file, "utf8");
    await DB.batch(unstable_splitSqlQuery(sql).map((s) => DB.prepare(s)));
  }
  return proxy.env;
}
const log = () => {};
const key = (i) => "abcdabcd-abcd-abcd-abcd-abcdabcdabc" + i + ".webp";
const photo = readFileSync("public/tu-tien/assets/han-lap.webp");
const other = readFileSync("public/tu-tien/assets/van-hai.webp");
test("Hai D1 và R2 độc lập: xem trước, ảnh chung, tim, thùng rác, liên kết cũ và chạy lại", async (t) => {
  const a = await sandbox(t),
    b = await sandbox(t);
  const g = structuredClone(guide);
  g.cover = key(1);
  g.realms[0].image = key(2);
  for (const r of g.realms)
    for (const s of r.stages) for (const c of s.characters) if (c.name === g.hero) c.image = key(3);
  await seed(a.DB, g);
  await a.DB.prepare("UPDATE guides SET slug='pham-nhan', revision=2 WHERE slug=?")
    .bind(g.slug)
    .run();
  await a.DB.prepare(
    "INSERT INTO editors(subject,email) VALUES('local:test','local@test.invalid')",
  ).run();
  await a.DB.prepare("INSERT INTO story_hearts(account_id,slug) VALUES(1,'pham-nhan')").run();
  await seed(a.DB, { ...g, slug: "thu-hai", title: "Thứ hai" });
  await seed(a.DB, { ...g, slug: "bo-qua" });
  await seed(a.DB, { ...g, slug: "da-xoa" });
  await a.DB.prepare("UPDATE guides SET deleted_at=1 WHERE slug='da-xoa'").run();
  await seed(b.DB, { ...guide, slug: "bo-qua", title: "Bản trên mạng" });
  await b.DB.prepare("UPDATE guides SET deleted_at=1 WHERE slug='bo-qua'").run();
  await a.IMAGES.put(key(1), photo);
  await a.IMAGES.put(key(2), other);
  await a.IMAGES.put(key(4), other); // unreferenced
  const apply = () => transfer(a, b, { apply: true, log });
  await assert.rejects(apply, /Thiếu ảnh local/);
  assert.equal((await b.IMAGES.list()).objects.length, 0);
  await a.IMAGES.put(key(3), photo);
  await b.IMAGES.put(key(3), other);
  await assert.rejects(apply, /khác nội dung/);
  assert.deepEqual(Buffer.from(await (await b.IMAGES.get(key(3))).arrayBuffer()), other);
  await b.IMAGES.put(key(3), photo, { httpMetadata: { contentType: "image/webp" } });
  const expected = { stories: 2, skipped: 1, images: 2 };
  assert.deepEqual(await transfer(a, b, { log }), expected);
  assert.equal((await b.IMAGES.list()).objects.length, 1);
  assert.equal(await getGuide(b.DB, "pham-nhan"), null);
  assert.deepEqual(await apply(), expected);
  assert.equal((await b.IMAGES.list()).objects.length, 3);
  assert.equal(await b.IMAGES.get(key(4)), null);
  const img = await b.IMAGES.get(key(2));
  assert.equal(img.httpMetadata.contentType, "image/webp");
  assert.deepEqual(Buffer.from(await img.arrayBuffer()), other);
  const saved = await getGuide(b.DB, "pham-nhan");
  assert.deepEqual(saved.realms, (await getGuide(a.DB, "pham-nhan")).realms);
  assert.equal(saved.cover, key(1));
  assert.equal(saved.hearts, 0);
  assert.equal(saved.revision, 1);
  assert.equal(await b.DB.prepare("SELECT COUNT(*) FROM editors").first("COUNT(*)"), 0);
  assert.equal(
    await b.DB.prepare("SELECT slug FROM guide_aliases WHERE alias=?").bind(g.slug).first("slug"),
    "pham-nhan",
  );
  assert.equal(
    await b.DB.prepare("SELECT title FROM guides WHERE slug='bo-qua'").first("title"),
    "Bản trên mạng",
  );
  assert.equal(await b.DB.prepare("SELECT slug FROM guides WHERE slug='da-xoa'").first(), null);
  await b.DB.prepare(
    "UPDATE guides SET title='Đã biên tập', revision=3 WHERE slug='thu-hai'",
  ).run();
  assert.deepEqual(await apply(), { stories: 0, skipped: 3, images: 0 });
  assert.equal((await getGuide(b.DB, "thu-hai")).title, "Đã biên tập");
  assert.equal((await getGuide(a.DB, "pham-nhan")).hearts, 1);
});

test("Chỉ dùng đúng D1, R2 production và không mang theo biến môi trường", () => {
  const raw = {
    name: "iqviet-tu-tien",
    vars: { example: true },
    routes: [{}],
    d1_databases: [
      {
        binding: "DB",
        database_name: "tu-tien",
        database_id: "id",
        preview_database_id: "unrelated",
      },
    ],
    r2_buckets: [{ binding: "IMAGES", bucket_name: "tu-tien-images" }],
  };
  const cfg = remoteConfig(raw, () => [{ uuid: "id", name: "tu-tien" }]);
  assert.equal(cfg.routes, undefined);
  assert.equal(cfg.vars, undefined);
  assert.equal(cfg.d1_databases[0].preview_database_id, undefined);
  assert.equal(cfg.d1_databases[0].remote, true);
  assert.equal(cfg.r2_buckets[0].remote, true);
  assert.throws(() => remoteConfig(raw, () => []), /không khớp/);
  assert.throws(() => remoteConfig({ ...raw, r2_buckets: [] }), /khác dự kiến/);
});
