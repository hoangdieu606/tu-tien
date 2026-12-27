// Only copy published editorial content. Never replicate a database dump or login data.
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { getPlatformProxy, experimental_readRawConfig as readConfig } from "wrangler";
import { getGuide, mediaKey, normalize, validGuide } from "../src/db/catalog.ts";
import { imageCache, imageKind } from "../src/images.ts";
import { runWrangler } from "./cloudflare-prepare.mjs";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function image(bucket, key) {
  const obj = await bucket.get(key);
  if (!obj) return null;
  if (obj.size > 2097152) throw Error("Ảnh vượt 2 MB: " + key);
  const bytes = new Uint8Array(await obj.arrayBuffer());
  const kind = imageKind(bytes);
  if (!kind || !key.endsWith("." + kind)) throw Error("Sai định dạng ảnh: " + key);
  return { bytes, type: kind === "jpg" ? "image/jpeg" : "image/" + kind, hash: hash(bytes) };
}

function imagesOf(g) {
  const keys = new Set();
  function add(key) {
    if (key && mediaKey.test(key)) keys.add(key);
  }
  add(g.cover);
  for (const r of g.realms) {
    add(r.image);
    for (const stage of r.stages || []) for (const p of stage.characters) add(p.image);
  }
  return keys;
}

async function insert(db, g, aliases) {
  // A concurrent insert must stop this batch, never overwrite a newly edited story.
  const statements = [
    db
      .prepare(
        `INSERT INTO guides(slug,search_key,title,author,hero,intro,cover,theme,note,realms)
       VALUES(?,?,?,?,?,?,?,?,'',?)`,
      )
      .bind(
        g.slug,
        normalize(g.title),
        g.title,
        g.author,
        g.hero,
        g.intro,
        g.cover,
        g.theme,
        JSON.stringify(g.realms),
      ),
  ];
  if (aliases.length)
    statements.push(
      db
        .prepare("INSERT INTO guide_aliases(alias,slug) SELECT value,? FROM json_each(?)")
        .bind(g.slug, JSON.stringify(aliases)),
    );
  const [result] = await db.batch(statements);
  if (!result.meta.changes) throw Error("Đường dẫn vừa được giữ chỗ: " + g.slug);
}

export async function transfer(source, target, { apply = false, log = console.log } = {}) {
  const list = await source.DB.prepare(
    "SELECT slug,revision FROM guides WHERE deleted_at IS NULL ORDER BY slug",
  ).all();
  if (!list.results.length)
    throw Error("Chưa có truyện đã xuất bản trong D1 local. Kiểm tra thư mục chạy npm run dev.");
  const reserved = new Set(
    (
      await target.DB.prepare(
        "SELECT slug FROM guides UNION ALL SELECT alias AS slug FROM guide_aliases",
      ).all()
    ).results.map((r) => r.slug),
  );
  const plan = [];
  const photos = new Map();
  for (const { slug, revision } of list.results) {
    const aliases = (
      await source.DB.prepare("SELECT alias FROM guide_aliases WHERE slug=?").bind(slug).all()
    ).results.map((r) => r.alias);
    const conflict = [slug, ...aliases].find((path) => reserved.has(path));
    if (conflict) {
      log("Bỏ qua " + slug + " vì đường dẫn đã dùng hoặc giữ chỗ: " + conflict);
      continue;
    }
    const g = await getGuide(source.DB, slug);
    if (!g || g.revision !== revision || !validGuide(g))
      throw Error("Kiểm tra lại truyện local: " + slug);
    const keys = imagesOf(g);
    for (const key of keys) {
      if (photos.has(key)) continue;
      const file = await image(source.IMAGES, key);
      if (!file) throw Error("Thiếu ảnh local của " + slug + ": " + key);
      const existing = await image(target.IMAGES, key);
      if (existing && existing.hash !== file.hash)
        throw Error("Ảnh cùng tên nhưng khác nội dung: " + key);
      photos.set(key, { hash: file.hash, exists: !!existing });
    }
    plan.push({ slug, revision, aliases });
    log(`+ ${g.title} (/${slug}) · ${g.realms.length} cảnh giới · ${keys.size} ảnh`);
  }
  const stats = {
    stories: plan.length,
    skipped: list.results.length - plan.length,
    images: [...photos.values()].filter((p) => !p.exists).length,
  };
  log(`Cần chuyển ${stats.stories} truyện, ${stats.images} ảnh. Bỏ qua ${stats.skipped} truyện.`);
  if (!apply) {
    log("Chỉ xem trước. Để chuyển, chạy npm run cloudflare:transfer -- --apply");
    return stats;
  }
  // Immutable R2 keys make a retry safe after a dropped connection. Verify before publishing.
  let n = 0;
  for (const [key, photo] of photos) {
    if (photo.exists) continue;
    const file = await image(source.IMAGES, key);
    if (file?.hash !== photo.hash) throw Error("Ảnh local đã thay đổi: " + key);
    await target.IMAGES.put(key, file.bytes, {
      onlyIf: { etagDoesNotMatch: "*" },
      httpMetadata: { contentType: file.type, cacheControl: imageCache },
    });
    if ((await image(target.IMAGES, key))?.hash !== photo.hash)
      throw Error("Không xác nhận được ảnh đã chép: " + key);
    log(`Đã kiểm tra ảnh ${++n}/${stats.images}.`);
  }
  for (const { slug, revision, aliases } of plan) {
    const g = await getGuide(source.DB, slug);
    if (g?.revision !== revision) throw Error("Truyện vừa thay đổi trên máy: " + slug);
    await insert(target.DB, g, aliases);
    const saved = await getGuide(target.DB, slug);
    if (
      !saved ||
      ["title", "hero", "author", "intro", "cover", "theme", "realms"].some(
        (k) => JSON.stringify(g[k]) !== JSON.stringify(saved[k]),
      )
    )
      throw Error("Cần kiểm tra dữ liệu đích: " + slug);
    log("Đã chuyển và kiểm tra " + slug);
  }
  return stats;
}

