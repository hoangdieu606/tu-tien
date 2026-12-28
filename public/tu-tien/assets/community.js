import { portrait } from "./avatar.js";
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
el("pointsBack").onclick = () => {
  card.close();
  el("account").click();
};
document.addEventListener("account-open", async () => {
  const realm = el("accountRealm"),
    points = el("accountPoints");
  realm.textContent = points.textContent = "";
  try {
    const info = await community("profile", { slug, preview: true });
    if (!el("accountDialog").open) return;
    realm.textContent = info.name;
    points.textContent = info.total + " điểm";
  } catch (e) {
    el("accountError").textContent = e.message;
  }
});
function historyItems(box, data) {
  for (const event of data.events) {
    const line = node(box, "div", "", "point-event");
    node(
      line,
      "span",
      { login: "☼", comment: "✎", like: "♡", approval: "✓", reverse: "↶" }[event.kind],
      "event-icon " + event.kind,
    );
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
  const menu = el("accountDialog"),
    trigger = el("myPoints");
  if (trigger.disabled) return;
  trigger.disabled = true;
  trigger.setAttribute("aria-busy", "true");
  const pending = new AbortController();
  const cancel = () => pending.abort();
  menu.addEventListener("close", cancel, { once: true });
  const box = el("pointsBody");
  try {
    const summary = await community("profile", { slug }, pending.signal);
    if (!menu.open || pending.signal.aborted) return;
    box.replaceChildren();
    if (summary.breakthrough) node(box, "div", "✦ Đột phá · " + summary.name, "breakthrough");
    const panel = node(box, "div", "", "point-panel");
    const who = node(panel, "div", "", "reader-id");
    who.append(portrait({ ...summary, name: summary.author }));
    const identity = node(who, "strong", summary.author);
    node(identity, "small", summary.floor <= 20 ? "Đạo hữu mới nhập môn" : "Đạo hữu");
    node(panel, "h3", summary.name);
    const meter = node(panel, "div", "", "meter");
    node(
      meter,
      "strong",
      summary.total + (summary.next ? " / " + summary.next : "") + " điểm Tu vi",
    );
    const progress = node(panel, "progress", "");
    progress.setAttribute("aria-label", "Tiến độ cảnh giới");
    progress.max = summary.next === null ? 1 : summary.next - summary.floor;
    progress.value = summary.next === null ? 1 : summary.total - summary.floor;
    node(meter, "b", Math.floor(progress.position * 100) + "%");
    const note = node(panel, "p", summary.next ? "Còn " : "Đã đạt cảnh giới cao nhất");
    if (summary.next) {
      node(note, "strong", summary.next - summary.total + " điểm");
      note.append(" để đột phá lên ");
      node(note, "b", summary.nextName);
    }
    const rules = node(box, "details", "");
    node(rules, "summary", "Cách nhận điểm");
    for (const [label, value] of [
      ["Đăng nhập hằng ngày", 10],
      ["Bình luận (tối đa 5 lần/ngày)", 5],
      ["Được thích (tối đa 20 điểm/ngày)", 2],
      ["Đề xuất sửa được duyệt", 50],
    ]) {
      const row = node(rules, "div", "• " + label, "meter");
      node(row, "b", "+" + value);
    }
    node(
      rules,
      "p",
      "Xóa bình luận hoặc bỏ thích sẽ thu hồi điểm tương ứng. Ngày mới bắt đầu lúc 0 giờ Việt Nam.",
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
          const row = node(leaders, "div", "", "leader" + (reader.mine ? " mine" : ""));
          node(row, "b", i + 1);
          node(row, "span", reader.name + (reader.mine ? " (Bạn)" : ""));
          node(row, "strong", reader.total + " điểm");
        });
      } catch (e) {
        leaders.textContent = e.message;
      }
    };
    node(box, "h3", "Lịch sử điểm");
    historyItems(box, summary);
    menu.close();
    card.showModal();
    card.scrollTop = 0;
  } catch (e) {
    if (!pending.signal.aborted) el("accountError").textContent = e.message;
  } finally {
    menu.removeEventListener("close", cancel);
    trigger.disabled = false;
    trigger.removeAttribute("aria-busy");
  }
}
el("myPoints").onclick = showProfile;
document.addEventListener("account-change", () => {
  card.close();
  el("pointsBody").replaceChildren();
});
// Only text submissions need Turnstile. Each form owns its one-use token.
let turnstileReady;
function challenge(host, submit, error) {
  let instance,
    token = "",
    generation = 0,
    started = false;
  function clear() {
    generation++;
    if (instance !== undefined) window.turnstile.remove(instance);
    instance = undefined;
    started = false;
    token = "";
    submit.disabled = false;
  }
  async function start() {
    if (started || el("accountDialog").dataset.local === "yes") return;
    const run = ++generation;
    started = true;
    submit.disabled = true;
    const sitekey = el("compose").dataset.key;
    try {
      if (!sitekey) throw Error("Quản trị viên cần cấu hình Turnstile để nhận nội dung.");
      if (!turnstileReady)
        turnstileReady = new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
          script.onload = resolve;
          script.onerror = () =>
            reject(Error("Không tải được Turnstile. Hãy kiểm tra kết nối rồi tải lại trang."));
          document.head.append(script);
        });
      await turnstileReady;
      if (run !== generation) return;
      instance = window.turnstile.render(host, {
        sitekey,
        action: "community",
        theme: "dark",
        size: "flexible",
        callback: (value) => {
          if (run === generation) {
            token = value;
            submit.disabled = false;
            error.textContent = "";
          }
        },
        "expired-callback": () => {
          if (run === generation) {
            token = "";
            submit.disabled = true;
            window.turnstile.reset(instance);
          }
        },
        "error-callback": () => {
          if (run === generation) {
            error.textContent = "Không thể xác minh. Vui lòng thử lại.";
            submit.disabled = true;
          }
        },
      });
    } catch (e) {
      if (run === generation) error.textContent = e.message;
    }
  }
  return {
    get token() {
      return token;
    },
    start,
    clear,
  };
}

