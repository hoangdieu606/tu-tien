import type { Child } from "hono/jsx";
import { raw } from "hono/html";
import { type Story, type Realm, type getStories, mediaKey } from "../db/catalog";
const base = "/tu-tien/";
const paths = {
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  edit: "M3 21l4-1 13-13a2.8 2.8 0 0 0-4-4L3 16zM14 5l4 4M12 21h9",
  mountain: "M1 20 10 4l6 10 2-4 5 10H1M7 10l3 2 2-3M12 20l4-6",
  layers: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0Z",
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
          <script defer src={base + "assets/site.js"}></script>
          {admin && <script defer src={base + "assets/admin.js"}></script>}
        </head>
        <body>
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
export function Library({ q, items, next }: { q: string } & Awaited<ReturnType<typeof getStories>>) {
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
function Orb({ image }: { image: string }) {
  return image.startsWith("orb-") ? (
    <span class={"orb " + image} />
  ) : (
    <img alt="" class="orb" src={media(image)} />
  );
}
function Info({ r, i, hero }: { r: Realm; i: number; hero: string }) {
  return (
    <article class="detail">
      <div class="text">
        <h3>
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
function Chart({ g }: { g: Story }) {
  const n = g.majorCount;
  const width = 116 * n;
  // Vertical order represents the realm, horizontal spacing keeps every label legible.
  const points = g.realms.map((_, i) => ({
    x: 58 + 116 * i,
    y: n === 1 ? 125 : 196 - 134 * (i / (n - 1)),
  }));
  const curve =
    points.reduce((d, { x, y }, i) => {
      const prev = points[i - 1];
      return prev
        ? d +
            " C" +
            (prev.x + 54) +
            " " +
            (prev.y + 4) +
            " " +
            (x - 48) +
            " " +
            (y - 8) +
            " " +
            x +
            " " +
            y
        : "M0 " + (y + 6) + " L" + x + " " + y;
    }, "") + " l58 -8";
  return (
    <div id="scroll">
      <div class="sky" style={"min-width:" + width + "px"}>
        <div class="caption">
          <span>Hành trình đột phá</span>
          <strong>{g.hero}</strong>
          <small>Vuốt để xem các mốc →</small>
        </div>
        <svg
          class="trail"
          aria-hidden="true"
          viewBox={"0 0 " + width + " 320"}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="mist" x2="0" y2="1">
              <stop stop-color="#ffc55e" stop-opacity=".25" />
              <stop offset="1" stop-color="#ffc55e" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path fill="url(#mist)" d={curve + " V320 H0Z"} />
          <path class="glow" d={curve} />
          <path class="thread" d={curve} />
          {points.slice(1).map(({ x, y }) => (
            <path fill="#fff7bf" d={"M" + (x - 58) + " " + (y + 6) + "l3 7 9 2-9 2-3 7-3-7-9-2 9-2Z"} />
          ))}
        </svg>
        {g.realms.map((r, i) => (
          <button
            type="button"
            class="node"
            aria-controls="details"
            aria-pressed={i === 0 ? "true" : "false"}
            style={"left:" + (points[i].x / width) * 100 + "%;top:" + (points[i].y - 38) + "px"}
          >
            <Orb image={r.image} />
            <b>{r.name}</b>
            <span>Ch. {r.chapter}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
export function Overview({ g }: { g: Story }) {
  return (
    <Layout
      title={g.title + " – Cảnh giới và hành trình của " + g.hero}
      description={g.intro}
      slug={g.slug}
    >
      <section class="hero">
        <img class="scene" fetchpriority="high" alt="" src={media(g.cover)} />
        <div class="wrap heroBody">
          <div class="eyebrow">
            <i />
            {g.author}
          </div>
          <h1>{g.title}</h1>
          <p>{g.intro}</p>
          <div class="stats">
            <div>
              <Icon i="mountain" />
              <strong>{g.majorCount}</strong>Đại cảnh giới
            </div>
            <div>
              <Icon i="layers" />
              <strong>{g.minorCount}</strong>Tiểu cảnh giới
            </div>
            <div>
              <Icon i="user" />
              <strong>{g.hero}</strong>Nhân vật chính
            </div>
          </div>
        </div>
      </section>
      <div class="wrap content">
        <div class="sectionTitle">
          <h2>
            <span class="diamond"></span>Hệ thống cảnh giới
          </h2>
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
        <div id="chart">
          <Chart g={g} />
        </div>
        <div class="pager">
          <button id="prev" aria-label="Cảnh giới trước">
            <Icon i="prev" />
          </button>
          <span id="counter" aria-live="polite"></span>
          <button id="next" aria-label="Cảnh giới sau">
            <Icon i="next" />
          </button>
        </div>
        <div id="details">
          {g.realms.map((r, i) => (
            <Info i={i} r={r} hero={g.hero} />
          ))}
        </div>
        {g.note && <aside>{g.note}</aside>}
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
