import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { unstable_splitSqlQuery } from "wrangler";
import { Miniflare } from "miniflare";
import { chromium } from "playwright-core";
import { seed } from "../scripts/seed.mjs";
import { parseStory, slugify, storyPrompt } from "../public/tu-tien/assets/story-import.js";
import draft from "../docs/truyen-mau.json" with { type: "json" };
import { guide } from "../data/pham-nhan-tu-tien.mjs";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { Response as WorkerResponse } from "miniflare";
import { createHash, randomBytes } from "node:crypto";

const config = {
  name: "test",
  compatibilityDate: "2026-06-01",
  manifest: {
    mainModule: "index.js",
    modules: { "index.js": { type: "esm", contents: readFileSync("dist/index.js", "utf8") } },
  },
  env: { IMAGES: { type: "r2", name: "images" }, DB: { type: "d1", id: "test-db" } },
  assets: { directory: "public", hasUserWorker: true },
};
const app = new Miniflare({ workers: [{ config }] });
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
  await migrate(db);
  await seed(db, guide);
  await seed(db, guide);
});
async function migrate(db) {
  for (const file of readdirSync("migrations").sort()) {
    const migration = readFileSync("migrations/" + file, "utf8");
    await db.batch(
      unstable_splitSqlQuery(migration)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => db.prepare(s)),
    );
  }
}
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
async function issue(role, requested = 1) {
  const subject = "local:" + role;
  const ticket = randomBytes(24).toString("hex");
  const hash = createHash("sha256").update(ticket).digest("hex");
  await db
    .prepare("INSERT OR IGNORE INTO editors(subject,email,requested) VALUES (?,?,?)")
    .bind(subject, role + "@test.invalid", requested)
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
  for (const cookie of r.headers.getSetCookie()) assert.match(cookie, /Max-Age=2592000/i);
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
test("Trang chủ là thư viện, không phụ thuộc truyện mặc định", async () => {
  const home = await (await get("")).text();
  assert.ok(home.includes('href="/tu-tien/' + guide.slug + '"'));
  assert.ok(home.includes('href="https://iqviet.net/tu-tien/"'));
  assert.ok(home.includes("Danh sách truyện"));
  assert.doesNotMatch(home, /id="chart"|noindex/);
  assert.match(await (await get("?q=xyz")).text(), /Không tìm thấy truyện phù hợp/);
  assert.ok((await (await get("?q=pham+nhan")).text()).includes(guide.title));
});
test("Tên đường dẫn tiếng Việt và kiểm tra JSON từ AI", () => {
  assert.equal(slugify("  ĐẠO   Tu–Tiên...bộ   2! "), "dao-tu-tien-bo-2");
  assert.equal(slugify("Đặng".normalize("NFD")), "dang");
  assert.equal(slugify("a ".repeat(60)).length, 79);
  assert.match(storyPrompt(draft), /Đường Đến Vân Đài/);
  const source = structuredClone(draft);
  const asStory = () => parseStory(JSON.stringify(source));
  assert.equal(asStory().realms[0].stages[1].characters[0].faction, "");
  source.realms[0].levels = ["Một", "Một"];
  assert.throws(asStory, /Trùng tiểu cảnh/);
  source.realms[0].levels = [];
  source.realms[0].stages[0].characters = Array(5).fill({ name: "A" });
  assert.throws(asStory, /0 đến 4/);
  source.realms[0].stages = Array(7).fill(source.realms[0].stages[1]);
  assert.throws(asStory, /1 đến 6/);
  assert.throws(() => parseStory("{}"), /Tên truyện/);
  assert.throws(() => parseStory("sai JSON"), /JSON chưa hợp lệ/);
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
    assert.ok(html.includes(r.name) && html.includes(r.summary) && !html.includes(r.event));
    assert.ok(r.source.startsWith("https://"));
  }
  assert.match(
    html,
    /<summary>Hàn Lập Đột Phá Trúc Cơ<\/summary><div>Sống sót qua Huyết Sắc Cấm Địa/,
  );
  assert.ok(!html.includes("???"));
  assert.ok(html.includes('<h2 id="realmTitle">Cảnh giới trong Phàm Nhân Tu Tiên</h2>'));
  assert.doesNotMatch(html, /quickEdit|inline-edit|pencil/);
  assert.equal((html.match(/<article class="detail">/g) || []).length, 9);
  assert.doesNotMatch(html, /Nguồn đối chiếu|Chương [0-9]|id="list"|id="graph"|class="milestone"/);
  assert.equal((await get(g.slug)).headers.get("cf-cache-status"), "HIT");
});
test("Nâng cấp bổ sung cờ còn thiếu và giữ dữ liệu đã sửa", async () => {
  const old = structuredClone(guide);
  old.slug = "ban-cu";
  delete old.realms[3].stages;
  old.realms[3].summary = "Lời bình đã sửa";
  old.realms[0].stages[0].characters[0].monogram = "M";
  old.realms[0].stages[0].characters[0].role = "Vai trò cũ";
  old.realms[1].stages = [];
  await seed(db, old);
  const update = { ...guide, slug: old.slug };
  await seed(db, update);
  const upgraded = await read("api/stories/" + old.slug);
  assert.equal(upgraded.realms[3].summary, "Lời bình đã sửa");
  assert.equal(upgraded.realms[0].stages[0].characters[0].monogram, undefined);
  assert.equal(upgraded.realms[0].stages[0].characters[0].role, undefined);
  assert.deepEqual(upgraded.realms[1].stages, []);
  assert.deepEqual(upgraded.realms[3].stages, guide.realms[3].stages);
  await seed(db, update);
  assert.deepEqual(await read("api/stories/" + old.slug), upgraded);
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
  assert.equal(data.theme, "jade");
  assert.equal((await post("guide", { ...data, theme: "unknown" }, editor.cookie)).status, 400);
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
  const invalid = structuredClone(data);
  const stage = invalid.realms[0].stages[0];
  stage.characters[0].image = "https://example.com/file.webp";
  assert.equal((await post("guide", invalid, editor.cookie)).status, 400);
  delete stage.characters[0].image;
  stage.characters = Array(5).fill(stage.characters[0]);
  assert.equal((await post("guide", invalid, editor.cookie)).status, 400);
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
  const stored = await (await app.getR2Bucket("IMAGES")).head(key);
  assert.equal(stored.httpMetadata.cacheControl, "public, max-age=31536000, immutable");
  const media = await get("media/" + key);
  assert.equal(media.headers.get("content-type"), "image/webp");
  assert.deepEqual(Buffer.from(await media.arrayBuffer()), image);
  const cached = await get("media/" + key + "?version=1");
  assert.equal(cached.headers.get("cf-cache-status"), "HIT");
  assert.deepEqual(Buffer.from(await cached.arrayBuffer()), image);
  assert.equal((await post("image", Buffer.from("<svg></svg>"), cookie)).status, 415);
  // Stream the oversized file so the server tests the actual byte limit.
  // A fixed length allows early rejection while Node is still sending data.
  const tooLarge = await get("admin/image", {
    method: "POST",
    headers: { origin: new URL(base).origin, cookie, "content-type": "image/webp" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(Buffer.alloc(2097153));
        controller.close();
      },
    }),
    duplex: "half",
  });
  assert.equal(tooLarge.status, 413);
});
test("Ảnh nền chỉ admin được lưu, kiểm tra R2 và phiên bản", async () => {
  const user = await login("banner-editor"),
    owner = await login("admin");
  await db.prepare("UPDATE editors SET approved=1 WHERE id=?").bind(user.id).run();
  const empty = { mobile: null, desktop: null, revision: 0 };
  assert.equal((await post("backgrounds", empty)).status, 401);
  assert.equal((await post("backgrounds", empty, user.cookie)).status, 403);
  assert.equal((await get("admin/backgrounds", { headers: { cookie: user.cookie } })).status, 403);
  const mobile = { key: crypto.randomUUID() + ".webp", dark: 50, x: 50, y: 50 };
  const put = (data) => post("backgrounds", { ...empty, ...data }, owner.cookie);
  assert.equal((await put({ mobile })).status, 400);
  assert.equal((await put({ mobile: { ...mobile, key: "url(evil)" } })).status, 400);
  assert.equal((await put({ mobile: { ...mobile, x: 101 } })).status, 400);
  assert.equal((await put({})).status, 200);
  assert.equal((await put({})).status, 409);
});
const setHeart = (slug, cookie, liked, origin = new URL(base).origin) =>
  get("api/stories/" + slug + "/heart", {
    method: "POST",
    headers: { cookie, origin, "content-type": "application/json" },
    body: JSON.stringify({ liked }),
  });
