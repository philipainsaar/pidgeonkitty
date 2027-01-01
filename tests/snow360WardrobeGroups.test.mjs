// The small groups inside the circles of the Style Studio (components/snow360WardrobeGroups.js).
import assert from "node:assert/strict";
import test from "node:test";
import { WARDROBE_CATEGORIES, wardrobeItemSlot } from "../components/snow360WardrobeCatalog.js";
import { wardrobeGroups, wardrobeShelf, wardrobeWornSlots } from "../components/snow360WardrobeGroups.js";

const category = id => WARDROBE_CATEGORIES.find(one => one.id === id);
const ids = items => items.map(({ id }) => id);

test("every item is in a group of its circle", () => {
  for (const one of WARDROBE_CATEGORIES) {
    const sorted = new Set(wardrobeGroups(one).flatMap(({ items }) => items));
    const lost = one.items.filter(item => item.id !== "none" && !sorted.has(item));
    assert.deepEqual(ids(lost), [], `"${one.label}": say in components/snow360WardrobeGroups.js which group these belong to`);
  }
});

test("a circle has few groups, each with a picture, a short name and more than one item", () => {
  for (const one of WARDROBE_CATEGORIES) {
    const groups = wardrobeGroups(one);
    assert.ok(groups.length >= 2 && groups.length <= 6, `${one.id}: ${groups.length} groups have to fit side by side on a phone`);
    assert.equal(new Set(ids(groups)).size, groups.length);
    for (const { id, short, label, image, items } of groups) {
      assert.ok(image, `${one.id}/${id} has no picture`);
      assert.ok(items.some(item => item.image === image), `${one.id}/${id} shows a picture of something that is not in it`);
      assert.ok(short.length <= 9 && label, `${one.id}/${id}: "${short}" is too long for under a small circle`);
      assert.ok(items.length >= 2, `${one.id}/${id} has only ${items.length} item`);
    }
  }
});

test("hair is by itself, apart from hats and helmets", () => {
  const [hair, ...others] = wardrobeGroups(category("hats"));
  assert.equal(hair.id, "hair");
  for (const item of category("hats").items) if (/hair/i.test(item.label) && item.id !== "flower-hairpin") assert.ok(hair.items.includes(item), item.label);
  const both = ids(others.flatMap(({ items }) => items).filter(item => hair.items.includes(item)));
  assert.deepEqual(both.sort(), ["bunny-aviator-hood", "festive-demon-hat"]); // a hood and a hat with hair of their own
});

test("everything is shown once, kind by kind, and nothing gets lost", () => {
  for (const one of WARDROBE_CATEGORIES) {
    const all = wardrobeShelf(one);
    assert.equal(all.length, one.items.length);
    assert.equal(new Set(all).size, all.length);
    assert.equal(all[0].id, "none");
    for (const { id, items, guests } of wardrobeGroups(one)) assert.deepEqual(wardrobeShelf(one, id), [one.items[0], ...items, ...guests]);
  }
});

test("what is worn over a top is found among the hoodies and jackets too, and keeps its own slot", () => {
  const guests = (id, group) => wardrobeGroups(category(id)).find(one => one.id === group).guests;
  assert.deepEqual(ids(guests("tops", "hoodies")), ids(category("scarves").items).filter(id => id.endsWith("-hoodie")));
  assert.ok(ids(guests("tops", "jackets")).includes("sugar-punk-jacket"));
  for (const one of WARDROBE_CATEGORIES) for (const { items, guests } of wardrobeGroups(one)) for (const guest of guests) {
    const home = WARDROBE_CATEGORIES.find(({ items }) => items.some(({ id }) => id === guest.id));
    assert.equal(guest.slot, wardrobeItemSlot(home, home.items.find(({ id }) => id === guest.id)));
    assert.ok(home !== one && !ids(items).includes(guest.id), guest.id);
  }
});

test("'nothing' takes off only what the open group shows", () => {
  const outfit = { accessory: "heart-glasses", necklace: "candy-necklace", legs: "pastel-leggings", socks: "knit-socks", legwarmers: "leg-warmers", hat: "cherry-helmet" };
  const take = (id, group) => wardrobeWornSlots(category(id), group, outfit);
  assert.deepEqual(take("accessories", "glasses"), ["accessory"]);
  assert.deepEqual(take("accessories", "belts"), []);
  assert.deepEqual(wardrobeWornSlots(category("accessories"), "bags", { bag: "star-bag", held: "held-bag" }).sort(), ["bag", "held"]);
  assert.deepEqual(take("accessories", null).sort(), ["accessory", "necklace"]);
  assert.deepEqual(take("legwear", "socks"), ["socks"]);
  assert.deepEqual(take("legwear", "guards"), []); // leg warmers are worn there, they stay
  assert.deepEqual(wardrobeWornSlots(category("tops"), "jackets", { scarf: "sugar-punk-jacket" }), ["scarf"]);
  assert.deepEqual(wardrobeWornSlots(category("tops"), null, { scarf: "sugar-punk-jacket" }), []);
  assert.deepEqual(take("hats", "hair"), ["hat"]); // one thing on the head: "No hat" means no hat
});
