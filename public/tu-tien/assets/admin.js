import { community } from "./community-api.js";
import { googleButton } from "./google.js";
import { request, uploadImage } from "./editor-api.js";
import { parseStory, slugify, storyPrompt } from "./story-import.js";
const el = (id) => document.getElementById(id);
const root = "/tu-tien/";
const config = document.querySelector(".editing").dataset;
const message = (text) => (el("status").textContent = text);
const fail = (e) => message(e.message);
document.addEventListener("account-change", () => location.reload());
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
  if (config.client) googleButton(config.client, el("google"), login, fail);
}
el("logout").onclick = () =>
  request("logout", {})
    .then(() => location.reload())
    .catch(fail);
function application(profile) {
  const form = el("application");
  const pending = () => {
    form.hidden = true;
    message(
      "Đã gửi đơn xin quyền biên tập. Bạn có thể xem kết quả tại đây sau khi quản trị viên duyệt.",
    );
  };
  if (profile.hasApplication) return pending();
  if (profile.requested)
    el("applicationIntro").textContent =
      "Tài khoản chưa được phê duyệt. Bạn có thể bổ sung thông tin cho yêu cầu trước đây.";
  form.hidden = false;
  form.onsubmit = async (event) => {
    event.preventDefault();
    const submit = el("requestAccess");
    if (submit.disabled) return;
    const data = new FormData(form);
    submit.disabled = true;
    el("applicationError").textContent = "";
    try {
      await request("request", {
        fullName: data.get("fullName"),
        age: Number(data.get("age")),
        gender: data.get("gender"),
        reason: data.get("reason"),
      });
      form.reset();
      pending();
    } catch (error) {
      el("applicationError").textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  };
}
function accounts(people) {
  el("accounts").hidden = false;
  el("people").replaceChildren();
  const pending = people.filter((p) => !p.approved).length;
  el("pending").textContent = pending ? pending + " chờ duyệt" : "";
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
    const info = element(row, "div", "applicant");
    if (person.fullName) {
      element(info, "strong", "", person.fullName);
      element(info, "span", "", person.age + " tuổi · " + person.gender);
    }
    element(info, "span", "", person.email);
    if (person.reason) element(info, "p", "", person.reason);
    else element(info, "small", "", "Tài khoản cũ chưa có hồ sơ");
    row.append(btn);
    el("people").append(row);
  }
}
let current,
  publishedSlug = "",
  realmIndex = 0,
  flagIndex = 0,
  person,
  isAdmin = false,
  dirty = false;
