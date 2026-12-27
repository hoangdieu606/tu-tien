export const imageCache = "public, max-age=31536000, immutable";

export function imageBase(url: string, origin?: string) {
  return origin === "https://img.iqviet.net" && new URL(url).origin === "https://iqviet.net"
    ? origin + "/"
    : "/tu-tien/media/";
}

export function imageKind(bytes: Uint8Array) {
  const starts = (s: string, from = 0) =>
    Array.from(s).every((v, i) => bytes[i + from] === v.charCodeAt(0));
  const kind =
    starts("RIFF") && starts("WEBPVP8", 8)
      ? "webp"
      : starts("\x89PNG\r\n\x1a\n") && starts("IHDR", 12)
        ? "png"
        : starts("\xff\xd8\xff")
          ? "jpg"
          : null;
  return bytes.length >= 32 ? kind : null;
}
