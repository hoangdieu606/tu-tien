import type { Character, Realm, Stage, Story } from "../db/catalog";

// Presentation values from theme1.html, independent of the stored guide.
const tones: Record<string, string> = {
  "Mặc Đại Phu": "emerald-900",
  "Hàn Lập": "amber-400",
  "Lệ Phi Vũ": "stone-600",
  "Lý Hóa Nguyên": "amber-700",
  "Nam Cung Uyển": "rose-400",
  "Lôi Vạn Hạc": "cyan-800",
  "Lệnh Hồ Lão Tổ": "yellow-600",
  "Tử Linh": "purple-500",
  "Huyền Cốt": "slate-600",
  "Ô Sửu": "indigo-900",
  "Thiên Hận": "teal-700",
  "Man Hồ Tử": "orange-800",
  "Hợp Hoan Lão Ma": "fuchsia-900",
  "Trọng Thần Sư": "yellow-700",
  "Ngụy Vô Nhai": "emerald-700",
  "Chí Dương Thượng Nhân": "amber-600",
  "Ngân Nguyệt": "slate-300",
  "Hướng Chi Lễ": "yellow-600",
  "Băng Phượng": "cyan-500",
  "Lũng Đông": "teal-700",
  "Thanh Nguyên Tử": "emerald-600",
  "Mộc Thanh": "amber-600",
  "Hải Đại Thiếu": "cyan-700",
  "Lam Bộc": "blue-700",
  "Mạc Giản Ly": "amber-500",
  "Ngao Khiếu": "emerald-600",
  "Bảo Hoa": "rose-600",
  "Cổ Ma Thánh Tổ": "red-900",
  "Mã Lương": "yellow-400",
};
// Keep full names in the dialog while using the short captions from the reference.
const captions: Record<string, Record<string, string>> = {
  "Luyện Khí": { "Phàm Nhân": "Sơ nhập tiên đồ", "Luyện Khí": "Luyện Khí Kỳ" },
  "Trúc Cơ": { "Trúc Cơ": "Trúc Cơ Kỳ" },
  "Kết Đan": { "Kết Đan": "Kết Đan Kỳ", "Giả Anh": "Giả Anh / Đỉnh phong" },
  "Nguyên Anh": {
    "Kết Đan Sơ / Trung": "Kết Đan",
    "Kết Đan Hậu / Giả Anh": "Hậu kỳ / Giả Anh",
    "Nguyên Anh Sơ": "Kết Anh thành công",
    "Nguyên Anh Trung": "Trung kỳ",
  },
  "Hóa Thần": { "Nguyên Anh Sơ/Trung": "Sơ / Trung kỳ", "Nguyên Anh Hậu": "Hậu kỳ" },
  "Luyện Hư": { "Luyện Hư": "Luyện Hư Kỳ" },
  "Hợp Thể": { "Hợp Thể": "Hợp Thể Kỳ" },
  "Đại Thừa": { "Đại Thừa": "Đại Thừa Kỳ" },
};
const positions: Record<number, number[][]> = {
  2: [
    [22, 67],
    [78, 34],
  ],
  3: [
    [18, 70],
    [50, 52],
    [82, 32],
  ],
  4: [
    [13, 72],
    [36, 60],
    [60, 46],
    [84, 31],
  ],
  6: [
    [10, 74],
    [24, 68],
    [38, 61],
    [53, 51],
    [69, 40],
    [86, 29],
  ],
};
function Portrait({ person, hero }: { person: Character; hero: boolean }) {
  const words = person.name.trim().split(/\s+/);
  const mark =
    person.monogram.trim() ||
    words
      .map((w) => w[0])
      .slice(0, 2)
      .join("");
  const tone = Object.hasOwn(tones, person.name) ? tones[person.name] : "emerald-900";
  return (
    <button
      type="button"
      class={"char-node" + (hero ? " protagonist" : "")}
      aria-label={person.name}
      aria-haspopup="dialog"
      data-faction={person.faction}
      data-role={person.role}
      data-info={person.desc}
    >
      <span aria-hidden="true" class={"portrait tone-" + tone}>
        <span class={mark.length > 4 ? "long-mark" : ""}>{mark}</span>
        {person.image && <img loading="lazy" alt="" src={"/tu-tien/media/" + person.image} />}
      </span>
      <span class="vertical-name">
        {words.map((w) => (
          <span>{w}</span>
        ))}
      </span>
    </button>
  );
}

function StageMarker({
  stage,
  caption,
  hero,
  x,
  y,
  peak,
  active,
}: {
  stage: Stage;
  caption?: string;
  hero: string;
  x: number;
  y: number;
  peak: boolean;
  active: boolean;
}) {
  return (
    <div
      class={["stage", peak ? "peak" : "", active ? "current" : ""].join(" ")}
      style={"left:" + x + "%;top:" + y + "%"}
      data-realm={stage.name}
    >
      <div class="cast">
        {stage.characters.map((p) => (
          <Portrait person={p} hero={p.name === hero} />
        ))}
      </div>
      <button
        type="button"
        class="flag"
        data-info={stage.info}
        aria-haspopup="dialog"
        aria-label={stage.name + (peak ? ", Đỉnh cao lúc này" : "")}
      >
        <span class="dao-ring" aria-hidden="true"></span>
        <span class="silk-banner" aria-hidden="true" lang={stage.hanzi ? "zh" : "vi"}>
          {stage.hanzi ||
            stage.name
              .split(/\s+/)
              .map((w) => w[0])
              .slice(0, 2)
              .join("")}
        </span>
        <span class="stage-name">
          {!peak && typeof caption === "string" ? caption : stage.name}
        </span>
        {peak ? (
          <span class="peak-text">★ Đỉnh cao lúc này</span>
        ) : active ? (
          <span class="active-text">● Hiện tại</span>
        ) : null}
      </button>
    </div>
  );
}

