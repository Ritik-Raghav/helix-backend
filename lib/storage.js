import { env } from "../config/env.js";
import { decryptBytes, encryptBytes } from "./encryption.js";
import { createDiskDriver } from "./storageDrivers/disk.js";
import { createS3Driver } from "./storageDrivers/s3.js";

export function createDriver(name = env.STORAGE_DRIVER) {
  if (name === "s3") {
    return createS3Driver({
      bucket: env.S3_BUCKET,
      prefix: env.S3_PREFIX,
      region: env.AWS_REGION,
      endpoint: env.S3_ENDPOINT,
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    });
  }
  return createDiskDriver(env.STORAGE_DIR);
}

const driver = createDriver();

export const PUBLIC_PREFIX = "public/";
export const isPublicKey = (key) => key.startsWith(PUBLIC_PREFIX);

const cdnBaseUrl = env.STORAGE_DRIVER === "s3" ? env.CDN_BASE_URL?.replace(/\/+$/, "") : undefined;

export const storageDescription = () =>
  `${driver.describe()}${cdnBaseUrl ? `, public files via ${cdnBaseUrl}` : ""}`;

export async function putObject(key, bytes) {
  if (isPublicKey(key)) throw new Error("Encrypted files cannot be stored under public/");
  await driver.put(key, encryptBytes(bytes));
}

export async function putPublicObject(key, bytes, contentType) {
  if (!isPublicKey(key)) throw new Error("Public files must be stored under public/");
  await driver.put(key, bytes, { contentType, cacheControl: "public, max-age=31536000, immutable" });
}

export const getPublicObject = (key) => driver.get(key);

export const deletePublicObject = (key) => driver.remove(key);

export const publicUrl = (key) => (cdnBaseUrl && isPublicKey(key) ? `${cdnBaseUrl}/${env.S3_PREFIX}${key}` : null);

export async function getObject(key) {
  return decryptBytes(await driver.get(key));
}

export async function deleteObject(key) {
  await driver.remove(key);
}
