import { StoryImage, PublicSettings } from "./image";
import { Timeline } from "./timeline";
import { type Child, useContext } from "hono/jsx";
import { raw } from "hono/html";
import { type Story, type Realm, type getStories } from "../db/catalog";
const base = "/tu-tien/";
const paths = {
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
  admin = false,
  home = false,
}: {
  title: string;
  description?: string;
  slug?: string;
  children: Child;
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
          {admin && <link rel="stylesheet" href={base + "assets/admin.css"} />}
          {slug && <link rel="stylesheet" href={base + "assets/timeline.css"} />}
          <script defer src={base + "assets/site.js"}></script>
          {!admin && <script type="module" src={base + "assets/hearts.js"}></script>}
          {admin && <script type="module" src={base + "assets/admin.js"}></script>}
        </head>
        <body class={slug ? "jade" : undefined}>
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
                <a href={base + "admin"} aria-label="Biên tập">
                  <Icon i="controls" />
                  <span>Biên tập</span>
                </a>
                {!admin && (
                  <button id="account" aria-label="Đăng nhập" aria-haspopup="dialog">
                    <Icon i="person" />
                    <span>Đăng nhập</span>
                  </button>
                )}
              </nav>
            </div>
          </header>
          <main>{children}</main>
          {!admin && (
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
                <p id="accountInfo"></p>
                <div id="readerGoogle"></div>
                <form id="readerLocal" hidden>
                  <label>
                    Mã thử từ npm run admin:local
                    <input type="password" name="ticket" required autocomplete="off" />
                  </label>
                  <button class="primary">Đăng nhập local</button>
                </form>
                <button hidden id="readerLogout" class="primary">
                  Đăng xuất
                </button>
                <p role="alert" id="accountError"></p>
              </dialog>
              <div role="status" id="heartMessage"></div>
            </>
          )}
          <dialog id="searchBox">
            <form method="dialog">
              <button class="close" aria-label="Đóng">
                <Icon i="close" />
              </button>
            </form>
            <h2>Tìm truyện</h2>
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
export function Library({
  q,
  after,
  items,
  next,
}: { q: string; after: string } & Awaited<ReturnType<typeof getStories>>) {
  return (
    <Layout
      title="Thư viện truyện tu tiên"
      description="Tra cứu hệ thống cảnh giới, tiểu cảnh giới và hành trình đột phá của nhân vật chính trong từng bộ truyện tu tiên."
      home={!q && !after && items.length > 0}
    >
      <section class="shelf">
        <div class="shelfHero">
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
function Info({ r, i }: { r: Realm; i: number }) {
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
      </div>
    </article>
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
            <button id="prev" aria-label="Cảnh giới trước" disabled={initial === 0}>
              ←
            </button>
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
            <button
              id="next"
              aria-label="Cảnh giới tiếp theo"
              disabled={initial === g.realms.length - 1}
            >
              →
            </button>
          </div>
        </div>
        <Timeline g={g} initial={initial} />
      </section>
      <section class="wrap content" aria-labelledby="realmTitle">
        <h2 id="realmTitle">Cảnh giới trong {g.title}</h2>
        <div class="counts">
          {g.majorCount} đại cảnh giới · {g.minorCount} tiểu cảnh giới
        </div>
        <div id="details">
          {g.realms.map((r, i) => (
            <Info r={r} i={i} />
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
