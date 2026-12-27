import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Bindings } from "./db/catalog";
import { account, administrator, local, type Account } from "./session";
import { ladder, profile, rank, validThresholds } from "./cultivation";

export const community = new Hono<{
  Bindings: Bindings;
  Variables: { viewer: Account | null; admin: boolean };
}>();
community.use("*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  if (c.req.method !== "GET" && c.req.header("Origin") !== new URL(c.req.url).origin)
    return c.json({ error: "Yêu cầu khác nguồn." }, 403);
  const viewer = await account(c);
  if (!viewer && c.req.method !== "GET")
    return c.json({ error: "Hãy đăng nhập để tiếp tục." }, 401);
  c.set("viewer", viewer);
  c.set("admin", !!viewer && administrator(viewer, c.env));
  await next();
});
community.use(
  "*",
  bodyLimit({ maxSize: 12000, onError: (c) => c.json({ error: "Nội dung quá dài." }, 413) }),
);
const positive = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0;
const text = (v: unknown, max: number) =>
  typeof v === "string" && v.length <= max && !v.includes("\0") ? v.trim() : "";
const key = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/.test(v);
const cursor = (v: unknown) => (v === undefined ? Number.MAX_SAFE_INTEGER : Number(v));
const closed = "Truyện không còn trong thư viện.";
const stale = "Nội dung đã thay đổi. Hãy tải lại trang.";
const limit = "Bạn thao tác quá nhanh. Hãy thử lại sau một phút.";
const missing = "Không tìm thấy bình luận.";
const denied = "Chỉ quản trị viên được thực hiện thao tác này.";

community.get("/comments/:slug", async (c) => {
  const db = c.env.DB,
    slug = c.req.param("slug");
  const parent = Number(c.req.query("parent") ?? 0),
    before = cursor(c.req.query("before"));
  if (!positive(before) || !(parent === 0 || positive(parent)))
    return c.json({ error: "Mốc phân trang không hợp lệ." }, 400);
  const levels = await ladder(db, slug);
  if (!levels) return c.json({ error: closed }, 404);
  const uid = c.get("viewer")?.id ?? 0;
  const list = await db
    .prepare(
      `SELECT c.id,c.author,c.created,c.spoiler,c.likes,c.deleted_at IS NOT NULL AS removed,
 CASE WHEN c.deleted_at IS NULL THEN c.body ELSE '' END AS body,
 e.total_points,e.display_name,e.avatar,
 (SELECT count(*) FROM comments r WHERE r.parent=c.id AND r.deleted_at IS NULL) AS replies,
 (SELECT id FROM comment_likes WHERE comment_id=c.id AND actor=? AND removed_at IS NULL) AS likeId
 FROM comments c JOIN editors e ON c.author=e.id
 WHERE c.slug=? AND c.parent IS ? AND c.id<? AND
 (c.deleted_at IS NULL OR EXISTS(SELECT 1 FROM comments r WHERE r.parent=c.id AND r.deleted_at IS NULL))
 ORDER BY c.id DESC LIMIT 11`,
    )
    .bind(uid, slug, parent || null, before)
    .all<{
      id: number;
      author: number;
      display_name: string | null;
      avatar: string | null;
      total_points: number;
      removed: number;
      replies: number;
    }>();
  const items = list.results.slice(0, 10).map(({ author, display_name, total_points, ...item }) =>
    item.removed
      ? { id: item.id, removed: true, replies: item.replies }
      : {
          ...item,
          name: display_name || "Đạo hữu #" + author,
          realm: rank(levels, total_points).name,
          mine: uid === author,
          canDelete: uid === author || c.get("admin"),
        },
  );
  return c.json({
    items,
    count: levels.commentCount,
    next: list.results.length > 10 ? items[9].id : null,
  });
});

// Load only when a signed-in reader expands the board. Keep account details private.
community.get("/leaders", async (c) => {
  if (!c.get("viewer")) return c.json({ error: "Hãy đăng nhập để xem bảng xếp hạng." }, 401);
  const top = await c.env.DB.prepare(
    "SELECT id,total_points,display_name,avatar FROM editors WHERE total_points>0 ORDER BY total_points DESC,id LIMIT 10",
  ).all<{ id: number; display_name: string | null; avatar: string | null; total_points: number }>();
  const levels = await ladder(c.env.DB, "");
  return c.json({
    items: top.results.map(({ id, total_points, display_name, avatar }) => ({
      mine: id === c.get("viewer")?.id,
      name: display_name || "Đạo hữu #" + id,
      avatar,
      realm: rank(levels!, total_points).name,
      total: total_points,
    })),
  });
});

