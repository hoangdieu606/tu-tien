import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { Miniflare } from "miniflare";
import { chromium } from "playwright-core";
import { seed } from "../scripts/seed.mjs";
import { guide } from "../data/pham-nhan-tu-tien.mjs";
import { createHash, randomBytes } from "node:crypto";

const app = new Miniflare({
  workers: [
    {
      config: {
        name: "test",
        compatibilityDate: "2026-06-01",
        manifest: {
          mainModule: "index.js",
          modules: { "index.js": { type: "esm", contents: readFileSync("dist/index.js", "utf8") } },
        },
        env: { IMAGES: { type: "r2", name: "images" }, DB: { type: "d1", id: "test-db" } },
        assets: { directory: "public", hasUserWorker: true },
      },
    },
  ],
});
let db, base;
const api = "api/stories/" + guide.slug;
const page = guide.slug + "/chuong/";
const get = (path, opts) => fetch(base + path, opts);
const read = async (path) => {
  const r = await get(path);
  assert.equal(r.status, 200);
  return r.json();
};
before(async () => {
  base = (await app.ready).origin + "/tu-tien/";
  db = await app.getD1Database("DB");
  for (const file of readdirSync("migrations").sort()) {
    const migration = readFileSync("migrations/" + file, "utf8");
    await db.batch(
      migration
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => db.prepare(s)),
    );
  }
  await seed(db, guide);
  await seed(db, guide);
});
after(async () => app.dispose());
const post = (route, data, cookie = "", origin = new URL(base).origin) =>
  get("admin/" + route, {
    method: "POST",
    headers: {
      origin,
      cookie,
      "content-type": Buffer.isBuffer(data) ? "application/octet-stream" : "application/json",
    },
    body: Buffer.isBuffer(data) ? data : JSON.stringify(data),
  });
