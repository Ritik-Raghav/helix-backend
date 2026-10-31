import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { env } from "../config/env.js";
import { decryptBytes, encryptBytes } from "./encryption.js";

const root = resolve(env.STORAGE_DIR);

function pathFor(key) {
  const path = resolve(join(root, key));
  if (!path.startsWith(root + "/")) throw new Error("Invalid storage key");
  return path;
}

export async function putObject(key, bytes) {
  const path = pathFor(key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, encryptBytes(bytes), { flag: "wx" });
}

export async function getObject(key) {
  return decryptBytes(await readFile(pathFor(key)));
}

export async function deleteObject(key) {
  await rm(pathFor(key), { force: true });
}
