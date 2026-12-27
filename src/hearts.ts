import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Bindings } from "./db/catalog";
import { account, local } from "./session";

export const hearts = new Hono<{ Bindings: Bindings }>();

// Keep the user's choices out of the shared page cache.
hearts.get("/me", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const user = await account(c);
  const slugs = (c.req.query("stories") || "").split(",").slice(0, 20);
  const liked = user
    ? (
        await c.env.DB.prepare(
          "SELECT slug FROM story_hearts WHERE account_id=? AND slug IN (SELECT value FROM json_each(?))",
        )
          .bind(user.id, JSON.stringify(slugs))
          .all<{ slug: string }>()
      ).results.map((r) => r.slug)
    : [];
  return c.json({
    email: user?.email || null,
    liked,
    client: c.env.GOOGLE_CLIENT_ID || "",
    local: local(c),
  });
});

hearts.post("/stories/:slug/heart", bodyLimit({ maxSize: 512 }), async (c) => {
  c.header("Cache-Control", "private, no-store");
  if (c.req.header("Origin") !== new URL(c.req.url).origin)
    return c.json({ error: "Yêu cầu khác nguồn." }, 403);
  const user = await account(c);
  if (!user) return c.json({ error: "Vui lòng đăng nhập lại." }, 401);
  const data = await c.req.json<{ liked: boolean }>().catch(() => null);
  if (typeof data?.liked !== "boolean") return c.json({ error: "Lựa chọn không hợp lệ." }, 400);
  const slug = c.req.param("slug");
  const db = c.env.DB;
  const sql = data.liked
    ? "INSERT OR IGNORE INTO story_hearts(account_id,slug) SELECT ?,slug FROM guides WHERE slug=? AND deleted_at IS NULL"
    : "DELETE FROM story_hearts WHERE account_id=? AND slug IN (SELECT slug FROM guides WHERE slug=? AND deleted_at IS NULL)";
  const [, result] = await db.batch<{ hearts: number }>([
    db.prepare(sql).bind(user.id, slug),
    db.prepare("SELECT hearts FROM guides WHERE slug=? AND deleted_at IS NULL").bind(slug),
  ]);
  if (!result.results.length) return c.json({ error: "Truyện không còn trong thư viện." }, 404);
  return c.json({ liked: data.liked, hearts: result.results[0].hearts });
});
