import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";

export function createDiskDriver(directory) {
  const root = resolve(directory);

  const pathFor = (key) => {
    const path = resolve(join(root, key));
    if (!path.startsWith(root + sep)) throw new Error("Invalid storage key");
    return path;
  };

  async function* walk(folder) {
    const entries = await readdir(folder, { withFileTypes: true }).catch((error) => {
      if (error.code === "ENOENT") return [];
      throw error;
    });
    for (const entry of entries) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) yield* walk(path);
      else if (entry.isFile()) yield relative(root, path).split(sep).join("/");
    }
  }

  return {
    name: "disk",
    describe: () => `disk (${root})`,
    async put(key, bytes) {
      const path = pathFor(key);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, bytes, { flag: "wx" });
    },
    get: (key) => readFile(pathFor(key)),
    async remove(key) {
      await rm(pathFor(key), { force: true });
    },
    keys: () => walk(root),
  };
}
