import { getPlatformProxy } from "wrangler";
import { seed } from "./seed.mjs";
import { story, chapters } from "../data/pham-nhan-tu-tien.mjs";
const {
  env: { DB },
  dispose,
} = await getPlatformProxy({ persist: { path: ".wrangler/state/v3" } });
try {
  console.log(story.title, await seed(DB, story, chapters));
} finally {
  await dispose();
}