test("Mỗi tài khoản một tim, tính cả khi gửi trùng và tách khỏi bản sửa truyện", async () => {
  const first = await login("alice"),
    again = await login("alice"),
    other = await login("bob");
  const before = await read(api);
  assert.equal(before.hearts, 0);
  assert.equal((await setHeart(guide.slug, "", true)).status, 401);
  assert.equal((await setHeart(guide.slug, first.cookie, true, "https://example.org")).status, 403);
  assert.equal((await setHeart(guide.slug, first.cookie, 2)).status, 400);
  assert.equal((await setHeart("no-story", first.cookie, true)).status, 404);
  for (const cookie of [first.cookie, again.cookie]) {
    const r = await setHeart(guide.slug, cookie, true);
    assert.deepEqual(await r.json(), { liked: true, hearts: 1 });
  }
  const mine = await get("api/me?stories=" + guide.slug, { headers: { cookie: first.cookie } });
  assert.match(mine.headers.get("cache-control"), /no-store/);
  assert.deepEqual((await mine.json()).liked, [guide.slug]);
  assert.deepEqual((await read("api/me?stories=" + guide.slug)).liked, []);
  assert.equal((await (await setHeart(guide.slug, other.cookie, true)).json()).hearts, 2);
  const liked = await read(api);
  assert.equal(liked.hearts, 2);
  assert.equal(liked.revision, before.revision);
  const list = await read("api/stories");
  assert.equal(list.items[0].slug, guide.slug);
  assert.equal(list.items[0].rank, 1);
  assert.match(await (await get(guide.slug)).text(), /<span>2<\/span>/);
  assert.equal((await (await setHeart(guide.slug, first.cookie, false)).json()).hearts, 1);
  assert.equal((await (await setHeart(guide.slug, again.cookie, false)).json()).hearts, 1);
  assert.equal((await (await setHeart(guide.slug, other.cookie, false)).json()).hearts, 0);
});
test("Xóa, khôi phục chỉ dành cho admin và kiểm tra đúng phiên bản", async () => {
  const slug = "ban-cu";
  const reader = await login("trash-editor"),
    admin = await login("admin");
  await post("approve", { id: reader.id, approved: true }, admin.cookie);
  await setHeart(slug, reader.cookie, true);
  const old = await read("api/stories/" + slug);
  const data = { slug, revision: old.revision, remove: true };
  await get(slug);
  assert.equal((await post("trash", data, reader.cookie)).status, 403);
  assert.equal((await get("admin/trash", { headers: { cookie: reader.cookie } })).status, 403);
  assert.equal((await post("trash", data, admin.cookie)).status, 200);
  assert.equal((await get(slug)).status, 404);
  assert.equal((await get("api/stories/" + slug)).status, 404);
  assert.equal((await setHeart(slug, reader.cookie, false)).status, 404);
  assert.ok(!(await read("api/stories")).items.some((s) => s.slug === slug));
  assert.equal((await post("guide", old, reader.cookie)).status, 409);
  assert.equal((await post("trash", { ...data, remove: false }, admin.cookie)).status, 409);
  const trash = await (await get("admin/trash", { headers: { cookie: admin.cookie } })).json();
  assert.equal(trash.items[0].slug, slug);
  assert.equal(
    (
      await post(
        "trash",
        { ...data, remove: false, revision: trash.items[0].revision },
        admin.cookie,
      )
    ).status,
    200,
  );
  assert.equal((await read("api/stories/" + slug)).hearts, 1);
  assert.equal((await post("trash", data, admin.cookie)).status, 409);
  await setHeart(slug, reader.cookie, false);
});

