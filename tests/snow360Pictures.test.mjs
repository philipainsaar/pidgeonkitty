// What pops up on the slope and in the meadow: pictures from one list, never words, and every line of the game has one.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PICTURES, pictureOf, buttonPicture } from "../components/snow360Pictures.js";
import { MOST_BEFORE, MOST_STARS, TRICK_PICTURES, readNotices, slopePictures } from "../components/snow360SlopePictures.js";
import { TRICKS_OF_THE_AIR } from "../components/snow360TrickStars.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), read = (file) => fs.readFileSync(path.join(root, "components", file), "utf8");
const names = ({ bar, row, icon, lives }) => [...row, ...icon, ...(lives ?? []), ...(bar ? [bar.name] : [])], say = (trick, more = {}, track = {}) => slopePictures({ trick, ...more }, track);

test("the list holds pictures and no words; an own image, a sign with its colour and an emoji all work", () => {
  for (const [name, known] of Object.entries(PICTURES)) { const { text, image } = pictureOf(name); assert.ok(image ? fs.existsSync(path.join(root, "public", image)) : text, name); if (!image) assert.doesNotMatch(text, /[A-Za-z]/, `${name}: ${JSON.stringify(known)}`); }
  const own = { star: "/images/pictures/star.png", heart: { text: "♥", color: "#ff8fc4" }, sun: "☀️" };
  assert.deepEqual(pictureOf("star", own), { image: "/images/pictures/star.png" }); assert.deepEqual(pictureOf("heart", own), { text: "♥\uFE0E", color: "#ff8fc4" }); assert.deepEqual(pictureOf("sun", own), { text: "☀️" });
  for (const [, icon] of Object.values(TRICKS_OF_THE_AIR)) assert.ok(PICTURES[icon], icon);
});

test("every name that is used stands in the list, and the pages have no emoji of their own", () => {
  const emoji = /[\u{1F000}-\u{1FAFF}\u2B50\u26C4\u26F8\u2600]/u;
  for (const file of ["Snow360Meadow.jsx", "Snow360MeadowMenu.jsx", "Snow360Menu.jsx", "Snow360SlopeMenu.jsx", "Snow360SlopeThumbs.jsx", "Snow360TrickOverlay.jsx", "snow360SlopePictures.js", "snow360TrickStars.js"]) assert.doesNotMatch(read(file), emoji, file);
  for (const file of ["Snow360Meadow.jsx", "Snow360MeadowMenu.jsx", "Snow360TrickOverlay.jsx", "Snow64Welcome.jsx", "SnowboardGame.jsx", "Snow360SlopeMenu.jsx"]) for (const [, name] of read(file).matchAll(/<(?:Snow360Picture name|Way picture)="([^"]+)"/g)) assert.ok(PICTURES[name], `${file}: ${name}`);
  for (const line of read("snow360SlopePictures.js").matchAll(/(?:row|icon): \[([^\]]*)\]/g)) for (const [, name] of line[1].matchAll(/"([^"]+)"/g)) assert.ok(PICTURES[name], name);
  for (const name of Object.values(TRICK_PICTURES)) assert.ok(PICTURES[name], name);
});

test("whatever the game says while riding has its own picture", () => {
  const game = read("SnowboardGame.jsx"), tricks = [...game.matchAll(/\{ key: "\w", name: "([^"]+)"/g)].map(([, name]) => name); assert.ok(tricks.length >= 11); for (const name of tricks) assert.ok(TRICK_PICTURES[name], name);
  const said = game.split("\n").filter((line) => /lastText\s*=|\? "✦|: "✦|\? `✦|: `✦|label=outcome|beginSnowRecovery\(s,/.test(line)).flatMap((line) => [...line.matchAll(/"([^"]*[A-Z]{3}[^"]*)"|`([^`]*[A-Z]{3}[^`]*)`/g)].map(([, a, b]) => (a ?? b).replace(/\$\{[^}]*(?:name)\}/g, "360").replace(/\$\{[^}]*\}/g, "2")));
  assert.ok(said.length > 20, `${said.length} lines`); for (const line of said) { const { icon } = say(line); assert.ok(icon.length, line); assert.notDeepEqual(icon, ["sparkle"], `no picture of its own: ${line}`); }
  assert.deepEqual(say("720 READY • HIT THE RAMP OR TAP OLLIE").icon, ["turn720"]); assert.deepEqual(say("CORK 720 TAKEOFF!").icon, ["cork"]); assert.deepEqual(say("OLLIE!").icon, ["ollie"]); assert.deepEqual(say("RAMP TAKEOFF!").icon, ["ramp"]);
  assert.deepEqual(say("ROCK COLLISION!  −300 PTS  •  2 LIVES LEFT").lives, ["heart", "heart", "heartGone"]); assert.equal(say("✦ TOKEN +300 • POINTS ×3 ✦").stars, 3); assert.equal(say("").icon.length, 0);
});

