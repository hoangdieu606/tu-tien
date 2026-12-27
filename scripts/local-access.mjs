import { createHash, randomBytes } from "node:crypto";
import { getPlatformProxy } from "wrangler";
const {
  env: { DB },
  dispose,
} = await getPlatformProxy({ persist: { path: ".wrangler/state/v3" } });
try {
  const expires = Math.floor(Date.now() / 1000) + 600;
  await DB.prepare("DELETE FROM local_tickets WHERE expires<=unixepoch()").run();
  for (const name of ["admin", "editor"]) {
    const ticket = randomBytes(24).toString("hex");
    const subject = "local:" + name;
    await DB.batch([
      DB.prepare("INSERT OR IGNORE INTO editors(subject,email,requested) VALUES (?,?,0)").bind(
        subject,
        name + "@local.invalid",
      ),
      DB.prepare(
        "INSERT INTO local_tickets(digest,editor_id,expires) SELECT ?,id,? FROM editors WHERE subject=?",
      ).bind(createHash("sha256").update(ticket).digest("hex"), expires, subject),
    ]);
    console.log(name + " (local, một lần, 10 phút): " + ticket);
  }
} finally {
  await dispose();
}