const composer = el("compose"),
  story = el("proposalStory"),
  field = el("messageText"),
  submit = el("submitMessage"),
  problem = el("sendError");
const gate = challenge(el("challenge"), submit, problem);
let draft;
composer.addEventListener("close", () => {
  draft = null;
  gate.clear();
});
document.addEventListener("account-change", () => composer.close());
async function compose(kind, id) {
  if (!signedIn()) return;
  el("accountDialog").close();
  const suggestion = kind === "suggestion";
  const current = (draft = { kind, id, key: crypto.randomUUID() });
  el("submitText").reset();
  problem.textContent = "";
  el("composeTitle").textContent = suggestion ? "Đề xuất sửa" : "Báo cáo bình luận";
  el("storyField").hidden = !suggestion;
  story.disabled = !suggestion;
  field.maxLength = suggestion ? 1200 : 400;
  el("textLabel").textContent = suggestion ? "Mô tả" : "Lý do báo cáo";
  field.placeholder = suggestion
    ? "Nêu nội dung cần sửa và thông tin đúng theo bạn…"
    : "Vì sao bạn muốn báo cáo bình luận này?";
  submit.textContent = suggestion ? "Gửi đề xuất" : "Gửi báo cáo";
  submit.disabled = true;
  story.replaceChildren(new Option("Đang tải…", ""));
  composer.showModal();
  if (suggestion) {
    try {
      const options = [new Option("Chọn truyện…", "")];
      let after = "";
      do {
        const res = await fetch("/tu-tien/api/stories?after=" + encodeURIComponent(after));
        if (!res.ok) throw Error("Không tải được danh sách truyện.");
        const data = await res.json();
        if (current !== draft) return;
        for (const book of data.items) options.push(new Option(book.title, book.slug));
        after = data.next;
      } while (after);
      story.replaceChildren(...options);
      story.value = slug;
      if (options.length === 1) throw Error("Thư viện chưa có truyện.");
    } catch (e) {
      if (current === draft) problem.textContent = e.message;
      return;
    }
  }
  if (current !== draft) return;
  submit.disabled = false;
  gate.start();
  (suggestion && !slug ? story : field).focus();
}
el("suggest").onclick = () => compose("suggestion");
el("submitText").onsubmit = async (e) => {
  e.preventDefault();
  if (submit.disabled || !draft) return;
  const current = draft;
  submit.disabled = true;
  try {
    const suggestion = current.kind === "suggestion";
    const request = {
      body: field.value,
      key: current.key,
      token: gate.token,
      slug: suggestion ? story.value : slug,
    };
    if (suggestion) request.scope = "story";
    else request.id = current.id;
    await community("submit/" + current.kind, request);
    if (draft !== current) return;
    composer.close();
    notify(suggestion ? "Đề xuất đang chờ duyệt." : "Đã gửi báo cáo.");
  } catch (err) {
    if (draft !== current) return;
    problem.textContent = err.message;
    gate.clear();
    gate.start();
  }
};

