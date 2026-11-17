import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

const keys = new Map();

function keyFor(purpose) {
  if (!keys.has(purpose)) {
    const secret = Buffer.from(env.DATA_ENCRYPTION_KEY, "base64");
    keys.set(purpose, Buffer.from(hkdfSync("sha256", secret, Buffer.alloc(0), `helixa-${purpose}`, 32)));
  }
  return keys.get(purpose);
}

export const keyedHash = (purpose, value) => createHmac("sha256", keyFor(purpose)).update(value).digest("hex");

const sign = (purpose, payload) => createHmac("sha256", keyFor(purpose)).update(payload).digest("base64url");

export function createSignedToken(purpose, data, minutes) {
  const payload = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + minutes * 60 * 1000 })).toString("base64url");
  return `${payload}.${sign(purpose, payload)}`;
}

export function readSignedToken(purpose, token) {
  const [payload, signature] = String(token ?? "").split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(purpose, payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Date.now() > data.exp ? null : data;
  } catch {
    return null;
  }
}
