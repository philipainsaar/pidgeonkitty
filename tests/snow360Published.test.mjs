// What is put on the website: nothing the game needs is left out, and the lookbook pictures are small and up to date.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import sharp from "sharp"; // comes with Next.js
import { WARDROBE_CATEGORIES, WARDROBE_CHARACTERS } from "../components/snow360WardrobeCatalog.js";
import { friendFile, pieceFile } from "../components/snow360FriendFiles.js";
import { lookbookPictures } from "../tools/wardrobe/shrink_previews.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = /\.(glb|gltf|png|webp|jpe?g|svg|hdr|mp3|webm|json|js|css|html)$/;

/** The text of every module the pages of the site reach. */
function siteCode() {
  const seen = new Map();
  const visit = (file) => {
    if (seen.has(file)) return;
    const text = fs.readFileSync(file, "utf8");
    seen.set(file, text);
    for (const [, name] of text.matchAll(/(?:from|import|import\(|new URL\()\s*["']([^"']+)["']/g)) {
      if (!name.startsWith(".")) continue;
      const base = path.resolve(path.dirname(file), name);
      const found = ["", ".js", ".jsx", ".mjs"].map((end) => base + end).find((at) => fs.existsSync(at) && fs.statSync(at).isFile());
      if (found && /\.(jsx?|mjs|css)$/.test(found)) visit(found);
    }
  };
  for (const name of fs.readdirSync(path.join(REPO, "app"), { recursive: true })) {
    if (/(^|[\\/])(page|layout)\.jsx$/.test(name)) visit(path.join(REPO, "app", name));
  }
  return [...seen.values()];
}

/** Every address in a catalog item, whatever it is called. */
function* addresses(value) {
  if (typeof value === "string") { if (value.startsWith("/") && FILE.test(value)) yield value; }
  else if (value && typeof value === "object") for (const child of Object.values(value)) yield* addresses(child);
}

/** The pictures a .glb loads from files of their own. */
function picturesOf(url) {
  const data = fs.readFileSync(path.join(REPO, "public", url));
  const { images = [] } = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
  return images.filter(({ uri }) => uri && !uri.startsWith("data:")).map(({ uri }) => path.posix.join(path.posix.dirname(url), uri));
}

test("files left out of the website exist and are not used by the game", () => {
  const left = fs.readFileSync(path.join(REPO, ".vercelignore"), "utf8").split(/\r?\n/).filter((line) => line && !line.startsWith("#"));
  assert.ok(left.length > 0);
  for (const line of left) {
    assert.match(line, /^public\/[^*]+\.\w+$/, `${line}: one file per line, so nothing else goes missing`);
    assert.ok(fs.existsSync(path.join(REPO, line)), `${line} does not exist`);
  }

  const code = siteCode();
  assert.ok(code.length > 60, "the pages were read");
  const used = new Set(addresses(WARDROBE_CATEGORIES));
  for (const { id } of WARDROBE_CHARACTERS) {
    used.add(friendFile(id));
    for (const item of WARDROBE_CATEGORIES.flatMap(({ items }) => items)) if (item.wear?.nodes) used.add(pieceFile(item.id, id));
  }
  for (const text of code) for (const [, url] of text.matchAll(/["'`(](\/[\w\-./]+)["'`)?]/g)) if (FILE.test(url)) used.add(url);
  for (const url of [...used]) if (url.endsWith(".glb") && fs.existsSync(path.join(REPO, "public", url))) for (const picture of picturesOf(url)) used.add(picture);
  assert.ok(used.size > 600, "the lists were read");

  const text = code.join("\n");
  for (const line of left) {
    const url = line.slice("public".length);
    assert.ok(!used.has(url), `the game loads ${url}, so it must not be in .vercelignore`);
    // Names put together in the code: `${BASE}-shards.glb`
    const end = path.posix.basename(url).match(/-[a-z0-9]+\.\w+$/i)?.[0];
    if (end && text.includes(`}${end}`)) assert.fail(`the code puts a name ending in ${end} together; is ${url} used?`);
    // Music is asked for by its name alone: { id: "bubble-surf" }
    const name = path.posix.basename(url).replace(/\.\w+$/, "");
    if (url.startsWith("/audio/")) assert.ok(!new RegExp(`["'\`]${name}["'\`]`).test(text), `the code names ${name}; is ${url} used?`);
  }
});

test("the lookbook loads small pictures made from the originals in art/wardrobe_previews", async () => {
  const pictures = await lookbookPictures();
  assert.ok(pictures.length > 180);
  await Promise.all(pictures.map(async ({ original, copy }) => {
    const name = path.basename(copy);
    assert.ok(fs.existsSync(original), `${name}: no original in art/wardrobe_previews`);
    assert.ok(fs.existsSync(copy), `${name}: run node tools/wardrobe/shrink_previews.mjs`);
    assert.ok(fs.statSync(copy).size < 120_000, `${name} is too large`);
    // On white first: a see-through pixel has a colour too, which nobody sees and WebP does not keep.
    const small = async (file) => {
      const { data, info: { width, height } } = await sharp(file).flatten({ background: "#fff" }).raw().toBuffer({ resolveWithObject: true });
      return sharp(data, { raw: { width, height, channels: 3 } }).resize(96, 96, { fit: "inside" }).raw().toBuffer();
    };
    const [a, b] = await Promise.all([small(original), small(copy)]);
    assert.equal(a.length, b.length, name);
    const difference = a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;
    assert.ok(difference < 2, `${name} does not match its original (${difference.toFixed(2)}): run node tools/wardrobe/shrink_previews.mjs`);
  }));
  // A PNG here would be published but never shown.
  assert.deepEqual(fs.readdirSync(path.join(REPO, "public/style-studio/previews")).filter((name) => name.endsWith(".png")), []);
});
