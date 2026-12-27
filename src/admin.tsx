import { imageKind } from "./images";
import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { bodyLimit } from "hono/body-limit";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { type Guide, type Bindings, validGuide, saveGuide } from "./db/catalog";
import { Layout, Icon } from "./views/pages";

import { type Account, account, local, cookie, path, digest } from "./session";
type Env = { Bindings: Bindings; Variables: { account: Account; isAdmin: boolean } };
export const admin = new Hono<Env>();
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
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
        <div class="editorHead">
          <h1>Biên tập</h1>
          <div id="profile" hidden>
            <span id="email"></span>
            <button id="logout">Đăng xuất</button>
          </div>
        </div>
        <p id="status" role="status"></p>
        <button id="requestAccess" hidden>
          Yêu cầu quyền biên tập
        </button>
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
              <button class="primary">Đăng nhập local</button>
            </form>
          )}
          {!c.env.GOOGLE_CLIENT_ID && !local(c) && <p>Chưa cấu hình đăng nhập Google.</p>}
        </section>
        <section id="workspace" hidden>
          <div class="bookPicker">
            <select id="choose" aria-label="Chọn truyện"></select>
            <button id="importStory" type="button" hidden>
              Nhập từ AI
            </button>
            <a id="view" target="_blank" rel="noopener">
              Xem truyện ↗
            </a>
          </div>
          <form id="guideForm">
            <div class="editorTabs" role="group" aria-label="Mục biên tập">
              <button type="button" aria-controls="fields" aria-pressed="true">
                <Icon i="book" /> Truyện
              </button>
              <button type="button" aria-controls="realms" aria-pressed="false">
                <Icon i="layers" /> Cảnh giới
              </button>
              <button type="button" aria-controls="portraits" aria-pressed="false">
                <Icon i="person" /> Nhân vật
              </button>
            </div>
            <section id="fields" class="sheet"></section>
            <section id="realms" class="sheet" hidden></section>
            <section id="portraits" class="sheet" hidden>
              <div class="picker">
                <select id="who" aria-label="Chọn nhân vật"></select>
                <button type="button" id="newPerson">
                  + Thêm nhân vật
                </button>
              </div>
              <div id="personFields"></div>
            </section>
            <div class="save">
              <span id="state"></span>
              <button id="save" class="primary">
                Lưu và xuất bản
              </button>
            </div>
          </form>
          <dialog id="aiDialog" aria-labelledby="aiTitle">
            <form id="aiForm">
              <h2 id="aiTitle">Nhập truyện từ AI</h2>
              <section>
                <h3>1. Lấy prompt</h3>
                <p id="promptFor"></p>
                <button type="button" id="copyPrompt">
                  Sao chép prompt
                </button>
                <span id="copyResult" role="status"></span>
                <details id="promptDetails">
                  <summary>Xem prompt</summary>
                  <textarea id="promptText" aria-label="Prompt cho AI" readonly></textarea>
                </details>
              </section>
              <section>
                <h3>
                  <label for="aiData">2. Dán JSON từ AI</label>
                </h3>
                <textarea
                  id="aiData"
                  required
                  spellcheck={false}
                  placeholder="Dán toàn bộ câu trả lời dạng JSON vào đây"
                ></textarea>
                <p id="aiPreview" role="status"></p>
                <p>
                  Nội dung sẽ thay phần chữ và các cảnh giới trong bản nháp mới. Hãy đối chiếu với
                  nguyên tác trước khi xuất bản.
                </p>
              </section>
              <div class="actions">
                <button type="button" id="cancelImport">
                  Đóng
                </button>
                <button class="primary" id="applyImport" disabled>
                  Điền vào bản nháp
                </button>
              </div>
            </form>
          </dialog>
          <dialog id="addPerson" aria-labelledby="addTitle">
            <form id="personForm">
              <h2 id="addTitle">Thêm nhân vật</h2>
              <label>
                Tên nhân vật
                <input name="name" required maxlength={80} list="names" autocomplete="off" />
              </label>
              <datalist id="names"></datalist>
              <label>
                Cảnh giới<select name="place" required></select>
              </label>
              <details>
                <summary>
                  Thông tin thêm <small>(không bắt buộc)</small>
                </summary>
                <label>
                  Thế lực
                  <input name="faction" maxlength={140} />
                </label>
                <label>
                  Mô tả<textarea name="desc" maxlength={1200}></textarea>
                </label>
              </details>
              <p id="addError" role="alert"></p>
              <div class="actions">
                <button type="button" id="cancelPerson">
                  Hủy
                </button>
                <button class="primary">Thêm nhân vật</button>
              </div>
            </form>
          </dialog>
        </section>
        <details id="trash" hidden>
          <summary>Thùng rác</summary>
          <div id="deletedBooks"></div>
        </details>
        <details id="accounts" hidden>
          <summary>
            Quyền biên tập <span id="pending"></span>
          </summary>
          <div id="people"></div>
        </details>
      </div>
    </Layout>,
  ),
);
admin.post("/login", bodyLimit({ maxSize: 8192 }), async (c) => {
  const db = c.env.DB;
  const data = await c.req
    .json<{ ticket?: string; credential?: string; reader?: boolean }>()
    .catch(() => null);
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
      const trusted = email.endsWith("@gmail.com") || !!p.hd;
      id =
        (await db
          .prepare(
            `INSERT INTO editors(subject,email,trusted_email,requested) VALUES(?,?,?,?)
             ON CONFLICT(subject) DO UPDATE SET email=excluded.email,trusted_email=excluded.trusted_email,
             requested=MAX(editors.requested,excluded.requested) RETURNING id`,
          )
          .bind("google:" + p.sub, email, +trusted, data.reader === true ? 0 : 1)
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
  const user = await account(c);
  if (!user) {
    return c.json({ error: "Cần đăng nhập." }, 401);
  }
  const isAdmin =
    user.subject === "local:admin" ||
    (user.subject.startsWith("google:") &&
      !!user.trusted_email &&
      user.email === c.env.ADMIN_EMAIL?.trim().toLowerCase());
  c.set("account", user);
  c.set("isAdmin", isAdmin);
  await next();
});
admin.get("/me", async (c) => {
  const u = c.get("account");
  const isAdmin = c.get("isAdmin");
  const people = isAdmin
    ? (
        await c.env.DB.prepare(
          "SELECT id,email,approved FROM editors WHERE requested=1 AND id<>? AND subject<>'local:admin' ORDER BY approved,id DESC LIMIT 200",
        )
          .bind(u.id)
          .all()
      ).results
    : [];
  return c.json({
    email: u.email,
    isAdmin,
    canEdit: isAdmin || !!u.approved,
    requested: !!u.requested,
    people,
  });
});
admin.post("/request", async (c) => {
  await c.env.DB.prepare("UPDATE editors SET requested=1 WHERE id=?")
    .bind(c.get("account").id)
    .run();
  return c.json({ ok: true });
});
admin.get("/trash", async (c) => {
  if (!c.get("isAdmin")) return c.json({ error: "Chỉ quản trị viên được xem thùng rác." }, 403);
  const { results } = await c.env.DB.prepare(
    "SELECT slug,title,revision FROM guides WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC",
  ).all();
  return c.json({ items: results });
});
admin.post("/trash", bodyLimit({ maxSize: 1024 }), async (c) => {
  if (!c.get("isAdmin"))
    return c.json({ error: "Chỉ quản trị viên được xóa hoặc khôi phục truyện." }, 403);
  const data = await c.req
    .json<{ slug: string; revision: number; remove: boolean }>()
    .catch(() => null);
  if (
    !data ||
    typeof data.slug !== "string" ||
    !Number.isSafeInteger(data.revision) ||
    typeof data.remove !== "boolean"
  )
    return c.json({ error: "Thông tin truyện không hợp lệ." }, 400);
  const change = await c.env.DB.prepare(
    `UPDATE guides SET deleted_at=?,revision=revision+1,updated_by=? WHERE slug=? AND revision=? AND deleted_at IS ${data.remove ? "NULL" : "NOT NULL"}`,
  )
    .bind(
      data.remove ? Math.floor(Date.now() / 1000) : null,
      c.get("account").id,
      data.slug,
      data.revision,
    )
    .run();
  return change.meta.changes
    ? c.json({ ok: true })
    : c.json({ error: "Truyện đã thay đổi. Tải lại trước khi thực hiện." }, 409);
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
  const data = await c.req.json<Guide & { originalSlug?: string }>().catch(() => null);
  if (!data || !validGuide(data))
    return c.json(
      { error: "Kiểm tra đường dẫn, tên cảnh giới, các tiểu cảnh và nội dung đã nhập." },
      400,
    );
  const original = data.originalSlug ?? data.slug;
  if (original !== data.slug) {
    if (!c.get("isAdmin")) return c.json({ error: "Chỉ quản trị viên được đổi đường dẫn." }, 403);
    if (!data.revision || typeof original !== "string" || !original || original.length > 80)
      return c.json({ error: "Đường dẫn gốc không hợp lệ." }, 400);
  }
  if (!(await saveGuide(c.env.DB, data, c.get("account").id, original)))
    return c.json(
      {
        error:
          "Đường dẫn đã được dùng, đã giữ chỗ cho liên kết cũ hoặc truyện vừa thay đổi. Hãy kiểm tra lại.",
      },
      409,
    );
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
    const kind = imageKind(bytes);
    if (!kind) return c.json({ error: "Chỉ nhận ảnh WebP, PNG và JPEG." }, 415);
    const key = crypto.randomUUID() + "." + kind;
    await c.env.IMAGES.put(key, bytes, {
      httpMetadata: { contentType: kind === "jpg" ? "image/jpeg" : "image/" + kind },
    });
    return c.json({ key });
  },
);
