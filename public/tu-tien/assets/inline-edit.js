import { request, uploadImage } from "./editor-api.js";

const page = document.querySelector(".progression");
const dialog = document.getElementById("quickEdit");
const fields = document.getElementById("editFields");
const form = document.getElementById("editForm");
const cancel = document.getElementById("cancelEdit");
const publish = document.getElementById("publish");
const error = document.getElementById("editError");
const scroll = document.getElementById("scroll");
let previewURL;
function releasePreview() {
  if (previewURL) URL.revokeObjectURL(previewURL);
  previewURL = null;
}
cancel.onclick = () => dialog.close();
dialog.onclose = releasePreview;
dialog.oncancel = (e) => {
  if (cancel.disabled) e.preventDefault();
};

function field(label, key, value, max, required = false) {
  const box = document.createElement("label");
  const input = document.createElement(max > 300 ? "textarea" : "input");
  box.textContent = label;
  input.value = value ?? "";
  input.name = key;
  input.maxLength = max;
  input.required = required;
  box.append(input);
  fields.append(box);
  return input;
}
function characterEditor(guide, person) {
  const all = guide.realms.flatMap((r) => (r.stages || []).flatMap((s) => s.characters));
  const original = person.name;
  const isHero = original === guide.hero;
  const same = all.filter((c) => c.name === original);
  const box = document.createElement("div");
  box.className = "photoRow";
  const preview = document.createElement("span");
  preview.className = "portrait";

  const existing = [...document.querySelectorAll(".char-node")].find(
    (button) => button.getAttribute("aria-label") === original,
  );
  if (existing) preview.className = existing.querySelector(".portrait").className;
  const picker = document.createElement("label");
  picker.textContent = "Đổi ảnh";
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp";
  picker.append(input);
  const clear = document.createElement("button");
  clear.type = "button";
  clear.textContent = "Dùng chữ";
  box.append(preview, picker, clear);
  fields.append(box);
  const name = field("Tên nhân vật", "name", original, 80, true);
  const mark = field("Chữ trong vòng tròn", "monogram", person.monogram, 12);
  const note = document.createElement("small");
  note.textContent =
    "Tên, chữ và ảnh áp dụng ở mọi mốc của nhân vật này trong truyện. Ảnh JPEG, PNG hoặc WebP tối đa 2 MB.";
  fields.append(note);
  let image = person.image;
  function show() {
    const text = document.createElement("span");
    text.textContent =
      mark.value.trim() ||
      name.value
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .slice(0, 2)
        .join("");
    if (text.textContent.length > 4) text.className = "long-mark";
    preview.replaceChildren(text);
    clear.hidden = !previewURL && !image;
    if (clear.hidden) return;
    const img = new Image();
    img.alt = "";
    img.onload = () => img.classList.add("loaded");
    img.src = previewURL || "/tu-tien/media/" + image;
    preview.append(img);
  }
  mark.oninput = name.oninput = show;
  clear.onclick = () => {
    releasePreview();
    image = "";
    input.value = "";
    show();
  };
  input.onchange = () => {
    releasePreview();
    if (input.files.length) previewURL = URL.createObjectURL(input.files[0]);
    show();
  };
  show();
  return async () => {
    const next = name.value.trim();
    if (!next) throw Error("Nhập tên nhân vật.");
    if (
      next !== original &&
      ((!isHero && next === guide.hero) || all.some((c) => !same.includes(c) && c.name === next))
    )
      throw Error("Tên này đã được dùng cho nhân vật khác.");
    if (input.files.length) {
      image = await uploadImage(input.files[0]);
      input.value = "";
    }
    for (const c of same) Object.assign(c, { name: next, monogram: mark.value.trim(), image });
    if (isHero) guide.hero = next;
  };
}
function stageEditor(stage) {
  const name = field("Tên cảnh giới", "name", stage.name, 55, true);
  const hanzi = field("Chữ trên cờ", "hanzi", stage.hanzi, 2);
  const info = field("Mô tả", "info", stage.info, 1200);
  return () =>
    Object.assign(stage, {
      name: name.value.trim(),
      hanzi: hanzi.value.trim(),
      info: info.value.trim(),
    });
}
function realmEditor(realm) {
  const name = field("Đại cảnh giới", "name", realm.name, 55, true);
  const summary = field("Mô tả", "summary", realm.summary, 1200, true);
  const levels = field(
    "Tiểu cảnh giới, ngăn cách bằng dấu phẩy",
    "levels",
    realm.levels.join(", "),
    1000,
  );
  return () =>
    Object.assign(realm, {
      name: name.value.trim(),
      summary: summary.value.trim(),
      levels: levels.value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    });
}

