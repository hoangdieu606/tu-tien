import type { Backgrounds, Banner } from "../db/banner";
import { StoryImage, PublicSettings } from "./image";
import { Timeline } from "./timeline";
import { type Child, useContext } from "hono/jsx";
import { raw } from "hono/html";
import { type Story, type Realm, type getStories } from "../db/catalog";
const base = "/tu-tien/";
const paths = {
  logout: "M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M9 12h12m-5-5 5 5-5 5",
  settings:
    "M10 2h4l.6 2.5 2.1 1.2 2.5-.7 2 3.5-1.8 1.8v3.4l1.8 1.8-2 3.5-2.5-.7-2.1 1.2L14 22h-4l-.6-2.5-2.1-1.2-2.5.7-2-3.5 1.8-1.8v-3.4L2.8 8.5l2-3.5 2.5.7 2.1-1.2ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  edit: "M15 5l4 4M4 20l4-1L21 6l-4-4L4 15Z",
  chat: "M21 11a9 8 0 0 1-9 8H5l-3 2 1.5-6A9 8 0 1 1 21 11ZM8 10h8M8 13h4",
  star: "M12 2c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10Z",
  heart: "M12 21 3.8 13C-2 7 5.6-1 12 5.8 18.4-1 26 7 20.2 13Z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  person: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
  layers: "M2 7l10-5 10 5-10 5-10-5M2 12l10 5 10-5M2 17l10 5 10-5",
  controls:
    "M3 7h3m6 0h9M3 17h9m6 0h3M6 7a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
  next: "M9 5l7 7-7 7",
  close: "M6 6l12 12M6 18L18 6",
};
export function Icon({ i }: { i: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.65"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d={paths[i]} />
    </svg>
  );
}
export function Layout({
  title,
  description = "",
  slug,
  children,
  theme = "jade",
  admin = false,
  home = false,
}: {
  title: string;
  description?: string;
  slug?: string;
  children: Child;
  theme?: "jade" | "gold";
  admin?: boolean;
  home?: boolean;
}) {
  const settings = useContext(PublicSettings);
  return (
    <>
      {raw("<!DOCTYPE html>")}
      <html lang="vi">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width,initial-scale=1" />
          <title>{title} · Tu Tiên</title>
          <meta name="description" content={description} />
          {slug || home ? (
            <link rel="canonical" href={"https://iqviet.net" + base + (slug || "")} />
          ) : (
            <meta name="robots" content="noindex" />
          )}
          <link rel="icon" href={base + "assets/mark.svg"} />
          <link rel="stylesheet" href={base + "assets/fonts/fonts.css"} />
          <link rel="stylesheet" href={base + "assets/site.css"} />
          <link rel="stylesheet" href={base + "assets/community.css"} />
          <script type="module" src={base + "assets/community.js"}></script>
          {admin && <link rel="stylesheet" href={base + "assets/admin.css"} />}
          {slug && <link rel="stylesheet" href={base + "assets/timeline.css"} />}
          <script defer src={base + "assets/site.js"}></script>
          <script type="module" src={base + "assets/hearts.js"}></script>
          {admin && <script type="module" src={base + "assets/admin.js"}></script>}
        </head>
        <body class={slug ? theme : undefined}>
          <header>
            <div class="wrap bar">
              <a href={base} class="brand">
                <svg viewBox="0 0 48 42" aria-hidden="true" fill="currentColor">
                  <circle cx="31" cy="9" r="6" />
                  <path d="M1 34 20 5l6 12-3-2-3-4-4 12 4-3-8 11 8-5-2 5 13-15 15 19-13-8 3 5-6-3-7 7-7-2-14 4 8-10Z" />
                </svg>
                Tu Tiên
              </a>
              <nav>
                <a href={base}>
                  <Icon i="book" />
                  <span>Thư viện</span>
                </a>
                <button id="lookup" aria-label="Tìm truyện">
                  <Icon i="search" />
                  <span>Tìm truyện</span>
                </button>

                <button id="account" aria-label="Đăng nhập" aria-haspopup="dialog">
                  <Icon i="person" />
                  <span id="accountLabel">Đăng nhập</span>
                </button>
              </nav>
            </div>
          </header>
          <main>{children}</main>

          <>
            <dialog
              id="accountDialog"
              data-client={settings.client}
              data-local={settings.local ? "yes" : "no"}
              aria-labelledby="accountTitle"
            >
              <form method="dialog">
                <button class="close" aria-label="Đóng">
                  <Icon i="close" />
                </button>
              </form>
              <h2 id="accountTitle">Đăng nhập</h2>
              <div id="accountIdentity">
                <div>
                  <strong id="accountName"></strong>
                  <span class="badge" id="accountRealm"></span>
                  <p id="accountInfo"></p>
                </div>
              </div>
              <div id="readerGoogle"></div>
              <form id="readerLocal" hidden>
                <label>
                  Mã thử từ npm run admin:local
                  <input type="password" name="ticket" required autocomplete="off" />
                </label>
                <button class="primary">Đăng nhập local</button>
              </form>
              <div id="accountMenu" hidden>
                <button id="myPoints">
                  <Icon i="star" />
                  Tu vi<span id="accountPoints"></span>
                  <Icon i="next" />
                </button>
                <button id="suggest">
                  <Icon i="edit" />
                  Đề xuất sửa
                  <Icon i="next" />
                </button>
                <a href={base + "admin"}>
                  <Icon i="controls" />
                  Biên tập
                  <Icon i="next" />
                </a>
              </div>
              <button hidden id="readerLogout" class="primary">
                Đăng xuất
              </button>
              <p role="alert" id="accountError"></p>
            </dialog>
            <dialog
              id="compose"
              class="community-modal"
              aria-labelledby="composeTitle"
              data-key={settings.turnstile}
            >
              <form method="dialog">
                <button class="close" aria-label="Đóng">
                  <Icon i="close" />
                </button>
              </form>
              <h2 id="composeTitle">Đề xuất sửa</h2>
              <form id="submitText">
                <label id="storyField">
                  Chọn bài<select id="proposalStory" required></select>
                </label>
                <label>
                  <span id="textLabel">Mô tả</span>
                  <textarea id="messageText" required rows={5} maxlength={1200}></textarea>
                </label>
                <div id="challenge"></div>
                <p id="sendError" role="alert"></p>
                <button class="primary" id="submitMessage">
                  Gửi đề xuất
                </button>
              </form>
            </dialog>
            <dialog id="cultivation" aria-labelledby="cultivationTitle" class="community-modal">
              <form method="dialog">
                <button class="close" aria-label="Đóng">
                  <Icon i="close" />
                </button>
              </form>
              <button id="pointsBack" aria-label="Quay lại tài khoản">
                <Icon i="next" />
              </button>
              <h2 id="cultivationTitle">Tu vi của tôi</h2>
              <div id="pointsBody" aria-live="polite"></div>
            </dialog>
            <div role="status" id="heartMessage"></div>
          </>
          <dialog id="searchBox" aria-labelledby="searchTitle">
            <form method="dialog">
              <button class="close" aria-label="Đóng">
                <Icon i="close" />
              </button>
            </form>
            <h2 id="searchTitle">Tìm truyện</h2>
            <Search q="" />
          </dialog>
        </body>
      </html>
    </>
  );
}
function Search({ q }: { q: string }) {
  return (
    <form role="search" action={base}>
      <input
        type="search"
        name="q"
        value={q}
        maxlength={100}
        placeholder="Nhập tên truyện…"
        aria-label="Tên truyện"
      />
      <button class="primary">Tìm kiếm</button>
    </form>
  );
}
function Heart({ slug, hearts, title }: { slug: string; hearts: number; title: string }) {
  return (
    <button
      class="heart"
      type="button"
      data-slug={slug}
      data-title={title}
      aria-pressed="false"
      aria-label={"Thả tim cho " + title}
      disabled
    >
      <Icon i="heart" />
      <span>{hearts}</span>
    </button>
  );
}
function bannerStyle(media: string, device: string, image: Banner | null) {
  if (!image) return "";
  return (
    "--" +
    device +
    "-image:url(" +
    media +
    image.key +
    ");--" +
    device +
    "-position:" +
    image.x +
    "% " +
    image.y +
    "%;--" +
    device +
    "-dark:" +
    image.dark / 100 +
    ";"
  );
}
export function Library({
  banners,
  q,
  after,
  items,
  next,
}: { q: string; after: string; banners: Backgrounds } & Awaited<ReturnType<typeof getStories>>) {
  const { media } = useContext(PublicSettings);
  const custom = banners.mobile || banners.desktop;
  const style = custom
    ? bannerStyle(media, "mobile", banners.mobile || custom) +
      bannerStyle(media, "desktop", banners.desktop || custom)
    : undefined;
  return (
    <Layout
      title="Thư viện truyện tu tiên"
      description="Tra cứu hệ thống cảnh giới, tiểu cảnh giới và hành trình đột phá của nhân vật chính trong từng bộ truyện tu tiên."
      home={!q && !after && items.length > 0}
    >
      <section class="shelf">
        <div class="shelfHero" style={style}>
          <h1>Thư viện truyện tu tiên</h1>
          <p>Tra cứu cảnh giới và hành trình đột phá của nhân vật.</p>
          <Search q={q} />
        </div>
        <div class="wrap catalog">
          <div class="catalogHead">
            <h2>{q ? "Kết quả tìm kiếm" : "Danh sách truyện"}</h2>
            {(q || after) && <a href={base}>Xem tất cả</a>}
          </div>
          <div id="ranking" data-paged={next || after ? "yes" : "no"}>
            {items.map((s) => (
              <article class="rankRow" data-rank={s.rank}>
                <a class="book" href={base + s.slug}>
                  <span class="rank" aria-label={"Hạng " + s.rank}>
                    {s.rank}
                  </span>
                  <StoryImage file={s.cover} />
                  <div>
                    <h3>{s.title}</h3>
                    <p>{s.author}</p>
                    <small>
                      {s.hero} · {s.count} đại cảnh giới
                    </small>
                  </div>
                </a>
                <Heart {...s} />
              </article>
            ))}
          </div>
          {!items.length && <p>{q ? "Không tìm thấy truyện phù hợp." : "Chưa có truyện nào."}</p>}
          {next && <a href={base + "?" + new URLSearchParams({ q, after: next })}>Xem thêm</a>}
        </div>
      </section>
    </Layout>
  );
}
function Info({ r, i, hero }: { r: Realm; i: number; hero: string }) {
  const milestone = r.stages?.find((stage) =>
    stage.characters.some((person) => person.name === hero),
  );
  return (
    <article class="detail">
      <div class="text">
        <h3>
          {r.image.startsWith("orb-") ? (
            <i aria-hidden="true" class={"orb " + r.image} />
          ) : (
            <StoryImage className="orb" file={r.image} />
          )}
          <span>{String(i + 1).padStart(2, "0")}</span>
          {r.name}
        </h3>
        <p>{r.summary}</p>
        {r.levels.length ? (
          <ul aria-label="Tiểu cảnh giới">
            {r.levels.map((l) => (
              <li>{l}</li>
            ))}
          </ul>
        ) : (
          <small>Không chia tiểu cảnh giới</small>
        )}
        {milestone?.info?.trim() && milestone.info.trim() !== r.summary.trim() && (
          <details class="hero-stage">
            <summary>
              {hero} Đột Phá {r.name}
            </summary>
            <div>{milestone.info}</div>
          </details>
        )}
      </div>
    </article>
  );
}
function Discussion({ g }: { g: Story }) {
  return (
    <section id="community" aria-label="Thông tin truyện" data-slug={g.slug}>
      <div class="story-tabs" role="tablist" aria-label="Nội dung truyện">
        <button role="tab" id="toggleDetails" aria-selected="true" aria-controls="realmDetails">
          <Icon i="layers" />
          Chi tiết cảnh giới
        </button>
        <button
          role="tab"
          id="toggleComments"
          aria-selected="false"
          tabindex={-1}
          aria-controls="discussion"
        >
          <Icon i="chat" />
          Bình luận
          <span id="commentCount" hidden={g.commentCount <= 1}>
            {g.commentCount > 1 ? g.commentCount : ""}
          </span>
        </button>
      </div>
      <div id="discussion" role="tabpanel" aria-labelledby="toggleComments" hidden>
        <form id="commentForm">
          <div id="replyBar" hidden>
            <span id="replyLabel"></span>
            <button type="button" id="cancelReply">
              Hủy
            </button>
          </div>
          <textarea
            id="commentText"
            aria-label="Nội dung bình luận"
            placeholder="Viết bình luận…"
            rows={3}
            maxlength={1500}
            required
          ></textarea>
          <div id="commentChallenge"></div>
          <p id="commentError" role="alert"></p>
          <div class="send-row">
            <small id="commentAuthor"></small>
            <button class="primary" id="postComment">
              Gửi bình luận
            </button>
          </div>
        </form>
        <div id="commentFeed" aria-live="polite"></div>
      </div>
    </section>
  );
}
export function Overview({ g }: { g: Story }) {
  const initial = Math.max(
    0,
    g.realms.findIndex((r) => r.name === "Nguyên Anh"),
  );
  return (
    <Layout
      title={g.title + " – Cảnh giới và hành trình của " + g.hero}
      description={g.intro}
      theme={g.theme}
      slug={g.slug}
    >
      <section class="progression">
        <div id="fireflies" aria-hidden="true"></div>
        <div class="era-header">
          <div class="heading">
            <h1>
              {g.hero} · {g.title}
            </h1>
            <Heart {...g} />
          </div>
          <div class="era-controls">
            <div id="realmTabs" role="tablist" aria-label="Đại cảnh giới">
              {g.realms.map((r, i) => (
                <button
                  class="node"
                  type="button"
                  role="tab"
                  id={"tab-" + i}
                  aria-selected={initial === i ? "true" : "false"}
                  aria-controls={"era-" + i}
                  tabindex={initial === i ? 0 : -1}
                >
                  {r.name}
                </button>
              ))}
            </div>
          </div>
        </div>
        <Timeline g={g} initial={initial} />
      </section>
      <Discussion g={g} />
      <section
        id="realmDetails"
        class="wrap content"
        role="tabpanel"
        aria-labelledby="toggleDetails"
      >
        <h2 id="realmTitle">Cảnh giới trong {g.title}</h2>
        <div class="counts">
          {g.majorCount} đại cảnh giới · {g.minorCount} tiểu cảnh giới
        </div>
        <div id="details">
          {g.realms.map((r, i) => (
            <Info r={r} i={i} hero={g.hero} />
          ))}
        </div>
      </section>
    </Layout>
  );
}
export function Missing() {
  return (
    <Layout title="Không tìm thấy">
      <div class="wrap library">
        <h1>Không tìm thấy truyện</h1>
        <a href={base}>Về trang chủ</a>
      </div>
    </Layout>
  );
}
