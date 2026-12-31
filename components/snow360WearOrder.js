/**
 * What was put on last lies on the outside: a top put on after the skirt lies over it, a top put on before it is tucked in.
 *
 * An outfit remembers this as `order`: the slots below, in the order in which their items were put on. What is worn but
 * not in the list was there before all that is. Outfits saved without a list have none: there the clothes themselves
 * decide (snow360LayerRoom.js).
 */
export const ORDERED_SLOTS = Object.freeze(["top", "bottom", "skirt"]);

/** The list without anything unknown, double or not worn. */
export const cleanOrder = (order, outfit) => (Array.isArray(order)
  ? [...new Set(order)].filter((slot) => ORDERED_SLOTS.includes(slot) && outfit?.[slot]) : []);

/** The outfit after `changes`, { slot: item id, or null to take it off }. */
export function wearing(outfit, changes) {
  const next = { ...outfit, ...changes };
  const fresh = ORDERED_SLOTS.filter((slot) => changes[slot] && changes[slot] !== outfit[slot]);
  next.order = cleanOrder([...(outfit.order || []).filter((slot) => !fresh.includes(slot)), ...fresh], next);
  return next;
}

/** How the top lies on what is worn round the hips: { bottom, skirt }, each "over", "in" or null (not known). */
export function topLies(outfit) {
  const order = cleanOrder(outfit?.order, outfit);
  const on = (slot) => {
    const [top, low] = [order.indexOf("top"), order.indexOf(slot)];
    return !outfit?.top || !outfit[slot] || top === low ? null : top > low ? "over" : "in";
  };
  return { bottom: on("bottom"), skirt: on("skirt") };
}
