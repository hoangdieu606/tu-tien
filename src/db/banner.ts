import { mediaKey } from "./catalog";
export type Banner = { key: string; dark: number; x: number; y: number };
export type Backgrounds = { mobile: Banner | null; desktop: Banner | null; revision: number };
export async function backgrounds(db: D1Database): Promise<Backgrounds> {
  const row = await db
    .prepare("SELECT mobile,desktop,revision FROM library_banner WHERE id=1")
    .first<{ mobile: string | null; desktop: string | null; revision: number }>();
  if (!row) throw Error("Thiếu cấu hình trang chủ");
  return {
    revision: row.revision,
    mobile: row.mobile && JSON.parse(row.mobile),
    desktop: row.desktop && JSON.parse(row.desktop),
  };
}
export function validBanner(value: unknown): value is Banner | null {
  if (value === null) return true;
  if (!value || typeof value !== "object") return false;
  const b = value as Banner;
  return (
    typeof b.key === "string" &&
    mediaKey.test(b.key) &&
    [b.dark, b.x, b.y].every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
  );
}
