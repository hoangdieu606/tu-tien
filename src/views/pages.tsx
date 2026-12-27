import { Timeline } from "./timeline";
import type { Child } from "hono/jsx";
import { raw } from "hono/html";
import { type Story, type Realm, type getStories, mediaKey } from "../db/catalog";
const base = "/tu-tien/";
const paths = {
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  edit: "M3 21l4-1 13-13a2.8 2.8 0 0 0-4-4L3 16zM14 5l4 4M12 21h9",
  list: "M3 6h1m4 0h13M3 12h1m4 0h13M3 18h1m4 0h13",
  chart: "M2 4v16h20M5 15l5-6 4 3 7-8m-5 0h5v5",
  next: "M9 5l7 7-7 7",
  prev: "M15 5l-7 7 7 7",
  close: "M6 6l12 12M6 18L18 6",
  star: "M12 1Q12 12 23 12Q12 12 12 23Q12 12 1 12Q12 12 12 1Z",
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
}: {
  title: string;
  description?: string;
  slug?: string;
  children: Child;
  admin?: boolean;
}) {
  return (
    <>
      {raw("<!DOCTYPE html>")}
      <html lang="vi">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width,initial-scale=1" />
          <title>{title} · Tu Tiên</title>
          <meta name="description" content={description} />
          {slug ? (
            <link rel="canonical" href={"https://iqviet.net" + base + slug} />
          ) : (
            <meta name="robots" content="noindex" />
          )}
          <link rel="icon" href={base + "assets/mark.svg"} />
          <link rel="stylesheet" href={base + "assets/fonts/fonts.css"} />
          <link rel="stylesheet" href={base + "assets/site.css"} />
          {slug && <link rel="stylesheet" href={base + "assets/timeline.css"} />}
          <script defer src={base + "assets/site.js"}></script>
          {admin && <script defer src={base + "assets/admin.js"}></script>}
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
                <a href={base + "?q="}>
                  <Icon i="book" />
                  Thư viện
                </a>
                <button id="lookup" aria-label="Tìm truyện">
                  <Icon i="search" />
                  <span>Tìm truyện</span>
                </button>
                <a href={base + "admin"} aria-label="Biên tập">
                  <Icon i="edit" />
                  <span>Biên tập</span>
                </a>
              </nav>
            </div>
          </header>
          <main>{children}</main>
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
function media(key: string) {
  return base + (mediaKey.test(key) ? "media/" : "assets/") + key;
}
export function Library({
  q,
  items,
  next,
}: { q: string } & Awaited<ReturnType<typeof getStories>>) {
  return (
    <Layout title="Thư viện">
      <div class="wrap library">
        <h1>Thư viện</h1>
        <Search q={q} />
        {items.map((s) => (
          <a class="book" href={base + s.slug}>
            <img src={media(s.cover)} alt="" />
            <div>
              <h2>{s.title}</h2>
              <p>
                {s.author} · {s.count} đại cảnh giới
              </p>
            </div>
            <Icon i="next" />
          </a>
        ))}
        {!items.length && (
          <p>
            Không tìm thấy truyện. <a href={base + "?q="}>Xem tất cả</a>
          </p>
        )}
        {next && <a href={base + "?" + new URLSearchParams({ q, after: next })}>Xem thêm</a>}
      </div>
    </Layout>
  );
}
function Info({ r, i, hero }: { r: Realm; i: number; hero: string }) {
  return (
    <article class="detail">
      <div class="text">
        <h3>
          {r.image.startsWith("orb-") ? (
            <i aria-hidden="true" class={"orb " + r.image} />
          ) : (
            <img class="orb" loading="lazy" src={media(r.image)} alt="" />
          )}
          <span>{String(i + 1).padStart(2, "0")}</span>
          {r.name}
        </h3>
        <p>{r.summary}</p>
        {r.levels.length ? (
          <ul>
            {r.levels.map((l) => (
              <li>{l}</li>
            ))}
          </ul>
        ) : (
          <small>Không chia tiểu cảnh giới</small>
        )}
      </div>
      <div class="milestone">
        <h4>
          <Icon i="star" />
          {hero} <span>Chương {r.chapter}</span>
        </h4>
        <p>{r.event}</p>
        {r.source && (
          <a href={r.source} target="_blank" rel="noopener noreferrer nofollow">
            Nguồn đối chiếu ↗
          </a>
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
        <div class="era-header">
          <div class="heading">
            <div class="kicker">
              <i /> Tiến độ đại cảnh giới
            </div>
            <h1>
              {g.hero} · {g.title}
            </h1>
          </div>
          <div class="era-controls">
            <button id="prev" aria-label="Cảnh giới trước" disabled={initial === 0}>
              <Icon i="prev" />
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
              <Icon i="next" />
            </button>
          </div>
        </div>
        <div class="overview-bar">
          <div class="counts">
            <span>
              <b>{g.majorCount}</b> đại cảnh giới
            </span>
            <span>
              <b>{g.minorCount}</b> tiểu cảnh giới
            </span>
          </div>
          <div class="switch">
            <button id="graph" aria-pressed="true" aria-label="Biểu đồ">
              <Icon i="chart" />
              <span>Biểu đồ</span>
            </button>
            <button id="list" aria-pressed="false" aria-label="Danh sách">
              <Icon i="list" />
              <span>Danh sách</span>
            </button>
          </div>
        </div>
        <Timeline g={g} initial={initial} />
      </section>
      <div class="wrap content">
        <div id="details">
          {g.realms.map((r, i) => (
            <Info r={r} i={i} hero={g.hero} />
          ))}
        </div>
        <aside>
          <strong>
            {g.title} · {g.author}
          </strong>
          <p>{g.intro}</p>
          {g.note}
        </aside>
      </div>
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