function Sky({
  realm,
  hero,
  index,
  selected,
}: {
  realm: Realm;
  hero: string;
  index: number;
  selected: boolean;
}) {
  const stages: Stage[] = realm.stages?.length
    ? realm.stages
    : [
        {
          name: realm.name,
          hanzi: "",
          info: realm.summary,
          characters: [{ name: hero, monogram: "", faction: "", role: "", desc: realm.summary }],
        },
      ];
  const n = stages.length;
  const active = stages.findIndex((s) => s.characters.some((p) => p.name === hero));
  // The path and markers use the same coordinates even when the timeline overflows.
  const points = stages.map((_, i) => {
    const [x, y] = positions[n]?.[i] ?? [
      ((i + 0.5) * 100) / n,
      n === 1 ? 53 : 72 - (42 * i) / (n - 1),
    ];
    return { x, y };
  });
  const scaled = points.map(({ x, y }) => ({ x: x * 12, y: y * 6 }));
  const start = { x: Math.max(20, scaled[0].x - 95), y: scaled[0].y + 24 };
  let path = "M" + start.x + " " + start.y;
  scaled.forEach(({ x, y }, i) => {
    const last = scaled[i - 1] ?? start;
    const mid = (x + last.x) / 2;
    path += " C" + mid + " " + last.y + ", " + mid + " " + y + ", " + x + " " + y;
  });
  const end = scaled[n - 1];
  path +=
    " Q" +
    Math.min(1175, end.x + 65) +
    " " +
    (end.y - 24) +
    ", " +
    Math.min(1185, end.x + 110) +
    " " +
    (end.y - 52);
  const progress = active < 0 ? 1 : Math.min(1, points[active].x / 100 + 0.04);
  const gradient = "qi-" + index;
  return (
    <div
      class="sky"
      role="tabpanel"
      aria-labelledby={"tab-" + index}
      id={"era-" + index}
      data-index={index}
      hidden={!selected}
      style={"--count:" + n + ";--remaining:" + (1 - progress)}
    >
      <svg class="energy" viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradient}>
            <stop offset="0%" stop-color="#10b981" />
            <stop offset="48%" stop-color="#34d399" />
            <stop offset="78%" stop-color="#fde047" />
            <stop offset="100%" stop-color="#f59e0b" />
          </linearGradient>
        </defs>
        <path class="trail" d={path} />
        <path pathLength="1" class="radiance" stroke={"url(#" + gradient + ")"} d={path} />
        <path pathLength="1" class="filament" stroke={"url(#" + gradient + ")"} d={path} />
        <path class="core" pathLength="1" d={path} />
      </svg>
      {stages.map((stage, i) => (
        <StageMarker
          stage={stage}
          caption={captions[realm.name]?.[stage.name]}
          hero={hero}
          x={points[i].x}
          y={points[i].y}
          peak={i === n - 1}
          active={active === i}
        />
      ))}
    </div>
  );
}

export function Timeline({ g, initial }: { g: Story; initial: number }) {
  return (
    <div id="chart">
      <div id="scroll">
        {g.realms.map((realm, index) => (
          <Sky index={index} selected={index === initial} realm={realm} hero={g.hero} />
        ))}
      </div>
      <div class="chart-caption">
        <span>
          Nhấp vào từng <strong>vòng tròn nhân vật</strong> hoặc <strong>cờ trắng</strong> để xem
          thông tin chi tiết cảnh giới, pháp bảo &amp; công pháp.
        </span>
      </div>
      <dialog id="quickEdit" aria-labelledby="editHeading">
        <form id="editForm">
          <h2 id="editHeading"></h2>
          <div id="editFields"></div>
          <p id="editError" role="alert"></p>
          <div class="editActions">
            <button type="button" id="cancelEdit">
              Hủy
            </button>
            <button class="primary" id="publish">
              Lưu thay đổi
            </button>
          </div>
        </form>
      </dialog>
      <dialog id="infoModal" aria-labelledby="modalTitle">
        <form method="dialog">
          <button class="close" aria-label="Đóng">
            ✕
          </button>
        </form>
        <div class="dialog-head">
          <span id="modalMark"></span>
          <div>
            <small id="modalRealm"></small>
            <h2 id="modalTitle"></h2>
          </div>
        </div>
        <div id="modalFacts">
          <p>
            <b>Thế lực</b>
            <span id="modalFaction"></span>
          </p>
          <p>
            <b>Vai trò và công pháp</b>
            <span id="modalRole"></span>
          </p>
        </div>
        <p id="modalDesc"></p>
        <form method="dialog">
          <button class="primary">Đóng</button>
        </form>
      </dialog>
    </div>
  );
}
