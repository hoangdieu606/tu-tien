// Use the signed Google picture directly. Never send a referring story URL.
export function portrait({ avatar, name, initial }) {
  const badge = document.createElement("span");
  badge.className = "reader-avatar";
  badge.setAttribute("aria-hidden", "true");
  badge.textContent = initial || initialOf(name);
  if (typeof avatar === "string" && /^https:\/\/lh\d+\.googleusercontent\.com\//.test(avatar)) {
    const img = new Image();
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.decoding = "async";
    img.onerror = () => img.remove();
    img.src = avatar;
    badge.append(img);
  }
  return badge;
}
export function initialOf(name) {
  if (name?.startsWith("Đạo hữu #")) return "Đ";
  return Array.from(name?.trim().split(/\s+/).at(-1) || "Đ")[0].toLocaleUpperCase("vi");
}
