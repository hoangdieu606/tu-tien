import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { experimental_readRawConfig as readConfig } from "wrangler";

const local = "wrangler.jsonc";
const production = "wrangler.production.jsonc";
const bucket = "tu-tien-images";
const database = "tu-tien";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function bindings(config) {
  const images = config.r2_buckets || [];
  const databases = config.d1_databases || [];
  // Never repoint another application's resources or a custom binding.
  if (
    config.name !== "iqviet-tu-tien" ||
    config.workers_dev !== false ||
    config.routes?.length !== 1 ||
    config.routes[0].pattern !== "iqviet.net/tu-tien*" ||
    config.routes[0].zone_name !== "iqviet.net" ||
    images.some(
      (b) => b.bucket_name !== bucket || !["IMAGES", "tu_tien_images"].includes(b.binding),
    ) ||
    databases.some((b) => b.database_name !== database || !["DB", "tu_tien"].includes(b.binding))
  ) {
    throw Error("Cấu hình Worker, route hoặc tài nguyên khác dự kiến. Đã dừng để giữ nguyên tệp.");
  }
  const img = images.find((b) => b.binding === "IMAGES") || images[0];
  const db = databases.find((b) => b.binding === "DB") || databases[0];
  const result = structuredClone(config);
  result.r2_buckets = [{ ...img, binding: "IMAGES", bucket_name: bucket }];
  result.d1_databases = [
    {
      ...db,
      binding: "DB",
      database_name: database,
      database_id: db?.database_id || "local-only",
      migrations_dir: "migrations",
    },
  ];
  delete result.r2_buckets[0].remote;
  delete result.d1_databases[0].remote;
  return result;
}

export function runWrangler(args, json = false) {
  const bin = join(
    dirname(fileURLToPath(import.meta.resolve("wrangler/package.json"))),
    "bin",
    "wrangler.js",
  );
  const output = execFileSync(process.execPath, [bin, ...args], {
    stdio: ["inherit", json ? "pipe" : "inherit", "inherit"],
    encoding: "utf8",
    env: { ...process.env, WRANGLER_HIDE_BANNER: "true" },
  });
  if (json) return JSON.parse(output);
}
function save(file, data) {
  writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
}

export function prepare(dir, run = runWrangler) {
  const file = join(dir, local);
  const target = join(dir, production);
  const { rawConfig } = readConfig({ config: file });
  const clean = bindings(rawConfig);
  if (!isDeepStrictEqual(clean, rawConfig)) {
    const backup = join(dir, ".wrangler", "backups", "wrangler-" + Date.now() + ".jsonc");
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(file, backup);
    console.log("Đã sao lưu cấu hình cũ tại", backup);
    save(file, clean);
  }
  console.log("Đã kiểm tra binding IMAGES và DB. Dev dùng tài nguyên local.");

  const r2 = run(["r2", "bucket", "info", bucket, "--json"], true);
  if (r2.name !== bucket) throw Error("Không xác nhận được bucket " + bucket + ".");
  console.log("Đã xác nhận bucket", bucket);
  const dbs = run(["d1", "list", "--json"], true).filter((d) => d.name === database);
  if (!dbs.length)
    throw Error(
      "Chưa tìm thấy D1 tu-tien. Kiểm tra tài khoản. Nếu chưa tạo, chạy npx wrangler d1 create tu-tien --no-update-config rồi chạy lại lệnh chuẩn bị.",
    );
  const id = dbs[0].uuid;
  if (dbs.length !== 1 || !uuid.test(id)) throw Error("Không xác định được UUID của D1 tu-tien.");
  if (
    rawConfig.d1_databases?.some(
      (d) => d.database_id && d.database_id !== "local-only" && d.database_id !== id,
    )
  ) {
    throw Error(
      "UUID D1 đã cấu hình khác UUID trên Cloudflare. Kiểm tra tài khoản bằng npx wrangler whoami.",
    );
  }
  const config = structuredClone(clean);
  config.d1_databases[0].database_id = id;
  if (existsSync(target)) {
    const old = readConfig({ config: target }).rawConfig;
    if (!isDeepStrictEqual(old, config))
      throw Error(
        "wrangler.production.jsonc có cấu hình riêng. Hãy kiểm tra hoặc đổi tên tệp này rồi chạy lại. Tệp hiện tại được giữ nguyên.",
      );
  } else save(target, config);
  console.log("Đã xác nhận D1 tu-tien và cấu hình", production);
  run(["deploy", "--config", production, "--dry-run", "--outdir", "dist"]);
  console.log("Build thử thành công. Chưa chạy migration từ xa hoặc triển khai website.");
  console.log("Bước tiếp theo và cấu hình Google có trong docs/cloudflare.md.");
}

if (import.meta.main) {
  try {
    prepare(process.cwd());
  } catch (e) {
    console.error(
      e.status
        ? "Wrangler chưa hoàn tất. Kiểm tra lỗi ở trên và đăng nhập bằng npx wrangler login nếu cần."
        : e.message,
    );
    process.exitCode = 1;
  }
}
