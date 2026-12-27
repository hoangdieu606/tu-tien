const el = (id) => document.getElementById(id);
const root = "/tu-tien/";
const config = document.querySelector(".editing").dataset;
const message = (text) => (el("status").textContent = text);
const fail = (e) => message(e.message);
async function request(route, body) {
  const response = await fetch(
    root + "admin/" + route,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": body instanceof File ? body.type : "application/json" },
          body: body instanceof File ? body : JSON.stringify(body),
        },
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Không thể lưu thay đổi.");
  return result;
}
async function login(data) {
  await request("login", data);
  location.reload();
}
function signIn() {
  el("signIn").hidden = false;
  const form = el("local");
  if (form)
    form.onsubmit = (e) => {
      e.preventDefault();
      login({ ticket: form.elements.ticket.value.trim() }).catch(fail);
    };
  if (config.client) {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onerror = () => message("Không tải được đăng nhập Google.");
    script.onload = () => {
      google.accounts.id.initialize({
        client_id: config.client,
        callback: ({ credential }) => login({ credential }).catch(fail),
      });
      google.accounts.id.renderButton(el("google"), {
        theme: "outline",
        size: "large",
        locale: "vi",
      });
    };
    document.head.append(script);
  }
}
el("logout").onclick = () =>
  request("logout", {})
    .then(() => location.reload())
    .catch(fail);
function accounts(people) {
  el("accounts").hidden = false;
  el("people").replaceChildren();
  if (!people.length) el("people").textContent = "Chưa có tài khoản khác.";
  for (const person of people) {
    const row = document.createElement("div"),
      btn = document.createElement("button");
    btn.textContent = person.approved ? "Thu hồi" : "Phê duyệt";
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        await request("approve", { id: person.id, approved: !person.approved });
        accounts((await request("me")).people);
      } catch (e) {
        fail(e);
        btn.disabled = false;
      }
    };
    row.append(person.email, btn);
    el("people").append(row);
  }
}
let current,
  dirty = false,
  uploads = 0;