async function issue(role) {
  const subject = "local:" + role;
  const ticket = randomBytes(24).toString("hex");
  const hash = createHash("sha256").update(ticket).digest("hex");
  await db
    .prepare("INSERT OR IGNORE INTO editors(subject,email) VALUES (?,?)")
    .bind(subject, role + "@test.invalid")
    .run();
  const id = (await db.prepare("SELECT id FROM editors WHERE subject=?").bind(subject).first()).id;
  await db
    .prepare("INSERT INTO local_tickets(digest,editor_id,expires) VALUES(?,?,unixepoch()+600)")
    .bind(hash, id)
    .run();
  return { ticket, id };
}
async function login(role) {
  const { ticket, id } = await issue(role);
  const r = await post("login", { ticket });
  assert.equal(r.status, 200);
  assert.equal((await post("login", { ticket })).status, 401);
  return { cookie: r.headers.get("set-cookie").split(";")[0], id };
}
test("Nâng cấp, tìm truyện và chuyển URL cũ", async () => {
  assert.equal((await get("", { redirect: "manual" })).status, 200);
  assert.equal((await fetch(base.slice(0, -1), { redirect: "manual" })).status, 308);
  assert.equal((await fetch(base.slice(0, -1) + "-khac")).status, 404);
  assert.equal((await get(page + "45")).url, base + guide.slug);
  assert.equal((await get(api + "/chapters/45")).status, 404);
  for (const q of ["Nhân Tu", "pham nhan", "TU TIEN"]) {
    const results = await read("api/stories?q=" + encodeURIComponent(q));
    assert.equal(results.items.length, 1);
    assert.equal(results.items[0].count, 9);
  }
  assert.deepEqual((await read("api/stories?q=xyz")).items, []);
  assert.equal((await db.prepare("PRAGMA foreign_key_check").all()).results.length, 0);
});
test("Cả chín mốc và 31 tiểu cảnh giới hiển thị công khai", async () => {
  const g = await read(api);
  assert.equal(g.majorCount, 9);
  assert.equal(g.minorCount, 31);
  assert.deepEqual(
    g.realms.map((r) => r.chapter),
    [9, 215, 386, 636, 1253, 1523, 1757, 2186, 2446],
  );
  const html = await (await get(g.slug)).text();
  assert.ok(html.includes("https://iqviet.net/tu-tien/" + g.slug));
  for (const r of g.realms) {
    assert.ok(html.includes(r.name) && html.includes(r.summary) && html.includes(r.event));
    assert.ok(r.source.startsWith("https://"));
  }
  assert.ok(!html.includes("???"));
  assert.equal((await get(g.slug)).headers.get("cf-cache-status"), "HIT");
});
test("Người lạ, tài khoản chờ duyệt, CSRF và giả danh bị từ chối", async () => {
  assert.equal((await post("guide", guide)).status, 401);
  assert.equal((await post("login", { email: "admin", credential: "invalid" })).status, 401);
  const { cookie } = await login("guest");
  assert.equal((await post("approve", { id: 1, approved: true }, cookie)).status, 403);
  assert.equal((await post("guide", guide, cookie)).status, 403);
  assert.equal((await post("image", Buffer.from("test"), cookie)).status, 403);
  assert.equal((await post("guide", guide, cookie, "https://example.com")).status, 403);
});
test("Cấp quyền, tạo, sửa, xung đột phiên bản, làm mới cache và thu hồi quyền", async () => {
  const admin = await login("admin"),
    editor = await login("editor");
  const approve = (approved) => post("approve", { id: editor.id, approved }, admin.cookie);
  assert.equal((await approve(true)).status, 200);
  const g = { ...guide, revision: 0, slug: "truyen-thu", title: "Truyện thử" };
  assert.equal((await post("guide", g, editor.cookie)).status, 200);
  const data = await read("api/stories/" + g.slug);
  assert.ok((await (await get(g.slug)).text()).includes(g.title));
  data.title = "Thử nghiệm sửa";
  assert.equal((await post("guide", data, editor.cookie)).status, 200);
  assert.equal((await post("guide", data, admin.cookie)).status, 409);
  assert.ok((await (await get(g.slug)).text()).includes(data.title));
  await seed(db, g);
  assert.equal((await read("api/stories/" + g.slug)).title, data.title);
  assert.equal(
    (await post("guide", { ...data, cover: "javascript:alert(0)" }, editor.cookie)).status,
    400,
  );
  assert.equal((await post("guide", { ...data, realms: [] }, editor.cookie)).status, 400);
  assert.equal((await approve(false)).status, 200);
  assert.equal((await post("guide", data, editor.cookie)).status, 403);
  assert.equal((await post("logout", {}, admin.cookie)).status, 200);
  assert.equal((await approve(true)).status, 401);
});
test("R2 phục vụ đúng ảnh và từ chối định dạng không hợp lệ hoặc quá lớn", async () => {
  const { cookie } = await login("admin");
  const image = readFileSync("public/tu-tien/assets/han-lap.webp");
  const r = await post("image", image, cookie);
  assert.equal(r.status, 200);
  const { key } = await r.json();
  const media = await get("media/" + key);
  assert.equal(media.headers.get("content-type"), "image/webp");
  assert.deepEqual(Buffer.from(await media.arrayBuffer()), image);
  assert.equal((await post("image", Buffer.from("<svg></svg>"), cookie)).status, 415);
  assert.equal((await post("image", Buffer.alloc(2097153), cookie)).status, 413);
});
const executablePath = process.env.CHROMIUM_PATH || "/usr/bin/chromium";
test(
  "Trình duyệt",
  { skip: !existsSync(executablePath) && "Đặt CHROMIUM_PATH để thử giao diện" },
  async (t) => {
    const browser = await chromium.launch({ executablePath });
    try {
      for (const width of [360, 390, 1280])
        await t.test(width + "px", async () => {
          const p = await browser.newPage({ viewport: { width, height: 820 }, reducedMotion: "reduce" });
          const errors = [];
          p.on("pageerror", (e) => errors.push(e.message));
          p.on("response", (r) => {
            if (r.status() >= 400) errors.push(r.url());
          });
          p.setDefaultTimeout(4000);
          await p.goto(base);
          await p.click("#lookup");
          await p.fill("dialog input", "pham nhan");
          await p.click("dialog .primary");
          await p.click(".book");
          await p.waitForURL("**/" + guide.slug);
          assert.equal(await p.locator(".node").count(), 9);
          assert.equal(await p.locator(".detail:visible li").count(), 13);
          if (width < 500) {
            await p.click("#next");
            assert.match(await p.innerText(".detail:visible"), /Trúc Cơ/);
            await p.click("#prev");
          }
          await p.locator(".node").last().click();
          assert.match(await p.innerText(".detail:visible"), /2446/);
          await p.click("#list");
          assert.equal(await p.locator(".detail:visible").count(), 9);
          assert.equal(await p.locator(".detail:visible li").count(), 31);
          await p.click("#graph");
          assert.equal(await p.locator(".detail:visible").count(), 1);
          assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
          assert.deepEqual(errors, []);
          await p.close();
        });
      await t.test("Biên tập qua form với ảnh mới", async () => {
        const p = await browser.newPage({ viewport: { width: 390, height: 850 } });
        p.setDefaultTimeout(5000);
        const { ticket } = await issue("admin");
        await p.goto(base + "admin");
        await p.fill("input[name=ticket]", ticket);
        await p.click("#local button");
        await p.locator("#choose").selectOption("truyen-thu");
        await p.locator("input[name=title]").fill("Đã biên tập");
        await p.setInputFiles("#fields input[type=file]", "public/tu-tien/assets/han-lap.webp");
        await p.getByText("Đã tải ảnh.", { exact: false }).waitFor();
        await p.click("#save");
        await p.getByText("Đã lưu phiên bản", { exact: false }).waitFor();
        const data = await read("api/stories/truyen-thu");
        assert.equal(data.title, "Đã biên tập");
        assert.equal((await get("media/" + data.cover)).status, 200);
        await p.close();
      });
    } finally {
      await browser.close();
    }
  },
);
