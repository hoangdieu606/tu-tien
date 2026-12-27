import { community } from "./community-api.js";
const el = (id) => document.getElementById(id);
const section = el("community");
const slug = section?.dataset.slug || "";
const date = (stamp) =>
  new Date(stamp * 1000).toLocaleString("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  });
let timer;
function notify(text) {
  clearTimeout(timer);
  el("heartMessage").textContent = text;
  timer = setTimeout(() => (el("heartMessage").textContent = ""), 4500);
}
function node(box, tag, text, cls = "") {
  const item = document.createElement(tag);
  item.className = cls;
  item.textContent = text;
  box.append(item);
  return item;
}
function button(box, text, run, cls = "") {
  const b = node(box, "button", text, cls);
  b.onclick = async () => {
    b.disabled = true;
    try {
      await run(b);
    } catch (e) {
      notify(e.message);
    } finally {
      b.disabled = false;
    }
  };
  return b;
}
function signedIn() {
  if (/(?:^|; *)tt_signed_in=/.test(document.cookie)) return true;
  el("account").click();
  return false;
}
const reasons = {
  login: "Đăng nhập hằng ngày",
  comment: "Viết bình luận",
  like: "Nhận lượt thích",
  approval: "Đề xuất được duyệt",
  reverse: "Hoàn điểm",
};
const card = el("cultivation");
function historyItems(box, data) {
  for (const event of data.events) {
    const line = node(box, "div", "", "point-event");
    const amount = event.delta;
    const left = node(line, "div", reasons[event.kind]);
    node(left, "small", date(event.created));
    node(line, "strong", (amount > 0 ? "+" : "") + amount, amount < 0 ? "loss" : "");
  }
  if (data.nextPage)
    button(box, "Xem thêm lịch sử", async (b) => {
      const older = await community("profile", { slug, before: data.nextPage });
      b.remove();
      historyItems(box, older);
    });
}
async function showProfile() {
  if (!signedIn()) return;
  el("accountDialog").close();
  const box = el("pointsBody");
  box.textContent = "Đang tải…";
  card.showModal();
  try {
    const summary = await community("profile", { slug });
    if (!card.open) return;
    box.replaceChildren();
    if (summary.breakthrough) node(box, "div", "✦ Đột phá · " + summary.name, "breakthrough");
    const panel = node(box, "div", "", "point-panel");
    node(panel, "small", summary.author);
    node(panel, "h3", summary.name);
    node(panel, "strong", summary.total + " điểm Tu vi");
    const progress = node(panel, "progress", "");
    progress.setAttribute("aria-label", "Tiến độ cảnh giới");
    progress.max = summary.next === null ? 1 : summary.next - summary.floor;
    progress.value = summary.next === null ? 1 : summary.total - summary.floor;
    node(
      panel,
      "p",
      summary.next === null
        ? "Đã đạt cảnh giới cao nhất"
        : "Còn " + (summary.next - summary.total) + " điểm để đột phá",
    );
    const rules = node(box, "details", "");
    node(rules, "summary", "Cách nhận điểm");
    node(
      rules,
      "p",
      "Đăng nhập +10 mỗi ngày. Bình luận +5, tối đa 5 lần mỗi ngày. Được thích +2, tối đa 20 điểm mỗi ngày. Đề xuất được duyệt +50. Xóa bình luận hoặc bỏ thích sẽ thu hồi điểm tương ứng. Ngày mới bắt đầu lúc 0 giờ Việt Nam.",
    );
    const board = node(box, "details", "");
    node(board, "summary", "Top 10 Tu vi · Toàn thư viện");
    const leaders = node(board, "div", "", "leaders");
    board.ontoggle = async () => {
      if (!board.open || leaders.childElementCount) return;
      leaders.textContent = "Đang tải…";
      try {
        const { items } = await community("leaders");
        leaders.replaceChildren();
        items.forEach((reader, i) => {
          const row = node(leaders, "div", "", "point-event");
          const name = node(row, "div", i + 1 + ". " + reader.name);
          node(name, "small", reader.realm);
          node(row, "strong", reader.total + " điểm");
        });
      } catch (e) {
        leaders.textContent = e.message;
      }
    };
    node(box, "h3", "Lịch sử điểm");
    historyItems(box, summary);
  } catch (e) {
    box.textContent = e.message;
  }
}
el("myPoints").onclick = showProfile;
document.addEventListener("account-change", () => {
  card.close();
  el("pointsBody").replaceChildren();
});
if (section) {
  const feed = el("commentFeed"),
    panel = el("discussion"),
    composer = el("compose");
  el("storyPoints").onclick = showProfile;
  let feedVersion = 0;
  function renderComment(box, item, parent) {
    const row = node(box, "article", "", "comment");
    const head = node(row, "div", "", "byline");
    if (item.removed) node(head, "small", "Bình luận đã được xóa");
    else {
      node(head, "strong", item.name);
      node(head, "span", item.realm, "badge");
      node(head, "small", date(item.created));
      const text = node(row, "p", "", "comment-text");
      if (item.spoiler) {
        button(
          text,
          "Có tiết lộ tình tiết · Bấm để xem",
          () => (text.textContent = item.body),
          "reveal",
        );
      } else text.textContent = item.body;
      const tools = node(row, "div", "", "comment-actions");
      if (!item.mine) {
        const label = () => (item.likeId ? "Đã thích" : "Thích") + " · " + item.likes;
        const like = button(tools, label(), async (b) => {
          if (!signedIn()) return;
          const result = await community("comment/" + (item.likeId ? "unlike" : "like"), {
            id: item.id,
            likeId: item.likeId,
            key: crypto.randomUUID(),
          });
          Object.assign(item, result);
          b.textContent = label();
          b.setAttribute("aria-pressed", String(!!item.likeId));
        });
        like.setAttribute("aria-pressed", String(!!item.likeId));
      } else node(tools, "span", item.likes + " lượt thích");
      if (!parent) button(tools, "Trả lời", () => compose("comment", item.id));
      if (!item.mine) button(tools, "Báo cáo", () => compose("report", item.id));
      if (item.canDelete)
        button(
          tools,
          "Xóa",
          async () => {
            if (!confirm("Xóa bình luận và thu hồi điểm đã cộng?")) return;
            await community("comment/delete", { id: item.id });
            await reload();
          },
          "remove",
        );
    }
    if (item.replies) {
      const replies = node(row, "div", "", "replies");
      button(replies, "Xem " + item.replies + " trả lời", async (b) => {
        await list(replies, item.id);
        b.remove();
      });
    }
  }
  async function list(target, parent = 0, before) {
    const query = new URLSearchParams();
    if (parent) query.set("parent", parent);
    if (before) query.set("before", before);
    const result = await community("comments/" + slug + "?" + query);
    for (const item of result.items) renderComment(target, item, parent);
    if (!result.items.length)
      node(
        target,
        "p",
        before || parent
          ? "Không còn bình luận."
          : "Chưa có bình luận. Hãy chia sẻ cảm nhận của bạn.",
        "empty",
      );
    if (result.next)
      button(target, "Xem thêm bình luận", async (b) => {
        await list(target, parent, result.next);
        b.remove();
      });
  }
  async function reload() {
    const version = ++feedVersion;
    const root = document.createElement("div");
    feed.textContent = "Đang tải…";
    try {
      await list(root);
      if (version === feedVersion) feed.replaceChildren(root);
    } catch (e) {
      if (version === feedVersion) feed.textContent = e.message;
    }
  }
  el("toggleComments").onclick = () => {
    panel.hidden = !panel.hidden;
    el("toggleComments").setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden) reload();
  };
  document.addEventListener("account-change", () => {
    composer.close();
    if (!panel.hidden) reload();
    else feed.replaceChildren();
  });
  let kind, target, key, widget, token, turnstileReady;
  composer.addEventListener("close", () => {
    if (widget !== undefined) window.turnstile.remove(widget);
    widget = undefined;
  });
  const field = el("messageText"),
    submit = el("submitMessage"),
    realm = el("proposalRealm");
  realm.onchange = () =>
    (field.value =
      document.querySelectorAll("#details .detail p")[realm.selectedIndex].textContent);
  async function verify() {
    token = "";
    if (section.dataset.local === "yes") return;
    submit.disabled = true;
    if (!section.dataset.key) throw Error("Quản trị viên cần cấu hình Turnstile để nhận nội dung.");
    if (!turnstileReady)
      turnstileReady = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.onload = resolve;
        script.onerror = () =>
          reject(Error("Không tải được Turnstile. Kiểm tra kết nối rồi tải lại trang."));
        document.head.append(script);
      });
    await turnstileReady;
    if (!composer.open) return;
    if (widget !== undefined) window.turnstile.remove(widget);
    widget = window.turnstile.render(el("challenge"), {
      sitekey: section.dataset.key,
      action: "community",
      theme: "dark",
      size: "flexible",
      callback: (value) => {
        token = value;
        submit.disabled = false;
      },
      "expired-callback": () => {
        token = "";
        submit.disabled = true;
        window.turnstile.reset(widget);
      },
      "error-callback": () => {
        el("sendError").textContent = "Không xác minh được. Hãy đóng và thử lại.";
        submit.disabled = true;
      },
    });
  }
  function compose(type, id = null) {
    if (!signedIn()) return;
    kind = type;
    target = id;
    key = crypto.randomUUID();
    el("submitText").reset();
    el("sendError").textContent = "";
    el("composeTitle").textContent =
      kind === "report"
        ? "Báo cáo bình luận"
        : kind === "suggestion"
          ? "Đề xuất sửa"
          : id
            ? "Trả lời"
            : "Viết bình luận";
    el("spoilerField").hidden = kind !== "comment";
    el("realmField").hidden = kind !== "suggestion";
    el("textLabel").textContent =
      kind === "report"
        ? "Lý do báo cáo"
        : kind === "suggestion"
          ? "Mô tả mới, chờ quản trị viên duyệt"
          : "Nội dung";
    field.maxLength = kind === "report" ? 400 : kind === "suggestion" ? 1200 : 1500;
    if (kind === "suggestion") {
      realm.selectedIndex = Number(document.querySelector(".sky:not([hidden])").dataset.index);
      realm.onchange();
    }
    submit.disabled = false;
    composer.showModal();
    field.focus();
    verify().catch((e) => (el("sendError").textContent = e.message));
  }
  el("postComment").onclick = () => compose("comment");
  el("suggest").onclick = () => compose("suggestion");
  el("submitText").onsubmit = async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      const operation = key;
      const request = { key, slug, body: field.value, token };
      if (kind === "comment")
        Object.assign(request, { parent: target, spoiler: el("spoiler").checked });
      if (kind === "report") request.id = target;
      if (kind === "suggestion")
        Object.assign(request, {
          revision: Number(section.dataset.revision),
          position: realm.selectedIndex,
        });
      await community("submit/" + kind, request);
      if (operation !== key) return;
      composer.close();
      notify(
        kind === "comment"
          ? target
            ? "Đã gửi trả lời."
            : "Đã đăng bình luận."
          : kind === "report"
            ? "Đã gửi báo cáo."
            : "Đề xuất đang chờ duyệt.",
      );
      if (kind === "comment") await reload();
    } catch (err) {
      el("sendError").textContent = err.message;
      if (widget !== undefined) window.turnstile.reset(widget);
      else submit.disabled = false;
    }
  };
}