test("Đơn biên tập gắn với phiên, kiểm tra dữ liệu và chỉ admin đọc được", async () => {
  const admin = await login("admin"),
    user = await login("applicant");
  const data = {
    fullName: "  Trần Minh An ",
    age: 25,
    gender: "Không muốn chia sẻ",
    reason: "  Tôi muốn đối chiếu các mốc.  ",
  };
  const me = async (cookie) => (await get("admin/me", { headers: { cookie } })).json();
  assert.equal((await post("request", data)).status, 401);
  assert.equal((await post("request", data, user.cookie, "https://elsewhere.invalid")).status, 403);
  assert.equal((await post("request", data, admin.cookie)).status, 409);
  for (const bad of [
    { fullName: " " },
    { age: "25" },
    { age: 0 },
    { age: 121 },
    { age: 2.5 },
    { gender: "" },
    { gender: "x" },
    { reason: " " },
    { reason: "a".repeat(1001) },
  ])
    assert.equal((await post("request", { ...data, ...bad }, user.cookie)).status, 400);
  assert.equal((await me(user.cookie)).hasApplication, false);
  const results = await Promise.all(
    [1, 2].map(() => post("request", { ...data, id: admin.id, approved: true }, user.cookie)),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const pending = await me(user.cookie);
  assert.equal(pending.canEdit, false);
  assert.equal(pending.hasApplication, true);
  assert.deepEqual(pending.people, []);
  const row = (await me(admin.cookie)).people.find((r) => r.id === user.id);
  assert.equal(row.fullName, "Trần Minh An");
  assert.equal(row.reason, data.reason.trim());
  assert.equal(row.age, 25);
  assert.equal(row.gender, data.gender);
  assert.equal(row.approved, 0);
  for (const path of ["api/me", "admin/me", "admin", "api/stories", ""]) {
    const res = await get(path, { headers: { cookie: user.cookie } });
    assert.doesNotMatch(await res.text(), /Trần Minh An|Tôi muốn đối chiếu/);
  }
  assert.equal((await post("guide", guide, user.cookie)).status, 403);
});
const executablePath = process.env.CHROMIUM_PATH || "/usr/bin/chromium";
test(
  "Trình duyệt",
  { skip: !existsSync(executablePath) && "Đặt CHROMIUM_PATH để thử giao diện" },
  async (t) => {
    const browser = await chromium.launch({ executablePath });
    try {
      for (const width of [320, 360, 390, 768, 1280, 1440])
        await t.test(width + "px", async () => {
          const p = await browser.newPage({
            viewport: { width, height: 820 },
            reducedMotion: "reduce",
          });
          const errors = [];
          p.on("pageerror", (e) => errors.push(e.message));
          p.on("response", (r) => {
            if (r.status() >= 400) errors.push(r.url());
          });
          p.setDefaultTimeout(4000);
          await p.goto(base);
          const header = await p.locator("header").boundingBox();
          assert.equal(header.y, 0);
          assert.ok(header.height <= (await p.locator(".shelf").boundingBox()).y);
          assert.ok((await p.locator(".book").count()) >= 1);
          assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
          assert.equal(await p.locator("header nav span:visible").count(), 3);
          await p.click("#lookup");
          await p.fill("#searchBox input", "pham nhan");
          await p.click("#searchBox .primary");
          await p.click(".book");
          await p.waitForURL("**/" + guide.slug);
          const storyHeader = await p.locator("header").boundingBox();
          assert.equal(storyHeader.y, 0);
          assert.ok(storyHeader.height <= (await p.locator(".progression").boundingBox()).y);
          assert.equal(await p.locator(".node").count(), 9);
          await p.evaluate(() => document.fonts.ready);
          assert.equal(
            await p.evaluate(() =>
              performance.getEntriesByType("resource").some((r) => r.name.endsWith("van-hai.webp")),
            ),
            false,
          );
          assert.equal(await p.innerText(".node[aria-selected=true]"), "Nguyên Anh");
          assert.equal(await p.innerText("#realmTitle"), "Cảnh giới trong Phàm Nhân Tu Tiên");
          const descriptions = p.locator(".detail:visible p");
          assert.deepEqual(
            await descriptions.allTextContents(),
            guide.realms.map((r) => r.summary),
          );
          assert.equal(await p.locator(".detail").nth(3).locator("li").count(), 3);
          if (width === 360) {
            const item = p.locator(".detail").nth(1).locator("ul + details.hero-stage");
            assert.ok(await item.locator("div").isHidden());
            await item.locator("summary").click();
            assert.match(await item.locator("div").innerText(), /Huyết Sắc/);
            await item.locator("summary").click();
            await p.evaluate(() => window.scrollTo(0, 0));
          }
          const sky = p.locator(".sky:visible");
          assert.equal(await sky.locator(".stage").count(), 6);
          assert.equal(await sky.locator(".peak .stage-name").innerText(), "Nguyên Anh Hậu");
          assert.equal(await sky.locator(".peak-text").innerText(), "★ Đỉnh cao lúc này");
          assert.equal(await p.locator(".peak-text:visible").count(), 1);
          assert.equal(await p.locator("#ceilingText").count(), 0);
          assert.ok(!(await p.innerText(".era-header")).includes("Đỉnh cao"));
          assert.equal(await p.locator(".pencil").count(), 0);
          const hero = await sky.locator(".protagonist").boundingBox();
          assert.ok(hero.x >= 0 && hero.x + hero.width <= width);
          assert.equal(await p.locator("#next,#prev").count(), 0);
          assert.ok(
            await sky.evaluate((panel) =>
              [...panel.querySelectorAll(".flag,.portrait")].every((el) => {
                const box = el.getBoundingClientRect();
                return box.left >= 0 && box.right <= innerWidth;
              }),
            ),
          );
          const flag = await sky.locator(".peak .stage-name").boundingBox();
          const hint = await sky.locator(".peak-text").boundingBox();
          assert.ok(flag.y + flag.height <= hint.y && hint.x >= 0 && hint.x + hint.width <= width);
          const chartTop = (await p.locator("#scroll").boundingBox()).y;
          for (const avatar of await sky.locator(".peak .portrait").all()) {
            const box = await avatar.boundingBox();
            assert.ok(box.y >= chartTop && box.x >= 0 && box.x + box.width <= width);
          }
          assert.equal(await sky.locator(".protagonist .portrait").innerText(), "Lập");
          await sky.locator(".protagonist").click();
          assert.equal(await p.innerText("#modalTitle"), "Hàn Lập");
          assert.ok((await p.innerText("#modalDesc")).length > 10);
          await p.keyboard.press("Escape");
          await sky.locator(".peak .flag").click();
          assert.equal(await p.innerText("#modalTitle"), "Nguyên Anh Hậu");
          await p.click("#infoModal .primary");
          await p.locator(".node[aria-selected=true]").press("Home");
          assert.equal(await p.innerText(".node[aria-selected=true]"), "Luyện Khí");
          assert.equal(await p.locator(".detail").first().locator("li").count(), 13);
          if (width < 500) {
            await p.click("#tab-1");
            assert.equal(await p.innerText(".node[aria-selected=true]"), "Trúc Cơ");
            await p.click("#tab-0");
          }
          await p.locator(".node").last().click();
          assert.equal(await p.innerText(".node[aria-selected=true]"), "Độ Kiếp");
          assert.equal(await p.locator(".detail:visible li").count(), 31);
          assert.deepEqual(
            await descriptions.allTextContents(),
            guide.realms.map((r) => r.summary),
          );
          assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
          assert.deepEqual(errors, []);
          await p.close();
        });
      await t.test(
        "Đọc thư viện và một truyện không cần API tài khoản khi chưa đăng nhập",
        async () => {
          const p = await browser.newPage({ viewport: { width: 390, height: 820 } });
          const requests = [];
          p.on("request", (r) => {
            if (r.url().startsWith(base) && !r.url().startsWith(base + "assets/"))
              requests.push(r.url().slice(base.length));
          });
          await p.goto(base);
          await p.locator(".book[href$='pham-nhan-tu-tien']").click();
          await p.locator("#tab-4").click();
          await p.locator(".sky:visible .char-node").first().click();
          await p.locator("#infoModal").waitFor();
          assert.deepEqual(requests, ["", guide.slug]);
          await p.goto(base + "admin");
          await p.locator("#local input").waitFor();
          assert.deepEqual(requests, ["", guide.slug, "admin"]);
          await p.close();
        },
      );
      await t.test("Ảnh nền riêng từng thiết bị, xem trước, xuất bản và khôi phục", async () => {
        const p = await browser.newPage({ viewport: { width: 360, height: 780 } });
        p.setDefaultTimeout(5000);
        p.on("pageerror", (e) => console.error(e.message));
        await p.goto(base + "admin");
        await p.fill("#local input", (await issue("admin")).ticket);
        await p.click("#local button");
        assert.equal(await p.locator("#profile #email").count(), 0);
        await p.getByRole("button", { name: "Cài đặt giao diện" }).click();
        for (const device of ["mobile", "desktop"]) {
          const box = p.locator(".bannerEditor." + device);
          await box.locator("input[type=file]").setInputFiles("public/tu-tien/assets/van-hai.webp");
          await box.locator(".adjustments:visible").waitFor();
          await box.locator("[name=dark]").fill(device === "mobile" ? "55" : "38");
        }
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 360);
        assert.doesNotMatch(await (await get("")).text(), /--mobile-image/);
        await p.click("#saveBanners");
        await p.getByText("Đã cập nhật ảnh nền trang chủ.").waitFor();
        const config = await p.evaluate(() =>
          fetch("/tu-tien/admin/backgrounds").then((r) => r.json()),
        );
        assert.equal(config.mobile.dark, 55);
        assert.equal(config.desktop.dark, 38);
        assert.notEqual(config.desktop.key, config.mobile.key);
        for (const [width, device] of [
          [360, "mobile"],
          [1280, "desktop"],
        ]) {
          const home = await browser.newPage({ viewport: { width, height: 780 } });
          const images = [];
          home.on("request", (r) => {
            if (r.url().includes("/media/")) images.push(r.url());
          });
          await home.goto(base);
          assert.ok(
            (
              await home.locator(".shelfHero").evaluate((b) => getComputedStyle(b).backgroundImage)
            ).includes(config[device].key),
          );
          assert.deepEqual(
            images.filter((url) =>
              [config.mobile.key, config.desktop.key].some((k) => url.endsWith(k)),
            ),
            [base + "media/" + config[device].key],
          );
          await home.close();
        }
        await p.click("#resetBanners");
        await p.click("#saveBanners");
        await p.getByText("Đã cập nhật ảnh nền trang chủ.").waitFor();
        assert.doesNotMatch(await (await get("")).text(), /--mobile-image/);
        await p.close();
      });
      await t.test("Các chân dung cùng cờ nằm gọn cạnh nhau trên màn hình trung bình", async () => {
        const p = await browser.newPage({ reducedMotion: "reduce" });
        await p.goto(base + guide.slug);
        await p.click("#tab-0");
        for (const width of [655, 768, 1024, 1300, 1395]) {
          await p.setViewportSize({ width, height: 800 });
          const faces = await p
            .locator(".sky:visible .cast:has(.protagonist) .portrait")
            .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON()));
          assert.equal(faces.length, 2);
          const [left, right] = faces.sort((a, b) => a.x - b.x);
          assert.ok(
            left.right <= right.left && right.left - left.right <= 32,
            JSON.stringify({ width, faces }),
          );
          assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
        }
        await p.close();
      });
      await t.test("Điện thoại nhỏ thấy đủ cờ, tim trắng và không tràn khi đổi tab", async () => {
        const p = await browser.newPage({ reducedMotion: "reduce" });
        for (const [width, height] of [
          [320, 568],
          [375, 667],
          [390, 844],
        ]) {
          await p.setViewportSize({ width, height });
          await p.goto(base);
          const white = () =>
            p
              .locator(".heart")
              .first()
              .evaluate((b) => {
                const style = getComputedStyle(b);
                return [
                  style.borderWidth,
                  style.backgroundColor,
                  getComputedStyle(b.querySelector("svg")).fill,
                ];
              });
          assert.deepEqual(await white(), ["0px", "rgba(0, 0, 0, 0)", "rgb(255, 255, 255)"]);
          await p.goto(base + guide.slug);
          await p.evaluate(() => document.fonts.ready);
          assert.equal((await white())[2], "rgb(255, 255, 255)");
          for (let i = 0; i < 9; i++) {
            await p.evaluate((index) => document.getElementById("tab-" + index).click(), i);
            const out = await p.evaluate(() =>
              [
                ...document.querySelectorAll(
                  ".sky:not([hidden]) :is(.stage-name,.portrait,.peak-text,.silk-banner)",
                ),
              ]
                .filter((el) => {
                  const rect = el.getBoundingClientRect();
                  return (
                    rect.x < 0 ||
                    rect.right > innerWidth + 0.5 ||
                    rect.bottom > innerHeight ||
                    rect.top < 0
                  );
                })
                .map((e) => e.textContent),
            );
            assert.deepEqual(out, [], width + "px tab " + i + " · " + out);
          }
        }
        await p.close();
      });
      await t.test(
        "Bình luận trực tiếp, ảnh tài khoản, đột phá, đề xuất và hàng chờ admin",
        async () => {
          const p = await browser.newPage({
            viewport: { width: 360, height: 780 },
            reducedMotion: "reduce",
          });
          const a = await browser.newPage({ viewport: { width: 320, height: 700 } });
          const errors = [];
          for (const page of [a, p]) {
            page.setDefaultTimeout(5000);
            page.on("pageerror", (e) => errors.push(e.message));
          }
          const slug = "thu-cong-dong";
          await seed(db, { ...guide, slug });
          const reader = await issue("mobile-user", 0);
          await db
            .prepare("UPDATE editors SET display_name=?, avatar=? WHERE id=?")
            .bind("Nguyễn Bảo An", "https://lh3.googleusercontent.com/mock", reader.id)
            .run();
          await p.route("https://lh3.googleusercontent.com/**", (r) =>
            r.fulfill({ path: "public/tu-tien/assets/han-lap.webp" }),
          );
          await p.goto(base + slug);
          assert.ok(await p.isVisible("#realmDetails"));
          assert.ok(await p.isHidden("#discussion"));
          assert.equal(
            await p.locator("#spoiler,#storyPoints,header a[href='/tu-tien/admin']").count(),
            0,
          );
          await p.click("#toggleComments");
          assert.ok(await p.isVisible("#commentText"));
          assert.ok(await p.isHidden("#realmDetails"));
          assert.equal(await p.locator("dialog[open]").count(), 0);
          await p.click("#postComment");
          await p.fill("#readerLocal input", reader.ticket);
          await p.click("#readerLocal button");
          await p.locator('#account[aria-label="Tài khoản"] img').waitFor();
          await p.fill("#commentText", "<b>Điều bí mật</b>");
          await p.click("#postComment");
          await p.locator(".comment-text").waitFor();
          assert.equal(await p.innerText(".byline strong"), "Nguyễn Bảo An");
          await p.locator(".byline img").waitFor();
          assert.equal(await p.innerText(".comment-text"), "<b>Điều bí mật</b>");
          assert.equal(await p.locator(".comment-text b").count(), 0);
          assert.ok(await p.isHidden("#commentCount"));
          await p.click("#account");
          assert.equal(await p.innerText("#accountName"), "Nguyễn Bảo An");
          await p.locator("#accountPoints:not(:empty)").waitFor();
          let release;
          const hold = new Promise((resolve) => (release = resolve));
          await p.route(
            "**/api/community/profile",
            async (route) => {
              await hold;
              await route.continue();
            },
            { times: 1 },
          );
          await p.click("#myPoints");
          assert.ok(await p.isVisible("#accountDialog"));
          assert.ok(await p.isHidden("#cultivation"));
          release();
          await p.locator(".breakthrough").waitFor();
          assert.equal(
            await p.locator(".breakthrough").evaluate((b) => b.getAnimations().length),
            0,
          );
          assert.match(await p.innerText("#pointsBody"), /15 \/ 50 điểm Tu vi/);
          await p.getByText("0%", { exact: true }).waitFor();
          await p.click("#pointsBack");
          await p.getByText("15 điểm", { exact: true }).waitFor();
          await p.keyboard.press("Escape");
          await p.getByRole("button", { name: "Trả lời", exact: true }).click();
          await p.fill("#commentText", "Thảo luận thêm");
          await p.click("#postComment");
          await p.locator("#commentCount").waitFor();
          assert.equal(await p.innerText("#commentCount"), "2");
          await p.click(".replies button");
          await p.getByText("Thảo luận thêm").waitFor();
          await p.click("#toggleDetails");
          assert.ok(await p.isVisible("#realmDetails"));
          assert.ok(await p.isHidden("#discussion"));
          await p.click("#account");
          await p.click("#suggest");
          await p.waitForFunction(
            (s) => document.getElementById("proposalStory").value === s,
            slug,
          );
          await p.fill("#messageText", "Mô tả thử mới");
          await p.click("#submitMessage");
          await p.locator("#compose").waitFor({ state: "hidden" });
          await a.goto(base + "admin");
          await a.fill("#local input", (await issue("admin")).ticket);
          await a.click("#local button");
          await a.locator("#view").waitFor();
          await a.selectOption("#choose", slug);
          await a.waitForFunction((s) => document.getElementById("view").href.endsWith(s), slug);
          await a.click("#moderation summary");
          await a.locator("#queue blockquote").waitFor();
          a.on("dialog", (d) => d.accept());
          assert.equal(await a.innerText("#queue blockquote"), "Mô tả thử mới");
          await a.getByText("Duyệt góp ý", { exact: true }).click();
          await a.getByText("Không có mục chờ duyệt.").waitFor();
          await a.click("#tuning summary");
          await a.locator(".thresholds input").first().waitFor();
          assert.equal(await a.locator(".thresholds input").count(), 10);
          assert.equal(await a.evaluate(() => document.documentElement.scrollWidth), 320);
          await p.reload();
          assert.equal(await p.locator(".detail p").nth(3).innerText(), guide.realms[3].summary);
          assert.equal(await p.innerText("#commentCount"), "2");
          await p.locator("#account img").waitFor();
          await p.click("#account");
          await p.click("#myPoints");
          await p.getByText("70 / 120 điểm Tu vi").waitFor();
          await p.goto(base);
          await p.locator("#account img").waitFor();
          await p.click("#account");
          await p.click("#suggest");
          await p.selectOption("#proposalStory", guide.slug);
          assert.equal(await p.inputValue("#proposalStory"), guide.slug);
          assert.deepEqual(errors, []);
          await p.close();
          await a.close();
        },
      );
      await t.test("Người đọc gửi đơn và admin xem hồ sơ, duyệt trên điện thoại", async () => {
        const reader = await browser.newPage({ viewport: { width: 360, height: 820 } });
        const owner = await browser.newPage({ viewport: { width: 320, height: 820 } });
        for (const p of [reader, owner]) p.setDefaultTimeout(5000);
        const user = await issue("newreader", 0);
        const admin = await issue("admin", 0);
        for (const [p, ticket] of [
          [reader, user.ticket],
          [owner, admin.ticket],
        ]) {
          await p.goto(base + "admin");
          await p.fill("input[name=ticket]", ticket);
          await p.click("#local button");
          await p.locator("#profile").waitFor();
        }
        await reader.locator("#application").waitFor();
        assert.equal(await reader.isVisible("#workspace"), false);
        await owner.click("#accounts summary");
        assert.doesNotMatch(await owner.innerText("#people"), /newreader/);
        await reader.fill("#application [name=fullName]", "Nguyễn An");
        await reader.fill("#application [name=age]", "22");
        await reader.selectOption("#application [name=gender]", "Nữ");
        await reader.fill(
          "#application [name=reason]",
          "Tôi muốn sửa các mốc cho đúng với nguyên tác. <b>Thử</b>",
        );
        assert.equal(await reader.evaluate(() => document.documentElement.scrollWidth), 360);
        await reader.click("#requestAccess");
        await reader.getByText("Đã gửi đơn", { exact: false }).waitFor();
        await reader.reload();
        await reader.getByText("Đã gửi đơn", { exact: false }).waitFor();
        assert.equal(await reader.isVisible("#application"), false);
        await owner.reload();
        await owner.locator("#accounts").waitFor();
        if (!(await owner.locator("#accounts").evaluate((el) => el.open)))
          await owner.click("#accounts summary");
        const row = owner.locator("#people > div").filter({ hasText: "newreader@test.invalid" });
        assert.match(await row.innerText(), /Nguyễn An.*22 tuổi · Nữ.*<b>Thử<\/b>/s);
        assert.equal(await row.locator("b").count(), 0);
        assert.equal(await owner.evaluate(() => document.documentElement.scrollWidth), 320);
        await row.getByText("Phê duyệt").click();
        await row.getByText("Thu hồi").waitFor();
        await reader.reload();
        await reader.locator("#workspace").waitFor();
        assert.equal(await reader.isVisible("#toggleAppearance"), false);
        assert.ok(await reader.isVisible("#logout svg"));
        assert.equal(await reader.isVisible("#accounts"), false);
        assert.equal(await reader.isVisible("#application"), false);
        await reader.close();
        await owner.close();
      });
      await t.test("Đom đóm bay lên, dừng khi giảm chuyển động hoặc cuộn qua biểu đồ", async () => {
        const p = await browser.newPage({
          viewport: { width: 390, height: 844 },
          reducedMotion: "no-preference",
        });
        p.setDefaultTimeout(4000);
        await p.goto(base + guide.slug);
        const dots = p.locator("#fireflies i");
        assert.equal(await dots.count(), 20);
        const dot = dots.nth(12);
        const before = await dot.boundingBox();
        await p.waitForFunction(
          (y) =>
            document.querySelector("#fireflies i:nth-child(13)").getBoundingClientRect().y < y - 2,
          before.y,
        );
        await p.emulateMedia({ reducedMotion: "reduce" });
        const paused = () =>
          document
            .querySelector("#fireflies i")
            .getAnimations()
            .every((a) => a.playState === "paused");
        await p.waitForFunction(paused);
        await p.emulateMedia({ reducedMotion: "no-preference" });
        await p.waitForFunction(() =>
          document
            .querySelector("#fireflies i")
            .getAnimations()
            .every((a) => a.playState === "running"),
        );
        await p.locator(".content").evaluate((el) => el.scrollIntoView());
        await p.waitForFunction(paused);
        await p.close();
      });
      await t.test("Trang truyện chỉ để xem, mọi chỉnh sửa thực hiện tại Biên tập", async () => {
        const p = await browser.newPage({
          viewport: { width: 390, height: 844 },
          reducedMotion: "reduce",
        });
        p.setDefaultTimeout(5000);
        const { ticket } = await issue("editor");
        await p.goto(base + "admin");
        await p.fill("input[name=ticket]", ticket);
        await p.click("#local button");
        await p.getByText("Tài khoản chưa được phê duyệt.").waitFor();
        await p.goto(base + "truyen-thu");
        assert.equal(await p.locator(".pencil").count(), 0);
        const user = await issue("editor");
        const admin = await login("admin");
        const approve = (approved) => post("approve", { id: user.id, approved }, admin.cookie);
        assert.equal((await approve(true)).status, 200);
        await p.reload();
        const man = p.locator('.sky:visible .char-node[aria-label="Man Hồ Tử"]');
        assert.equal(await p.locator(".pencil, #quickEdit").count(), 0);
        assert.equal(await p.innerText("#realmTitle"), "Cảnh giới trong Thử nghiệm sửa");
        assert.equal(
          await p.evaluate(() =>
            performance.getEntriesByType("resource").some((r) => r.name.includes("/admin/")),
          ),
          false,
        );
        assert.equal(await man.locator(".portrait").innerText(), "Tử");
        await man.click();
        assert.equal(await p.innerText("#modalTitle"), "Man Hồ Tử");
        assert.equal(await p.locator("#modalRole").count(), 0);
        assert.doesNotMatch(await p.innerText("#infoModal"), /Vai trò|công pháp/i);
        await p.keyboard.press("Escape");
        await p.click(".sky:visible .peak .flag");
        assert.equal(await p.innerText("#modalTitle"), "Nguyên Anh Hậu");
        await p.keyboard.press("Escape");
        await p.click("#account");
        await p.click('#accountMenu a[href="/tu-tien/admin"]');
        await p.locator("#choose").waitFor();
        await p.click("#account");
        await p.locator("#accountMenu").waitFor();
        await p.keyboard.press("Escape");
        await p.selectOption("#choose", "truyen-thu");
        await p.waitForFunction(
          () => document.querySelector("input[name=slug]")?.value === "truyen-thu",
        );
        assert.equal(await p.locator("#fields [name=slug]").evaluate((el) => el.readOnly), true);
        await p.selectOption("#fields [name=theme]", "gold");
        await p.click('[aria-controls="realms"]');
        await p.selectOption('[aria-label="Chọn đại cảnh giới"]', "3");
        await p.selectOption('[aria-label="Chọn cờ"]', "5");
        await p.fill("#realms [name=summary]", "Mô tả thử");
        await p.fill("#realms [name=levels]", "Sơ, Trung, Hậu");
        await p.fill(".flags input[name=name]", "Cờ thử");
        await p.click("#save");
        await p.getByText("Đã lưu phiên bản", { exact: false }).waitFor();
        const reader = await browser.newPage({ reducedMotion: "reduce" });
        await reader.goto(base + "truyen-thu");
        assert.equal(await reader.locator("body").getAttribute("class"), "gold");
        assert.equal((await read("api/stories/truyen-thu")).theme, "gold");
        assert.equal((await read(api)).theme, "jade");
        const realm = reader.locator(".detail").nth(3);
        assert.equal(await realm.locator("p").innerText(), "Mô tả thử");
        assert.equal(await realm.locator("li").count(), 3);
        assert.equal(await reader.innerText(".sky:visible .peak .stage-name"), "Cờ thử");
        await reader.close();
        await p.fill("#realms [name=summary]", "Sửa sau khi bị thu quyền");
        assert.equal((await approve(false)).status, 200);
        await p.click("#save");
        await p.locator("#status:not(:empty)").waitFor();
        assert.equal((await read("api/stories/truyen-thu")).realms[3].summary, "Mô tả thử");
        await p.close();
      });
      await t.test(
        "Thêm chỉ với tên và cảnh giới, đổi tên đồng bộ, hồ sơ không có mục trống",
        async () => {
          const p = await browser.newPage({
            viewport: { width: 360, height: 800 },
            reducedMotion: "reduce",
          });
          p.setDefaultTimeout(5000);
          const { ticket } = await issue("admin");
          await p.goto(base + "admin");
          await p.fill("input[name=ticket]", ticket);
          await p.click("#local button");
          await p.selectOption("#choose", "truyen-thu");
          await p.waitForFunction(
            () => document.querySelector("input[name=slug]")?.value === "truyen-thu",
          );
          await p.click('[aria-controls="portraits"]');
          await p.click("#newPerson");
          assert.equal(await p.locator("#personForm :required").count(), 2);
          assert.equal(await p.locator("#personForm").evaluate((f) => f.checkValidity()), false);
          await p.fill("#personForm [name=name]", "  An   Nhiên  ");
          assert.equal(await p.locator("#personForm").evaluate((f) => f.checkValidity()), false);
          await p.selectOption("#personForm [name=place]", { label: "Nguyên Anh Sơ" });
          await p.click("#personForm .primary");
          assert.equal(await p.inputValue("#who"), "An Nhiên");
          assert.equal(await p.innerText(".portraitPreview"), "Nhiên");
          await p.click("#newPerson");
          await p.fill("#personForm [name=name]", "An Nhiên");
          await p.selectOption("#personForm [name=place]", { label: "Nguyên Anh Sơ" });
          await p.click("#personForm .primary");
          assert.match(await p.innerText("#addError"), /đã có/);
          await p.click("#cancelPerson");
          await p.selectOption("#who", "Man Hồ Tử");
          await p.fill("#personFields [name=name]", "Tên thử");
          await p.click("#save");
          await p.locator("#status").getByText("Đã lưu phiên bản", { exact: false }).waitFor();
          const data = await read("api/stories/truyen-thu");
          const people = data.realms.flatMap((r) => r.stages.flatMap((s) => s.characters));
          assert.equal(people.filter((c) => c.name === "Tên thử").length, 2);
          assert.deepEqual(
            people.find((c) => c.name === "An Nhiên"),
            { name: "An Nhiên" },
          );
          assert.ok(people.every((c) => !("monogram" in c) && !("role" in c)));
          assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 360);
          await p.goto(base + "truyen-thu");
          const added = p.locator('.sky:visible .char-node[aria-label="An Nhiên"]');
          assert.equal(await added.locator(".portrait").innerText(), "Nhiên");
          await added.click();
          assert.equal(await p.isVisible("#modalFacts"), false);
          assert.equal(await p.isVisible("#modalDesc"), false);
          await p.close();
        },
      );
      await t.test(
        "Truyện mới chưa chỉnh không cảnh báo, admin có thể xóa và khôi phục",
        async () => {
          const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
          p.setDefaultTimeout(5000);
          const { ticket } = await issue("admin");
          await p.goto(base + "admin");
          await p.fill("input[name=ticket]", ticket);
          await p.click("#local button");
          await p.locator("#deleteStory").waitFor();
          const alerts = [];
          p.on("dialog", async (d) => {
            alerts.push(d.message());
            if (d.message().includes("thùng rác") || d.message().includes("Khôi phục"))
              await d.accept();
            else await d.dismiss();
          });
          await p.selectOption("#choose", "");
          assert.equal(await p.isVisible("#deleteStory"), false);
          assert.equal(await p.isDisabled("#save"), true);
          await p.selectOption("#choose", "ban-cu");
          await p.locator("#deleteStory").waitFor();
          assert.deepEqual(alerts, []);
          assert.doesNotMatch(await p.innerText("#fields"), /Quy ước thống kê/);
          await Promise.all([p.waitForEvent("load"), p.click("#deleteStory")]);
          await p.locator("#view").waitFor();
          assert.equal((await get("ban-cu")).status, 404);
          await p.click("#trash summary");
          await Promise.all([p.waitForEvent("load"), p.click("#deletedBooks button")]);
          await p.locator("#view").waitFor();
          assert.equal((await get("ban-cu")).status, 200);
          await p.selectOption("#choose", "");
          await p.fill("#fields input[name=title]", "Bản thử");
          await p.selectOption("#choose", guide.slug);
          assert.equal(alerts.at(-1), "Bỏ thay đổi chưa lưu?");
          assert.equal(await p.inputValue("#choose"), "");
          await p.close();
        },
      );
      await t.test("Thả tim từ thư viện, bỏ tim ở biểu đồ và đăng xuất", async () => {
        const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
        p.setDefaultTimeout(5000);
        let requests = 0;
        p.on("request", (req) => {
          if (req.url().startsWith(base + "api/me")) requests++;
        });
        await p.goto(base);
        const vote = p.locator('.heart[data-slug="truyen-thu"]');
        await vote.click();
        await p.locator("#accountDialog[open]").waitFor();
        assert.equal(await p.innerText("#accountTitle"), "Đăng nhập để thả tim");
        assert.equal(requests, 0);
        const { ticket } = await issue("reader");
        await p.fill("#readerLocal input", ticket);
        await p.click("#readerLocal button");
        await p.locator('.rankRow[data-rank="1"] .heart[aria-pressed=true]').waitFor();
        assert.equal(await vote.innerText(), "1");
        const hints = await p.evaluate(() => document.cookie);
        assert.match(hints, /tt_signed_in=1/);
        assert.doesNotMatch(hints, /tt_account/);
        await p.reload();
        await p.locator('.rankRow[data-rank="1"] .heart[aria-pressed=true]').waitFor();
        await p.locator(".book").first().click();
        await p.waitForURL(base + "truyen-thu");
        await p.locator(".heading .heart[aria-pressed=true]").waitFor();
        assert.doesNotMatch(await p.innerText(".heading"), /Tiến độ đại cảnh giới/);
        assert.equal(requests, 1);
        const saved = await p.evaluate(() => sessionStorage.getItem("tu-tien:hearts"));
        assert.doesNotMatch(saved, /@|tt_account|ticket/);
        assert.ok(JSON.parse(saved).liked.includes("truyen-thu"));
        await vote.click();
        await p.locator(".heart[aria-pressed=false]:enabled").waitFor();
        assert.equal(await vote.innerText(), "0");
        assert.equal(requests, 1);
        await p.evaluate(() => {
          const view = JSON.parse(sessionStorage.getItem("tu-tien:hearts"));
          view.until = 0;
          view.liked = ["truyen-thu"];
          sessionStorage.setItem("tu-tien:hearts", JSON.stringify(view));
        });
        await p.reload();
        await p.locator(".heart[aria-pressed=false]:enabled").waitFor();
        assert.equal(requests, 2);
        await p.click("#account");
        await p.click("#readerLogout");
        await p.locator('#account[aria-label="Đăng nhập"]').waitFor();
        assert.doesNotMatch(await p.evaluate(() => document.cookie), /tt_signed_in/);
        assert.equal(await p.evaluate(() => sessionStorage.getItem("tu-tien:hearts")), null);
        assert.equal(requests, 2);
        // A different session must ignore the previous reader's unexpired heart states.
        const other = await issue("other-reader", 0);
        const second = await p.request.post(base + "admin/login", {
          headers: { origin: new URL(base).origin },
          data: { ticket: other.ticket },
        });
        assert.equal(second.status(), 200);
        await p.evaluate((old) => sessionStorage.setItem("tu-tien:hearts", old), saved);
        await p.reload();
        await p.locator(".heart[aria-pressed=false]:enabled").waitFor();
        assert.equal(requests, 3);
        await p.click("#account");
        assert.equal(await p.innerText("#accountInfo"), "other-reader@test.invalid");
        await p.close();
      });
      await t.test("Tạo truyện từ prompt, duyệt bản nháp và cập nhật thư viện", async () => {
        const p = await browser.newPage({ viewport: { width: 360, height: 800 } });
        p.setDefaultTimeout(5000);
        const { ticket } = await issue("admin");
        await p.goto(base + "admin");
        await p.fill("input[name=ticket]", ticket);
        await p.click("#local button");
        await p.locator("#view").waitFor();
        assert.equal(await p.isVisible("#importStory"), false);
        await p.selectOption("#choose", "");
        await p.locator("#importStory").waitFor();
        const title = p.locator("#fields [name=title]");
        const slug = p.locator("#fields [name=slug]");
        await title.fill(guide.title);
        assert.equal(await slug.inputValue(), guide.slug);
        assert.equal(await slug.evaluate((el) => el.validity.valid), false);
        await slug.fill("duong-dan-rieng");
        await title.fill("Truyện mới");
        assert.equal(await slug.inputValue(), "duong-dan-rieng");
        await slug.fill("");
        await title.fill(draft.title);
        assert.equal(await slug.inputValue(), "duong-den-van-dai");
        await p.click("#importStory");
        assert.ok((await p.inputValue("#promptText")).includes(draft.title));
        await p.fill("#aiData", "{}");
        assert.equal(await p.isDisabled("#applyImport"), true);
        const json = JSON.stringify({
          ...draft,
          revision: 1,
          slug: guide.slug,
          cover: "https://example.com/",
        });
        await p.fill("#aiData", "```json\n" + json + "\n```");
        assert.match(await p.innerText("#aiPreview"), /2 đại cảnh giới.*2 nhân vật/);
        await p.click("#applyImport");
        assert.equal(await p.inputValue("#fields [name=hero]"), draft.hero);
        assert.equal(await slug.inputValue(), "duong-den-van-dai");
        assert.equal((await get("duong-den-van-dai")).status, 404);
        await p.click('[aria-controls="portraits"]');
        assert.equal(await p.inputValue("#who"), draft.hero);
        await p.click("#save");
        await p.getByText("Đã lưu phiên bản 1", { exact: false }).waitFor();
        assert.equal(await p.isVisible("#importStory"), false);
        await p.click('[aria-controls="fields"]');
        assert.equal(await slug.evaluate((el) => el.readOnly), false);
        await slug.fill("van-dai");
        await title.fill(draft.title + " mới");
        assert.equal(await slug.inputValue(), "van-dai");
        await p.click("#save");
        await p.getByText("Đã lưu phiên bản 2", { exact: false }).waitFor();
        assert.equal(await p.inputValue("#choose"), "van-dai");
        assert.equal(await p.getAttribute("#view", "href"), "/tu-tien/van-dai");
        await slug.fill("duong-den-van-dai");
        await title.fill(draft.title);
        await p.click("#save");
        await p.getByText("Đã lưu phiên bản 3", { exact: false }).waitFor();
        await p.goto(base);
        await p.locator('.book[href$="duong-den-van-dai"]').click();
        assert.equal(await p.innerText("#realmTitle"), "Cảnh giới trong " + draft.title);
        assert.equal(await p.locator(".detail").count(), 2);
        assert.equal(await p.locator(".sky:visible .char-node").count(), 2);
        assert.equal((await read(api)).title, guide.title);
        const created = await read("api/stories/duong-den-van-dai");
        assert.equal(created.cover, "van-hai.webp");
        assert.equal(created.revision, 3);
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
        await p.waitForFunction(
          () => document.querySelector("input[name=slug]")?.value === "truyen-thu",
        );
        assert.equal(await p.locator("[name=monogram],[name=role]").count(), 0);
        await p.locator("input[name=title]").fill("Đã biên tập");
        const sizes = await p.evaluate(async () => {
          const { optimizeImage } = await import("/tu-tien/assets/editor-api.js");
          const canvas = document.createElement("canvas");
          async function size(kind, width) {
            canvas.width = width;
            canvas.height = width / 2;
            const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
            const file = await optimizeImage(blob, kind);
            const bitmap = await createImageBitmap(file);
            const result = [file.type, bitmap.width, bitmap.height];
            bitmap.close();
            return result;
          }
          return [
            await size("cover", 1800),
            await size("avatar", 1800),
            await size("realm", 1800),
            await size("avatar", 100),
          ];
        });
        assert.deepEqual(sizes, [
          ["image/webp", 960, 480],
          ["image/webp", 320, 160],
          ["image/webp", 256, 128],
          ["image/webp", 100, 50],
        ]);
        await p.setInputFiles("#fields input[type=file]", "public/tu-tien/assets/han-lap.webp");
        await p.getByText("Đã tải ảnh.", { exact: false }).waitFor();
        await p.click('[aria-controls="portraits"]');
        assert.equal(await p.inputValue("#who"), "Hàn Lập");
        await p.selectOption("#appearance", { label: "Nguyên Anh · Nguyên Anh Sơ" });
        assert.equal(
          await p.locator("#appearance option:checked").innerText(),
          "Nguyên Anh · Nguyên Anh Sơ",
        );
        assert.equal(await p.innerText(".portraitPreview"), "Lập");
        await p.setInputFiles("#portraits input[type=file]", "public/tu-tien/assets/han-lap.webp");
        await p.locator(".portraitPreview img").waitFor();
        await p.click("#save");
        await p.getByText("Đã lưu phiên bản", { exact: false }).waitFor();
        const data = await read("api/stories/truyen-thu");
        assert.equal(data.title, "Đã biên tập");
        assert.equal((await get("media/" + data.cover)).status, 200);
        const people = data.realms.flatMap((r) => r.stages.flatMap((s) => s.characters));
        const images = people.filter((c) => c.name === data.hero).map((c) => c.image);
        assert.equal(images.length, 9);
        assert.equal(new Set(images).size, 1);
        assert.ok(people.every((c) => c.name === data.hero || !c.image));
        const path = base + "media/" + images[0];
        const reader = await browser.newPage({ viewport: { width: 390, height: 850 } });
        reader.setDefaultTimeout(4000);
        await reader.goto(base + data.slug);
        const mark = reader.locator(".sky:visible .protagonist .portrait");
        await mark.locator("img.loaded").waitFor();
        assert.equal(await mark.locator("span").isVisible(), false);
        await mark.click();
        await reader.locator("#modalMark img.loaded").waitFor();
        await reader.route("https://img.iqviet.net/**", (route) => route.abort());
        await mark.locator("img").evaluate((img, key) => {
          img.src = "https://img.iqviet.net/" + key;
        }, images[0]);
        await reader.waitForFunction((url) => {
          const img = document.querySelector(".sky:not([hidden]) .protagonist img");
          return img?.src === url && img.naturalWidth > 0;
        }, path);
        await reader.route(path, (route) => route.abort());
        await reader.reload();
        await reader.waitForFunction(
          () => document.querySelector(".sky:not([hidden]) .protagonist img")?.complete,
        );
        assert.equal(await mark.locator("span").innerText(), "Lập");
        assert.equal(await mark.locator("span").isVisible(), true);
        await p.getByRole("button", { name: "Gỡ ảnh" }).click();
        await p.click('[aria-controls="realms"]');
        await p.selectOption('[aria-label="Chọn đại cảnh giới"]', "3");
        await p.selectOption('[aria-label="Chọn cờ"]', "5");
        await p.fill('.flags input[name="name"]', "Nguyên Anh Hậu Kỳ");
        await p.click("#save");
        await p.getByText("Đã lưu phiên bản " + (data.revision + 1), { exact: false }).waitFor();
        await reader.reload();
        assert.equal(await reader.locator(".protagonist img").count(), 0);
        assert.equal(await mark.innerText(), "Lập");
        assert.equal(await reader.innerText(".sky:visible .peak .stage-name"), "Nguyên Anh Hậu Kỳ");
        await reader.close();
        await p.close();
      });
    } finally {
      await browser.close();
    }
  },
);

