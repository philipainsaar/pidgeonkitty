// Fewer triangles; every point that stays keeps its place: node less.mjs folder name=triangles[:error] ...
import fs from "node:fs";
const { MeshoptSimplifier: M } = await import("meshoptimizer/simplifier"); await M.ready;
const [S, ...jobs] = process.argv.slice(2);
for (const job of jobs) {
  const [name, rest] = job.split("="), [want, error = "0.01", weight = "0.25"] = rest.split(":"), b = fs.readFileSync(`${S}/work/${name}_fit.bin`), n = b.readUInt32LE(0), t = b.readUInt32LE(4), at = (o, c, K) => new K(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + 4 * c));
  const P = at(8, 3 * n, Float32Array), N = at(8 + 12 * n, 3 * n, Float32Array), T = at(8 + 24 * n, 3 * t, Uint32Array), w = +weight;
  const [out, e] = M.simplifyWithAttributes(T, P, 3, N, 3, [w, w, w], null, 3 * want, +error, []); console.log(name, t, "->", out.length / 3, "error", e.toFixed(5));
  fs.writeFileSync(`${S}/work/${name}_less.bin`, Buffer.from(Uint32Array.from(out).buffer));
}
