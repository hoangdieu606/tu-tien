const root = "/tu-tien/";
export async function request(route, body) {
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

// Render one static, orientation-correct frame. Only the optimized file crosses the network.
export async function optimizeImage(file, kind) {
  if (file.size > 12 * 1024 * 1024) throw Error("Ảnh gốc vượt quá 12 MB.");
  if (!["image/jpeg", "image/webp", "image/png"].includes(file.type))
    throw Error("Chỉ nhận ảnh JPEG, PNG hoặc WebP.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error("Không thể đọc ảnh.");
  });
  const canvas = document.createElement("canvas");
  try {
    const { width, height } = bitmap;
    if (width * height > 32000000) throw Error("Ảnh quá lớn. Hãy chọn ảnh dưới 32 megapixel.");
    const edge = { mobile: 960, desktop: 1920, cover: 960, avatar: 320, realm: 256 }[kind];
    const scale = Math.min(1, edge / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Không thể xử lý ảnh trên thiết bị này.");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
    let blob = await encode("image/webp");
    // Browsers without WebP encoding return PNG. Preserve alpha for transparent images.
    if (blob?.type !== "image/webp" && file.type === "image/jpeg")
      blob = await encode("image/jpeg");
    if (!blob?.size || blob.size > 2097152)
      throw Error("Không thể nén ảnh xuống dưới 2 MB. Hãy thử ảnh nhỏ hơn.");
    return new File([blob], "image." + blob.type.split("/")[1], { type: blob.type });
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}

export async function uploadImage(file, kind) {
  return (await request("image", await optimizeImage(file, kind))).key;
}