// Isolated Worker, disposable signing key and a simulated Google public-key endpoint.
test("Google mô phỏng xác minh token và tách người đọc khỏi danh sách biên tập", async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "test-key", alg: "RS256" };
  const client = "test-client.invalid";
  const googleApp = new Miniflare({
    workers: [
      {
        config: {
          ...config,
          env: {
            ...config.env,
            GOOGLE_CLIENT_ID: { type: "text", value: client },
            ADMIN_EMAIL: { type: "text", value: "admin@example.invalid" },
            TURNSTILE_SITE_KEY: { type: "text", value: "test-public" },
            TURNSTILE_SECRET: { type: "text", value: "test-private" },
          },
        },
        dev: {
          outboundService: {
            type: "fetcher",
            handler: async (req) => {
              if (req.url === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
                const form = await req.formData();
                assert.equal(form.get("secret"), "test-private");
                const token = form.get("response");
                return WorkerResponse.json({
                  success: token !== "bad",
                  hostname: token === "other" ? "wrong.invalid" : "iqviet.net",
                  action: "community",
                });
              }
              assert.equal(req.url, "https://www.googleapis.com/oauth2/v3/certs");
              return WorkerResponse.json({ keys: [jwk] });
            },
          },
        },
      },
    ],
  });
  try {
    const origin = (await googleApp.ready).origin;
    await migrate(await googleApp.getD1Database("DB"));
    async function signin(extra = {}) {
      const credential = await new SignJWT({
        email: "admin@example.invalid",
        email_verified: true,
        sub: "reader",
        aud: client,
        ...extra,
      })
        .setIssuer("https://accounts.google.com")
        .setProtectedHeader({ alg: "RS256", kid: "test-key" })
        .setIssuedAt()
        .setExpirationTime("5m")
        .sign(privateKey);
      return fetch(origin + "/tu-tien/admin/login", {
        method: "POST",
        headers: { origin, "Content-Type": "application/json" },
        body: JSON.stringify({ credential }),
      });
    }
    assert.equal((await signin({ aud: "wrong.invalid" })).status, 401);
    assert.equal((await signin({ email_verified: false })).status, 401);
    const profile = async (resp) => {
      assert.equal(resp.status, 200);
      const cookie = resp.headers.get("set-cookie").split(";")[0];
      return (await fetch(origin + "/tu-tien/admin/me", { headers: { cookie } })).json();
    };
    const reader = await profile(await signin());
    assert.equal(reader.isAdmin, false);
    assert.equal(reader.requested, false);
    assert.equal(reader.canEdit, false);
    const admin = await profile(await signin({ sub: "workspace-admin", hd: "example.invalid" }));
    assert.equal(admin.isAdmin, true);
    assert.deepEqual(admin.people, []);
    await seed(await googleApp.getD1Database("DB"), guide);
    const picture = "https://lh3.googleusercontent.com/photo";
    const cookie = (await signin({ name: "Hà An", picture })).headers
      .get("set-cookie")
      .split(";")[0];
    const submit = (token) =>
      googleApp.dispatchFetch("https://iqviet.net/tu-tien/api/community/submit/comment", {
        method: "POST",
        headers: { cookie, origin: "https://iqviet.net", "content-type": "application/json" },
        body: JSON.stringify({
          slug: guide.slug,
          key: crypto.randomUUID(),
          token,
          body: "Kiểm tra",
          spoiler: false,
        }),
      });
    assert.equal((await submit("")).status, 403);
    assert.equal((await submit("bad")).status, 403);
    assert.equal((await submit("other")).status, 403);
    assert.equal((await submit("valid")).status, 201);
    const identity = await (
      await fetch(origin + "/tu-tien/api/me", { headers: { cookie } })
    ).json();
    assert.equal(identity.name, "Hà An");
    assert.equal(identity.avatar, picture);
    const comments = async () =>
      (await (await fetch(origin + "/tu-tien/api/community/comments/" + guide.slug)).json())
        .items[0];
    const published = await comments();
    assert.equal(published.name, "Hà An");
    assert.equal(published.avatar, picture);
    assert.doesNotMatch(JSON.stringify(published), /@example.invalid/);
    await signin({
      name: "admin@example.invalid",
      picture: "https://lh3.googleusercontent.com.fake.invalid/a",
    });
    const updated = await comments();
    assert.match(updated.name, /^Đạo hữu #/);
    assert.equal(updated.avatar, null);
  } finally {
    await googleApp.dispose();
  }
});

