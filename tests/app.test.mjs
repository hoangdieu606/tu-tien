import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { Miniflare } from "miniflare";
import { chromium } from "playwright-core";
import { seed } from "../scripts/seed.mjs";
import { story, chapters } from "../data/pham-nhan-tu-tien.mjs";
import { fixture, sample } from "./fixtures/chart.mjs";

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
        env: { DB: { type: "d1", id: "test-db" } },
        assets: { directory: "public", hasUserWorker: true },
      },
    },
  ],
});
let db, base;
const api = "api/stories/" + story.slug;
const page = story.slug + "/chuong/";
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
  await seed(db, story, chapters);
  await seed(db, story, chapters);
  await seed(db, fixture, sample);
});
after(async () => app.dispose());
test("Nạp lặp không nhân bản và không vi phạm khóa ngoại", async () => {
  assert.equal((await db.prepare("PRAGMA foreign_key_check").all()).results.length, 0);
  assert.equal((await db.prepare("SELECT count(*) n FROM chapters").first()).n, 65);
  assert.equal(
    (
      await db
        .prepare("SELECT count(*) n FROM appearances a JOIN stories s ON a.story_id=s.id WHERE s.slug=?")
        .bind(story.slug)
        .first()
    ).n,
    162,
  );
});
test("Đường dẫn gốc, tìm kiếm, canonical, lỗi 404", async () => {
  assert.equal((await fetch(base.slice(0, -1) + "-khac")).status, 404);
  const r = await fetch(base.slice(0, -1), { redirect: "manual" });
  assert.equal(r.status, 308);
  assert.equal(new URL(r.headers.get("location"), base).pathname, "/tu-tien/");
  assert.equal((await get("")).status, 200);
  for (const q of ["Phạm Nhân", "PHÀM NHÂN", "pham nhan tu tien"]) {
    assert.equal((await read("api/stories?q=" + encodeURIComponent(q))).items[0].slug, story.slug);
  }
  assert.equal((await read("api/stories?q=xyz")).items.length, 0);
  const search = await get("?q=xyz");
  assert.equal(search.headers.has("cache-control"), false);
  assert.match(await search.text(), /noindex/);
  assert.equal((await get(page + "65")).status, 404);
  assert.equal((await get(api + "/chapters/0")).status, 404);
});
test("API trả đúng nhóm người, thứ tự và mốc cho cả 64 chương", async () => {
  for (const ch of chapters) {
    const result = await read(api + "/chapters/" + ch.number);
    const people = [...result.steps.flatMap((s) => s.people), ...result.unknown];
    assert.deepEqual(people.map((p) => p.name).sort(), ch.people.map((p) => p.name).sort());
    assert.equal(result.number, ch.number);
    assert.ok(
      result.path.every(
        (m) => m.name === null || (result.current !== null && m.position <= result.current),
      ),
    );
    assert.equal(people.find((p) => p.main).summary, ch.people[0].summary);
  }
  const result = await read("api/stories/thu-nghiem/chapters/1");
  assert.deepEqual(
    result.steps[0].people.slice(0, 3).map((p) => p.name),
    ["Người 7", "Người 8", "Người 11"],
  );
});
test("Cache HTML tách chương và ẩn tên tương lai trong cả HTML lẫn API", async () => {
  let cacheHit = false;
  for (const n of [29, 5, 5]) {
    const r = await get(page + n);
    assert.match(r.headers.get("cache-control"), /s-maxage=300/);
    cacheHit ||= r.headers.get("cf-cache-status") === "HIT";
    const body = await r.text();
    assert.match(body, new RegExp("https://iqviet.net/tu-tien/" + page + n));
    const json = JSON.stringify(await read(api + "/chapters/" + n));
    for (const s of [body, json]) {
      assert.doesNotMatch(s, /Khúc Hồn|Trúc Cơ|Nguyên Anh/);
      if (n === 5) assert.doesNotMatch(s, /Mặc Cư Nhân|Lệ Phi Vũ|Luyện Khí/);
      else assert.match(s, /Mặc Cư Nhân/);
    }
  }
  assert.ok(cacheHit);
  assert.equal((await read(api + "/major-realms")).items.length, 10);
});
const executablePath = process.env.CHROMIUM_PATH || "/usr/bin/chromium";
test(
  "Giao diện trình duyệt",
  { skip: !existsSync(executablePath) && "Đặt CHROMIUM_PATH để kiểm thử Chromium" },
  async (t) => {
    const browser = await chromium.launch({ executablePath });
    try {
      for (const width of [360, 390, 1280])
        await t.test(width + "px", async () => {
          const p = await browser.newPage({ viewport: { width, height: 850 } });
          const errors = [];
          p.on("pageerror", (e) => errors.push(e.message));
          p.on("response", (r) => {
            if (r.status() >= 400) errors.push(r.url());
          });
          p.setDefaultTimeout(3500);
          await p.goto(base);
          await p.fill("input", "pham nhan");
          await p.click("[role=search] button");
          await p.waitForURL("**/?q=pham+nhan");
          assert.equal(await p.locator(".story").count(), 1);
          await p.click("[data-start]");
          await p.waitForURL("**/chuong/1");
          assert.ok(await p.locator("nav button").isDisabled());
          await p.click("nav a");
          await p.waitForURL("**/chuong/2");
          await p.selectOption("#chapter", "/tu-tien/" + page + "5");
          await p.waitForURL("**/chuong/5");
          await p.click("#reveal");
          await p.getByText("Trúc Cơ", { exact: true }).waitFor();
          await p.click("#reveal");
          assert.ok(!(await p.content()).includes("Trúc Cơ"));
          assert.equal(await p.innerText(".plus"), width < 481 ? "+4" : "+3");
          await p.click(".plus");
          assert.equal(await p.locator(".person:visible").count(), 9);
          await p.click(".person");
          assert.equal(await p.innerText("#personName"), "Hàn Lập");
          await p.keyboard.press("Escape");
          await p.click(".brand");
          await p.getByText("Đọc tiếp · Chương 5").waitFor();
          await p.reload();
          await p.click("#history");
          await p.click("#recentList a");
          await p.waitForURL("**/chuong/5");
          await p.goto(base + page + "64");
          assert.ok(await p.locator("nav button").isDisabled());
          await p.goto(base + "thu-nghiem/chuong/1");
          assert.equal(await p.locator(".group:not(.blank):visible").count(), 5);
          assert.equal(await p.locator(".blank:visible").count(), 1);
          await p.click("#lower");
          assert.equal(await p.locator(".group:not(.blank):visible").count(), 7);
          await p.click("#lower");
          assert.equal(await p.locator(".group:not(.blank):visible").count(), 5);
          assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
          await p.addInitScript(() =>
            Object.defineProperty(window, "localStorage", {
              get() {
                throw new Error("blocked");
              },
            }),
          );
          await p.goto(base + page + "1");
          await p.click("nav a");
          await p.waitForURL("**/chuong/2");
          assert.deepEqual(errors, []);
          await p.close();
        });
    } finally {
      await browser.close();
    }
  },
);
