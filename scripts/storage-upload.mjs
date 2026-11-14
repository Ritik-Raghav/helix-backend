import { env } from "../config/env.js";
import { createDiskDriver } from "../lib/storageDrivers/disk.js";
import { createDriver, isPublicKey } from "../lib/storage.js";

const PUBLIC_TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
const publicOptions = (key) => ({
  contentType: PUBLIC_TYPES[key.split(".").pop()] ?? "application/octet-stream",
  cacheControl: "public, max-age=31536000, immutable",
});

if (!env.S3_BUCKET) {
  console.error("Set S3_BUCKET (and AWS_REGION) in .env first.");
  process.exit(1);
}

const source = createDiskDriver(env.STORAGE_DIR);
const target = createDriver("s3");
const counts = { uploaded: 0, skipped: 0, failed: 0 };

console.log(`Copying ${source.describe()} → ${target.describe()}`);
for await (const key of source.keys()) {
  try {
    if (await target.exists(key)) {
      counts.skipped += 1;
      continue;
    }
    await target.put(key, await source.get(key), isPublicKey(key) ? publicOptions(key) : undefined);
    counts.uploaded += 1;
    console.log(`  ${key}`);
  } catch (error) {
    counts.failed += 1;
    console.error(`  failed ${key}: ${error.name}: ${error.message}`);
  }
}
console.log(`Done: ${counts.uploaded} uploaded, ${counts.skipped} already there, ${counts.failed} failed.`);
if (counts.failed) process.exitCode = 1;
