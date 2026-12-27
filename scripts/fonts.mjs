import { copyFileSync, mkdirSync } from "node:fs";
const dir = "public/tu-tien/assets/fonts";
mkdirSync(dir, { recursive: true });
for (const [family, weights] of [
  ["be-vietnam-pro", [400, 600]],
  ["noto-serif", [700]],
  ["playfair-display", [700]],
]) {
  const pkg = "node_modules/@fontsource/" + family;
  copyFileSync(pkg + "/LICENSE", dir + "/" + family + ".txt");
  for (const weight of weights)
    for (const subset of ["vietnamese", "latin", "latin-ext"]) {
      const file = [family, subset, weight, "normal"].join("-") + ".woff2";
      copyFileSync(pkg + "/files/" + file, dir + "/" + file);
    }
}
import { readFileSync, writeFileSync } from "node:fs";
const css = ["be-vietnam-pro/400", "be-vietnam-pro/600", "noto-serif/700", "playfair-display/700"]
  .map((file) =>
    readFileSync("node_modules/@fontsource/" + file + ".css", "utf8")
      .match(/@font-face\s*\{[^}]+\}/g)
      .filter((rule) => /-(latin|latin-ext|vietnamese)-/.test(rule))
      .join("\n")
      .replaceAll("./files/", "./"),
  )
  .join("\n");
writeFileSync(dir + "/fonts.css", css);
