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
async function refresh() {
  const r = await fetch(
    root + "me?stories=" + encodeURIComponent(buttons.map((b) => b.dataset.slug).join(",")),
    { cache: "no-store" },
  );
  if (!r.ok) throw Error("Không thể kiểm tra đăng nhập. Hãy tải lại trang.");
  profile = await r.json();
  account.querySelector("span").textContent = profile.email ? "Tài khoản" : "Đăng nhập";
  account.setAttribute("aria-label", account.textContent);
  for (const b of buttons) {
    label(b, profile.liked.includes(b.dataset.slug));
    b.disabled = false;
  }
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
    if (!profile) await refresh();
    if (!profile.email) return showAccount(button);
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
    button.querySelector("span").textContent = result.hearts;
    label(button, result.liked);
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
    await refresh();
  } catch (e) {
    fail(e);
  }
};
account.onclick = async () => {
  try {
    if (!profile) await refresh();
    showAccount(null);
  } catch (e) {
    notify(e.message);
  }
};
// Reading as a guest needs no private API request. Check on first interaction
// or immediately when a login hint is present, always leaving auth to the server.
for (const button of buttons) {
  button.onclick = () => vote(button);
  label(button, false);
}
function enableHearts() {
  for (const button of buttons) button.disabled = false;
}
if (document.cookie.split(";").some((c) => c.trim() === "tt_signed_in=1"))
  refresh().catch((e) => {
    enableHearts();
    notify(e.message);
  });
else enableHearts();
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
