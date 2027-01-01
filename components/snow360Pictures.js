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
  // Meadow: the score at tennis
  cloudy: "☁️", point: "⭐",
  // Meadow: the buttons
  gift: "🎁", again: "🎉", loud: "🔊", quiet: "🔇", day: "☀️", night: "🌙", hyper: "🌈",
  "alien-cat": "🐱", "alien-bear": "🐻", "alien-tiger": "🐯", "alien-kangaroo": "🦘", "alien-koala": "🐨", "alien-penguin": "🐧", "alien-lamb": "🐑",

  // The controls: the glass buttons under the thumbs, and the one that comes when something can be done
  jump: "🐇", glide: "🪂", letGo: "🍃", leap: "🐬", whee: "🎠", rise: "⬆️", deeper: "⬇️", dive: "🤿", duck: "🐢", getUp: "🐥",
  pickUp: "🤲", putDown: "👇", takeAlong: "🤲", giveGift: "🎁", giveTea: "🧋", takeTea: "🧋", drink: "🥤", eat: "🍰",
  sit: "🪑", floats: "🍩", standUp: "🐾", hopOff: "🐾", invite: "🙌", swing: "🎡", slower: "🐌", slide: "🎢", waterSlide: "🌊", bubble: "🫧",
  pull: "🛷", load: "📦", spin: "💫", kick: "⚽", throws: "🏀", racket: "🎾", hit: "🎾", ride: "🏂", clothes: "👗", snowman: "⛄", leaves: "👋",
  // The controls behind the "i"
  walk: "🐾", run: "💨", turn: "👀", nearer: "🔍", button: "✨", carve: "↔️", tuck: "🚀",

  // Slope: the menu
  studio: "🎀", meadow: "🌷", camera: "🎥", games: "🎲", draw: "✏️", pad: "🎮", music: "🎶", candy: "🍭", bare: "🙈",
};

/** Which picture a button of the meadow has: by what it says, or else by what kind of thing it does. The words are still there, for screen readers and under the mouse. */
const BUTTONS = {
  Jump: "jump", Glide: "glide", "Let go": "letGo", Leap: "leap", "Wheee!": "whee", Up: "rise", Hit: "hit", Dive: "dive", Down: "deeper", Duck: "duck", "Get up": "getUp", "Hyper speed": "hyper", "Slow down": "slower", "Stop playing": "leaves", "Give the tea": "giveTea",
  along: "invite", anew: "snowman", bench: "sit", board: "floats", calm: "slower", clothes: "clothes", cup: "takeTea", drop: "letGo", eat: "eat", give: "giveGift", hit: "hit", hyper: "hyper", kick: "kick", lift: "bubble", load: "load", loose: "letGo", off: "hopOff", pick: "pickUp", place: "sit",
  pull: "pull", put: "putDown", rapids: "waterSlide", shred: "ride", sip: "drink", sit: "sit", slide: "slide", stand: "standUp", swing: "swing", swingOff: "hopOff", take: "takeAlong", tennis: "racket", throw: "throws", unhand: "letGo", whirl: "spin", stop: "leaves",
};
export const buttonPicture = (label, kind) => BUTTONS[label] ?? BUTTONS[kind] ?? "button";

/** What stands behind a name: { image } or { text, color }. */
export function pictureOf(name, list = PICTURES) {
  const known = list[name]; if (!known) return { text: "✨" };
  if (typeof known !== "string") return { text: `${known.text}\uFE0E`, color: known.color };
  return known.startsWith("/") ? { image: known } : { text: known };
}
