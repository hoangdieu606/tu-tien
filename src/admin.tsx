import { backgrounds, validBanner, type Backgrounds } from "./db/banner";
import { imageBase, imageCache, imageKind } from "./images";
import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { bodyLimit } from "hono/body-limit";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { type Guide, type Bindings, validGuide, saveGuide } from "./db/catalog";
import { PublicSettings } from "./views/image";
import { Layout, Icon } from "./views/pages";

import { type Account, account, administrator, local, cookie, path, digest } from "./session";
type Env = { Bindings: Bindings; Variables: { account: Account; isAdmin: boolean } };
export const admin = new Hono<Env>();
const genders = ["Nam", "Nữ", "Khác", "Không muốn chia sẻ"];
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
admin.use("*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  if (c.req.method !== "GET" && c.req.header("Origin") !== new URL(c.req.url).origin)
    return c.json({ error: "Yêu cầu khác nguồn." }, 403);
  await next();
});
admin.get("/", (c) =>
  c.html(
    <PublicSettings.Provider
      value={{
        media: imageBase(c.req.url, c.env.IMAGE_ORIGIN),
        local: local(c),
        client: c.env.GOOGLE_CLIENT_ID || "",
        turnstile: c.env.TURNSTILE_SITE_KEY || "",
      }}
    >
      <Layout title="Biên tập" admin>
        <div
          class="wrap editing"
          data-client={c.env.GOOGLE_CLIENT_ID || ""}
          data-session={getCookie(c, cookie) ? "yes" : "no"}
          data-media={imageBase(c.req.url, c.env.IMAGE_ORIGIN)}
          data-local={local(c) ? "yes" : "no"}
        >
          <div class="editorHead">
            <h1>Biên tập</h1>
            <div id="profile" hidden>
              <button
                hidden
                id="toggleAppearance"
                aria-controls="appearanceSettings"
                aria-expanded="false"
                aria-label="Cài đặt giao diện"
                title="Cài đặt giao diện"
              >
                <Icon i="landscape" />
              </button>
              <button id="logout" aria-label="Đăng xuất" title="Đăng xuất">
                <Icon i="logout" />
              </button>
            </div>
          </div>
          <p id="status" role="status"></p>
          <form class="panel" id="application" hidden>
            <h2>Xin quyền biên tập</h2>
            <p id="applicationIntro">
              Quản trị viên sẽ xem đơn trước khi cấp quyền sửa nội dung và hình ảnh.
            </p>
            <label>
              Họ và tên
              <input name="fullName" required maxlength={100} autocomplete="name" />
            </label>
            <div class="personalInfo">
              <label>
                Tuổi
                <input
                  type="number"
                  name="age"
                  inputmode="numeric"
                  required
                  min={1}
                  max={120}
                  step={1}
                />
              </label>
              <label>
                Giới tính
                <select name="gender" required>
                  <option value="">Chọn giới tính</option>
                  {genders.map((value) => (
                    <option value={value}>{value}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Tại sao bạn muốn biên tập nội dung?
              <textarea
                name="reason"
                rows={4}
                maxlength={1000}
                required
                placeholder="Bạn muốn đóng góp cho truyện nào và có thể giúp gì?"
              ></textarea>
            </label>
            <small>
              Chỉ quản trị viên xem được đơn và email của bạn. Vui lòng không ghi số điện thoại hay
              địa chỉ.
            </small>
            <div id="applicationError" role="alert"></div>
            <button id="requestAccess" class="primary" type="submit">
              Gửi đơn xin quyền
            </button>
          </form>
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
            <section hidden id="appearanceSettings">
              <form id="bannerForm">
                <h2>Ảnh nền trang chủ</h2>
                <p>
                  Ảnh chỉ phủ tiêu đề và ô tìm kiếm. Nếu chỉ có một ảnh, cả hai màn hình sẽ dùng ảnh
                  đó.
                </p>
                <div id="bannerEditors"></div>
                <div role="status" id="bannerNotice"></div>
                <div class="bannerActions">
                  <button type="button" id="resetBanners">
                    Khôi phục mặc định
                  </button>
                  <button class="primary" id="saveBanners" disabled>
                    Lưu giao diện
                  </button>
                </div>
              </form>
            </section>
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
          <details id="moderation" hidden>
            <summary>Kiểm duyệt bình luận và đề xuất</summary>
            <div id="queue"></div>
          </details>
          <details id="tuning" hidden>
            <summary>Ngưỡng Tu vi của truyện đang chọn</summary>
            <div id="thresholdForm"></div>
          </details>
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
      </Layout>
    </PublicSettings.Provider>,
  ),
);
function googleAvatar(value: unknown) {
  if (typeof value !== "string" || value.length > 1024 || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !/^lh[0-9]+\.googleusercontent\.com$/.test(url.hostname)
  )
    return null;
  return url.href;
}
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
      const name =
        typeof p.name === "string" && !p.name.includes("@")
          ? p.name.trim().replace(/\s+/g, " ").slice(0, 80)
          : "";
      // Google is authoritative for Gmail or a verified Workspace domain.
      const trusted = email.endsWith("@gmail.com") || !!p.hd;
      id =
        (await db
          .prepare(
            `INSERT INTO editors(subject,email,trusted_email,requested,display_name,avatar) VALUES(?,?,?,0,?,?)
             ON CONFLICT(subject) DO UPDATE SET email=excluded.email,trusted_email=excluded.trusted_email,
               display_name=excluded.display_name,avatar=excluded.avatar
             RETURNING id`,
          )
          .bind("google:" + p.sub, email, +trusted, name || null, googleAvatar(p.picture))
          .first<number>("id")) ?? undefined;
    }
  }
  if (!id) return c.json({ error: "Đăng nhập không hợp lệ hoặc mã đã hết hạn." }, 401);
  const token = crypto.randomUUID() + crypto.randomUUID();
  const ttl = 30 * 24 * 3600;
  await db.batch([
    db.prepare("DELETE FROM editor_sessions WHERE expires<=unixepoch()"),
    db
      .prepare("INSERT INTO editor_sessions(digest,editor_id,expires) VALUES(?,?,unixepoch()+?)")
      .bind(await digest(token), id, ttl),
  ]);
  const options = { secure: !local(c), sameSite: "Strict" as const, path, maxAge: ttl };
  setCookie(c, cookie, token, { ...options, httpOnly: true });
  // Just a hint for the public UI. Authentication always uses the HttpOnly token.
  setCookie(c, "tt_signed_in", "1." + crypto.randomUUID(), options);
  return c.json({ ok: true });
});
admin.post("/logout", async (c) => {
  const token = getCookie(c, cookie);
  if (token)
    await c.env.DB.prepare("DELETE FROM editor_sessions WHERE digest=?")
      .bind(await digest(token))
      .run();
  deleteCookie(c, cookie, { path });
  deleteCookie(c, "tt_signed_in", { path });
  return c.json({ ok: true });
});
admin.use("*", async (c, next) => {
  const user = await account(c);
  if (!user) {
    return c.json({ error: "Cần đăng nhập." }, 401);
  }
  const isAdmin = administrator(user, c.env);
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
          `SELECT e.id,e.email,e.approved,a.full_name AS fullName,a.age,a.gender,a.reason
           FROM editors e LEFT JOIN editor_applications a ON a.editor_id=e.id
           WHERE e.requested=1 AND e.id<>? AND e.subject<>'local:admin'
           ORDER BY e.approved,e.id DESC LIMIT 200`,
        )
          .bind(u.id)
          .all()
      ).results
    : [];
  const hasApplication =
    !isAdmin &&
    !u.approved &&
    !!u.requested &&
    !!(await c.env.DB.prepare("SELECT 1 FROM editor_applications WHERE editor_id=?")
      .bind(u.id)
      .first());
  return c.json({
    hasApplication,
    email: u.email,
    isAdmin,
    canEdit: isAdmin || !!u.approved,
    requested: !!u.requested,
    people,
  });
});
admin.post(
  "/request",
  bodyLimit({ maxSize: 8192, onError: (c) => c.json({ error: "Đơn quá dài." }, 413) }),
  async (c) => {
    const user = c.get("account");
    if (c.get("isAdmin") || user.approved)
      return c.json({ error: "Bạn đã có quyền biên tập." }, 409);
    const data = await c.req.json<Record<string, unknown>>().catch(() => null);
    const fullName = typeof data?.fullName === "string" ? data.fullName.trim() : "";
    const reason = typeof data?.reason === "string" ? data.reason.trim() : "";
    const age = data?.age,
      gender = data?.gender;
    if (!fullName || fullName.length > 100 || /[\u0000-\u001f]/.test(fullName))
      return c.json({ error: "Hãy nhập họ và tên, tối đa 100 ký tự." }, 400);
    if (typeof age !== "number" || !Number.isInteger(age) || age < 1 || age > 120)
      return c.json({ error: "Tuổi phải là số nguyên từ 1 đến 120." }, 400);
    if (typeof gender !== "string" || !genders.includes(gender))
      return c.json({ error: "Hãy chọn một mục giới tính." }, 400);
    if (!reason || reason.length > 1000 || reason.includes("\0"))
      return c.json({ error: "Hãy nhập lý do xin quyền, tối đa 1.000 ký tự." }, 400);
    const result = await c.env.DB.prepare(
      `INSERT INTO editor_applications(editor_id,full_name,age,gender,reason)
     SELECT id,?,?,?,? FROM editors WHERE id=? AND approved=0
     ON CONFLICT(editor_id) DO NOTHING`,
    )
      .bind(fullName, age, gender, reason, user.id)
      .run();
    if (!result.meta.changes)
      return c.json({ error: "Đã có đơn hoặc quyền biên tập. Hãy tải lại trang." }, 409);
    return c.json({ ok: true });
  },
);
admin.use("/backgrounds", async (c, next) => {
  if (!c.get("isAdmin")) return c.json({ error: "Chỉ quản trị viên được cài đặt giao diện." }, 403);
  await next();
});
admin.get("/backgrounds", async (c) => c.json(await backgrounds(c.env.DB)));
admin.post("/backgrounds", bodyLimit({ maxSize: 2048 }), async (c) => {
  const data = await c.req.json<Backgrounds>().catch(() => null);
  if (
    !data ||
    !Number.isSafeInteger(data.revision) ||
    !validBanner(data.mobile) ||
    !validBanner(data.desktop)
  )
    return c.json({ error: "Cấu hình ảnh nền không hợp lệ." }, 400);
  const images = [data.mobile, data.desktop];
  const keys = [...new Set(images.flatMap((b) => (b ? [b.key] : [])))];
  const exists = await Promise.all(keys.map((k) => c.env.IMAGES.head(k)));
  if (exists.some((image) => !image))
    return c.json({ error: "Không tìm thấy ảnh trong kho." }, 400);
  const settings = images.map((b) =>
    b ? JSON.stringify({ key: b.key, dark: b.dark, x: b.x, y: b.y }) : null,
  );
  const saved = await c.env.DB.prepare(
    "UPDATE library_banner SET mobile=?,desktop=?,revision=revision+1 WHERE id=1 AND revision=? RETURNING revision",
  )
    .bind(...settings, data.revision)
    .first();
  if (!saved) return c.json({ error: "Giao diện đã thay đổi. Hãy tải lại trang." }, 409);
  return c.json(saved);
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
    "UPDATE editors SET approved=?,reviewed_by=?,reviewed_at=unixepoch() WHERE id=? AND requested=1 AND subject<>'local:admin'",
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
  const crowded =
    Array.isArray(data?.realms) &&
    data.realms.find((r) => r?.stages?.length && r.stages.length > 6);
  if (crowded)
    return c.json(
      {
        error:
          "Mỗi đại cảnh giới có tối đa 6 cờ. Hãy rút gọn tab " +
          String(crowded.name).slice(0, 55) +
          ".",
      },
      400,
    );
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
      httpMetadata: {
        cacheControl: imageCache,
        contentType: kind === "jpg" ? "image/jpeg" : "image/" + kind,
      },
    });
    return c.json({ key });
  },
);
