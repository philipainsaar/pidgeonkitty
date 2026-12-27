// Makes the lookbook pictures the game loads: node tools/wardrobe/shrink_previews.mjs [name ...]
//
//   art/wardrobe_previews/<name>.png  ->  public/style-studio/previews/<name>.webp
//
// The PNG (512 pixels, see-through background) is the original and stays in the art folder; only pictures the
// wardrobe catalog uses get a small copy. A new item: put its PNG there, add the item to the catalog, run this.
// tests/snow360Published.test.mjs fails when a copy is missing or does not match its original.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp"; // comes with Next.js

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ORIGINALS = path.join(REPO, "art/wardrobe_previews");
const SETTINGS = { quality: 88, alphaQuality: 95, smartSubsample: true, effort: 6 };

/** { original, copy } of every picture in the lookbook. */
export async function lookbookPictures() {
  const { WARDROBE_CATEGORIES } = await import(pathToFileURL(path.join(REPO, "components/snow360WardrobeCatalog.js")));
  const images = new Set(WARDROBE_CATEGORIES.flatMap(({ icon, items }) => [icon, ...items.map((item) => item.image)]));
  return [...images].filter((image) => image.endsWith(".webp")).sort().map((image) => ({
    original: path.join(ORIGINALS, `${path.basename(image, ".webp")}.png`),
    copy: path.join(REPO, "public", image),
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const names = process.argv.slice(2);
  const pictures = (await lookbookPictures()).filter(({ copy }) => !names.length || names.includes(path.basename(copy, ".webp")));
  let before = 0, after = 0;
  const queue = [...pictures];
  await Promise.all(Array.from({ length: 4 }, async () => { // four at a time
    for (let next; (next = queue.pop());) {
      const data = await sharp(next.original).resize(512, 512, { fit: "inside", withoutEnlargement: true }).webp(SETTINGS).toBuffer();
      fs.writeFileSync(next.copy, data);
      before += fs.statSync(next.original).size;
      after += data.length;
    }
  }));
  console.log(`${pictures.length} pictures, ${(before / 1e6).toFixed(1)} -> ${(after / 1e6).toFixed(1)} MB`);
}