const tabs = [...document.querySelectorAll(".editorTabs button")];
const guideForm = el("guideForm");
function changed() {
  dirty = true;
  message("");
  updateState();
}
function updateState() {
  el("state").textContent = dirty
    ? "Có thay đổi chưa lưu"
    : current.revision
      ? "Đã lưu"
      : "Truyện mới";
  el("save").disabled = !dirty;
}
function busy(value) {
  guideForm.inert = value;
  el("choose").disabled = value;
  el("importStory").disabled = value;
}
function show(id) {
  for (const tab of tabs) {
    const section = el(tab.getAttribute("aria-controls"));
    section.hidden = section.id !== id;
    tab.setAttribute("aria-pressed", String(!section.hidden));
  }
}
function openSection(id) {
  if (id === "realms") renderRealm();
  if (id === "portraits") renderPerson();
  show(id);
}
tabs.forEach((tab) => (tab.onclick = () => openSection(tab.getAttribute("aria-controls"))));
function element(parent, tag, cls = "", text = "") {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}
function action(parent, text, fn, cls = "") {
  const b = element(parent, "button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
}
function field(parent, item, key, title, limit, optional = false) {
  const label = element(parent, "label", "", title);
  const input = element(label, limit > 300 ? "textarea" : "input");
  input.name = key;
  input.value = key === "levels" ? item.levels.join(", ") : item[key] || "";
  input.maxLength = limit;
  input.required = !optional;
  input.oninput = () => {
    changed();
    item[key] =
      key === "levels"
        ? input.value
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : input.value;
  };
  return input;
}
function picker(parent, title, labels, selected, select) {
  const row = element(parent, "div", "picker");
  const input = element(row, "select");
  input.setAttribute("aria-label", title);
  labels.forEach((label, i) => input.add(new Option(label, String(i))));
  input.selectedIndex = selected;
  input.onchange = () => select(input.selectedIndex);
  return row;
}
function picture(parent, items, kind) {
  const key = kind === "cover" ? "cover" : "image";
  const box = element(parent, "div", "picture " + kind);
  const preview = element(box, "span");
  const controls = element(box, "div");
  const title = { cover: "Ảnh bìa", avatar: "Ảnh nhân vật", realm: "Minh họa" }[kind];
  const picker = element(controls, "label", "fileButton", "Đổi ảnh");
  const input = element(picker, "input");
  input.type = "file";
  input.accept = "image/png,image/jpeg,image/webp";
  input.setAttribute("aria-label", title);
  const remove = action(controls, "Gỡ ảnh", () => apply(""), "remove");
  element(controls, "small", "", "JPEG, PNG, WebP · Tối đa 12 MB · Tự thu nhỏ");
  function refresh() {
    const image = items[0][key];
    preview.className =
      kind === "cover" ? "coverPreview" : kind === "avatar" ? "portraitPreview" : "orb";
    preview.replaceChildren();
    remove.hidden = kind !== "avatar" || !image;
    if (kind === "avatar") preview.textContent = items[0].name.trim().split(/\s+/).at(-1);
    if (!image) return;
    if (image.startsWith("orb-")) {
      preview.classList.add(image);
      return;
    }
    const img = new Image();
    img.alt = "";
    img.onload = () => {
      if (items[0][key] === image) preview.replaceChildren(img);
    };
    const media = config.media || root + "media/";
    if (image.length > 36 && media !== root + "media/") {
      img.onerror = () => {
        img.onerror = null;
        img.src = root + "media/" + image;
      };
    }
    img.src = (image.length > 36 ? media : root + "assets/") + image;
  }
  function apply(value) {
    for (const target of items) target[key] = value;
    changed();
    refresh();
  }
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    busy(true);
    message("Đang tối ưu và tải ảnh…");
    try {
      apply(await uploadImage(file, kind));
      message("Đã tải ảnh. Bấm Lưu và xuất bản để áp dụng.");
    } catch (e) {
      fail(e);
    } finally {
      input.value = "";
      busy(false);
    }
  };
  refresh();
  return refresh;
}

