// Preview server for the control-rig test. usage: node server.mjs [port=8766] [frames dir] [models dir]
// [models dir]: files found there are shown instead of those in public/models (to look at repaired copies before they are used).
// Serves the repo's public/, components/, node_modules/ and this tool read-only; POST /frame/<name> writes only into <frames dir>.
// POST /try?name=&kind=&label= takes one .glb from the page itself and runs fit.mjs on it (which writes only into art/character/control_rig).
import http from "node:http"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url";
const TOOL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), REPO = path.resolve(TOOL, "../../..");
const port = +(process.argv[2] || 8766), frames = process.argv[3] && path.resolve(process.argv[3]), first = process.argv[4] && path.resolve(process.argv[4]);
const roots = { "/tool/": TOOL, "/art/": path.join(REPO, "art/character/control_rig"), "/node_modules/": path.join(REPO, "node_modules"), "/components/": path.join(REPO, "components"), "/models/": path.join(REPO, "public/models"), ...(frames && { "/frames/": frames }) };
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png" };
const MAX = 64e6, fit = { running: false, code: 0, last: "", t0: 0, t1: 0 };
/** Only this page may send files: other websites and other host names are refused. */
const own = req => { const hosts = [`127.0.0.1:${port}`, `localhost:${port}`]; return hosts.includes(req.headers.host) && hosts.some(h => req.headers.origin === `http://${h}`); };
function tryItem(req, res) { const no = (c, m) => { res.writeHead(c); res.end(m); }; if (!own(req)) return no(403, "Only the preview page may do this."); if (fit.running) return no(409, "Another item is still being fitted. One moment.");
  const q = new URL(req.url, "http://x").searchParams, name = (q.get("name") || "item").replace(/\.glb$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "item", kind = q.get("kind") || "", label = (q.get("label") || name).replace(/[^\p{L}\p{N} .,'&!-]/gu, "").slice(0, 40) || name; if (!/^[a-z]+$/.test(kind)) return no(400, "Please say what it is.");
  const c = []; let n = 0; fit.running = true; fit.last = "Reading the file ..."; fit.t0 = Date.now(); req.on("data", d => { n += d.length; if (n <= MAX) c.push(d); }).on("error", () => { fit.running = false; }).on("aborted", () => { fit.running = false; }).on("end", () => { const all = Buffer.concat(c), fail = m => { fit.running = false; fit.t1 = Date.now(); no(400, m); }; if (n > MAX) return fail("This file is bigger than 64 MB."); if (all.toString("latin1", 0, 4) !== "glTF") return fail("This is not a .glb file.");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "snow360-try-")), file = path.join(dir, `${name}.glb`); fs.writeFileSync(file, all); const p = spawn(process.execPath, [path.join(TOOL, "fit.mjs"), file, "--as", kind, `--name`, label.replace(/^-+/, "")], { cwd: REPO, windowsHide: true }); const hear = d => { const l = d.toString().split("\n").map(x => x.trim()).filter(Boolean); if (l.length) fit.last = l.at(-1); }; p.stdout.on("data", hear); p.stderr.on("data", hear); p.on("error", e => { fit.last = e.message; });
    p.on("close", code => { fit.code = code ?? 1; fit.running = false; fit.t1 = Date.now(); fs.rmSync(dir, { recursive: true, force: true }); }); res.end("ok"); }); }
http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split("?")[0]);
  if (req.method === "POST" && u === "/try") return tryItem(req, res);
  if (u === "/try/status") { res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }); return res.end(JSON.stringify({ running: fit.running, code: fit.code, last: fit.last, seconds: Math.round(((fit.running ? Date.now() : fit.t1) - fit.t0) / 1000) })); }
  if (req.method === "POST" && frames && /^\/frame\/[\w.-]+$/.test(u)) { const c = []; req.on("data", d => c.push(d)).on("end", () => { fs.mkdirSync(frames, { recursive: true }); fs.writeFileSync(path.join(frames, u.slice(7)), Buffer.concat(c)); res.end("ok"); }); return; }
  if (u === "/") { res.writeHead(302, { Location: "/tool/preview/index.html" }); return res.end(); }
  const pre = Object.keys(roots).find(k => u.startsWith(k)); let root = pre && roots[pre]; if (first && pre === "/models/" && fs.existsSync(path.join(first, u.slice(pre.length)))) root = first;
  const file = root && path.join(root, u.slice(pre.length));
  if (!file || !file.startsWith(root + path.sep)) { res.writeHead(404); return res.end(); }
  fs.readFile(file, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" }); res.end(d); });
}).listen(port, "127.0.0.1", () => console.log(`control rig preview: http://127.0.0.1:${port}/`));
