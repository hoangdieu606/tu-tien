const byId = (id) => document.getElementById(id);
byId("lookup").onclick = () => {
  const d = byId("searchBox");
  d.showModal();
  d.querySelector("input").focus();
};
if (byId("chart")) {
  const dust = document.querySelector(".progression");
  const particles = Array.from({ length: Math.min(72, Math.floor(innerWidth / 20)) }, () => {
    const gold = Math.random() > 0.55;
    return (
      "radial-gradient(circle at " +
      Math.random() * 100 +
      "% " +
      Math.random() * 100 +
      "%, " +
      (gold ? "#fde047" : "#34d399") +
      ", transparent " +
      (1 + Math.random() * 4) +
      "px)"
    );
  });
  dust.style.setProperty("--dust", particles.join(","));
  const nodes = [...byId("realmTabs").querySelectorAll(".node")];
  const details = document.querySelectorAll(".detail");
  const panels = document.querySelectorAll(".sky");
  const tabs = byId("realmTabs");
  const scroll = byId("scroll");
  const chart = byId("chart");
  const modal = byId("infoModal");
  // Preserve the selected tab and scroll position when an edit reloads the page.
  const saved = history.state?.chart;
  if (saved) history.replaceState({ ...history.state, chart: null }, "");
  let restore = saved;
  let active = nodes[saved?.index]
    ? saved.index
    : nodes.findIndex((b) => b.getAttribute("aria-selected") === "true");
  function align() {
    const tab = nodes[active];
    tabs.scrollLeft = tab.offsetLeft + (tab.offsetWidth - tabs.clientWidth) / 2;
    const panel = panels[active];
    const focus = panel.querySelector(".current .protagonist") || panel.querySelector(".stage");
    const box = focus.getBoundingClientRect();
    scroll.scrollLeft =
      restore?.left ?? scroll.scrollLeft + box.left + box.width / 2 - scroll.clientWidth / 2;
  }
  function select(i) {
    if (i !== active) restore = null;
    active = i;
    nodes.forEach((b, j) => {
      b.setAttribute("aria-selected", String(i === j));
      b.tabIndex = i === j ? 0 : -1;
      details[j].hidden = panels[j].hidden = i !== j;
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
  document.fonts.ready.then(() => {
    align();
    if (saved && saved.index === active) {
      scroll.scrollLeft = saved.left;
      window.scrollTo(0, saved.top);
      restore = null;
    }
  });
  select(active);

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