function field(parent, item, key, text, max, optional = false) {
  const label = document.createElement("label");
  const input = document.createElement(max > 300 ? "textarea" : "input");
  label.textContent = text;
  input.name = key;
  input.value = key === "levels" ? item.levels.join(", ") : item[key];
  input.required = !optional;
  input.maxLength = max;
  if (key === "slug") {
    input.pattern = "[a-z0-9]+(-[a-z0-9]+)*";
    input.readOnly = current.revision > 0;
  }
  if (key === "chapter") {
    input.type = "number";
    input.min = 1;
    input.max = 999999;
  }
  if (key === "source") input.type = "url";
  input.oninput = () => {
    dirty = true;
    item[key] =
      key === "levels"
        ? input.value
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : key === "chapter"
          ? Number(input.value)
          : input.value;
  };
  label.append(input);
  parent.append(label);
  return input;
}
function button(parent, text, action) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = text;
  btn.onclick = action;
  parent.append(btn);
  return btn;
}
function picture(parent, item, key, labelText, people) {
  const box = document.createElement("label"),
    preview = document.createElement("span"),
    input = document.createElement("input");
  box.textContent = labelText + " · JPEG, PNG, WebP, tối đa 2 MB";
  input.type = "file";
  input.accept = "image/png,image/jpeg,image/webp";
  box.append(preview, input);
  parent.append(box);
  const reset =
    people &&
    button(parent, "Dùng chữ", () => {
      input.value = "";
      change("");
      message("Đã chuyển sang chữ. Bấm Lưu và xuất bản để áp dụng.");
    });
  function change(keyValue) {
    for (const target of people || [item]) target[key] = keyValue;
    dirty = true;
    show();
  }
  function show() {
    const image = item[key];
    if (people) {
      preview.className = "portraitPreview";
      preview.textContent = item.monogram || item.name[0];
      if (image) {
        const img = new Image();
        img.alt = "";
        img.onload = () => img.classList.add("loaded");
        img.onerror = () => img.remove();
        img.src = root + "media/" + image;
        preview.append(img);
      }
      reset.hidden = !people.some((p) => p.image);
      return;
    }
    preview.className = key === "cover" ? "coverPreview" : "orb";
    if (image.startsWith("orb-")) preview.classList.add(image);
    else
      preview.style.backgroundImage =
        'url("' + root + (image.length > 36 ? "media/" : "assets/") + image + '")';
  }
  show();
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    uploads++;
    el("choose").disabled = el("save").disabled = true;
    input.disabled = true;
    if (people) reset.disabled = el("who").disabled = true;
    try {
      if (file.size > 2097152) throw Error("Ảnh quá 2 MB.");
      const decoded = await createImageBitmap(file);
      decoded.close();
      change((await request("image", file)).key);
      message("Đã tải ảnh. Bấm Lưu và xuất bản để áp dụng.");
    } catch (e) {
      input.value = "";
      fail(e);
    } finally {
      input.disabled = false;
      if (people) reset.disabled = el("who").disabled = false;
      uploads--;
      el("choose").disabled = el("save").disabled = uploads > 0;
      if (!uploads) portraits();
    }
  };
}
function peopleInStory() {
  return current.realms.flatMap((r) => (r.stages || []).flatMap((s) => s.characters));
}
function portraits(preferred = el("who").value) {
  if (uploads) return;
  const groups = new Map();
  for (const person of peopleInStory()) {
    if (!person.name.trim()) continue;
    if (!groups.has(person.name)) groups.set(person.name, []);
    groups.get(person.name).push(person);
  }
  const who = el("who");
  el("portraits").hidden = !groups.size;
  who.replaceChildren();
  for (const name of [...groups.keys()].sort((a, b) => a.localeCompare(b, "vi")))
    who.add(new Option(name, name));
  if (groups.has(preferred)) who.value = preferred;
  else if (groups.has(current.hero)) who.value = current.hero;
  who.onchange = () => {
    const box = el("portraitField");
    const people = groups.get(who.value);
    box.replaceChildren();
    if (people) picture(box, people[0], "image", "Chân dung", people);
  };
  who.onchange();
}
function collection(parent, items, title, max, newItem, edit) {
  const list = document.createElement("div");
  parent.append(list);
  const add = button(parent, "+ Thêm " + title, () => {
    const item = newItem();
    items.push(item);
    dirty = true;
    const panel = append(item);
    panel.open = true;
    panel.querySelector("input").focus();
    add.disabled = items.length >= max;
    portraits();
  });
  function append(item) {
    const panel = document.createElement("details");
    const heading = document.createElement("summary");
    heading.textContent = item.name || title;
    panel.append(heading);
    const name = edit(panel, item);
    name.addEventListener("change", () => {
      heading.textContent = item.name || title;
      portraits();
    });
    button(panel, "Bỏ " + title, () => {
      if (!confirm("Bỏ " + title + " khỏi bản đang sửa?")) return;
      items.splice(items.indexOf(item), 1);
      panel.remove();
      add.disabled = false;
      dirty = true;
      portraits();
    });
    list.append(panel);
    return panel;
  }
  items.forEach(append);
  add.disabled = items.length >= max;
}
function editPerson(panel, p) {
  const name = field(panel, p, "name", "Tên nhân vật", 80);
  name.addEventListener("change", () => {
    p.name = p.name.trim();
    name.value = p.name;
    p.image = peopleInStory().find((other) => other !== p && other.name === p.name)?.image || "";
  });
  field(panel, p, "monogram", "Chữ trong vòng tròn", 12, true).onchange = () => portraits();
  field(panel, p, "faction", "Thế lực", 140, true);
  field(panel, p, "role", "Vai trò và công pháp", 200, true);
  field(panel, p, "desc", "Giới thiệu nhân vật", 1200, true);
  return name;
}
function editFlag(panel, s) {
  const name = field(panel, s, "name", "Tên cảnh giới dưới cờ", 55);
  field(panel, s, "hanzi", "Chữ trên cờ (tối đa 2 ký tự)", 2, true);
  field(panel, s, "info", "Mô tả", 1200, true);
  collection(
    panel,
    s.characters,
    "nhân vật",
    4,
    () => ({ name: "", monogram: "", role: "", faction: "", desc: "" }),
    editPerson,
  );
  return name;
}
function blank() {
  return { name: "", chapter: 1, event: "", summary: "", image: "orb-0", levels: [], source: "" };
}
function stages() {
  el("realms").replaceChildren();
  current.realms.forEach((r, i) => {
    const panel = document.createElement("details"),
      label = document.createElement("summary");
    label.textContent = i + 1 + ". " + (r.name || "Cảnh giới mới");
    panel.open = !r.name;
    panel.append(label);
    field(panel, r, "name", "Đại cảnh giới", 55);
    field(panel, r, "levels", "Tiểu cảnh giới, ngăn cách bằng dấu phẩy", 1000, true);
    field(panel, r, "summary", "Tóm tắt cảnh giới", 1200);
    field(panel, r, "chapter", "Chương đột phá", 6);
    field(panel, r, "event", "Diễn biến đột phá", 1200);
    field(panel, r, "source", "Nguồn HTTPS", 500, true);
    picture(panel, r, "image", "Minh họa mốc");
    const flags = document.createElement("details");
    const title = document.createElement("summary");
    title.textContent = "Cờ và nhân vật trên biểu đồ";
    flags.append(title);
    panel.append(flags);
    collection(
      flags,
      (r.stages ??= []),
      "cờ",
      10,
      () => ({ name: "", hanzi: "", info: "", characters: [] }),
      editFlag,
    );
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Bỏ mốc này";
    remove.onclick = () => {
      if (current.realms.length === 1) return message("Cần ít nhất một mốc.");
      if (confirm("Bỏ mốc này khỏi bản đang sửa?")) {
        current.realms.splice(i, 1);
        dirty = true;
        stages();
      }
    };
    panel.append(remove);
    el("realms").append(panel);
  });
  portraits();
}
function render() {
  const box = el("fields");
  box.replaceChildren();
  field(box, current, "title", "Tên truyện", 120);
  field(box, current, "slug", "Đường dẫn (chữ thường không dấu và dấu gạch ngang)", 80);
  field(box, current, "author", "Tác giả", 80);
  field(box, current, "hero", "Nhân vật chính", 80);
  field(box, current, "intro", "Giới thiệu", 400);
  field(box, current, "note", "Quy ước thống kê", 1200, true);
  picture(box, current, "cover", "Ảnh bìa trong Thư viện");
  el("view").hidden = !current.revision;
  el("view").href = root + current.slug;
  stages();
}
el("add").onclick = () => {
  if (current.realms.length >= 30) return message("Tối đa 30 mốc.");
  current.realms.push(blank());
  dirty = true;
  stages();
  el("realms").lastElementChild.querySelector("input").focus();
};
el("guideForm").addEventListener(
  "invalid",
  (e) => {
    let panel = e.target.closest("details");
    while (panel) {
      panel.open = true;
      panel = panel.parentElement.closest("details");
    }
  },
  true,
);
el("guideForm").onsubmit = async (e) => {
  e.preventDefault();
  if (uploads) return;
  el("save").disabled = true;
  try {
    const result = await request("guide", current);
    if (!current.revision)
      el("choose").add(new Option(current.title, current.slug), el("choose").options.length - 1);
    current.revision = result.revision;
    el("choose").value = current.slug;
    el("choose").selectedOptions[0].textContent = current.title;
    dirty = false;
    render();
    message("Đã lưu phiên bản " + current.revision + ".");
  } catch (e) {
    fail(e);
  } finally {
    el("save").disabled = false;
  }
};
async function load() {
  const slug = el("choose").value;
  if (dirty && !confirm("Bỏ thay đổi chưa lưu?")) {
    el("choose").value = current.revision ? current.slug : "";
    return;
  }
  const r = slug ? await fetch(root + "api/stories/" + slug) : null;
  if (r && !r.ok) throw Error("Không tải được truyện.");
  current = r
    ? await r.json()
    : {
        slug: "",
        revision: 0,
        title: "",
        intro: "",
        author: "",
        hero: "",
        cover: "van-hai.webp",
        note: "",
        realms: [blank()],
      };
  dirty = false;
  el("who").replaceChildren();
  message("");
  render();
}
window.addEventListener("beforeunload", (e) => {
  if (dirty) e.preventDefault();
});
async function start() {
  const resp = await fetch(root + "admin/me");
  if (resp.status === 401) return signIn();
  const profile = await resp.json();
  el("profile").hidden = false;
  el("email").textContent = profile.email;
  if (profile.isAdmin) accounts(profile.people);
  if (!profile.canEdit) return message("Tài khoản chưa được phê duyệt.");
  const select = el("choose");
  let after = "";
  do {
    const { items, next } = await (
      await fetch(root + "api/stories?after=" + encodeURIComponent(after))
    ).json();
    for (const s of items) select.add(new Option(s.title, s.slug));
    after = next;
  } while (after);
  select.add(new Option("+ Thêm truyện mới", ""));
  select.onchange = () => load().catch(fail);
  await load();
  el("workspace").hidden = false;
}
start().catch(fail);