if (section) {
  const feed = el("commentFeed"),
    panel = el("discussion"),
    form = el("commentForm"),
    input = el("commentText"),
    send = el("postComment"),
    error = el("commentError");
  const check = challenge(el("commentChallenge"), send, error);
  let parent = null,
    commentKey = crypto.randomUUID();
  function reply(item) {
    parent = item?.id || null;
    el("replyBar").hidden = !parent;
    el("replyLabel").textContent = parent ? "Trả lời " + item.name : "";
    if (item) form.scrollIntoView({ block: "center" });
    input.focus();
  }
  el("cancelReply").onclick = () => reply(null);
  let feedVersion = 0;
  function renderComment(box, item, parent) {
    const row = node(box, "article", "", "comment");
    const head = node(row, "div", "", "byline");
    if (item.removed) node(head, "small", "Bình luận đã được xóa");
    else {
      head.append(portrait(item));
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
      if (!parent) button(tools, "Trả lời", () => reply(item));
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
  async function list(target, parent = 0, before, version = feedVersion) {
    const query = new URLSearchParams();
    if (parent) query.set("parent", parent);
    if (before) query.set("before", before);
    const result = await community("comments/" + slug + "?" + query);
    if (version !== feedVersion) return;
    const count = el("commentCount");
    count.hidden = result.count <= 1;
    count.textContent = result.count > 1 ? result.count : "";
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
  const tabs = [el("toggleDetails"), el("toggleComments")];
  function selectTab(index) {
    for (const [i, tab] of tabs.entries()) {
      tab.tabIndex = i === index ? 0 : -1;
      tab.setAttribute("aria-selected", String(i === index));
      el(tab.getAttribute("aria-controls")).hidden = i !== index;
    }
    if (index === 1) reload();
    else check.clear();
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => {
      if (tab.tabIndex !== 0) selectTab(i);
    };
    tab.onkeydown = (e) => {
      const next = { ArrowRight: 1 - i, ArrowLeft: 1 - i, Home: 0, End: 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      selectTab(next);
      tabs[next].focus();
    };
  });
  function updateReader(isSigned) {
    send.textContent = isSigned ? "Gửi bình luận" : "Đăng nhập để gửi";
    el("commentAuthor").textContent = isSigned ? "Tên và ảnh Google sẽ hiển thị công khai." : "";
  }
  updateReader(el("account").classList.contains("has-profile"));
  document.addEventListener("reader-state", (e) => updateReader(e.detail.signedIn));
  document.addEventListener("account-change", () => {
    check.clear();
    error.textContent = "";
    if (!panel.hidden) reload();
    else feed.replaceChildren();
    if (!el("account").classList.contains("has-profile")) {
      form.reset();
      parent = null;
      el("replyBar").hidden = true;
    } else if (input.value) check.start();
  });
  input.onfocus = () => {
    if (el("account").classList.contains("has-profile")) check.start();
  };
  send.onclick = (e) => {
    if (!signedIn()) e.preventDefault();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (send.disabled || !signedIn()) return;
    await check.start();
    if (send.disabled) return;
    if (!input.value.trim()) {
      error.textContent = "Hãy nhập nội dung bình luận.";
      return;
    }
    send.disabled = true;
    input.readOnly = true;
    error.textContent = "";
    try {
      const replyTo = parent;
      await community("submit/comment", {
        slug,
        body: input.value,
        parent: replyTo,
        key: commentKey,
        token: check.token,
      });
      commentKey = crypto.randomUUID();
      input.value = "";
      parent = null;
      el("replyBar").hidden = true;
      notify(replyTo ? "Đã gửi trả lời." : "Đã đăng bình luận.");
      await reload();
    } catch (e) {
      error.textContent = e.message;
    } finally {
      input.readOnly = false;
      check.clear();
    }
  };
}