function renderStory() {
  const box = el("fields");
  box.replaceChildren();
  const grid = element(box, "div", "pair");
  const title = field(grid, current, "title", "Tên truyện", 120);
  field(grid, current, "author", "Tác giả", 80);
  field(grid, current, "hero", "Nhân vật chính", 80);
  const slug = field(grid, current, "slug", "Đường dẫn", 80);
  slug.readOnly = !!current.revision && !isAdmin;
  slug.autocapitalize = "none";
  slug.spellcheck = false;
  slug.title = "Dùng chữ thường không dấu, số và dấu gạch ngang.";
  if (current.revision && isAdmin)
    element(slug.parentElement, "small", "", "Liên kết cũ sẽ chuyển đến đường dẫn mới.");
  slug.pattern = "[a-z0-9]+(-[a-z0-9]+)*";
  slug.placeholder = "ten-truyen";
  if (!slug.readOnly) {
    function validateSlug() {
      const reserved = ["admin", "api", "assets", "media"].includes(slug.value);
      const duplicate =
        slug.value !== publishedSlug &&
        [...el("choose").options].some((o) => o.value === slug.value);
      slug.setCustomValidity(
        reserved || duplicate ? "Đường dẫn đã được sử dụng. Hãy chọn đường dẫn khác." : "",
      );
    }
    title.addEventListener("input", () => {
      if (!current.revision && !customSlug) current.slug = slug.value = slugify(title.value);
      validateSlug();
    });
    slug.addEventListener("input", () => {
      customSlug = !!slug.value && slug.value !== slugify(title.value);
      validateSlug();
    });
    validateSlug();
  }
  const theme = element(element(box, "label", "", "Chủ đề màu"), "select");
  theme.name = "theme";
  theme.add(new Option("Xanh ngọc bích (mặc định)", "jade"));
  theme.add(new Option("Vàng kim / Đồng cổ", "gold"));
  theme.value = current.theme || "jade";
  theme.onchange = () => {
    current.theme = theme.value;
    changed();
  };
  field(box, current, "intro", "Giới thiệu", 400);
  picture(box, [current], "cover");
  if (isAdmin && current.revision) {
    const tools = element(box, "div", "dangerZone");
    action(tools, "Xóa truyện", () => moveStory(current, true), "remove").id = "deleteStory";
  }
}
function blank() {
  return {
    name: "",
    chapter: 0,
    event: "",
    summary: "",
    image: "orb-0",
    levels: [],
    source: "",
    stages: [],
  };
}
function renderRealm() {
  const parent = el("realms");
  parent.replaceChildren();
  const list = current.realms;
  const realm = list[realmIndex];
  const row = picker(
    parent,
    "Chọn đại cảnh giới",
    list.map((r, i) => i + 1 + ". " + (r.name || "Cảnh giới mới")),
    realmIndex,
    (i) => {
      realmIndex = i;
      flagIndex = 0;
      renderRealm();
    },
  );
  action(row, "+ Thêm bậc", () => {
    realmIndex = list.push(blank()) - 1;
    flagIndex = 0;
    changed();
    renderRealm();
    parent.querySelector("input").focus();
  }).disabled = list.length >= 30;
  const grid = element(parent, "div", "pair");
  field(grid, realm, "name", "Tên đại cảnh giới", 55).oninput = function () {
    realm.name = this.value;
    row.firstChild.selectedOptions[0].textContent = realmIndex + 1 + ". " + realm.name;
    changed();
  };
  field(grid, realm, "levels", "Tiểu cảnh giới", 1000, true).placeholder =
    "Sơ kỳ, Trung kỳ, Hậu kỳ";
  field(parent, realm, "summary", "Mô tả", 1200);
  picture(parent, [realm], "realm");
  const flags = element(parent, "section", "flags");
  element(flags, "h2", "", "Cờ trên biểu đồ · Tối đa 6");
  const stages = (realm.stages ??= []);
  const select = picker(
    flags,
    "Chọn cờ",
    stages.map((s, i) => i + 1 + ". " + (s.name || "Cờ mới")),
    flagIndex,
    (i) => {
      flagIndex = i;
      renderRealm();
    },
  );
  if (!stages.length) {
    select.firstChild.add(new Option("Chưa có cờ", ""));
    select.firstChild.disabled = true;
  }
  action(select, "+ Thêm cờ", () => {
    flagIndex = stages.push({ name: "", hanzi: "", info: "", characters: [] }) - 1;
    changed();
    renderRealm();
    parent.querySelector(".flags input").focus();
  }).disabled = stages.length >= 6;
  const stage = stages[flagIndex];
  if (stage) {
    const pair = element(flags, "div", "pair");
    field(pair, stage, "name", "Tên cảnh giới dưới cờ", 55).oninput = function () {
      stage.name = this.value;
      select.firstChild.selectedOptions[0].textContent = flagIndex + 1 + ". " + stage.name;
      changed();
    };
    field(pair, stage, "hanzi", "Chữ trên cờ", 2, true);
    field(flags, stage, "info", "Mô tả cờ", 1200, true);
    const group = element(flags, "div", "castLinks");
    for (const c of stage.characters) {
      action(group, c.name, () => {
        person = c;
        openSection("portraits");
      });
    }
    if (stage.characters.length < 4)
      action(group, "+ Thêm nhân vật", () => addPerson(realm, stage));
  }
  const tools = element(parent, "div", "dangerZone");
  if (stage)
    action(
      tools,
      "Bỏ cờ",
      () => {
        if (!confirm("Bỏ cờ này cùng các nhân vật trên cờ khỏi bản đang sửa?")) return;
        stages.splice(flagIndex, 1);
        flagIndex = 0;
        changed();
        renderRealm();
      },
      "remove",
    );
  if (list.length > 1)
    action(
      tools,
      "Bỏ đại cảnh giới",
      () => {
        if (!confirm("Bỏ đại cảnh giới này cùng tất cả cờ bên trong khỏi bản đang sửa?")) return;
        list.splice(realmIndex, 1);
        realmIndex = flagIndex = 0;
        changed();
        renderRealm();
      },
      "remove",
    );
}