test("a row of tricks: the one now is big, those before it small, and after landing all of them show with the stars", () => {
  const track = {}, one = say("AIR COMBO ×1  360  +2 QUEUED", { peak: 1.2 }, track); assert.deepEqual([one.row, one.icon, one.waiting, one.clouds], [[], ["turn360"], 2, 1]);
  say("AIR COMBO ×2  360  +1 QUEUED", {}, track); say("AIR COMBO ×2  READY", {}, track); const three = say("AIR COMBO ×3  INDY GRAB", { peak: 6.5 }, track); assert.deepEqual([three.row, three.icon, three.waiting, three.clouds], [["turn360", "turn360"], ["indy"], 0, 4]);
  for (let k = 0; k < 3; k++) { const landed = say("CLEAN 3 TRICKS! +1,120", { combo: 3 }, track); assert.deepEqual([landed.row, landed.icon, landed.stars, landed.more], [["turn360", "turn360", "indy"], ["landed"], 3, false]); }
  assert.deepEqual(say("AIR COMBO ×1  BACKFLIP", { combo: 3 }, track).row, [], "a new jump begins anew"); for (let k = 2; k < 9; k++) say(`AIR COMBO ×${k}  180`, {}, track); assert.equal(say("AIR COMBO ×8  180", {}, track).row.length, MOST_BEFORE);
  const much = say("", { combo: 12 }); assert.deepEqual([much.stars, much.more], [MOST_STARS, true]); assert.ok(names(much).every((name) => PICTURES[name]));
});

test("ice cream and its shield get shorter as they run out", () => {
  const track = {}, bar = (more) => say("", more, track).bar; assert.deepEqual(bar({ power: 9 }), { name: "icecream", share: 1 }); assert.deepEqual(bar({ power: 4.5 }), { name: "icecream", share: 0.5 }); assert.deepEqual(bar({ shield: 2 }), { name: "shield", share: 1 }); assert.equal(bar({}), null);
  assert.deepEqual(readNotices([{ text: "✦ ICE-CREAM POWER 7.3s • 2 ROCKS ✦" }, { text: " AIR COMBO ×1  360", trick: true }, { text: "AIR 1.0m · PEAK 2.5m" }, { text: "COMBO ×4" }]), { trick: "AIR COMBO ×1  360", power: 7.3, peak: 2.5, combo: 4 });
});

test("the controls are pictures on glass: no keys and no words in the game, and every button has a picture of its own", () => {
  const page = read("Snow360Meadow.jsx"); assert.doesNotMatch(page, /<kbd>|s360-m-keys/); assert.doesNotMatch(read("Snow360SlopeThumbs.jsx"), />Jump</); assert.doesNotMatch(read("SnowboardGame.jsx"), /DRAG TO CARVE|= OLLIE/);
  const files = fs.readdirSync(path.join(root, "components")).filter((file) => /^snow360.*\.js$/.test(file) && !/Catalog|Looks/.test(file)), found = files.flatMap((file) => [...read(file).matchAll(/\{ kind: "(\w+)", label: ("([^"]+)"|[^,}]+)/g)].map(([, kind, , label]) => [kind, label]));
  assert.ok(found.length > 25, `${found.length}`); for (const [kind, label] of found) { const name = buttonPicture(label, kind); assert.notEqual(name, "button", `${kind}: ${label}`); assert.ok(PICTURES[name], name); }
  const jumps = [.../const next = .*?\{([^}]+)\}/.exec(read("Snow360MeadowFriend.jsx"))[1].matchAll(/"([^"]+)"/g)].map(([, one]) => one); for (const label of ["Jump", "Leap", "Dive", "Down", "Duck", "Get up", ...jumps]) assert.notEqual(buttonPicture(label), "button", label);
  const how = read("Snow360Controls.jsx"); let told = 0; for (const [, list] of how.matchAll(/(?:\]|null), \[((?:"\w+"(?:, )?)+)\], "/g)) for (const [, name] of list.matchAll(/"(\w+)"/g)) { told++; assert.ok(PICTURES[name], `"i": ${name}`); } assert.ok(told > 30, `${told} pictures behind the "i"`);
});
