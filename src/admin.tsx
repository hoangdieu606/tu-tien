import { Hono, type Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { bodyLimit } from "hono/body-limit";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { type Guide, type Bindings, validGuide, saveGuide } from "./db/catalog";
import { Layout } from "./views/pages";

type Account = { id: number; email: string; subject: string; approved: number };
type Env = { Bindings: Bindings; Variables: { account: Account; isAdmin: boolean } };
export const admin = new Hono<Env>();
const cookie = "tt_editor",
  path = "/tu-tien/admin";
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
function local(c: Context<Env>) {
  return ["127.0.0.1", "localhost", "[::1]"].includes(new URL(c.req.url).hostname);
}
async function digest(value: string) {
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(raw), (b) => b.toString(16).padStart(2, "0")).join("");
}
admin.use("*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  if (c.req.method !== "GET" && c.req.header("Origin") !== new URL(c.req.url).origin)
    return c.json({ error: "Yêu cầu khác nguồn." }, 403);
  await next();
});
admin.get("/", (c) =>
  c.html(
    <Layout title="Biên tập" admin>
      <div
        class="wrap editing"
        data-client={c.env.GOOGLE_CLIENT_ID || ""}
        data-local={local(c) ? "yes" : "no"}
      >
        <h1>Biên tập</h1>
        <p id="status" role="status"></p>
        <section class="panel" id="signIn" hidden>
          <h2>Đăng nhập</h2>
          <p>Quản trị viên phê duyệt tài khoản trước khi bạn có thể sửa truyện và ảnh.</p>
          <div id="google"></div>
          {local(c) && (
            <form id="local">
              <label>
                Mã thử trên máy từ lệnh <code>npm run admin:local</code>
                <input name="ticket" type="password" required autocomplete="off" />
              </label>
              <button>Đăng nhập local</button>
            </form>
          )}
          {!c.env.GOOGLE_CLIENT_ID && !local(c) && <p>Chưa cấu hình đăng nhập Google.</p>}
        </section>
        <div id="profile" hidden>
          <span id="email"></span>
          <button id="logout">Đăng xuất</button>
        </div>
        <section class="panel" id="accounts" hidden>
          <h2>Quyền biên tập</h2>
          <div id="people"></div>
        </section>
        <section id="workspace" hidden>
          <label>
            Chọn truyện<select id="choose"></select>
          </label>
          <a class="primary onChart" id="view">
            Chỉnh trực tiếp trên biểu đồ ↗
          </a>
          <form id="guideForm">
            <details id="advanced">
              <summary>Quản lý truyện, thêm cờ và nhân vật</summary>
              <div id="fields" class="panel"></div>
              <section class="panel" id="portraits" hidden>
                <h2>Ảnh nhân vật</h2>
                <p>
                  Ảnh áp dụng cho nhân vật cùng tên ở mọi mốc trong truyện này. Khi chưa có ảnh,
                  vòng tròn hiển thị chữ.
                </p>
                <label>
                  Nhân vật<select id="who"></select>
                </label>
                <div id="portraitField"></div>
              </section>
              <h2>Cảnh giới</h2>
              <p>
                Mỗi cảnh giới có một biểu đồ. Thêm cờ theo thứ tự từ thấp đến cao, cờ cuối là đỉnh
                cao lúc này.
              </p>
              <div id="realms"></div>
              <button type="button" id="add">
                + Thêm cảnh giới
              </button>
            </details>
            <div class="save">
              <button id="save">Lưu và xuất bản</button>
            </div>
          </form>
        </section>
      </div>
    </Layout>,
  ),
);
admin.post("/login", bodyLimit({ maxSize: 8192 }), async (c) => {
  const db = c.env.DB;
  const data = await c.req.json<{ ticket?: string; credential?: string }>().catch(() => null);
  let id: number | undefined;

  if (local(c) && typeof data?.ticket === "string") {
    id =
      (await db
        .prepare(
          "DELETE FROM local_tickets WHERE digest=? AND expires>unixepoch() RETURNING editor_id",
        )
        .bind(await digest(data.ticket))
        .first<number>("editor_id")) ?? undefined;
  } else if (c.env.GOOGLE_CLIENT_ID && typeof data?.credential === "string") {
    const token = await jwtVerify(data.credential, googleKeys, {
      audience: c.env.GOOGLE_CLIENT_ID,
      issuer: ["accounts.google.com", "https://accounts.google.com"],
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub", "iat"],
    }).catch(() => null);
    const p = token?.payload;
    if (p?.email_verified === true && typeof p.email === "string" && p.sub) {
      const email = p.email.toLowerCase();
      // Google is authoritative for Gmail or a verified Workspace domain.
      if (!email.endsWith("@gmail.com") && !p.hd)
        return c.json({ error: "Cần tài khoản Gmail hoặc Google Workspace." }, 403);
      id =
        (await db
          .prepare(
            "INSERT INTO editors(subject,email) VALUES(?,?) ON CONFLICT(subject) DO UPDATE SET email=excluded.email RETURNING id",
          )
          .bind("google:" + p.sub, email)
          .first<number>("id")) ?? undefined;
    }
  }
  if (!id) return c.json({ error: "Đăng nhập không hợp lệ hoặc mã đã hết hạn." }, 401);
  const token = crypto.randomUUID() + crypto.randomUUID();
  const ttl = 8 * 3600;
  await db.batch([
    db.prepare("DELETE FROM editor_sessions WHERE expires<=unixepoch()"),
    db
      .prepare("INSERT INTO editor_sessions(digest,editor_id,expires) VALUES(?,?,unixepoch()+?)")
      .bind(await digest(token), id, ttl),
  ]);
  setCookie(c, cookie, token, {
    httpOnly: true,
    secure: !local(c),
    sameSite: "Strict",
    path,
    maxAge: ttl,
  });
  return c.json({ ok: true });
});
admin.post("/logout", async (c) => {
  const token = getCookie(c, cookie);
  if (token)
    await c.env.DB.prepare("DELETE FROM editor_sessions WHERE digest=?")
      .bind(await digest(token))
      .run();
  deleteCookie(c, cookie, { path });
  return c.json({ ok: true });
});
admin.use("*", async (c, next) => {
  const token = getCookie(c, cookie);
  const user =
    token &&
    (await c.env.DB.prepare(
      "SELECT e.id,e.subject,e.email,e.approved FROM editors e JOIN editor_sessions s ON e.id=s.editor_id WHERE s.digest=? AND s.expires>unixepoch()",
    )
      .bind(await digest(token))
      .first<Account>());
  if (!user || (user.subject.startsWith("local:") && !local(c))) {
    if (c.req.method === "GET" && c.req.path === path + "/capabilities")
      return c.json({ canEdit: false });
    return c.json({ error: "Cần đăng nhập." }, 401);
  }
  const isAdmin =
    user.subject === "local:admin" ||
    (user.subject.startsWith("google:") && user.email === c.env.ADMIN_EMAIL?.trim().toLowerCase());
  c.set("account", user);
  c.set("isAdmin", isAdmin);
  await next();
});
admin.get("/capabilities", (c) =>
  c.json({ canEdit: c.get("isAdmin") || !!c.get("account").approved }),
);
admin.get("/me", async (c) => {
  const u = c.get("account");
  const isAdmin = c.get("isAdmin");
  const people = isAdmin
    ? (
        await c.env.DB.prepare(
          "SELECT id,email,approved FROM editors WHERE id<>? AND subject<>'local:admin' ORDER BY approved,id DESC LIMIT 200",
        )
          .bind(u.id)
          .all()
      ).results
    : [];
  return c.json({ email: u.email, isAdmin, canEdit: isAdmin || !!u.approved, people });
});
admin.post("/approve", bodyLimit({ maxSize: 1024 }), async (c) => {
  if (!c.get("isAdmin")) return c.json({ error: "Chỉ quản trị viên được cấp quyền." }, 403);
  const data = await c.req.json<{ id: number; approved: boolean }>().catch(() => null);
  const id = c.get("account").id;
  if (
    !data ||
    !Number.isSafeInteger(data.id) ||
    data.id === id ||
    typeof data.approved !== "boolean"
  )
    return c.json({ error: "Tài khoản không hợp lệ." }, 400);
  const result = await c.env.DB.prepare(
    "UPDATE editors SET approved=?,reviewed_by=?,reviewed_at=unixepoch() WHERE id=? AND subject<>'local:admin'",
  )
    .bind(+data.approved, id, data.id)
    .run();
  return result.meta.changes
    ? c.json({ ok: true })
    : c.json({ error: "Không tìm thấy tài khoản." }, 404);
});
admin.use("*", async (c, next) => {
  if (!c.get("isAdmin") && !c.get("account").approved)
    return c.json({ error: "Tài khoản chưa có quyền biên tập." }, 403);
  await next();
});
admin.post("/guide", bodyLimit({ maxSize: 200000 }), async (c) => {
  const data = await c.req.json<Guide>().catch(() => null);
  if (!data || !validGuide(data))
    return c.json(
      { error: "Kiểm tra đường dẫn, tên cảnh giới, các tiểu cảnh và nội dung đã nhập." },
      400,
    );
  if (!(await saveGuide(c.env.DB, data, c.get("account").id)))
    return c.json({ error: "Truyện đã tồn tại hoặc vừa thay đổi. Mở lại để tránh ghi đè." }, 409);
  return c.json({ revision: data.revision + 1 });
});
admin.post(
  "/image",
  bodyLimit({
    maxSize: 2 * 1024 * 1024,
    onError: (c) => c.json({ error: "Ảnh vượt quá 2 MB." }, 413),
  }),
  async (c) => {
    const bytes = new Uint8Array(await c.req.arrayBuffer());
    const starts = (s: string, from = 0) =>
      Array.from(s).every((v, i) => bytes[i + from] === v.charCodeAt(0));
    const kind =
      starts("RIFF") && starts("WEBPVP8", 8)
        ? "webp"
        : starts("\x89PNG\r\n\x1a\n") && starts("IHDR", 12)
          ? "png"
          : starts("\xff\xd8\xff")
            ? "jpg"
            : null;
    if (!kind || bytes.length < 32)
      return c.json({ error: "Chỉ nhận ảnh WebP, PNG và JPEG." }, 415);
    const key = crypto.randomUUID() + "." + kind;
    await c.env.IMAGES.put(key, bytes, {
      httpMetadata: { contentType: kind === "jpg" ? "image/jpeg" : "image/" + kind },
    });
    return c.json({ key });
  },
);