test("Xếp hạng giảm theo tim, số thứ tự liên tục qua nhiều trang", async () => {
  const stories = Array.from({ length: 23 }, (_, i) => "thu-hang-" + (i + 1));
  await db.batch(
    stories.map((slug) =>
      db
        .prepare(
          "INSERT INTO guides(slug,search_key,title,author,hero,intro,cover,note,realms) VALUES(?, 'thu hang', ?, 'Mẫu','An','Mẫu','van-hai.webp','','[{}]')",
        )
        .bind(slug, slug),
    ),
  );
  const user = await login("ranker");
  await setHeart("thu-hang-9", user.cookie, true);
  const first = await read("api/stories?q=thu+hang");
  const second = await read("api/stories?q=thu+hang&after=" + first.next);
  assert.equal(first.items[0].slug, "thu-hang-9");
  assert.equal(first.items[0].rank, 1);
  assert.equal(second.items[0].rank, 21);
  assert.equal(second.next, null);
  assert.equal(new Set([...first.items, ...second.items].map((s) => s.slug)).size, 23);
});

test("Đổi đường dẫn giữ tim, chống xung đột và chuyển thẳng liên kết cũ", async () => {
  const { cookie } = await login("admin");
  const editor = await login("editor");
  await post("approve", { id: editor.id, approved: true }, cookie);
  const first = "may-xanh";
  const second = "may-tim";
  const last = "may-vang";
  const story = { ...guide, title: "Mây", revision: 0, slug: first };
  assert.equal((await post("guide", story, cookie)).status, 200);
  await setHeart(first, cookie, true);
  const rename = (from, slug, revision, auth = cookie) =>
    post("guide", { ...story, originalSlug: from, slug, revision }, auth);
  assert.equal((await rename(first, second, 1, editor.cookie)).status, 403);
  assert.equal((await rename(first, guide.slug, 1)).status, 409);
  assert.equal((await rename(first, "admin", 1)).status, 400);
  assert.equal((await rename(first, second, 1)).status, 200);
  assert.equal((await rename(first, last, 1)).status, 409);
  assert.equal((await rename(second, last, 2)).status, 200);
  assert.equal((await post("guide", story, cookie)).status, 409);
  const orig = await read(api);
  assert.equal((await rename(orig.slug, first, orig.revision)).status, 409);
  for (const slug of [first, second]) {
    const response = await get(slug + "?moc=1", { redirect: "manual" });
    assert.equal(response.status, 301);
    assert.equal(response.headers.get("location"), "/tu-tien/" + last + "?moc=1");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await read("api/stories/" + slug)).slug, last);
  }
  assert.equal((await read("api/stories/" + last)).hearts, 1);
  assert.equal((await (await setHeart(last, cookie, true)).json()).hearts, 1);
  assert.equal((await (await setHeart(last, cookie, false)).json()).hearts, 0);
  assert.equal(
    (await post("trash", { slug: last, revision: 3, remove: true }, cookie)).status,
    200,
  );
  assert.equal((await get(first)).status, 404);
  assert.equal((await get("api/stories/" + second)).status, 404);
  assert.deepEqual((await db.prepare("PRAGMA foreign_key_check").all()).results, []);
});

