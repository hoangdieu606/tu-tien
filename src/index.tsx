import { Hono } from "hono";
import { featured, getGuide, getStories, mediaKey, type Bindings } from "./db/catalog";
import { Overview, Missing, Library } from "./views/pages";
import { admin } from "./admin";
const base = "/tu-tien";
const app = new Hono<{ Bindings: Bindings }>();
app.use("*", async (c, next) => {
  const path = c.req.path;
  if (path === base) return c.redirect(base + "/", 308);
  if (!path.startsWith(base + "/"))
    return new URL(c.req.url).hostname === "iqviet.net" ? fetch(c.req.raw) : c.text("Not Found", 404);
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  await next();
});
app.route(base + "/admin", admin);
const site = app.basePath(base);
site.get("/api/stories", async (c) =>
  c.json(
    await getStories(
      c.env.DB,
      (c.req.query("q") || "").slice(0, 100),
      (c.req.query("after") || "").slice(0, 80),
    ),
  ),
);
site.get("/api/stories/:slug", async (c) => {
  const guide = await getGuide(c.env.DB, c.req.param("slug"));
  return guide ? c.json(guide) : c.notFound();
});
site.get("/media/:key", async (c) => {
  const key = c.req.param("key");
  if (!mediaKey.test(key)) return c.notFound();
  const image = await c.env.IMAGES.get(key);
  if (!image) return c.notFound();
  return new Response(image.body, {
    headers: {
      "Content-Type": image.httpMetadata?.contentType || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
site.get("/:slug/chuong/:number", (c) =>
  /^[a-z0-9-]+$/.test(c.req.param("slug"))
    ? c.redirect(base + "/" + c.req.param("slug"), 301)
    : c.notFound(),
);
app.on("GET", ["/tu-tien/", "/tu-tien/:slug"], async (c) => {
  const slug = c.req.param("slug") || featured;
  if (!c.req.param("slug") && (c.req.query("q") !== undefined || c.req.query("after") !== undefined)) {
    const q = (c.req.query("q") || "").slice(0, 100);
    return c.html(<Library q={q} {...await getStories(c.env.DB, q, c.req.query("after") || "")} />);
  }
  const guide = await getGuide(c.env.DB, slug);
  if (!guide) return c.notFound();
  // Use the current revision to prevent stale HTML in every cache location after edits.
  const key = new URL(c.req.url);
  key.search = "?timeline=3&guideVersion=" + guide.revision;
  const cache = caches.default;
  const hit = await cache.match(key.href);
  if (hit) return hit;
  const response = await c.html(<Overview g={guide} />);
  response.headers.set("Cache-Control", "public, max-age=0, s-maxage=300");
  c.executionCtx.waitUntil(cache.put(key.href, response.clone()));
  return response;
});
app.notFound((c) =>
  c.req.path.startsWith(base + "/api/")
    ? c.json({ error: "Không tìm thấy dữ liệu" }, 404)
    : c.html(<Missing />, 404),
);
export default app;
