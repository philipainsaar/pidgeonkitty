/** Ready-made colours for the friends, for the "Colours" circle of the Style Studio. A part that is not named keeps the friend's own colour. */
export const FRIEND_LOOKS = [
  { id: "strawberry-milk", label: "Strawberry Milk", fur: [355, 28], tummy: [70, 8], stars: [85, 32] },
  { id: "bubblegum", label: "Bubblegum", fur: [345, 52], tummy: [350, 12], stars: [225, 30] },
  { id: "peach-sorbet", label: "Peach Sorbet", fur: [40, 32], tummy: [75, 10], stars: [5, 40] },
  { id: "banana-split", label: "Banana Split", fur: [93, 34], tummy: [90, 6], stars: [355, 42] },
  { id: "mint-candy", label: "Mint Candy", fur: [165, 32], tummy: [95, 12], stars: [350, 32] },
  { id: "melon-soda", label: "Melon Soda", fur: [140, 52], tummy: [110, 14], stars: [95, 30] },
  { id: "cotton-sky", label: "Cotton Sky", fur: [235, 30], tummy: [235, 4], stars: [350, 32] },
  { id: "blueberry", label: "Blueberry", fur: [262, 62], tummy: [265, 16], stars: [200, 24] },
  { id: "lavender-dream", label: "Lavender Dream", fur: [305, 32], tummy: [350, 12], stars: [90, 28] },
  { id: "grape-jelly", label: "Grape Jelly", fur: [310, 68], tummy: [315, 20], stars: [165, 24] },
  { id: "snow-milk", label: "Snow Milk", fur: [75, 0], tummy: [355, 16], stars: [355, 36] },
  { id: "caramel", label: "Caramel", fur: [66, 68], tummy: [80, 12], stars: [90, 26] },
  { id: "cocoa", label: "Hot Cocoa", fur: [48, 92], tummy: [70, 14], stars: [5, 28] },
  { id: "starry-night", label: "Starry Night", fur: [275, 94], tummy: [280, 24], stars: [95, 34] },
  { id: "cherry", label: "Cherry Pop", fur: [15, 66], tummy: [20, 8], stars: [90, 22] },
];
const PARTS = ["fur", "tummy", "stars"];

/** Is this the look that the friend has now? */
export const sameLook = (one, other) => PARTS.every((part) => JSON.stringify(one?.[part] ?? null) === JSON.stringify(other?.[part] ?? null));
/** Only the colours of a ready-made look. */
export const coloursOf = (look) => Object.fromEntries(PARTS.filter((part) => look[part]).map((part) => [part, [...look[part]]]));

/** A new friend by chance: three hues that go well together, and tones that are soft more often than dark. */
export function surpriseLook(random = Math.random) {
  const hue = Math.floor(random() * 360), turn = [0, 0, 28, -28, 120, 180, 210][Math.floor(random() * 7)], stars = [95, hue + 180, hue + 140, 350][Math.floor(random() * 4)];
  const tone = Math.round(random() < 0.75 ? 16 + 42 * random() : 62 + 34 * random()), round = (value) => ((Math.round(value) % 360) + 360) % 360;
  return { fur: [hue, tone], tummy: [round(random() < 0.4 ? 78 : hue + turn), Math.round(4 + 16 * random())], stars: [round(stars), Math.round((tone > 25 ? 20 : 38) + 14 * random())] };
}