test("Ảnh R2 dùng tên miền riêng trên trang thật, local giữ đường dẫn Worker", async (t) => {
  const origin = "https://img.iqviet.net";
  const cdn = new Miniflare({
    workers: [
      {
        config: {
          ...config,
          env: {
            ...config.env,
            IMAGE_ORIGIN: { type: "text", value: origin },
            GOOGLE_CLIENT_ID: { type: "text", value: "public-client.invalid" },
          },
        },
      },
    ],
  });
  t.after(() => cdn.dispose());
  const store = await cdn.getD1Database("DB");
  await migrate(store);
  const book = structuredClone(guide);
  const key = (n) => "12345678-1234-4abc-9234-12345678901" + n + ".webp";
  book.cover = key(1);
  book.realms[0].image = key(2);
  book.realms[0].stages[0].characters[0].image = key(3);
  await seed(store, book);
  const page = async (slug = "", host = "https://iqviet.net") => {
    const response = await cdn.dispatchFetch(host + "/tu-tien/" + slug);
    assert.equal(response.status, 200);
    return response.text();
  };
  const library = await page();
  assert.ok(library.includes(origin + "/" + key(1)));
  assert.match(library, /data-client="public-client.invalid" data-local="no"/);
  const story = await page(book.slug);
  for (const i of [2, 3]) assert.ok(story.includes(origin + "/" + key(i)));
  assert.ok((await page("admin")).includes('data-media="' + origin + '/"'));
  assert.ok((await page("", "http://localhost:8787")).includes("/tu-tien/media/" + key(1)));
});

