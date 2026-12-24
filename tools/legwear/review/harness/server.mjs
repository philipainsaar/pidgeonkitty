// Static server for the legwear review harness: repo public/, node_modules/, components/ and this folder at /harness/.
import http from "http"; import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const REPO = process.argv[2], HERE = path.dirname(fileURLToPath(import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".glb": "model/gltf-binary", ".png": "image/png", ".json": "application/json" };
http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split("?")[0]);
  const file = u.startsWith("/harness/") ? path.join(HERE, u.slice(9))
    : u.startsWith("/node_modules/") || u.startsWith("/components/") ? path.join(REPO, u) : path.join(REPO, "public", u);
  fs.readFile(file, (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(d);
  });
}).listen(8765, "127.0.0.1", () => console.log("listening 8765"));
