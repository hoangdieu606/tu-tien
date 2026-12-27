import { getPlatformProxy } from "wrangler";
import { seed } from "./seed.mjs";
import { guide } from "../data/pham-nhan-tu-tien.mjs";
const {
  env: { DB },
  dispose,
} = await getPlatformProxy({ persist: { path: ".wrangler/state/v3" } });
try {
  await seed(DB, guide);
  console.log(guide.title, guide.realms.length, "mốc");
} finally {
  await dispose();
}
