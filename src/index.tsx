import { Hono } from "hono";
import { getChapter, getMajors, getStories } from "./db/catalog";
import { Home, Reader, Missing } from "./views/pages";

const base = "/tu-tien";
const app = new Hono<{ Bindings: { DB: D1Database } }>();
app.use("*", async (c, next) => {
  const path = c.req.path;
  if (path === base) return c.redirect(base + "/", 308);
  if (!path.startsWith(base + "/")) {
    // Wrangler nhận cả URL ngoài route. Không chuyển tiếp về chính máy chủ local.
    return new URL(c.req.url).hostname === "iqviet.net" ? fetch(c.req.raw) : c.text("Not Found", 404);
  }
  const cacheable =
    c.req.method === "GET" &&
    !c.req.url.includes("?") &&
    (path === base + "/" || /^\/tu-tien\/[a-z0-9-]+\/chuong\/[1-9]\d*$/.test(path));
  if (!cacheable) return next();
  const cache = caches.default;
  const cached = await cache.match(c.req.raw);
  if (cached) return cached;
  await next();
  if (c.res.status === 200 && !c.res.headers.has("Set-Cookie")) {
    c.header("Cache-Control", "public, max-age=0, s-maxage=300");
    c.executionCtx.waitUntil(cache.put(c.req.raw, c.res.clone()));
  }
});
const site = app.basePath(base);
app.get("/tu-tien/", async (c) => {
  const q = (c.req.query("q") || "").slice(0, 100);
  const after = (c.req.query("after") || "").slice(0, 200);
  const { items, next } = await getStories(c.env.DB, q, after);
  return c.html(<Home items={items} next={next} q={q} filtered={!!(q || after)} />);
});
site.get("/api/stories", async (c) =>
  c.json(
    await getStories(
      c.env.DB,
      (c.req.query("q") || "").slice(0, 100),
      (c.req.query("after") || "").slice(0, 200),
    ),
  ),
);
site.get("/api/stories/:slug/major-realms", async (c) => {
  const items = await getMajors(c.env.DB, c.req.param("slug"));
  return items.length ? c.json({ items }) : c.notFound();
});
site.get("/api/stories/:slug/chapters/:n{[1-9][0-9]*}", async (c) => {
  const ch = await getChapter(c.env.DB, c.req.param("slug"), Number(c.req.param("n")));
  return ch ? c.json(ch) : c.notFound();
});
site.get("/:slug/chuong/:n{[1-9][0-9]*}", async (c) => {
  const ch = await getChapter(c.env.DB, c.req.param("slug"), Number(c.req.param("n")));
  return ch ? c.html(<Reader chapter={ch} />) : c.notFound();
});
app.notFound((c) =>
  c.req.path.startsWith(base + "/api/")
    ? c.json({ error: "Không tìm thấy dữ liệu" }, 404)
    : c.html(<Missing />, 404),
);
export default app;
