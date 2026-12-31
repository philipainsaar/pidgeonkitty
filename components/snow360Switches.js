/**
 * Switches of the slope that several parts of the page turn and listen to: the menu, the music and the "only the picture" mode. Without React, so that Node can test it;
 * in a component: const [on, turn] = useSwitch(MUSIC).
 */
import { useSyncExternalStore } from "react";

function createSwitch(first) {
  let on = first; const ears = new Set();
  return { get on() { return on; }, first, turn(yes) { if (yes === on) return; on = yes; for (const ear of [...ears]) ear(yes); }, listen(ear) { ears.add(ear); return () => ears.delete(ear); } };
}
export const MUSIC = createSwitch(true);   // the music while riding
export const BARE = createSwitch(false);   // only the picture: no numbers and no buttons while riding (H, or a touch on the logo, brings them back)

export function useSwitch(own) { return [useSyncExternalStore(own.listen, () => own.on, () => own.first), own.turn]; }
