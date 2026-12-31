import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const root = "dist";
async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const found = await Promise.all(entries.map(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : Promise.resolve([path]);
  }));
  return found.flat();
}

const paths = (await files(root)).filter(path => !path.endsWith(`${sep}sw.js`));
const assets = paths
  .filter(path => !path.endsWith(`${sep}index.html`))
  .map(path => `/${relative(root, path).split(sep).join("/")}`)
  .sort();
const precache = ["/", ...assets];
const source = await readFile(join("public", "sw.js"), "utf8");
if (!source.includes("__PRECACHE__") || !source.includes("__CACHE_VERSION__")) throw new Error("Service worker placeholders are missing");
const version = createHash("sha256").update(await readFile(join(root, "index.html"))).update(assets.join("\n")).update(source).digest("hex").slice(0, 12);
await writeFile(join(root, "sw.js"), source.replace("__PRECACHE__", JSON.stringify(precache)).replace("__CACHE_VERSION__", `fts-personal-shell-${version}`));
console.log(`Prepared offline shell with ${precache.length} files`);
