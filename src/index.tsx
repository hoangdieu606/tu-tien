import { backgrounds } from "./db/banner";
import type { Child } from "hono/jsx";
import { Hono, type Context } from "hono";
import {
  aliasTarget,
  getGuide,
  getGuideRow,
  parseGuide,
  getStories,
  mediaKey,
  type Bindings,
} from "./db/catalog";
import { Overview, Missing, Library } from "./views/pages";
import { imageBase, imageCache } from "./images";
import { local } from "./session";
import { PublicSettings } from "./views/image";
import { hearts } from "./hearts";
import { admin } from "./admin";
import { community } from "./community";
const base = "/tu-tien";
const app = new Hono<{ Bindings: Bindings }>();
app.use("*", async (c, next) => {
  const path = c.req.path;
  if (path === base) return c.redirect(base + "/", 308);
  if (!path.startsWith(base + "/"))
    return new URL(c.req.url).hostname === "iqviet.net"
      ? fetch(c.req.raw)
      : c.text("Not Found", 404);
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  await next();
});
app.route(base + "/admin", admin);
app.route(base + "/api", hearts);
app.route(base + "/api/community", community);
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
async function oldLink(c: Context<{ Bindings: Bindings }>, slug: string, prefix: string) {
  const target = await aliasTarget(c.env.DB, slug);
  if (!target) return c.notFound();
  // An admin can switch back to this slug later.
  c.header("Cache-Control", "no-store");
  return c.redirect(base + prefix + target + new URL(c.req.url).search, 301);
}
site.get("/api/stories/:slug", async (c) => {
  const guide = await getGuide(c.env.DB, c.req.param("slug"));
  return guide ? c.json(guide) : oldLink(c, c.req.param("slug"), "/api/stories/");
});
site.get("/media/:key", async (c) => {
  const key = c.req.param("key");
  if (!mediaKey.test(key)) return c.notFound();
  // Media keys are immutable. A shared hit avoids an R2 read, but still invokes the Worker.
  const url = new URL(base + "/media/" + key, c.req.url).href;
  const cache = caches.default;
  const hit = await cache.match(url);
  if (hit) return hit;
  const image = await c.env.IMAGES.get(key);
  if (!image) return c.notFound();
  const response = new Response(image.body, {
    headers: {
      "Content-Type": image.httpMetadata?.contentType || "application/octet-stream",
      "Cache-Control": imageCache,
      "X-Content-Type-Options": "nosniff",
    },
  });
  c.executionCtx.waitUntil(cache.put(url, response.clone()));
  return response;
});
site.get("/:slug/chuong/:number", (c) =>
  /^[a-z0-9-]+$/.test(c.req.param("slug"))
    ? c.redirect(base + "/" + c.req.param("slug"), 301)
    : c.notFound(),
);
function publicSettings(c: Context<{ Bindings: Bindings }>) {
  return {
    media: imageBase(c.req.url, c.env.IMAGE_ORIGIN),
    local: local(c),
    client: c.env.GOOGLE_CLIENT_ID || "",
    turnstile: local(c) ? "" : c.env.TURNSTILE_SITE_KEY || "",
  };
}
app.on("GET", ["/tu-tien/", "/tu-tien/:slug"], async (c) => {
  const slug = c.req.param("slug");
  const key = new URL(c.req.url);
  const settings = publicSettings(c);
  const html = (page: Child) =>
    c.html(<PublicSettings.Provider value={settings}>{page}</PublicSettings.Provider>);
  let render;
  if (!slug) {
    const q = (c.req.query("q") || "").slice(0, 100);
    const after = (c.req.query("after") || "").slice(0, 80);
    const [page, banners] = await Promise.all([
      getStories(c.env.DB, q, after),
      backgrounds(c.env.DB),
    ]);
    render = () => html(<Library banners={banners} q={q} after={after} {...page} />);
    if (q || after) return render();
    // A new story, a changed cover or a new next page invalidates the library.
    key.search =
      "?library=7&banner=" +
      banners.revision +
      "&items=" +
      page.items.map((s) => s.slug + "." + s.revision + "." + s.hearts).join(",") +
      "&next=" +
      !!page.next;
  } else {
    const guide = await getGuideRow(c.env.DB, slug);
    if (!guide) return oldLink(c, slug, "/");
    key.search =
      "?timeline=13&guideVersion=" +
      guide.revision +
      "&hearts=" +
      guide.hearts +
      "&comments=" +
      guide.commentCount;
    render = () => html(<Overview g={parseGuide(guide)} />);
  }
  key.searchParams.set("images", settings.media);
  key.searchParams.set("client", settings.client);
  key.searchParams.set("challenge", settings.turnstile);
  const cache = caches.default;
  const hit = await cache.match(key.href);
  if (hit) return hit;
  const response = await render();
  response.headers.set("Cache-Control", "public, max-age=0, s-maxage=300");
  c.executionCtx.waitUntil(cache.put(key.href, response.clone()));
  return response;
});
app.notFound((c) =>
  c.req.path.startsWith(base + "/api/")
    ? c.json({ error: "Không tìm thấy dữ liệu" }, 404)
    : c.html(
        <PublicSettings.Provider value={publicSettings(c)}>
          <Missing />
        </PublicSettings.Provider>,
        404,
      ),
);
export default app;
