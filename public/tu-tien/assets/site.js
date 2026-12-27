const byId = (id) => document.getElementById(id);
byId("lookup").onclick = () => {
  const d = byId("searchBox");
  d.showModal();
  d.querySelector("input").focus();
};
if (byId("chart")) {
  const nodes = [...byId("realmTabs").querySelectorAll(".node")];
  const details = document.querySelectorAll(".detail");
  const panels = document.querySelectorAll(".sky");
  const scroll = byId("scroll");
  const tabs = byId("realmTabs");
  const chart = byId("chart");
  const modal = byId("infoModal");
  const pan = document.querySelector(".pan");
  let active = nodes.findIndex((b) => b.getAttribute("aria-selected") === "true");

  function updatePan() {
    const max = scroll.scrollWidth - scroll.clientWidth;
    pan.hidden = max <= 1;
    byId("panLeft").disabled = scroll.scrollLeft <= 1;
    byId("panRight").disabled = scroll.scrollLeft >= max - 1;
  }
  function align() {
    const tab = nodes[active];
    tabs.scrollLeft = tab.offsetLeft + (tab.offsetWidth - tabs.clientWidth) / 2;
    if (chart.hidden) return;
    const panel = panels[active];
    const hero = panel.querySelector(".current");
    const width = panel.clientWidth / panel.querySelectorAll(".stage").length;
    // Keep the last flag in view when it fits beside the protagonist.
    const left = hero ? hero.offsetLeft - width / 2 : 0;
    scroll.scrollLeft =
      panel.clientWidth - left <= scroll.clientWidth + 1
        ? panel.clientWidth - scroll.clientWidth
        : left - (scroll.clientWidth - width) / 2;
    updatePan();
  }
  function select(i) {
    active = i;
    nodes.forEach((b, j) => {
      b.setAttribute("aria-selected", String(i === j));
      b.tabIndex = i === j ? 0 : -1;
      details[j].hidden = panels[j].hidden = i !== j;
    });
    byId("prev").disabled = i === 0;
    byId("next").disabled = i === nodes.length - 1;
    byId("list").setAttribute("aria-pressed", "false");
    byId("graph").setAttribute("aria-pressed", "true");
    chart.hidden = false;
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
  byId("graph").onclick = () => select(active);
  byId("list").onclick = () => {
    byId("list").setAttribute("aria-pressed", "true");
    byId("graph").setAttribute("aria-pressed", "false");
    chart.hidden = true;
    details.forEach((d) => (d.hidden = false));
  };
  function move(direction) {
    const panel = panels[active];
    const width = panel.clientWidth / panel.querySelectorAll(".stage").length;
    const step = Math.max(1, Math.round(scroll.clientWidth / width) - 1);
    scroll.scrollBy({
      left: direction * step * width,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  byId("panLeft").onclick = () => move(-1);
  byId("panRight").onclick = () => move(1);
  scroll.addEventListener("scroll", updatePan);
  new ResizeObserver(align).observe(scroll);
  document.fonts.ready.then(align);
  select(active);

  // A failed or still-loading image leaves the monogram in place.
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
    const { faction, role, info } = button.dataset;
    byId("modalFacts").hidden = !faction && !role;
    byId("modalFaction").textContent = faction || "—";
    byId("modalRole").textContent = role || "—";
    byId("modalDesc").textContent = info;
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