const communityPath = "api/community/";
const call = (path, who, data, origin = new URL(base).origin) =>
  get(communityPath + path, {
    method: data ? "POST" : "GET",
    headers: { origin, cookie: who?.cookie || "", "content-type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
const eventKey = () => crypto.randomUUID();
const send = (who, body, other = {}) =>
  call("submit/comment", who, {
    slug: guide.slug,
    body,
    spoiler: false,
    key: eventKey(),
    ...other,
  });
async function balance(who, total) {
  const state = await db
    .prepare(
      "SELECT total_points,(SELECT SUM(delta) FROM point_events WHERE user_id=editors.id) ledger FROM editors WHERE id=?",
    )
    .bind(who.id)
    .first();
  assert.deepEqual(state, { total_points: total, ledger: total });
}

test("Cộng đồng · phiên, phân trang, trả lời, kiểm duyệt và hoàn điểm", async () => {
  const user = await login("a-reader"),
    other = await login("b-reader"),
    owner = await login("admin");
  await balance(user, 10);
  await login("a-reader");
  await balance(user, 10);
  assert.equal((await send(null, "Thử")).status, 401);
  assert.equal((await call("submit/comment", user, {}, "https://example.org")).status, 403);
  const key = eventKey();
  const writes = await Promise.all(
    [1, 2].map(() => send(user, "<script>abc</script>", { key, spoiler: true, points: 12345 })),
  );
  assert.deepEqual(writes.map((r) => r.status).sort(), [201, 409]);
  const { id } = await writes.find((r) => r.status === 201).json();
  await balance(user, 15);
  const view = () => call("profile", user, { slug: guide.slug }).then((r) => r.json());
  const profiles = await Promise.all([view(), view()]);
  assert.equal(profiles.filter((r) => r.breakthrough).length, 1);
  assert.equal(profiles[0].name, guide.realms[0].name);
  const replies = await send(other, "Trả lời", { parent: id });
  assert.equal(replies.status, 201);
  assert.equal((await send(other, "Sai cấp", { parent: (await replies.json()).id })).status, 409);
  assert.equal((await send(other, "Sai truyện", { parent: id, slug: "missing" })).status, 409);
  const page = await call("comments/" + guide.slug);
  assert.equal(page.headers.get("cache-control"), "private, no-store");
  const discussion = await page.json();
  assert.equal(discussion.count, 2);
  assert.match(await (await get(guide.slug)).text(), /id="commentCount">2<\/span>/);
  const item = discussion.items[0];
  assert.equal(item.replies, 1);
  assert.equal(item.mine, false);
  assert.equal(item.spoiler, 1);
  assert.doesNotMatch(JSON.stringify(item), /test.invalid|total_points/);
  assert.equal((await call("comment/delete", other, { id })).status, 403);
  assert.equal((await call("comment/like", user, { id, key: eventKey() })).status, 400);
  const like = () => call("comment/like", other, { id, key: eventKey() }).then((r) => r.json());
  const first = await like();
  assert.equal(first.likes, 1);
  assert.deepEqual(await like(), first);
  await balance(user, 17);
  await balance(other, 15);
  const unlike = () => call("comment/unlike", other, { id, likeId: first.likeId });
  await Promise.all([unlike(), unlike()]);
  await balance(user, 15);
  await like();
  await unlike();
  await balance(user, 17);
  assert.equal(
    (await call("submit/report", other, { slug: guide.slug, key: eventKey(), body: "Spam", id }))
      .status,
    201,
  );
  assert.equal((await call("queue", other)).status, 403);
  const report = (await (await call("queue", owner)).json()).reports[0];
  const resolve = (who) => call("review", who, { id: report.id, type: "report", action: "remove" });
  assert.equal((await resolve(other)).status, 403);
  assert.equal((await resolve(owner)).status, 200);
  assert.equal((await resolve(owner)).status, 409);
  await balance(user, 10);
  const afterRemoval = await (await call("comments/" + guide.slug)).json();
  assert.equal(afterRemoval.count, 1);
  assert.doesNotMatch(await (await get(guide.slug)).text(), /id="commentCount">2<\/span>/);
  const removed = afterRemoval.items[0];
  assert.deepEqual(removed, { id, removed: true, replies: 1 });
  assert.equal(
    (await (await call("comments/" + guide.slug + "?parent=" + id)).json()).items[0].body,
    "Trả lời",
  );
  await balance(other, 15);
});

test("Tu vi · giới hạn ngày, cạnh tranh, xóa, con trỏ và thời gian Việt Nam", async () => {
  const user = await login("quota");
  const entries = await Promise.all(
    Array.from({ length: 6 }, (_, i) => send(user, "Lời bình " + i).then((r) => r.json())),
  );
  assert.ok(entries.every((e) => e.id));
  await balance(user, 35);
  assert.equal((await send(user, "Quá nhanh")).status, 409);
  const id = entries[0].id;
  const readers = await Promise.all(Array.from({ length: 11 }, (_, i) => login("fan" + i)));
  await Promise.all(readers.map((r) => call("comment/like", r, { id, key: eventKey() })));
  await balance(user, 55);
  const last = await db
    .prepare("SELECT id,actor FROM comment_likes WHERE comment_id=? ORDER BY id DESC LIMIT 1")
    .bind(id)
    .first();
  await call(
    "comment/unlike",
    readers.find((r) => r.id === last.actor),
    { id, likeId: last.id },
  );
  await balance(user, 55);
  await Promise.all(entries.map((e) => call("comment/delete", user, { id: e.id })));
  await balance(user, 10);
  await db.prepare("UPDATE comments SET created=created-61 WHERE author=?").bind(user.id).run();
  await send(user, "Không hoàn hạn mức");
  await balance(user, 10);
  await Promise.all(readers.map((r, i) => send(r, "Lời chào " + i)));
  const list = await (await call("comments/" + guide.slug)).json();
  assert.equal(list.items.length, 10);
  const second = await (await call("comments/" + guide.slug + "?before=" + list.next)).json();
  assert.ok(second.items.length && second.items.every((x) => x.id < list.next));
  const profile = await (await call("profile", user, { slug: "" })).json();
  assert.equal(profile.events.length, 15);
  const more = await (await call("profile", user, { slug: "", before: profile.nextPage })).json();
  assert.ok(more.events.length && more.events.every((x) => x.id < profile.nextPage));
  const days = await db
    .prepare(
      "SELECT date('2025-12-31 16:59:59','+7 hours') a,date('2025-12-31 17:00:00','+7 hours') b",
    )
    .first();
  assert.deepEqual(days, { a: "2025-12-31", b: "2026-01-01" });
});

test("Đề xuất, duyệt đúng một lần, ngưỡng riêng và bảo vệ phiên bản", async () => {
  const admin = await login("admin"),
    writer = await login("suggest");
  const slug = "ngưỡng".normalize("NFD").replace(/\p{M}/gu, "");
  await seed(db, { ...guide, slug });
  const propose = (body) =>
    call("submit/suggestion", writer, { slug, key: eventKey(), body, position: 1, revision: 1 });
  const a = await (await propose("Đề xuất mới")).json();
  const b = await (await propose("Bản cũ")).json();
  const approve = (user, id) => call("review", user, { id, type: "suggestion", action: "approve" });
  assert.ok(!(await (await get(slug)).text()).includes("Đề xuất mới"));
  assert.equal((await approve(writer, a.id)).status, 403);
  const replies = await Promise.all([approve(admin, a.id), approve(admin, a.id)]);
  assert.deepEqual(replies.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await approve(admin, b.id)).status, 409);
  assert.ok((await (await get(slug)).text()).includes("Đề xuất mới"));
  await balance(writer, 60);
  const path = "thresholds/" + slug;
  const config = await (await call(path, admin)).json();
  config.thresholds[2] = 65;
  assert.equal((await call(path, writer, config)).status, 403);
  assert.equal((await call(path, admin, { ...config, thresholds: [0, 1] })).status, 400);
  assert.equal((await call(path, admin, config)).status, 200);
  assert.equal((await call(path, admin, config)).status, 409);
  const check = (slug) => call("profile", writer, { slug }).then((r) => r.json());
  assert.equal((await check(slug)).floor, 15);
  assert.equal((await check(guide.slug)).floor, 50);
  await balance(writer, 60);
  assert.equal((await call("leaders")).status, 401);
  const top = await (await call("leaders", writer)).json();
  assert.ok(top.items.length <= 10);
  assert.ok(top.items.every((item, i) => !i || top.items[i - 1].total >= item.total));
  assert.doesNotMatch(JSON.stringify(top), /email|subject|test.invalid/);
});

test("Tu vi · phiên qua ngày, không bù ngày vắng và giao dịch lỗi không để lại điểm", async () => {
  const user = await login("rollover");
  // Simulate an existing session which last checked in several days ago.
  await db
    .prepare("UPDATE editors SET login_day=date('now','-5 days') WHERE id=?")
    .bind(user.id)
    .run();
  const total = await db
    .prepare("SELECT total_points FROM editors WHERE id=?")
    .bind(user.id)
    .first("total_points");
  await Promise.all([1, 2].map(() => call("profile", user, { slug: "" })));
  // Today's login already exists even though the account's last-day marker is stale.
  assert.equal(total, 10);
  await balance(user, total);
  const day = await db
    .prepare("SELECT login_day=date('now','+7 hours') ok FROM editors WHERE id=?")
    .bind(user.id)
    .first("ok");
  assert.equal(day, 1);
  const key = eventKey();
  await assert.rejects(
    db.batch([
      db
        .prepare("INSERT INTO comments(slug,author,body,spoiler,request_key) VALUES(?,?,?,0,?)")
        .bind(guide.slug, user.id, "Rollback", key),
      db.prepare("UPDATE editors SET total_points=-1 WHERE id=?").bind(user.id),
    ]),
  );
  await balance(user, total);
  assert.equal(
    await db.prepare("SELECT id FROM comments WHERE request_key=?").bind(key).first(),
    null,
  );
});
