// The first page is the snow meadow; the snowboard leads to the slope, and the slope leads back beside the snowboard.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("the first page is the meadow, and the slope has a page of its own", () => {
  const first = read("app/page.jsx"), slope = read("app/snowboard/page.jsx");
  assert.match(first, /<Snow360Meadow \/>/); for (const page of [first, slope]) assert.match(page, /<Snow360LetsGo \/>/); assert.match(first, /title: "SNOW360/); assert.match(first, /description: ".{60,200}"/);
  for (const part of ["Snow360WelcomeWithStyleStudio", "Snow360StartupLoader", "Snow64ReactiveMusic", "Snow360TrickOverlay", "Snow360WelcomeBrandLogo"]) assert.ok(slope.includes(`<${part} />`), part);
  for (const [, file] of slope.matchAll(/from "(\.\.[^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, "app/snowboard", `${file}.jsx`)), file);
});

test("old addresses still lead somewhere", () => {
  assert.match(read("app/meadow/page.jsx"), /redirect\("\/"\)/); assert.match(read("app/style-studio/page.jsx"), /redirect\("\/snowboard"\)/); assert.match(read("app/character/page.jsx"), /href="\/snowboard"/);
});

test("there and back again: the same words on both sides", () => {
  const meadow = read("components/Snow360Meadow.jsx"), [, slope, back] = /SLOPE = "([^"]+)", FROM_SLOPE = "([^"]+)"/.exec(meadow);
  assert.ok(fs.existsSync(path.join(root, "app", slope, "page.jsx"))); assert.match(meadow, /location\.assign\(SLOPE\)/); assert.match(meadow, /slope=\{SLOPE\} onSlope=\{keeps\}/);
  assert.ok(read("components/Snow64Welcome.jsx").includes(`href="/${back}"`)); assert.ok(read("components/SnowboardGame.jsx").includes(`window.location.assign("/${back}")`));
  for (const file of ["components/Snow360Meadow.jsx", "components/Snow360StartupLoader.jsx"]) assert.match(read(file), /<Snow360LoadingScreen /); // the same loading screen, so that it looks like one way
});
