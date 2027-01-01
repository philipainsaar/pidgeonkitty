/**
 * Every small picture that pops up on the snowboard slope and in the snow meadow, in one place. To change one everywhere, change its line here:
 *
 *   star: "⭐"                                  an emoji (looks different on every kind of phone and computer)
 *   star: { text: "✦", color: "#ffd76e" }      a sign, also with an alt code; always in this colour, never turned into an emoji
 *   star: "/images/pictures/star.png"           an own picture, put into public/images/pictures; it looks the same everywhere
 *
 * What shows them: components/Snow360Picture.jsx. The words behind the pictures stay where they were, for screen readers.
 */
export const PICTURES = {
  // Both
  star: "⭐", shower: "💖", rainbow: "🌈", shine: "🌟",

  // Slope: the tricks
  turn180: "🌙", turn360: "🌀", turn720: "🌀🌀", turn1080: "🌀🌀🌀", cork: "🌪️", method: "🦋", indy: "🌸", tail: "🐿️", nose: "🐽", backflip: "🙃", frontflip: "🐬",
  ollie: "🐇", ramp: "🎈", rocket: "🚀", sparkle: "✨", soon: "⏳", waits: "🫧", landed: "🎉", cloud: "☁️",
  // Slope: falling and getting up again
  crash: "💥", rock: "🪨", dizzy: "😵‍💫", wobble: "😅", up: "🐣", steps: "🐾", board: "🏂", heart: "💗", heartGone: "🤍",
  // Slope: ice cream and stars
  icecream: "🍦", shield: "🫧", magnet: "🧲", missed: "🥺", look: "👀",

  // Meadow: the tricks
  flip: "🌀", headstand: "🙃", wave: "👋", clap: "👏", dance: "🎵", hug: "🤗", five: "✋", hang: "🎈", boing: "🍮", plunge: "💦", pirouette: "⛸️", dolphin: "🐬", goal: "⚽", hoop: "🏀", tennis: "🎾",
  // Meadow: the buttons
  gift: "🎁", again: "🎉", loud: "🔊", quiet: "🔇", day: "☀️", night: "🌙", hyper: "🌈",
  "alien-cat": "🐱", "alien-bear": "🐻", "alien-tiger": "🐯", "alien-kangaroo": "🦘", "alien-koala": "🐨", "alien-penguin": "🐧", "alien-lamb": "🐑",

  // Slope: the menu
  studio: "🎀", meadow: "🌷", camera: "🎥", games: "🎲", draw: "✏️", pad: "🎮", music: "🎶", candy: "🍭", bare: "🙈",
};

/** What stands behind a name: { image } or { text, color }. */
export function pictureOf(name, list = PICTURES) {
  const known = list[name]; if (!known) return { text: "✨" };
  if (typeof known !== "string") return { text: `${known.text}\uFE0E`, color: known.color };
  return known.startsWith("/") ? { image: known } : { text: known };
}