async function openEditor(index, stageIndex, personIndex) {
  fields.replaceChildren();
  const title = document.getElementById("editHeading");
  title.textContent = "Đang mở…";
  error.textContent = "";
  publish.disabled = true;
  form.onsubmit = (e) => e.preventDefault();
  dialog.showModal();
  const controller = new AbortController();
  dialog.addEventListener("close", () => controller.abort(), { once: true });
  try {
    const response = await fetch("/tu-tien/api/stories/" + page.dataset.slug, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw Error("Không tải được truyện.");
    const guide = await response.json();
    if (controller.signal.aborted) return;
    if (String(guide.revision) !== page.dataset.revision)
      throw Error("Truyện đã thay đổi. Tải lại trang để sửa phiên bản mới nhất.");
    const realm = guide.realms[index];
    // Legacy guides show a single flag and the protagonist until an editor adds stages.
    if (stageIndex !== undefined && !realm.stages?.length) {
      realm.stages = [
        {
          name: realm.name,
          hanzi: "",
          info: realm.summary,
          characters: [
            { name: guide.hero, monogram: "", faction: "", role: "", desc: realm.summary },
          ],
        },
      ];
    }
    const stage = realm.stages?.[stageIndex];
    const person = stage?.characters[personIndex];
    title.textContent = person ? "Chỉnh nhân vật" : stage ? "Chỉnh cờ" : "Chỉnh đại cảnh giới";
    const apply = person
      ? characterEditor(guide, person)
      : stage
        ? stageEditor(stage)
        : realmEditor(realm);
    publish.disabled = false;
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (publish.disabled) return;
      cancel.disabled = publish.disabled = true;
      fields.inert = true;
      error.textContent = "";
      try {
        await apply();
        await request("guide", guide);
        history.replaceState(
          { ...history.state, chart: { index, left: scroll.scrollLeft, top: window.scrollY } },
          "",
        );
        location.reload();
      } catch (err) {
        error.textContent = err.message;
        cancel.disabled = publish.disabled = fields.inert = false;
      }
    };
  } catch (err) {
    if (!controller.signal.aborted) {
      title.textContent = "Chưa thể chỉnh sửa";
      error.textContent = err.message;
    }
  }
}
function enable() {
  const pencil = document.querySelector('a[aria-label="Biên tập"] svg');
  const panels = document.querySelectorAll(".sky");
  panels.forEach((panel, i) => {
    const detail = document.querySelectorAll(".detail h3")[i];
    const edit = document.createElement("button");
    edit.className = "pencil";
    edit.setAttribute("aria-label", "Sửa mô tả và tiểu cảnh giới");
    edit.append(pencil.cloneNode(true));
    detail.append(edit);
    edit.onclick = () => openEditor(i);
    panel.querySelectorAll(".stage").forEach((stage, j) => {
      function attach(button, k) {
        const badge = document.createElement("span");
        badge.className = "pencil";
        badge.append(pencil.cloneNode(true));
        button.append(badge);
        button.title = "Chỉnh " + button.getAttribute("aria-label");
        button.onclick = (e) => {
          e.stopPropagation();
          openEditor(i, j, k);
        };
      }
      attach(stage.querySelector(".flag"));
      stage.querySelectorAll(".char-node").forEach((button, k) => attach(button, k));
    });
  });
  document.querySelector(".chart-caption span").textContent =
    "Chọn nhân vật, cờ hoặc biểu tượng bút để chỉnh sửa.";
}
request("capabilities")
  .then(({ canEdit }) => {
    if (canEdit) enable();
  })
  .catch(() => {
    /* Reader view works offline. */
  });