function cleanName(text) {
  return text.trim().replace(/\s+/g, " ");
}
function appearances() {
  return current.realms.flatMap((realm) =>
    (realm.stages || []).flatMap((stage) =>
      stage.characters.map((character) => ({ realm, stage, character })),
    ),
  );
}
function renderPerson() {
  const rows = appearances();
  const who = el("who");
  const box = el("personFields");
  box.replaceChildren();
  who.replaceChildren();
  const names = [...new Set(rows.map((r) => r.character.name))].sort((a, b) =>
    a.localeCompare(b, "vi"),
  );
  who.disabled = !names.length;
  if (!names.length) {
    who.add(new Option("Chưa có nhân vật", ""));
    element(box, "p", "empty", "Thêm nhân vật đầu tiên cho truyện này.");
    return;
  }
  for (const name of names) who.add(new Option(name, name));
  if (!rows.some((r) => r.character === person))
    person = (rows.find((r) => r.character.name === current.hero) || rows[0]).character;
  who.value = person.name;
  who.onchange = () => {
    person = rows.find((r) => r.character.name === who.value).character;
    renderPerson();
  };
  const matches = rows.filter((r) => r.character.name === person.name);
  const group = matches.map((r) => r.character);
  const refresh = picture(box, group, "avatar");
  const name = field(box, person, "name", "Tên nhân vật", 80);
  name.oninput = () => {
    const next = cleanName(name.value);
    const duplicate = rows.some((r) => !group.includes(r.character) && r.character.name === next);
    name.setCustomValidity(
      !next ? "Nhập tên nhân vật." : duplicate ? "Tên này đã có trong truyện." : "",
    );
    if (!name.validity.valid) return;
    if (person.name === current.hero) {
      current.hero = next;
      el("fields").querySelector("[name=hero]").value = next;
    }
    for (const c of group) c.name = next;
    who.selectedOptions[0].textContent = who.selectedOptions[0].value = next;
    changed();
    if (!person.image) refresh();
  };
  element(box, "small", "", "Tên và ảnh dùng chung ở mọi mốc trong truyện.");
  const detail = element(box, "section", "appearance");
  const label = element(detail, "label", "", "Cảnh giới");
  const at = element(label, "select");
  at.id = "appearance";
  matches.forEach(({ realm, stage, character }, index) => {
    at.add(
      new Option(realm.name === stage.name ? stage.name : realm.name + " · " + stage.name, index),
    );
    if (character === person) at.selectedIndex = index;
  });
  at.onchange = () => {
    person = matches[at.selectedIndex].character;
    renderPerson();
  };
  field(detail, person, "faction", "Thế lực", 140, true).placeholder = "Không bắt buộc";
  field(detail, person, "desc", "Mô tả", 1200, true).placeholder = "Không bắt buộc";
  action(
    detail,
    "Gỡ khỏi mốc này",
    () => {
      if (!confirm("Gỡ " + person.name + " khỏi mốc đang chọn?")) return;
      const { stage } = matches[at.selectedIndex];
      stage.characters.splice(stage.characters.indexOf(person), 1);
      person = group.find((c) => c !== person);
      changed();
      renderPerson();
    },
    "remove",
  );
}
const addForm = el("personForm");
function addPerson(activeRealm, activeFlag) {
  addForm.reset();
  addForm.querySelector("details").open = false;
  el("addError").textContent = "";
  const place = addForm.elements.place;
  place.replaceChildren(new Option("Chọn cảnh giới", ""));
  const choices = [];
  current.realms.forEach((realm) => {
    const group = element(place, "optgroup");
    group.label = realm.name ? "Tab " + realm.name : "Đại cảnh giới mới";
    for (const stage of realm.stages?.length ? realm.stages : [null]) {
      const option = element(group, "option", "", stage?.name || realm.name || "Cảnh giới mới");
      option.value = String(choices.push({ realm, stage }) - 1);
      option.disabled = stage?.characters.length >= 4;
      if (option.disabled) option.textContent += " (đã đủ 4)";
      if (realm === activeRealm && stage === activeFlag) option.selected = true;
    }
  });
  el("names").replaceChildren(
    ...[...new Set(appearances().map((r) => r.character.name))].map(
      (name) => new Option(name, name),
    ),
  );
  el("addPerson").showModal();
  addForm.onsubmit = (e) => {
    e.preventDefault();
    const { realm, stage } = choices[Number(place.value)];
    const name = cleanName(addForm.elements.name.value);
    if (!name) {
      el("addError").textContent = "Nhập tên nhân vật.";
      return;
    }
    if (stage?.characters.some((c) => c.name === name)) {
      el("addError").textContent = "Nhân vật đã có ở mốc này.";
      return;
    }
    const existing = appearances().find((r) => r.character.name === name)?.character;
    person = {
      name,
      faction: addForm.elements.faction.value.trim() || undefined,
      desc: addForm.elements.desc.value.trim() || undefined,
      image: existing?.image,
    };
    if (!stage)
      realm.stages = [{ name: realm.name, hanzi: "", info: realm.summary, characters: [] }];
    (stage || realm.stages[0]).characters.push(person);
    el("addPerson").close();
    changed();
    openSection("portraits");
  };
}
el("newPerson").onclick = () => addPerson();
el("cancelPerson").onclick = () => el("addPerson").close();

