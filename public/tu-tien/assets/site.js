const byId = (id) => document.getElementById(id);
byId("lookup").onclick = () => {
  const d = byId("searchBox");
  d.showModal();
  d.querySelector("input").focus();
};
if (byId("chart")) {
  const nodes = Array.from(document.querySelectorAll(".node"));
  const details = document.querySelectorAll(".detail");
  const scroll = byId("scroll");
  const prev = byId("prev"),
    next = byId("next");
  let active = 0;
  const pager = document.querySelector(".pager");
  const adapt = () => {
    const scrollable = scroll.scrollWidth > scroll.clientWidth;
    pager.hidden = !scrollable || byId("chart").hidden;
    if (scrollable) pager.classList.add("enabled");
  };
  new ResizeObserver(adapt).observe(scroll);
  adapt();
  function select(i, move = true) {
    active = i;
    nodes.forEach((b, j) => {
      b.setAttribute("aria-pressed", String(i === j));
      details[j].hidden = i !== j;
    });
    prev.disabled = i === 0;
    next.disabled = i === nodes.length - 1;
    byId("counter").textContent =
      nodes[i].querySelector("b").textContent + "  ·  " + (i + 1) + " / " + nodes.length;
    if (move)
      scroll.scrollTo({
        left: nodes[i].offsetLeft - scroll.clientWidth / 2,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
  }
  nodes.forEach((b, i) => (b.onclick = () => select(i)));
  prev.onclick = () => select(active - 1);
  next.onclick = () => select(active + 1);
  function mode(list) {
    byId("list").setAttribute("aria-pressed", String(list));
    byId("graph").setAttribute("aria-pressed", String(!list));
    byId("chart").hidden = list;
    adapt();
    if (list) details.forEach((d) => (d.hidden = false));
    else select(active);
  }
  byId("graph").onclick = () => mode(false);
  byId("list").onclick = () => mode(true);
  select(0, false);
}
