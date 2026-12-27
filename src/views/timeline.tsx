import type { Character, Realm, Stage, Story } from "../db/catalog";

function Portrait({ person, hero }: { person: Character; hero: boolean }) {
  const words = person.name.trim().split(/\s+/);
  const mark =
    person.monogram.trim() ||
    words
      .map((w) => w[0])
      .slice(0, 2)
      .join("");
  const tone = [...person.name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 7;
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
  hero,
  x,
  y,
  peak,
  active,
}: {
  stage: Stage;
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
        <span class="stage-name">{stage.name}</span>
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
          characters: [{ name: hero, monogram: "", faction: "", role: "", desc: realm.event }],
        },
      ];
  const n = stages.length;
  const active = stages.findIndex((s) => s.characters.some((p) => p.name === hero));
  // The path and markers use the same coordinates even when the timeline overflows.
  const points = stages.map((_, i) => ({
    x: ((i + 0.5) * 100) / n,
    y: n === 1 ? 53 : 68 - (31 * i) / (n - 1),
  }));
  let path = "M0 " + (points[0].y + 4);
  points.forEach(({ x, y }, i) => {
    const last = i ? points[i - 1] : { x: 0, y: y + 4 };
    const mid = (x + last.x) / 2;
    path += " C" + mid + " " + last.y + ", " + mid + " " + y + ", " + x + " " + y;
  });
  const end = points[n - 1];
  path += " Q" + (end.x + 100) / 2 + " " + end.y + ", 100 " + (end.y - 7);
  const gradient = "qi-" + index;
  return (
    <div
      class="sky"
      role="tabpanel"
      aria-labelledby={"tab-" + index}
      id={"era-" + index}
      data-index={index}
      hidden={!selected}
      style={"--count:" + n}
    >
      <svg class="energy" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradient}>
            <stop offset="0%" stop-color="#12bd88" />
            <stop offset="46%" stop-color="#47ffb8" />
            <stop offset="72%" stop-color="#ffed8c" />
            <stop offset="100%" stop-color="#ffae32" />
          </linearGradient>
        </defs>
        <path class="radiance" stroke={"url(#" + gradient + ")"} d={path} />
        <path class="filament" stroke={"url(#" + gradient + ")"} d={path} />
        <path class="core" pathLength="1" d={path} />
      </svg>
      {stages.map((stage, i) => (
        <StageMarker
          stage={stage}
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
          Chạm vào <strong>nhân vật</strong> hoặc <strong>cờ cảnh giới</strong> để xem chi tiết.
        </span>
        <div class="pan" hidden>
          <button id="panLeft" aria-label="Cuộn biểu đồ sang trái">
            ←
          </button>
          <span>Vuốt ngang</span>
          <button id="panRight" aria-label="Cuộn biểu đồ sang phải">
            →
          </button>
        </div>
      </div>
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
