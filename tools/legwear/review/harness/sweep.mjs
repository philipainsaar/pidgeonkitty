// usage: node sweep.mjs <jobs.json> <out.json> ; jobs [{name, character, outfit}] -> highlight pixel counts per clip/frame/view
import { chromium } from "playwright-core"; import fs from "fs";
const [jobsFile, outFile, clipsArg] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(jobsFile, "utf8"));
const clips = (clipsArg || "Idle_Breathe,Run,Dance_Happy,Hop_Soft,SnowboardMethod,SnowboardTuck,SnowboardFrontflip,SnowboardIndy,SnowboardWipeout").split(",");
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
page.on("pageerror", e => console.log("PAGEERR:", e.message));
await page.goto("http://127.0.0.1:8765/harness/index.html");
await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
const results = {};
for (const job of jobs) {
  await page.evaluate(([c, o]) => window.setup(c, o, { highlight: true }), [job.character, job.outfit]);
  results[job.name] = await page.evaluate(([cl]) => window.sweep(cl, 6, ["front", "side", "back", "sideL"]), [clips]);
  const mx = k => Math.max(...results[job.name].map(r => r[k]));
  console.log(job.name.padEnd(48), "max tights", mx("tights"), "socks", mx("socks"), "warmers", mx("warmers"));
}
fs.writeFileSync(outFile, JSON.stringify(results));
await browser.close();