let customSlug = false;
const aiDialog = el("aiDialog");
const aiData = el("aiData");
const preview = el("aiPreview");
const apply = el("applyImport");
el("importStory").onclick = () => {
  if (current.revision) return;
  el("promptText").value = storyPrompt(current);
  el("promptFor").textContent = current.title.trim()
    ? "Gửi prompt về “" + current.title.trim() + "” cho AI bạn đang dùng."
    : "Thay [TÊN TRUYỆN] bằng tên bạn muốn rồi gửi prompt cho AI.";
  el("copyResult").textContent = "";
  el("promptDetails").open = false;
  aiDialog.showModal();
};
el("copyPrompt").onclick = async () => {
  try {
    await navigator.clipboard.writeText(el("promptText").value);
    el("copyResult").textContent = "Đã sao chép";
  } catch {
    el("promptDetails").open = true;
    el("promptText").select();
    el("copyResult").textContent = "Hãy sao chép đoạn đã chọn.";
  }
};
el("cancelImport").onclick = () => aiDialog.close();
function readDraft() {
  const data = parseStory(aiData.value);
  const slug = customSlug ? current.slug : slugify(data.title);
  const draft = { ...data, slug, revision: 0, cover: current.cover };
  if (new Blob([JSON.stringify(draft)]).size > 200000)
    throw Error("Dữ liệu vượt 200 KB. Hãy rút gọn các mô tả.");
  return draft;
}
aiData.oninput = () => {
  apply.disabled = true;
  preview.textContent = "";
  if (!aiData.value.trim()) return;
  try {
    const draft = readDraft();
    const cast = new Set(
      draft.realms.flatMap((r) => r.stages.flatMap((s) => s.characters.map((c) => c.name))),
    );
    const levels = draft.realms.reduce((n, r) => n + r.levels.length, 0);
    preview.textContent =
      draft.title +
      " · " +
      draft.realms.length +
      " đại cảnh giới · " +
      levels +
      " tiểu cảnh giới · " +
      cast.size +
      " nhân vật.";
    if (!cast.has(draft.hero)) preview.textContent += " Chưa thấy " + draft.hero + " trên biểu đồ.";
    preview.className = "valid";
    apply.disabled = false;
  } catch (e) {
    preview.className = "error";
    preview.textContent = e.message;
  }
};
el("aiForm").onsubmit = (event) => {
  event.preventDefault();
  if (current.revision || apply.disabled) return;
  const draft = readDraft();
  if (
    (["title", "author", "hero", "intro"].some(
      (key) => current[key].trim() && current[key].trim() !== draft[key],
    ) ||
      current.realms.some(
        (r) => r.name || r.summary || r.stages?.length || r.levels.length || r.image !== "orb-0",
      )) &&
    !confirm("Thay nội dung đã nhập trong bản nháp này bằng dữ liệu từ AI?")
  )
    return;
  current = draft;
  realmIndex = flagIndex = 0;
  person = null;
  aiDialog.close();
  changed();
  render();
  show("fields");
  message("Đã điền bản nháp. Kiểm tra các tab trước khi lưu và xuất bản.");
};
function render() {
  renderStory();
  renderRealm();
  renderPerson();
  el("importStory").hidden = !!current.revision;
  el("view").hidden = !current.revision;
  el("view").href = root + publishedSlug;
  updateState();
}
guideForm.addEventListener(
  "invalid",
  (e) => {
    const section = e.target.closest(".sheet");
    if (section) show(section.id);
  },
  true,
);
function validateRealms() {
  const names = new Set();
  for (const [i, r] of current.realms.entries()) {
    if ((r.stages?.length || 0) > 6) {
      realmIndex = i;
      flagIndex = 0;
      openSection("realms");
      message("Hãy rút gọn tab " + r.name + " còn tối đa 6 cờ.");
      return false;
    }
    const missing = (r.stages || []).findIndex((s) => !s.name.trim());
    if (!r.name.trim() || !r.summary.trim() || names.has(r.name.trim()) || missing >= 0) {
      realmIndex = i;
      flagIndex = Math.max(0, missing);
      openSection("realms");
      message("Kiểm tra tên, mô tả và cờ của đại cảnh giới thứ " + (i + 1) + ".");
      return false;
    }
    names.add(r.name.trim());
  }
  return true;
}
guideForm.onsubmit = async (e) => {
  e.preventDefault();
  if (!dirty || !validateRealms()) return;
  busy(true);
  try {
    const result = await request(
      "guide",
      publishedSlug ? { ...current, originalSlug: publishedSlug } : current,
    );
    const choose = el("choose");
    if (!current.revision)
      choose.add(new Option(current.title, current.slug), choose.options.length - 1);
    else choose.selectedOptions[0].value = current.slug;
    publishedSlug = current.slug;
    current.revision = result.revision;
    choose.value = current.slug;
    choose.selectedOptions[0].textContent = current.title;
    dirty = false;
    el("tuning").open = false;
    render();
    message("Đã lưu phiên bản " + current.revision + ".");
  } catch (e) {
    fail(e);
  } finally {
    busy(false);
  }
};
async function load() {
  const slug = el("choose").value;
  const previous = publishedSlug;
  if (dirty && !confirm("Bỏ thay đổi chưa lưu?")) {
    el("choose").value = current.revision ? previous : "";
    return;
  }
  busy(true);
  try {
    if (slug) {
      const response = await fetch(root + "api/stories/" + slug);
      if (!response.ok) throw Error("Không tải được truyện.");
      current = await response.json();
    } else
      current = {
        slug: "",
        revision: 0,
        title: "",
        intro: "",
        author: "",
        hero: "",
        cover: "van-hai.webp",
        realms: [blank()],
      };
    publishedSlug = current.revision ? current.slug : "";
    customSlug = false;
    aiData.value = "";
    aiData.oninput();
    dirty = false;
    el("tuning").open = false;
    realmIndex = flagIndex = 0;
    person = null;
    message("");
    render();
    show("fields");
  } catch (e) {
    el("choose").value = previous;
    throw e;
  } finally {
    busy(false);
  }
}
window.addEventListener("beforeunload", (e) => {
  if (dirty) e.preventDefault();
});
async function moveStory(story, remove) {
  const title = remove ? el("choose").selectedOptions[0].textContent : story.title;
  const question = remove
    ? "Chuyển “" + title + "” vào thùng rác? Bạn có thể khôi phục sau."
    : "Khôi phục “" + title + "” vào thư viện?";
  if (!confirm(question + (dirty ? " Thay đổi chưa lưu sẽ bị bỏ." : ""))) return;
  busy(true);
  el("trash").inert = true;
  try {
    await request("trash", {
      slug: remove ? publishedSlug : story.slug,
      revision: story.revision,
      remove,
    });
    dirty = false;
    el("tuning").open = false;
    location.reload();
  } catch (e) {
    busy(false);
    el("trash").inert = false;
    fail(e);
  }
}
function enableTrash() {
  const trash = el("trash");
  trash.hidden = false;
  trash.ontoggle = async () => {
    if (!trash.open) return;
    const box = el("deletedBooks");
    box.textContent = "Đang tải…";
    try {
      const { items } = await request("trash");
      box.textContent = items.length ? "" : "Thùng rác trống.";
      for (const story of items) {
        const row = element(box, "div", "", story.title);
        action(row, "Khôi phục", () => moveStory(story, false));
      }
    } catch (e) {
      box.textContent = e.message;
    }
  };
}
async function start() {
  // Strict cookies can be absent from the initial navigation from another site.
  if (config.session === "no" && !/(?:^|; *)tt_signed_in=/.test(document.cookie)) return signIn();
  const resp = await fetch(root + "admin/me");
  if (resp.status === 401) return signIn();
  const profile = await resp.json();
  el("profile").hidden = false;
  isAdmin = profile.isAdmin;
  if (isAdmin) {
    const settings = el("appearanceSettings");
    const toggle = el("toggleAppearance");
    toggle.hidden = false;
    let initialized = false;
    toggle.onclick = async () => {
      settings.hidden = !settings.hidden;
      toggle.setAttribute("aria-expanded", String(!settings.hidden));
      if (initialized) return;
      initialized = true;
      try {
        const { setupBanners } = await import("./banners.js");
        await setupBanners(config.media);
      } catch (e) {
        el("bannerNotice").textContent = e.message + " Hãy tải lại trang.";
      }
    };
    accounts(profile.people);
    enableTrash();
    communityTools(community);
  }
  if (!profile.canEdit) return application(profile);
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

// Admin-only data is fetched when the corresponding section is opened.
function communityTools(api) {
  const moderation = el("moderation"),
    tuning = el("tuning");
  moderation.hidden = tuning.hidden = false;
  const queue = el("queue");
  function notice(box, error) {
    let message = box.querySelector(".review-error");
    if (!message) {
      message = element(box, "p", "review-error");
      message.setAttribute("role", "alert");
    }
    message.textContent = error.message;
  }
  async function reviewList() {
    queue.textContent = "Đang tải…";
    const { reports, suggestions } = await api("queue");
    queue.replaceChildren();
    if (!reports.length && !suggestions.length) queue.textContent = "Không có mục chờ duyệt.";
    for (const [items, type] of [
      [reports, "report"],
      [suggestions, "suggestion"],
    ]) {
      for (const item of items) {
        const row = element(queue, "article", "review");
        const report = type === "report";
        const note = item.scope === "story";
        element(row, "strong", "", (report ? "Báo cáo" : "Đề xuất sửa") + " · " + item.title);
        if (report) {
          element(row, "p", "", "Lý do · " + item.reason);
          element(row, "blockquote", "", item.body);
        } else {
          element(
            row,
            "p",
            "",
            note
              ? "Góp ý cho bài viết · Chỉnh nội dung trong Biên tập rồi xác nhận."
              : item.stale
                ? "Truyện đã thay đổi, không thể duyệt bản cũ."
                : item.name + " · " + item.original,
          );
          element(row, "blockquote", "", item.summary);
        }
        const actions = element(row, "div", "community-tools");
        const review = async (decision) => {
          const publish = decision === "approve";
          if (publish && dirty) return message("Hãy lưu bản đang biên tập trước khi duyệt.");
          if (
            (publish || decision === "remove") &&
            !confirm(
              note
                ? "Duyệt góp ý và cộng 50 điểm cho người gửi? Nội dung bài do bạn chỉnh riêng."
                : publish
                  ? "Xuất bản mô tả này?"
                  : "Gỡ bình luận và thu hồi điểm?",
            )
          )
            return;
          actions.inert = true;
          try {
            await api("review", { type, id: item.id, action: decision });
            if (publish && !note && !dirty && publishedSlug) await load();
            await reviewList();
          } catch (e) {
            notice(row, e);
          } finally {
            actions.inert = false;
          }
        };
        if (note)
          action(actions, "Mở bài", async () => {
            if (dirty) return notice(row, Error("Hãy lưu các thay đổi đang sửa trước."));
            el("choose").value = item.slug;
            if (!el("choose").value)
              return notice(row, Error("Tải lại trang để cập nhật danh sách truyện."));
            try {
              await load();
              el("choose").scrollIntoView({ block: "center" });
            } catch (e) {
              notice(row, e);
            }
          });
        if (!item.stale)
          action(
            actions,
            report ? "Gỡ bình luận" : note ? "Duyệt góp ý" : "Duyệt và xuất bản",
            () => review(report ? "remove" : "approve"),
          );
        action(actions, report ? "Bỏ qua" : "Từ chối", () => review(report ? "dismiss" : "reject"));
      }
    }
  }
  moderation.ontoggle = () => {
    if (moderation.open) reviewList().catch((e) => notice(queue, e));
  };
  const box = el("thresholdForm");
  async function editLevels() {
    const slug = publishedSlug;
    if (!slug) {
      box.textContent = "Hãy lưu truyện trước khi đặt ngưỡng.";
      return;
    }
    box.textContent = "Đang tải…";
    const result = await api("thresholds/" + slug);
    if (slug !== publishedSlug || !tuning.open) return;
    box.replaceChildren();
    element(box, "strong", "", current.title);
    element(
      box,
      "p",
      "",
      "Điểm tích lũy. Mốc đầu từ 10 đến 20. Mỗi khoảng sau lớn hơn khoảng trước. Đổi tên hoặc thứ tự đại cảnh giới sẽ đặt lại ngưỡng mặc định.",
    );
    const grid = element(box, "div", "thresholds");
    const fields = result.names.map((name, i) => {
      const input = element(element(grid, "label", "", name), "input");
      input.type = "number";
      input.min = 0;
      input.value = result.thresholds[i];
      input.disabled = i === 0;
      return input;
    });
    action(
      box,
      "Lưu ngưỡng",
      async () => {
        if (dirty || slug !== publishedSlug)
          return message("Hãy lưu truyện rồi mở lại phần ngưỡng.");
        box.inert = true;
        try {
          await api("thresholds/" + slug, {
            revision: result.revision,
            thresholds: fields.map((input) => input.valueAsNumber),
          });
          if (slug === publishedSlug && !dirty) await load();
          message("Đã lưu ngưỡng Tu vi.");
        } catch (e) {
          notice(box, e);
        } finally {
          box.inert = false;
        }
      },
      "primary",
    );
  }
  tuning.ontoggle = () => {
    if (tuning.open) editLevels().catch((e) => notice(box, e));
  };
}
