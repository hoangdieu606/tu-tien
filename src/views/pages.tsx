import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import type { Chapter, Story } from "../db/catalog";
import type { Person } from "../services/chart";
const root = "/tu-tien/";
const assets = root + "assets/";
const covers: Record<string, string> = { "pham-nhan-tu-tien": "pham-nhan-tu-tien.webp" };
const icons = {
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  clock: "M3 11a9 9 0 1 1 2 7M3 4v7h6m3-4v6l3 2",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  back: "M14 5l-7 7 7 7",
  next: "M10 5l7 7-7 7",
  down: "M6 9l6 6 6-6",
  pen: "M3 21l4-1 13-13a2.8 2.8 0 0 0-4-4L3 16zM14 5l4 4M12 21h9",
  close: "M6 6l12 12M6 18L18 6",
  list: "M3 6h1m4 0h13M3 12h1m4 0h13M3 18h1m4 0h13",
  layers: "M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
  eye: "M2 12Q12 -3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  users: "M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20C2 13 16 13 16 20M17 5q6 3 0 7m1 3q4 1 4 5",
};
function Icon({ i }: { i: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d={icons[i]} />
    </svg>
  );
}
function Layout({
  title,
  description,
  path = "",
  noindex,
  children,
}: {
  title: string;
  description: string;
  path?: string;
  noindex?: boolean;
  children: Child;
}) {
  return (
    <>
      {raw("<!doctype html>")}
      <html lang="vi">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width,initial-scale=1" />
          <title>{title} · Tu Tiên</title>
          <meta name="description" content={description} />
          <link rel="canonical" href={"https://iqviet.net" + root + path} />
          {noindex && <meta name="robots" content="noindex" />}
          <link rel="icon" href={assets + "mark.svg"} />
          <link rel="stylesheet" href={assets + "fonts/fonts.css"} />
          <link rel="stylesheet" href={assets + "site.css"} />
          <script defer src={assets + "site.js"}></script>
        </head>
        <body>
          <header>
            <div class="wrap bar">
              <a href={root} class="brand">
                <svg viewBox="0 0 48 42" aria-hidden="true" fill="currentColor">
                  <circle cx="31" cy="9" r="6" />
                  <path d="M1 34 20 5l6 12-3-2-3-4-4 12 4-3-8 11 8-5-2 5 13-15 15 19-13-8 3 5-6-3-7 7-7-2-14 4 8-10Z" />
                </svg>
                Tu Tiên
              </a>
              <div class="links">
                <a href={root} class={path ? "" : "active"}>
                  <Icon i="book" />
                  Thư viện
                </a>
                <button id="history">
                  <Icon i="clock" />
                  Lịch sử
                </button>
              </div>
            </div>
          </header>
          <main class="wrap">{children}</main>
          <dialog id="historyBox" aria-labelledby="recent">
            <Close />
            <h2 id="recent">Lịch sử đọc</h2>
            <div id="recentList"></div>
          </dialog>
        </body>
      </html>
    </>
  );
}
function Close() {
  return (
    <form method="dialog">
      <button aria-label="Đóng">
        <Icon i="close" />
      </button>
    </form>
  );
}
export function Home({
  items,
  q,
  next,
  filtered,
}: {
  items: Story[];
  q: string;
  next: string | null;
  filtered: boolean;
}) {
  return (
    <Layout
      title="Thư viện truyện"
      description="Tra cứu cảnh giới và nhân vật trong truyện tu tiên theo từng chương."
      noindex={filtered || !items.length}
    >
      <section class="hero">
        <div class="overline">Tàng thư các</div>
        <h1>Tra cứu cảnh giới</h1>
        <p>Xem nhân vật và cảnh giới theo từng chương, không lộ diễn biến về sau.</p>
        <form role="search" action={root}>
          <Icon i="search" />
          <input
            type="search"
            name="q"
            value={q}
            maxlength={100}
            aria-label="Tên truyện"
            placeholder="Nhập tên truyện…"
          />
          <button class="primary">Tìm kiếm</button>
        </form>
      </section>
      <div class="heading">
        <h2>
          <Icon i="book" />
          {q ? "Kết quả tìm kiếm" : "Danh sách truyện"}
        </h2>
        {filtered && <a href={root}>Tất cả truyện</a>}
      </div>
      {!items.length && (
        <p class="empty">Không tìm thấy truyện. Thử nhập những chữ đầu của tên truyện.</p>
      )}
      {items.map((s) => {
        const start = root + s.slug + "/chuong/" + s.first;
        return (
          <article class="story" data-book={s.slug}>
            <a class="cover" href={start} aria-label={"Mở " + s.title}>
              <img alt="" src={assets + (covers[s.slug] ?? "van-hai.webp")} width="140" height="210" />
            </a>
            <div class="details">
              <h3>
                <a href={start}>{s.title}</a>
              </h3>
              <div class="meta">
                <span>
                  <Icon i="pen" />
                  {s.author}
                </span>
                <span>
                  <Icon i="list" />
                  {s.total} chương
                </span>
              </div>
              <p>{s.intro}</p>
            </div>
            <div class="actions">
              <a class="primary" data-start href={start}>
                <Icon i="book" />
                Xem chương {s.first}
              </a>
              <a class="muted" data-first hidden href={start}>
                Từ đầu
              </a>
            </div>
          </article>
        );
      })}
      {next && (
        <a class="more" href={root + "?" + new URLSearchParams({ q, after: next })}>
          Xem thêm
        </a>
      )}
    </Layout>
  );
}
function Group({
  name,
  people,
  top,
  low,
}: {
  name: string;
  people: Person[];
  top?: boolean;
  low?: boolean;
}) {
  return (
    <section
      class={"group" + (top ? " top" : "") + (!people.length ? " blank" : "")}
      data-low={low ? "yes" : undefined}
      hidden={low}
    >
      <h3>
        {name}
        <small>{people.length ? people.length + " người" : "Không có nhân vật"}</small>
      </h3>
      {!!people.length && (
        <div class="people">
          {people.map((p) => (
            <button class="person" data-summary={p.summary} data-name={p.name} data-level={name}>
              <span class={"avatar tone" + (p.name.charCodeAt(0) % 5)}>
                {p.name
                  .split(" ")
                  .map((w) => w[0]?.toUpperCase())
                  .slice(0, 2)
                  .join("")}
              </span>
              {p.name}
              {!!p.main && <small>Nhân vật chính</small>}
              {!!p.breakthrough && <small class="up">Vừa đột phá</small>}
            </button>
          ))}
          {people.length > 4 && (
            <button class="plus" aria-label="Xem thêm nhân vật" hidden>
              +
            </button>
          )}
        </div>
      )}
    </section>
  );
}
export function Reader({ chapter: c }: { chapter: Chapter }) {
  const occupied = c.steps.filter((s) => s.people.length);
  const cutoff = occupied.length > 5 ? c.steps.indexOf(occupied[4]) : c.steps.length;
  const idx = c.nav.indexOf(c.number);
  const prefix = c.slug + "/chuong/";
  const url = (n: number) => root + prefix + n;
  const label = "Chương " + c.number + " · " + c.name;
  return (
    <Layout
      title={c.title + " – " + label}
      description={"Cảnh giới và nhân vật trong " + c.title + ", " + label}
      path={prefix + c.number}
      noindex={!c.count}
    >
      <div id="reader" data-slug={c.slug} data-number={c.number} data-title={c.title}>
        <section class="hero compact">
          <a class="overline" href={root}>
            <Icon i="back" />
            Thư viện
          </a>
          <h1>{c.title}</h1>
          <p>{label}</p>
        </section>
        <nav aria-label="Chọn chương">
          {idx > 0 ? (
            <a href={url(c.nav[idx - 1])}>
              <Icon i="back" />
              Trước
            </a>
          ) : (
            <button disabled>
              <Icon i="back" />
              Trước
            </button>
          )}
          <label>
            <select id="chapter" aria-label="Chọn chương">
              {c.nav.map((n) => (
                <option value={url(n)} selected={n === c.number}>
                  Chương {n}
                </option>
              ))}
            </select>
            <Icon i="down" />
          </label>
          {idx < c.nav.length - 1 ? (
            <a href={url(c.nav[idx + 1])}>
              Sau
              <Icon i="next" />
            </a>
          ) : (
            <button disabled>
              Sau
              <Icon i="next" />
            </button>
          )}
        </nav>
        <div class="heading">
          <h2>
            <Icon i="layers" />
            Đại cảnh giới
          </h2>
          <button id="reveal" aria-expanded="false">
            <Icon i="eye" />
            <span>Hiện tất cả</span>
          </button>
        </div>
        <ol id="path">
          {c.path.map((m) => (
            <li class={m.position === c.current ? "now" : m.name ? "done" : "future"}>
              {m.position + 1}. <span>{m.name ?? "???"}</span>
            </li>
          ))}
        </ol>
        <div class="heading">
          <h2>
            <Icon i="users" />
            Nhân vật trong chương
          </h2>
          <span class="badge">{c.count} người</span>
        </div>
        {c.steps.map((step, i) => (
          <Group top={i === 0} name={step.name} people={step.people} low={i > cutoff} />
        ))}
        {occupied.length > 5 && (
          <button class="more" id="lower" aria-expanded="false">
            Xem mốc thấp hơn
          </button>
        )}
        {!!c.unknown.length && <Group name="Chưa xác định" people={c.unknown} />}
        {!c.count && <p>Chưa có dữ liệu nhân vật.</p>}
        <p class="note">
          Chỉ tính nhân vật xuất hiện trong chương. Tầng tu luyện ghi theo thông tin đã biết đến đây. Võ
          công không được quy đổi thành tu vi.
        </p>
        <dialog id="bio" aria-labelledby="personName">
          <Close />
          <h2 id="personName"></h2>
          <strong id="level"></strong>
          <p id="summary"></p>
        </dialog>
      </div>
    </Layout>
  );
}
export function Missing() {
  return (
    <Layout title="Không tìm thấy" description="Trang chưa có dữ liệu." noindex>
      <h1>Không tìm thấy trang</h1>
      <a href={root}>Về thư viện</a>
    </Layout>
  );
}
