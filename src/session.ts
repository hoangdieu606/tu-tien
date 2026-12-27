import type { Context } from "hono";
import { getCookie } from "hono/cookie";
import type { Bindings } from "./db/catalog";

export type Account = {
  id: number;
  subject: string;
  email: string;
  approved: number;
  requested: number;
  trusted_email: number;
  liked?: string;
  needs_login: number;
  display_name: string | null;
  avatar: string | null;
};
export const cookie = "tt_account";
export const path = "/tu-tien";
export function local(c: Context) {
  return ["127.0.0.1", "localhost", "[::1]"].includes(new URL(c.req.url).hostname);
}
export async function digest(value: string) {
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(raw), (b) => b.toString(16).padStart(2, "0")).join("");
}
export async function account<E extends { Bindings: Bindings }>(c: Context<E>, stories?: string[]) {
  const token = getCookie(c, cookie);
  if (!token) return null;
  // Fetch the visible hearts and validate the session in one D1 round trip.
  const likes = stories
    ? `,(SELECT json_group_array(slug) FROM story_hearts
    WHERE account_id=e.id AND slug IN (SELECT value FROM json_each(?))) AS liked`
    : "";
  const user = await c.env.DB.prepare(
    `SELECT e.id,e.subject,e.email,e.display_name,e.avatar,e.approved,e.requested,e.trusted_email,e.login_day IS NOT date('now','+7 hours') AS needs_login${likes} FROM editors e
      JOIN editor_sessions s ON e.id=s.editor_id WHERE s.digest=? AND s.expires>unixepoch()`,
  )
    .bind(...(stories ? [JSON.stringify(stories)] : []), await digest(token))
    .first<Account>();
  if (!user || (user.subject.startsWith("local:") && !local(c))) return null;
  if (user.needs_login)
    await c.env.DB.batch([
      c.env.DB.prepare(
        "UPDATE editors SET login_day=date('now','+7 hours') WHERE id=? AND login_day IS NOT date('now','+7 hours')",
      ).bind(user.id),
    ]);
  return user;
}

export function administrator(user: Account, env: Bindings) {
  return (
    user.subject === "local:admin" ||
    (user.subject.startsWith("google:") &&
      !!user.trusted_email &&
      user.email === env.ADMIN_EMAIL?.trim().toLowerCase())
  );
}
