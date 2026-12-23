// Draws the three small snow pictures the game loads (components/snow64Appearance.js): node tools/textures/make_snow_pictures.mjs
import path from "node:path"; import { fileURLToPath } from "node:url"; import sharp from "sharp";
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public/textures"), turn = (n, one) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${i * 360 / n})">${one}</g>`).join("");
const glow = (id, stops) => `<radialGradient id="${id}">${stops.map(([at, a]) => `<stop offset="${at}" stop-color="#fff" stop-opacity="${a}"/>`).join("")}</radialGradient>`, page = (size, defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-64 -64 128 128"><defs>${defs}</defs>${body}</svg>`;
// a plump six-armed flake: it is only a few pixels big in the game, so thick arms and a soft glow
const flake = page(128, glow("g", [[0, .75], [.45, .32], [1, 0]]), `<circle r="62" fill="url(#g)"/><g stroke="#fff" stroke-linecap="round" fill="none">${turn(6, `<path stroke-width="11" d="M0 0V-46"/><path stroke-width="8" d="M0 -27L-13 -39M0 -27L13 -39"/>`)}</g><circle r="11" fill="#fff"/>`);
// a puff of powder snow
const puff = page(128, glow("p", [[0, .9], [.5, .5], [1, 0]]), [[0, 4, 44], [-22, 12, 30], [23, 10, 31], [-10, -18, 30], [16, -16, 27], [2, 26, 28]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#p)"/>`).join(""));
// the flash of a crash: a glow with a soft star
const flash = page(256, glow("c", [[0, 1], [.18, .85], [.45, .3], [1, 0]]) + glow("r", [[0, .95], [.4, .45], [1, 0]]), `<circle r="60" fill="url(#c)"/>${turn(4, `<ellipse rx="5" ry="63" fill="url(#r)"/>`)}<g transform="rotate(45)">${turn(4, `<ellipse rx="3.5" ry="44" fill="url(#r)"/>`)}</g>`);
for (const [name, svg] of [["snow64-snowflake", flake], ["snow64-snow-spray", puff], ["snow64-explosion-flash", flash]]) { const i = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path.join(out, `${name}.png`)); console.log(name, `${i.width} px`, i.size, "bytes"); }