export function remoteConfig(raw, run = runWrangler) {
  const db = raw.d1_databases?.[0],
    r2 = raw.r2_buckets?.[0];
  if (
    raw.name !== "iqviet-tu-tien" ||
    raw.d1_databases?.length !== 1 ||
    raw.r2_buckets?.length !== 1 ||
    db?.binding !== "DB" ||
    db.database_name !== "tu-tien" ||
    r2?.binding !== "IMAGES" ||
    r2.bucket_name !== "tu-tien-images" ||
    !db.database_id ||
    db.database_id === "local-only"
  )
    throw Error("Cấu hình đích khác dự kiến. Kiểm tra npm run cloudflare:prepare.");
  const resources = run(["d1", "list", "--config", "wrangler.production.jsonc", "--json"], true);
  if (!resources.some((d) => d.uuid === db.database_id && d.name === db.database_name))
    throw Error("D1 không khớp tài khoản Wrangler đang dùng.");
  // Isolate the temporary Wrangler session from existing routes, assets, secrets and preview IDs.
  return {
    name: "tu-tien-transfer",
    compatibility_date: raw.compatibility_date,
    account_id: raw.account_id,
    d1_databases: [
      { binding: "DB", database_name: "tu-tien", database_id: db.database_id, remote: true },
    ],
    r2_buckets: [{ binding: "IMAGES", bucket_name: "tu-tien-images", remote: true }],
  };
}

async function main(args) {
  if (args.length > 1 || (args.length === 1 && args[0] !== "--apply"))
    throw Error("Chỉ hỗ trợ tùy chọn --apply.");
  const config = remoteConfig(readConfig({ config: "wrangler.production.jsonc" }).rawConfig);
  const local = readConfig({ config: "wrangler.jsonc" }).rawConfig;
  if (
    local.d1_databases?.[0]?.database_name !== "tu-tien" ||
    local.r2_buckets?.[0]?.bucket_name !== "tu-tien-images"
  )
    throw Error("Kiểm tra cấu hình D1 và R2 local.");
  mkdirSync(".wrangler", { recursive: true });
  const configPath = join(".wrangler", "transfer-" + randomUUID() + ".jsonc");
  writeFileSync(configPath, JSON.stringify(config));
  let from, to;
  try {
    from = await getPlatformProxy({
      configPath: "wrangler.jsonc",
      remoteBindings: false,
      persist: { path: ".wrangler/state/v3" },
    });
    to = await getPlatformProxy({ configPath, envFiles: [], remoteBindings: true, persist: false });
    const apply = args.includes("--apply");
    console.log("D1 và R2 local → D1 tu-tien và R2 tu-tien-images trên Cloudflare");
    await transfer(from.env, to.env, { apply });
    if (apply) console.log("Hoàn tất. Kiểm tra https://iqviet.net/tu-tien/");
  } finally {
    await Promise.allSettled([from?.dispose(), to?.dispose()]);
    unlinkSync(configPath);
  }
}

if (import.meta.main)
  main(process.argv.slice(2)).catch((e) => {
    console.error("Đã dừng.", e.message);
    if (/no such table/i.test(e.message))
      console.error("Kiểm tra migration D1 ở cả local và Cloudflare theo docs/cloudflare.md.");
    process.exitCode = 1;
  });
