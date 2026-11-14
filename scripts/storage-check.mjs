import { randomUUID } from "node:crypto";
import { deleteObject, getObject, putObject, storageDescription } from "../lib/storage.js";

const key = `_checks/${new Date().toISOString().slice(0, 10)}-${randomUUID()}.txt`;
const sample = Buffer.from(`HELIXA storage check ${new Date().toISOString()}`);

console.log(`Checking ${storageDescription()}`);
try {
  await putObject(key, sample);
  console.log("  write   ok");
  const read = await getObject(key);
  if (!read.equals(sample)) throw new Error("the file read back does not match what was written");
  console.log("  read    ok (encrypted round trip)");
  await deleteObject(key);
  console.log("  delete  ok");
  console.log("Storage is ready.");
} catch (error) {
  console.error(`  failed: ${error.name}: ${error.message}`);
  console.error("Check the bucket name, region and the IAM permissions s3:PutObject, s3:GetObject and s3:DeleteObject.");
  process.exitCode = 1;
}