community.post("/profile", async (c) => {
  const data = (await c.req.json<Record<string, unknown>>().catch(() => null)) ?? {};
  const before = cursor(data?.before);
  if (!positive(before) || typeof data?.slug !== "string")
    return c.json({ error: "Yêu cầu không hợp lệ." }, 400);
  const levels = await ladder(c.env.DB, data.slug);
  if (!levels) return c.json({ error: closed }, 404);
  const viewer = c.get("viewer")!;
  if (data.preview === true) {
    const total =
      (await c.env.DB.prepare("SELECT total_points FROM editors WHERE id=?")
        .bind(viewer.id)
        .first<number>("total_points")) ?? 0;
    return c.json({ total, ...rank(levels, total) });
  }
  return c.json({
    ...(await profile(c.env.DB, viewer.id, levels, before)),
    author: viewer.display_name || "Đạo hữu #" + viewer.id,
    avatar: viewer.avatar,
  });
});

// Challenge only when submitting text. Reading and voting do not load Turnstile.
async function human(env: Bindings, token: string, host: string) {
  if (!env.TURNSTILE_SECRET || !env.TURNSTILE_SITE_KEY || !token) return false;
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token }),
  });
  if (!r.ok) return false;
  const data = await r.json<{ success: boolean; hostname: string; action: string }>();
  return data.success && data.hostname === host && data.action === "community";
}
community.post("/submit/:kind", async (c) => {
  const kind = c.req.param("kind"),
    db = c.env.DB,
    uid = c.get("viewer")!.id;
  const d = (await c.req.json<Record<string, unknown>>().catch(() => null)) ?? {};
  const max = kind === "comment" ? 1500 : kind === "suggestion" ? 1200 : 400;
  const body = text(d?.body, max);
  if (!body || !key(d?.key) || !text(d?.slug, 80))
    return c.json({ error: "Kiểm tra nội dung và độ dài." }, 400);
  const slug = text(d.slug, 80);
  if (
    !local(c) &&
    !(await human(c.env, text(d.token, 2048), new URL(c.req.url).hostname).catch(() => false))
  )
    return c.json({ error: "Chưa xác minh được Turnstile. Hãy thử lại." }, 403);
  let write: D1PreparedStatement;
  if (
    kind === "comment" &&
    (d.spoiler === undefined || typeof d.spoiler === "boolean") &&
    (d.parent == null || positive(d.parent))
  ) {
    write = db
      .prepare(
        `INSERT INTO comments(slug,author,parent,body,spoiler,request_key)
 SELECT slug,?,?,?,?,? FROM guides WHERE slug=? AND deleted_at IS NULL
 AND (? IS NULL OR EXISTS(SELECT 1 FROM comments WHERE id=? AND slug=? AND parent IS NULL AND deleted_at IS NULL))
 AND (SELECT count(*) FROM comments WHERE author=? AND created>unixepoch()-60)<6
 ON CONFLICT(author,request_key) DO NOTHING RETURNING id`,
      )
      .bind(
        uid,
        d.parent ?? null,
        body,
        d.spoiler ? 1 : 0,
        d.key,
        slug,
        d.parent ?? null,
        d.parent ?? null,
        slug,
        uid,
      );
  } else if (kind === "report" && positive(d.id)) {
    write = db
      .prepare(
        `INSERT INTO reports(comment_id,author,reason)
 SELECT c.id,?,? FROM comments c JOIN guides g ON g.slug=c.slug
 WHERE c.id=? AND c.slug=? AND c.author<>? AND c.deleted_at IS NULL AND g.deleted_at IS NULL
 AND (SELECT count(*) FROM reports WHERE author=? AND created>unixepoch()-60)<5
 ON CONFLICT(comment_id,author) DO NOTHING RETURNING id`,
      )
      .bind(uid, body, d.id, slug, uid, uid);
  } else if (kind === "suggestion" && d.scope === "story") {
    // Position is required by the old schema, but is never read for a story note.
    write = db
      .prepare(
        `INSERT INTO suggestions(slug,author,revision,scope,position,summary,request_key)
      SELECT slug,?,revision,'story',0,?,? FROM guides WHERE slug=? AND deleted_at IS NULL
      AND (SELECT count(*) FROM suggestions WHERE author=? AND created>unixepoch()-60)<3
      ON CONFLICT(author,request_key) DO NOTHING RETURNING id`,
      )
      .bind(uid, body, d.key, slug, uid);
  } else if (
    kind === "suggestion" &&
    typeof d.position === "number" &&
    Number.isInteger(d.position) &&
    d.position >= 0 &&
    d.position < 30 &&
    positive(d.revision)
  ) {
    write = db
      .prepare(
        `INSERT INTO suggestions(slug,author,revision,position,summary,request_key)
 SELECT slug,?,revision,?,?,? FROM guides WHERE slug=? AND revision=? AND deleted_at IS NULL
 AND json_extract(realms,?)<>? AND (SELECT count(*) FROM suggestions WHERE author=? AND created>unixepoch()-60)<3
 ON CONFLICT(author,request_key) DO NOTHING RETURNING id`,
      )
      .bind(
        uid,
        d.position,
        body,
        d.key,
        slug,
        d.revision,
        "$[" + d.position + "].summary",
        body,
        uid,
      );
  } else return c.json({ error: "Yêu cầu không hợp lệ." }, 400);
  const [result] = await db.batch<{ id: number }>([write]);
  if (!result.results.length)
    return c.json(
      {
        error: "Nội dung trùng, đã thay đổi hoặc gửi quá nhanh. Kiểm tra lại và thử sau một phút.",
      },
      409,
    );
  return c.json({ id: result.results[0].id }, 201);
});

