import { request, optimizeImage } from "./editor-api.js";

export async function setupBanners(media) {
  const form = document.getElementById("bannerForm"),
    notice = document.getElementById("bannerNotice"),
    save = document.getElementById("saveBanners");
  let saved = await request("backgrounds"),
    busy = false;
  const devices = ["mobile", "desktop"];
  const drafts = {};
  const editors = {};
  function changed() {
    return devices.some((d) => JSON.stringify(drafts[d]) !== JSON.stringify(saved[d]));
  }
  function render() {
    for (const device of devices) {
      const draft = drafts[device],
        image = draft || drafts[device === "mobile" ? "desktop" : "mobile"];
      const { preview, controls, remove, label, file } = editors[device];
      preview.classList.toggle("customBanner", !!image);
      if (image) {
        preview.style.setProperty("--photo", "url(" + (image.url || media + image.key) + ")");
        preview.style.setProperty("--shade", image.dark / 100);
        preview.style.setProperty("--position", image.x + "% " + image.y + "%");
      } else preview.removeAttribute("style");
      label.textContent = draft ? "Đổi ảnh" : image ? "Chọn ảnh riêng" : "Chọn ảnh";
      controls.hidden = remove.hidden = !draft;
      file.disabled = busy;
      if (draft)
        for (const range of controls.querySelectorAll("input")) {
          range.value = draft[range.name];
          range.nextElementSibling.value = range.value + "%";
        }
    }
    save.disabled = busy || !changed();
  }
  function replace(device, next) {
    if (drafts[device]?.url) URL.revokeObjectURL(drafts[device].url);
    drafts[device] = next;
  }
  function lock(value) {
    busy = value;
    form.inert = value;
    render();
  }
  for (const device of devices) {
    const mobile = device === "mobile";
    const block = document.createElement("section");
    block.className = "bannerEditor " + device;
    block.innerHTML = `<h3>${mobile ? "Điện thoại" : "Máy tính"}</h3>
   <small>${mobile ? "Đến 760 px · Gợi ý 960 × 640" : "Trên 760 px · Gợi ý 1920 × 480"}</small>
   <div class="bannerPreview" aria-hidden="true"><strong>Thư viện truyện tu tiên</strong><span>Tra cứu cảnh giới và hành trình đột phá của nhân vật.</span><div>Nhập tên truyện…<b>Tìm kiếm</b></div></div>
   <div class="bannerActions"><label class="fileButton"><span></span><input type="file" accept="image/webp,image/png,image/jpeg" aria-label="Ảnh nền ${mobile ? "điện thoại" : "máy tính"}"></label>
   <button type="button" class="remove">Gỡ ảnh</button></div><div class="adjustments"></div>`;
    document.getElementById("bannerEditors").append(block);
    const preview = block.querySelector(".bannerPreview"),
      controls = block.querySelector(".adjustments"),
      remove = block.querySelector("button"),
      label = block.querySelector("label span"),
      file = block.querySelector("input");
    editors[device] = { preview, controls, remove, label, file };
    drafts[device] = structuredClone(saved[device]);
    for (const [key, title] of [
      ["dark", "Độ tối"],
      ["x", "Vị trí ngang"],
      ["y", "Vị trí dọc"],
    ]) {
      const line = document.createElement("label");
      line.innerHTML = `${title}<input type="range" name="${key}" min="0" max="100"><output></output>`;
      controls.append(line);
      line.oninput = (e) => {
        drafts[device][key] = e.target.valueAsNumber;
        notice.textContent = "";
        render();
      };
    }
    remove.onclick = () => {
      replace(device, null);
      notice.textContent = "";
      render();
    };
    file.onchange = async () => {
      const source = file.files[0];
      if (!source) return;
      lock(true);
      notice.textContent = "Đang xử lý ảnh…";
      try {
        const optimized = await optimizeImage(source, device);
        replace(device, {
          file: optimized,
          url: URL.createObjectURL(optimized),
          dark: 45,
          x: 50,
          y: 50,
        });
        notice.textContent = "Bản xem trước. Bấm Lưu giao diện để xuất bản.";
      } catch (e) {
        notice.textContent = e.message;
      } finally {
        file.value = "";
        lock(false);
      }
    };
  }
  document.getElementById("resetBanners").onclick = () => {
    for (const device of devices) replace(device, null);
    notice.textContent = "Bấm Lưu giao diện để dùng nền mặc định.";
    render();
  };
  window.addEventListener("beforeunload", (e) => {
    if (changed()) e.preventDefault();
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy || !changed()) return;
    lock(true);
    notice.textContent = "Đang lưu…";
    try {
      for (const device of devices) {
        const image = drafts[device];
        if (image?.file) {
          const { key } = await request("image", image.file);
          replace(device, { key, dark: image.dark, x: image.x, y: image.y });
        }
      }
      const { revision } = await request("backgrounds", { ...drafts, revision: saved.revision });
      saved = { ...structuredClone(drafts), revision };
      notice.textContent = "Đã cập nhật ảnh nền trang chủ.";
    } catch (err) {
      notice.textContent = err.message;
    } finally {
      lock(false);
    }
  };
  render();
}
