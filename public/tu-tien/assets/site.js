const $ = (id) => document.getElementById(id);
const root = "/tu-tien/";
const reader = $("reader");
const storageKey = "iqviet:tu-tien:recent";
function historyItems() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(data))
      return data
        .filter(
          (x) =>
            x &&
            /^[a-z0-9-]+$/.test(x.slug) &&
            typeof x.title === "string" &&
            Number.isSafeInteger(x.number) &&
            x.number > 0,
        )
        .slice(0, 30);
  } catch {}
  return [];
}
function resume(item) {
  return root + item.slug + "/chuong/" + item.number;
}
window.addEventListener("pageshow", () => {
  const recent = historyItems();
  if (reader) {
    const { slug, number, title } = reader.dataset;
    const updated = [{ slug, number: Number(number), title }, ...recent.filter((x) => x.slug !== slug)];
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated.slice(0, 30)));
    } catch {}
    $("chapter").value = location.pathname;
  }
  for (const card of document.querySelectorAll("[data-book]")) {
    const last = recent.find((x) => x.slug === card.dataset.book);
    if (last) {
      const a = card.querySelector("[data-start]");
      a.href = resume(last);
      a.textContent = "Đọc tiếp · Chương " + last.number;
      card.querySelector("[data-first]").hidden = false;
    }
  }
});
$("history").onclick = () => {
  const list = $("recentList");
  list.replaceChildren();
  for (const item of historyItems()) {
    const a = document.createElement("a");
    a.href = resume(item);
    a.textContent = item.title + " · Chương " + item.number;
    list.append(a);
  }
  if (!list.children.length) list.textContent = "Chưa có chương nào được lưu trên thiết bị này.";
  $("historyBox").showModal();
};
if (reader) {
  $("chapter").onchange = (e) => location.assign(e.target.value);
  const path = $("path");
  const current = path.querySelector(".now");
  if (current)
    path.scrollLeft = Math.max(
      0,
      current.getBoundingClientRect().left - path.getBoundingClientRect().left - 80,
    );
  const hidden = path.querySelectorAll(".future span");
  let all;
  const reveal = $("reveal");
  reveal.hidden = !hidden.length;
  reveal.onclick = async () => {
    const open = reveal.getAttribute("aria-expanded") !== "true";
    reveal.disabled = true;
    try {
      if (!all) {
        const res = await fetch(root + "api/stories/" + reader.dataset.slug + "/major-realms");
        if (!res.ok) throw Error();
        all = (await res.json()).items.slice(-hidden.length);
      }
      hidden.forEach((node, i) => (node.textContent = open ? all[i].name : "???"));
      reveal.setAttribute("aria-expanded", String(open));
      reveal.querySelector("span").textContent = open ? "Ẩn mốc sau" : "Hiện tất cả";
    } catch {
      reveal.querySelector("span").textContent = "Thử lại";
    } finally {
      reveal.disabled = false;
    }
  };
  const lower = $("lower");
  if (lower)
    lower.onclick = () => {
      const open = lower.getAttribute("aria-expanded") !== "true";
      for (const section of document.querySelectorAll("[data-low]")) section.hidden = !open;
      lower.setAttribute("aria-expanded", String(open));
      lower.textContent = open ? "Thu gọn" : "Xem mốc thấp hơn";
    };
  const phone = matchMedia("(max-width:480px)");
  function limit() {
    for (const plus of document.querySelectorAll(".plus")) {
      const people = plus.parentElement.querySelectorAll(".person");
      const max = phone.matches ? 4 : 5;
      const update = () => {
        const expanded = plus.dataset.open === "yes";
        people.forEach((p, i) => (p.hidden = !expanded && i >= max));
        plus.hidden = expanded || people.length <= max;
        plus.textContent = "+" + (people.length - max);
      };
      plus.onclick = () => {
        plus.dataset.open = "yes";
        update();
        people[max]?.focus();
      };
      update();
    }
  }
  phone.addEventListener("change", limit);
  limit();
  reader.addEventListener("click", (event) => {
    const person = event.target.closest(".person");
    if (!person) return;
    const { name, summary, level } = person.dataset;
    $("personName").textContent = name;
    $("summary").textContent = summary;
    $("level").textContent = level + " · Chương " + reader.dataset.number;
    $("bio").showModal();
  });
}
