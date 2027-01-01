/**
 * The files of the seven friends: each friend alone, and each piece that used to be inside the friend's own file
 * (catalog items with `wear: { nodes }`). Written by tools/character/split_friends.mjs.
 */
const FOLDER = "/models/friends/";

/** The friend without any clothes. character: "alien-cat" ... */
export const friendFile = (character) => `${FOLDER}${character}.glb`;

/** One built-in piece, fitted to that friend. */
export const pieceFile = (itemId, character) => `${FOLDER}${itemId}-${character.replace("alien-", "")}.glb`;

export const isPieceFile = (url) => url.startsWith(FOLDER);
