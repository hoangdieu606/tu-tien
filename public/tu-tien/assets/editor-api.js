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

export async function uploadImage(file) {
  if (file.size > 2097152) throw Error("Ảnh quá 2 MB.");
  if (!["image/jpeg", "image/webp", "image/png"].includes(file.type))
    throw Error("Chỉ nhận ảnh JPEG, PNG hoặc WebP.");
  const decoded = await createImageBitmap(file).catch(() => {
    throw Error("Không thể đọc ảnh.");
  });
  decoded.close();
  return (await request("image", file)).key;
}
