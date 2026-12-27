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
