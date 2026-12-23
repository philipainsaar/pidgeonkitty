// usage: node shoot.mjs <jobs.json> <outdir>
// jobs: [{ name, character, outfit, shots: [{clip, t, view, region}] }]  -> one row-sheet PNG per job (tiles side by side)
import { chromium } from "playwright-core";
import fs from "fs"; import path from "path";
const [jobsFile, outDir] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(jobsFile, "utf8"));
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--use-angle=d3d11", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on("console", m => { if (m.type() === "error") console.log("PAGE:", m.text()); });
page.on("pageerror", e => console.log("PAGEERR:", e.message));
await page.goto("http://127.0.0.1:8765/harness/index.html");
await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
for (const job of jobs) {
  const info = await page.evaluate(([c, o, h]) => window.setup(c, o, { highlight: h }), [job.character, job.outfit, !!job.highlight]);
  if (job.printClips) console.log(await page.evaluate(() => window.clipNames()));
  const tiles = [];
  for (const s of job.shots) tiles.push(await page.evaluate(s => window.shot(s.clip, s.t, s.view, s.region), s));
  // compose tiles in the page
  const sheet = await page.evaluate(async ({ tiles, cols, labels }) => {
    const imgs = await Promise.all(tiles.map(src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; })));
    const w = 380, rows = Math.ceil(imgs.length / cols);
    const c = document.createElement("canvas"); c.width = w * Math.min(cols, imgs.length); c.height = w * rows;
    const g = c.getContext("2d");
    imgs.forEach((im, k) => { g.drawImage(im, (k % cols) * w, Math.floor(k / cols) * w, w, w);
      g.fillStyle = "#223"; g.font = "13px sans-serif"; g.fillText(labels[k], (k % cols) * w + 6, Math.floor(k / cols) * w + 16); });
    return c.toDataURL("image/png");
  }, { tiles, cols: job.cols || 4, labels: job.shots.map(s => `${s.clip} ${s.t} ${s.view}`) });
  fs.writeFileSync(path.join(outDir, job.name + ".png"), Buffer.from(sheet.split(",")[1], "base64"));
  console.log(job.name, JSON.stringify(info.urls.map(u => path.basename(u))), info.nodes.join(","));
}
await browser.close();
