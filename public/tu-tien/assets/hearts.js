import { googleButton } from "./google.js";
import { request } from "./editor-api.js";
const el = (id) => document.getElementById(id);
const dialog = el("accountDialog");
const buttons = [...document.querySelectorAll(".heart")];
const account = el("account");
const root = "/tu-tien/api/";
let profile,
  pending,
  googleStarted = false,
  timer;

function notify(message) {
  clearTimeout(timer);
  el("heartMessage").textContent = message;
  timer = setTimeout(() => (el("heartMessage").textContent = ""), 3600);
}
function label(button, liked) {
  button.setAttribute("aria-pressed", String(liked));
  button.setAttribute(
    "aria-label",
    (liked ? "Bỏ tim cho " : "Thả tim cho ") +
      button.dataset.title +
      ", " +
      button.querySelector("span").textContent +
      " lượt",
  );
}
function updateRanking(button) {
  const ranking = el("ranking");
  if (!ranking) return;
  if (ranking.dataset.paged === "yes") {
    location.reload();
    return;
  }
  const rows = Array.from(ranking.children, (row) => {
    const heart = row.querySelector(".heart");
    return {
      row,
      slug: heart.dataset.slug,
      count: Number(heart.querySelector("span").textContent),
    };
  });
  rows.sort((a, b) => b.count - a.count || (a.slug < b.slug ? -1 : 1));
  rows.forEach(({ row }, index) => {
    const rank = String(index + 1);
    row.dataset.rank = rank;
    row.querySelector(".rank").textContent = rank;
    row.querySelector(".rank").setAttribute("aria-label", "Hạng " + rank);
    if (ranking.children[index] !== row) ranking.insertBefore(row, ranking.children[index]);
  });
  button.focus({ preventScroll: true });
}
// One tab can reuse the library's visible heart states on a story page.
// Store neither account details nor credentials. A new login has a different hint.
const storageKey = "tu-tien:hearts";
const stories = buttons.map((b) => b.dataset.slug);
const hint = () => document.cookie.match(/(?:^|; *)tt_signed_in=([^;]+)/)?.[1] || "";
const guest = {
  email: null,
  liked: [],
  client: dialog.dataset.client,
  local: dialog.dataset.local === "yes",
};
let marker,
  loading,
  restored = false;
function remember(view) {
  try {
    if (view && marker?.startsWith("1.") && marker === hint()) {
      sessionStorage.setItem(storageKey, JSON.stringify(view));
    } else {
      sessionStorage.removeItem(storageKey);
    }
  } catch {
    /* Storage is optional in private browsing. */
  }
}
function snapshot() {
  if (!marker?.startsWith("1.")) return;
  try {
    const view = JSON.parse(sessionStorage.getItem(storageKey));
    if (
      view?.marker === marker &&
      view.until > Date.now() &&
      Array.isArray(view.liked) &&
      Array.isArray(view.stories) &&
      stories.every((slug) => view.stories.includes(slug))
    )
      return view;
  } catch {
    /* Fall through to the private API. */
  }
}
function recordVote(slug, liked) {
  const view = snapshot();
  if (!view) return;
  view.liked = view.liked.filter((s) => s !== slug);
  if (liked) view.liked.push(slug);
  remember(view);
}
function display(signedIn, liked) {
  account.querySelector("span").textContent = signedIn ? "Tài khoản" : "Đăng nhập";
  account.setAttribute("aria-label", account.textContent);
  for (const b of buttons) {
    label(b, liked.includes(b.dataset.slug));
    b.disabled = false;
  }
}
function refresh() {
  if (loading) return loading;
  const start = hint();
  loading = (async () => {
    const r = await fetch(root + "me?stories=" + encodeURIComponent(stories.join(",")), {
      cache: "no-store",
    });
    if (!r.ok) throw Error("Không thể kiểm tra đăng nhập. Hãy tải lại trang.");
    const data = await r.json();
    if (start !== hint()) throw Error("Tài khoản đã thay đổi. Hãy tải lại trang.");
    marker = start;
    restored = false;
    profile = data;
    display(!!data.email, data.liked);
    remember(data.email ? { marker, until: Date.now() + 60000, stories, liked: data.liked } : null);
  })().finally(() => {
    loading = null;
  });
  return loading;
}
function sync() {
  marker = hint();
  profile = undefined;
  restored = false;
  el("accountInfo").textContent = "";
  if (!marker) {
    remember(null);
    display(false, []);
    if (guest.client !== undefined) profile = guest;
    return;
  }
  const view = snapshot();
  if (view) {
    restored = true;
    return display(true, view.liked);
  }
  refresh().catch((e) => {
    display(false, []);
    notify(e.message);
  });
}
function fail(e) {
  el("accountError").textContent = e.message;
}
async function login(data) {
  await request("login", data);
  const wanted = pending;
  dialog.close();
  el("readerLocal").reset();
  await refresh();
  document.dispatchEvent(new Event("account-change"));
  if (wanted && wanted.getAttribute("aria-pressed") === "false") await vote(wanted);
}
function showAccount(wanted) {
  pending = wanted;
  el("accountError").textContent = "";
  const signedIn = !!profile.email;
  el("accountTitle").textContent = signedIn
    ? "Tài khoản"
    : wanted
      ? "Đăng nhập để thả tim"
      : "Đăng nhập";
  el("accountInfo").textContent =
    profile.email ||
    (profile.client
      ? "Mỗi tài khoản có thể thả một tim cho mỗi truyện."
      : "Chưa cấu hình đăng nhập Google.");
  el("myPoints").hidden = !signedIn;
  el("readerLogout").hidden = !signedIn;
  el("readerLocal").hidden = signedIn || !profile.local;
  el("readerGoogle").hidden = signedIn;
  dialog.showModal();
  if (!signedIn && profile.client && !googleStarted) {
    googleStarted = true;
    googleButton(profile.client, el("readerGoogle"), login, fail);
  }
}
async function vote(button) {
  button.disabled = true;
  try {
    if (marker !== hint() || loading || (!restored && !profile)) await refresh();
    if (profile && !profile.email) return showAccount(button);
    button.disabled = true;
    const liked = button.getAttribute("aria-pressed") !== "true";
    const r = await fetch(root + "stories/" + button.dataset.slug + "/heart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ liked }),
    });
    if (r.status === 401) {
      await refresh();
      return showAccount(liked ? button : null);
    }
    const result = await r.json();
    if (!r.ok) throw Error(result.error);
    if (marker !== hint()) return sync();
    button.querySelector("span").textContent = result.hearts;
    label(button, result.liked);
    recordVote(button.dataset.slug, result.liked);
    button.disabled = false;
    updateRanking(button);
  } catch (e) {
    notify(e.message);
  } finally {
    button.disabled = false;
  }
}
el("readerLocal").onsubmit = (e) => {
  e.preventDefault();
  login({ ticket: e.target.elements.ticket.value.trim() }).catch(fail);
};
el("readerLogout").onclick = async () => {
  try {
    await request("logout", {});
    dialog.close();
    sync();
    document.dispatchEvent(new Event("account-change"));
  } catch (e) {
    fail(e);
  }
};
account.onclick = async () => {
  try {
    if (!profile || marker !== hint()) await refresh();
    showAccount(null);
  } catch (e) {
    notify(e.message);
  }
};
for (const button of buttons) button.onclick = () => vote(button);
sync();
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && marker !== hint()) {
    dialog.close();
    sync();
    document.dispatchEvent(new Event("account-change"));
  }
});