community.post("/comment/:action", async (c) => {
  const action = c.req.param("action"),
    db = c.env.DB,
    uid = c.get("viewer")!.id;
  const d = (await c.req.json<Record<string, unknown>>().catch(() => null)) ?? {};
  if (!positive(d?.id)) return c.json({ error: missing }, 400);
  const visible =
    "id=? AND deleted_at IS NULL AND EXISTS(SELECT 1 FROM guides g WHERE g.slug=comments.slug AND g.deleted_at IS NULL)";
  if (action === "delete") {
    const [r] = await db.batch([
      db
        .prepare(
          "UPDATE comments SET deleted_at=unixepoch(),removed_by=? WHERE " +
            visible +
            " AND (author=? OR ?=1)",
        )
        .bind(uid, d.id, uid, +c.get("admin")),
    ]);
    return r.meta.changes
      ? c.json({ ok: true })
      : c.json({ error: "Không thể xóa bình luận này." }, 403);
  }
  let write;
  if (action === "like" && key(d.key)) {
    write = db
      .prepare(
        `INSERT INTO comment_likes(comment_id,actor,request_key)
 SELECT id,?,? FROM comments WHERE ${visible} AND author<>?
 AND (SELECT count(*) FROM comment_likes WHERE actor=? AND created>unixepoch()-60)<30
 ON CONFLICT DO NOTHING`,
      )
      .bind(uid, d.key, d.id, uid, uid);
  } else if (action === "unlike" && positive(d.likeId)) {
    write = db
      .prepare(
        `UPDATE comment_likes SET removed_at=unixepoch()
 WHERE id=? AND actor=? AND removed_at IS NULL AND comment_id IN(SELECT id FROM comments WHERE ${visible})`,
      )
      .bind(d.likeId, uid, d.id);
  } else return c.json({ error: "Thao tác không hợp lệ." }, 400);
  const [, r] = await db.batch<{ likeId: number | null; likes: number }>([
    write,
    db
      .prepare(
        `SELECT likes,(SELECT id FROM comment_likes WHERE comment_id=comments.id AND actor=? AND removed_at IS NULL) AS likeId FROM comments WHERE ${visible} AND author<>?`,
      )
      .bind(uid, d.id, uid),
  ]);
  if (!r.results.length) return c.json({ error: "Không thể thích bình luận này." }, 400);
  if (action === "like" && !r.results[0].likeId) return c.json({ error: limit }, 429);
  return c.json(r.results[0]);
});

