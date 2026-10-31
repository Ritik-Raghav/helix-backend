import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { env } from "../config/env.js";

const FORMAT_VERSION = 1;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const key = Buffer.from(env.DATA_ENCRYPTION_KEY, "base64");

export function encryptBytes(plaintext) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([Buffer.from([FORMAT_VERSION]), iv, cipher.getAuthTag(), ciphertext]);
}

export function decryptBytes(payload) {
  const buffer = Buffer.from(payload);
  if (buffer[0] !== FORMAT_VERSION) throw new Error(`Unsupported encryption format ${buffer[0]}`);
  const iv = buffer.subarray(1, 1 + IV_BYTES);
  const tag = buffer.subarray(1 + IV_BYTES, 1 + IV_BYTES + TAG_BYTES);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(buffer.subarray(1 + IV_BYTES + TAG_BYTES)), decipher.final()]);
}

export function encryptJson(value) {
  return encryptBytes(Buffer.from(JSON.stringify(value), "utf8"));
}

export function decryptJson(payload) {
  return JSON.parse(decryptBytes(payload).toString("utf8"));
}
