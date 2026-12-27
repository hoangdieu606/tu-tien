import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, existsSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { experimental_readRawConfig as readConfig } from "wrangler";
import { configureImages, prepare } from "../scripts/cloudflare-prepare.mjs";

// Mocked resource checks must not look like real Cloudflare confirmations in npm test.
beforeEach((t) => {
  t.mock.method(console, "log", () => {});
});
const id = "12345678-1234-4abc-9234-123456789012";
const bucket = "tu-tien-images";
function project(t) {
  const dir = mkdtempSync(join(tmpdir(), "tu tien config "));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "wrangler.jsonc");
  const production = join(dir, "wrangler.production.jsonc");
  const { rawConfig } = readConfig({ config: "wrangler.jsonc" });
  rawConfig.d1_databases = [
    {
      binding: "DB",
      database_name: "tu-tien",
      database_id: "local-only",
      migrations_dir: "migrations",
    },
  ];
  rawConfig.r2_buckets = [{ binding: "IMAGES", bucket_name: bucket }];
  rawConfig.r2_buckets.unshift({ binding: "tu_tien_images", bucket_name: bucket });
  rawConfig.d1_databases.unshift({ binding: "tu_tien", database_name: "tu-tien", database_id: id });
  const original = "// Wrangler\n" + JSON.stringify(rawConfig);
  writeFileSync(file, original);
  return { dir, file, production, original };
}
function cloud(args) {
  if (args.join(" ") === "r2 bucket info tu-tien-images --json") return { name: bucket };
  if (args.join(" ") === "d1 list --json") return [{ name: "tu-tien", uuid: id }];
  assert.deepEqual(args, [
    "deploy",
    "--config",
    "wrangler.production.jsonc",
    "--dry-run",
    "--outdir",
    "dist",
  ]);
}
test("Sửa binding Wrangler tạo thêm, tách UUID production và giữ bản sao", (t) => {
  const { dir, file, production, original } = project(t);
  prepare(dir, cloud);
  const live = readConfig({ config: production }).rawConfig;
  const dev = readConfig({ config: file }).rawConfig;
  assert.deepEqual(dev.r2_buckets, [{ binding: "IMAGES", bucket_name: bucket }]);
  assert.equal(dev.d1_databases.length, 1);
  assert.equal(dev.d1_databases[0].binding, "DB");
  assert.equal(dev.d1_databases[0].database_id, "local-only");
  assert.equal(live.d1_databases[0].database_id, id);
  assert.deepEqual(live.r2_buckets, dev.r2_buckets);
  assert.equal(live.workers_dev, false);
  const backups = join(dir, ".wrangler", "backups");
  assert.equal(readFileSync(join(backups, readdirSync(backups)[0]), "utf8"), original);
  prepare(dir, cloud);
  assert.equal(readdirSync(backups).length, 1);
});
test("Không tạo cấu hình production nếu thiếu D1 hoặc UUID khác", (t) => {
  const first = project(t);
  assert.throws(
    () => prepare(first.dir, (args) => (args[0] === "d1" ? [] : cloud(args))),
    /Chưa tìm thấy D1/,
  );
  assert.ok(!existsSync(first.production));
  const second = project(t);
  assert.throws(
    () =>
      prepare(second.dir, (args) =>
        args[0] === "d1" ? [{ name: "tu-tien", uuid: id.replace("1234", "5555") }] : cloud(args),
      ),
    /UUID D1/,
  );
  assert.ok(!existsSync(second.production));
});
test("Không ghi đè cấu hình production có sẵn hoặc can thiệp tài nguyên khác", (t) => {
  const { dir, file, production, original } = project(t);
  const unrelated = original.replace(bucket, "another-bucket");
  writeFileSync(file, unrelated);
  assert.throws(() => prepare(dir, cloud), /khác dự kiến/);
  assert.equal(readFileSync(file, "utf8"), unrelated);
  writeFileSync(file, original);
  writeFileSync(production, "{}");
  assert.throws(() => prepare(dir, cloud), /cấu hình riêng/);
  assert.equal(readFileSync(production, "utf8"), "{}");
});

test("Chỉ bật ảnh trực tiếp khi đúng bucket, tên miền và SSL sẵn sàng, có thể tắt offline", (t) => {
  const { dir, file, production } = project(t);
  prepare(dir, cloud);
  const dev = readFileSync(file, "utf8");
  const original = readFileSync(production, "utf8");
  const status =
    "domain: img.iqviet.net\r\nenabled: Yes\r\nownership_status: active\r\nssl_status: active\r\n";
  for (const bad of [
    "",
    status.replace("img.", "dev."),
    status.replace("Yes", "No"),
    status.replace("active", "pending"),
    status.replace("ssl_status: active", "ssl_status: initializing"),
  ]) {
    assert.throws(() => configureImages(dir, true, () => bad), /Active/);
    assert.equal(readFileSync(production, "utf8"), original);
  }
  for (let i = 0; i < 2; i++)
    configureImages(dir, true, (args, format) => {
      assert.equal(format, "text");
      assert.deepEqual(args, [
        "r2",
        "bucket",
        "domain",
        "get",
        bucket,
        "--domain",
        "img.iqviet.net",
        "--config",
        "wrangler.production.jsonc",
      ]);
      return status;
    });
  prepare(dir, cloud);
  assert.equal(
    JSON.parse(readFileSync(production, "utf8")).vars.IMAGE_ORIGIN,
    "https://img.iqviet.net",
  );
  assert.equal(readFileSync(file, "utf8"), dev);
  configureImages(dir, false, () => assert.fail());
  assert.equal(readFileSync(production, "utf8"), original);
});