community.get("/queue", async (c) => {
  if (!c.get("admin")) return c.json({ error: denied }, 403);
  const db = c.env.DB;
  const [reports, suggestions] = await db.batch([
    db.prepare(`SELECT r.id,r.reason,c.body,g.title FROM reports r JOIN comments c ON c.id=r.comment_id JOIN guides g ON g.slug=c.slug
 WHERE r.status='pending' AND g.deleted_at IS NULL ORDER BY r.id LIMIT 20`),
    db.prepare(`SELECT s.id,s.summary,s.scope,g.slug,g.title,s.scope='realm' AND g.revision<>s.revision AS stale,
 CASE WHEN s.scope='realm' THEN json_extract(g.realms,'$['||s.position||'].name') END AS name,
 CASE WHEN s.scope='realm' THEN json_extract(g.realms,'$['||s.position||'].summary') END AS original
 FROM suggestions s JOIN guides g ON s.slug=g.slug WHERE s.status='pending' AND g.deleted_at IS NULL ORDER BY s.id LIMIT 20`),
  ]);
  return c.json({ reports: reports.results, suggestions: suggestions.results });
});

community.post("/review", async (c) => {
  if (!c.get("admin")) return c.json({ error: denied }, 403);
  const db = c.env.DB,
    uid = c.get("viewer")!.id,
    d = (await c.req.json<Record<string, unknown>>().catch(() => null)) ?? {};
  if (!positive(d?.id)) return c.json({ error: stale }, 400);
  let write;
  if (d.type === "report" && d.action === "remove") {
    write = db
      .prepare(
        `UPDATE comments SET deleted_at=unixepoch(),removed_by=? WHERE deleted_at IS NULL
 AND id=(SELECT comment_id FROM reports WHERE id=? AND status='pending')`,
      )
      .bind(uid, d.id);
  } else if (d.type === "report" && d.action === "dismiss") {
    write = db
      .prepare(
        "UPDATE reports SET status='dismissed',reviewer=?,reviewed_at=unixepoch() WHERE id=? AND status='pending'",
      )
      .bind(uid, d.id);
  } else if (d.type === "suggestion" && (d.action === "approve" || d.action === "reject")) {
    const accept = d.action === "approve";
    write = db
      .prepare(
        `UPDATE suggestions SET reviewer=?,reviewed_at=unixepoch(),status=? WHERE id=? AND status='pending'
 AND (?=0 OR (author<>? AND EXISTS(SELECT 1 FROM guides g WHERE g.slug=suggestions.slug AND g.deleted_at IS NULL AND (suggestions.scope='story' OR g.revision=suggestions.revision))))`,
      )
      .bind(uid, accept ? "approved" : "rejected", d.id, +accept, uid);
  } else return c.json({ error: "Yêu cầu không hợp lệ." }, 400);
  const [r] = await db.batch([write]);
  return r.meta.changes
    ? c.json({ ok: true })
    : c.json({ error: "Mục đã xử lý, đã đổi phiên bản hoặc bạn đang tự duyệt." }, 409);
});
community.get("/thresholds/:slug", async (c) => {
  if (!c.get("admin")) return c.json({ error: denied }, 403);
  const levels = await ladder(c.env.DB, c.req.param("slug"));
  return levels ? c.json(levels) : c.json({ error: closed }, 404);
});
community.post("/thresholds/:slug", async (c) => {
  if (!c.get("admin")) return c.json({ error: denied }, 403);
  const slug = c.req.param("slug"),
    db = c.env.DB,
    d = (await c.req.json<Record<string, unknown>>().catch(() => null)) ?? {};
  const levels = await ladder(db, slug);
  if (!levels || levels.revision !== d?.revision) return c.json({ error: stale }, 409);
  if (!validThresholds(d.thresholds, levels.names.length - 1))
    return c.json({ error: "Mốc đầu 10–20 điểm, mỗi khoảng sau phải lớn hơn khoảng trước." }, 400);
  const result = await db
    .prepare(
      "UPDATE guides SET thresholds=?,revision=revision+1,updated_by=? WHERE slug=? AND revision=? AND deleted_at IS NULL",
    )
    .bind(JSON.stringify(d.thresholds), c.get("viewer")!.id, slug, d.revision)
    .run();
  return result.meta.changes ? c.json({ ok: true }) : c.json({ error: stale }, 409);
});
