// The slope's menu, the music and the "only the picture" mode turn the same switches; and what they lean on is really there.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BARE, MUSIC } from "../components/snow360Switches.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("a switch tells everybody who listens, once, and nobody who has gone", () => {
  assert.deepEqual([MUSIC.on, BARE.on], [true, false]); const heard = [], first = MUSIC.listen((yes) => heard.push(["first", yes])), second = MUSIC.listen((yes) => { heard.push(["second", yes]); second(); });
  MUSIC.turn(true); assert.deepEqual(heard, []); MUSIC.turn(false); assert.equal(MUSIC.on, false); assert.deepEqual(heard, [["first", false], ["second", false]]);
  MUSIC.turn(true); assert.deepEqual(heard.slice(2), [["first", true]]); first(); MUSIC.turn(false); assert.equal(heard.length, 3); MUSIC.turn(true); assert.equal(BARE.on, false);
});

test("the words that the start screen and the music look for are in the game", () => {
  const game = read("components/SnowboardGame.jsx"), start = read("components/Snow64Welcome.jsx"), music = read("components/Snow64ReactiveMusic.jsx");
  assert.ok(game.includes('data-snow64-settings="true"') && start.includes("data-snow64-settings")); assert.ok(/ANYWHERE TO \$?\{?|ANYWHERE TO RESUME/.test(game) && music.includes("ANYWHERE TO RESUME"));
  assert.ok(game.includes("data-snow360-resume") && music.includes("button:not([data-snow360-resume])")); assert.ok(music.includes(".s360-m-menu") && read("components/Snow360Menu.jsx").includes('className="s360-m-menu"'));
});

test("one style for both menus, and it hides when only the picture is wanted", () => {
  for (const file of ["Snow360Meadow.jsx", "Snow360SlopeMenu.jsx"]) assert.match(read(`components/${file}`), /MENU_STYLE/); const css = read("app/snow360-hide-ui.css");
  assert.match(css, /\.s360-m-ride/); assert.match(css, /~ \.s360-m-own\[data-place="ride"\]/); const style = read("components/snow360MenuStyle.js"); assert.equal((style.match(/\{/g) ?? []).length, (style.match(/\}/g) ?? []).length, "every bracket closes");
});
