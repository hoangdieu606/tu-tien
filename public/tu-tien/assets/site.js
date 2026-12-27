// If a public R2 image fails, retry its original Worker URL once.
function retryImage(img) {
  if (!(img instanceof HTMLImageElement)) return;
  const key = /^https:\/\/img\.iqviet\.net\/([a-f0-9-]{36}\.(?:webp|jpg|png))$/.exec(img.src)?.[1];
  if (key) img.src = "/tu-tien/media/" + key;
}
document.addEventListener("error", (event) => retryImage(event.target), true);
for (const img of document.images) {
  if (img.complete && !img.naturalWidth) retryImage(img);
}
const byId = (id) => document.getElementById(id);
byId("lookup").onclick = () => {
  const d = byId("searchBox");
  d.showModal();
  d.querySelector("input").focus();
};
if (byId("chart")) {
  // Stagger both the upward drift and the glow so each light moves independently.
  const lights = byId("fireflies");
  const count = Math.max(20, Math.min(54, Math.floor(innerWidth / 24)));
  for (let i = 0; i < count; i++) {
    const dot = document.createElement("i");
    const duration = 26 + Math.random() * 32;
    dot.style.left = Math.random() * 100 + "%";
    dot.style.width = 2 + Math.random() * 3.5 + "px";
    dot.style.setProperty("--drift", (Math.random() - 0.5) * 110 + "px");
    dot.style.animationDuration = duration + "s," + (1.5 + Math.random() * 2) + "s";
    dot.style.animationDelay = -(i / count) * duration + "s," + -Math.random() * 5 + "s";
    lights.append(dot);
  }
  new IntersectionObserver(
    ([entry]) => {
      lights.classList.toggle("paused", !entry.isIntersecting);
    },
    { rootMargin: "-1px 0px" },
  ).observe(lights);
  const nodes = [...byId("realmTabs").querySelectorAll(".node")];
  const panels = document.querySelectorAll(".sky");
  const tabs = byId("realmTabs");
  const scroll = byId("scroll");
  const chart = byId("chart");
  const modal = byId("infoModal");
  const initial = nodes.findIndex((b) => b.getAttribute("aria-selected") === "true");
  let active = initial;
  function align() {
    const tab = nodes[active];
    tabs.scrollLeft = tab.offsetLeft + (tab.offsetWidth - tabs.clientWidth) / 2;
    const panel = panels[active];
    const focus = panel.querySelector(".current .protagonist") || panel.querySelector(".stage");
    const box = focus.getBoundingClientRect();
    scroll.scrollLeft = scroll.scrollLeft + box.left + box.width / 2 - scroll.clientWidth / 2;
  }
  function select(i) {
    active = i;
    nodes.forEach((b, j) => {
      b.setAttribute("aria-selected", String(i === j));
      b.tabIndex = i === j ? 0 : -1;
      panels[j].hidden = i !== j;
    });
    byId("prev").disabled = i === 0;
    byId("next").disabled = i === nodes.length - 1;
    align();
  }
  nodes.forEach((b, i) => (b.onclick = () => select(i)));
  tabs.onkeydown = (e) => {
    const n = nodes.length;
    const index = {
      ArrowLeft: (active + n - 1) % n,
      ArrowRight: (active + 1) % n,
      Home: 0,
      End: n - 1,
    }[e.key];
    if (typeof index !== "number") return;
    e.preventDefault();
    select(index);
    nodes[index].focus({ preventScroll: true });
  };
  byId("prev").onclick = () => select(active - 1);
  byId("next").onclick = () => select(active + 1);
  let lastWidth = scroll.clientWidth;
  const resize = new ResizeObserver(() => {
    if (scroll.clientWidth !== lastWidth) {
      lastWidth = scroll.clientWidth;
      align();
    }
  });
  resize.observe(scroll);
  document.fonts.ready.then(align);
  select(initial);

  // A failed or still-loading image leaves the last word of the name in place.
  for (const img of chart.querySelectorAll(".portrait img")) {
    const loaded = () => img.classList.toggle("loaded", img.naturalWidth > 0);
    img.onload = img.onerror = loaded;
    if (img.complete) loaded();
  }
  scroll.onclick = (event) => {
    const button = event.target.closest(".char-node,.flag");
    if (!button) return;
    const person = button.classList.contains("char-node");
    const realm = button.closest(".stage").dataset.realm;
    byId("modalTitle").textContent = person ? button.getAttribute("aria-label") : realm;
    byId("modalRealm").textContent = person ? realm : "Cảnh giới";
    const mark = button.querySelector(".portrait,.silk-banner").cloneNode(true);
    const image = mark.querySelector("img");
    if (image) {
      image.classList.remove("loaded");
      image.loading = "eager";
      image.onload = () => image.classList.add("loaded");
    }
    byId("modalMark").replaceChildren(mark);
    const { faction, info } = button.dataset;
    byId("modalFacts").hidden = !faction?.trim();
    byId("modalFaction").textContent = faction || "—";
    byId("modalDesc").hidden = !info?.trim();
    byId("modalDesc").textContent = info || "";
    modal.showModal();
  };
  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      const { left, right, top, bottom } = modal.getBoundingClientRect();
      if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
        modal.close();
    }
  });
}
