# Closed backs

Clothes used to have a hole, or a waist that dipped, where the tail comes out. Now the cloth goes on behind the tail
and the tail comes straight through it. The missing piece is a real copy of the same cloth from another place around the
body (its picture, ribs, beads and fluff included), sewn in along the line where it shows least. The edge of the old hole
is cut out along the same line. Bumpy waists and hems are drawn onto one soft line.

    python tools/wardrobe/close_backs/close_backs.py --out <folder> --look <folder>   everything, to look at first
    python tools/wardrobe/close_backs/close_backs.py lace-polo --write                into public/models

It always starts from the clothes with their hole, taken from git (`BEFORE` in `close_backs.py`), so it never sews twice.
If one of these clothes is changed later, commit the new one with its hole and give it its own `BEFORE`, or close the new file only.

The built-in pieces (base-tee, base-shorts, rainbow-jacket, panda-jacket) sit inside `alien-<friend>-wardrobe.glb` together with the friend.
`--write` refuses those files: made from the old version in git, they would lose later changes to fur, lids and antennas.

Afterwards, in this order:

1. `node tools/character/split_friends.mjs` (built-in pieces: base-tee, base-shorts, rainbow-jacket, panda-jacket)
2. `node tools/wardrobe/measure_room.mjs`
3. `node tools/character/control_rig/fit.mjs <ids>`, then `node tools/character/control_rig/publish.mjs`
4. a new menu card where the look changed, `npm test`

**These tools make clothes with a hole again. Run close_backs.py for them afterwards:**
`tools/wardrobe/leggings.mjs` (printed leggings), `tools/wardrobe/new_looks.mjs` (Star Snowsuit), `tools/legwear/`.

## The steps

| file | what it does |
| --- | --- |
| `flap.mjs` | takes off a bit of lining that hangs out below the clothes |
| `hem.mjs` | gives a waist with small spikes a narrow rolled edge of its own cloth, all the way around |
| `inside.mjs` | takes off belt ends that ran through the body, where nobody sees them |
| `tidy.mjs` | fills nicks in an open edge |
| `iron.mjs` | for plain cloth that is closed already but creased around the tail (Turbo Teal Racing Vest): the old patch goes, a smooth one comes |
| `flat.mjs` | lays the cloth flat: one column for every angle around the body (the middle of the back is column 1024), one row for every height |
| `smooth.mjs` | draws a waist, hem or rib edge onto one soft line |
| `plan.py` | finds the piece that fits best and the line to sew it in; `look.png` shows before, after, and after with the seam |
| `sew.mjs` | cuts and sews, and gives the new points the bones and the snug fit of the cloth around them; right at the seam exactly those of the old edge, so that it stays closed in every move |

## Words in settings.json

Angles are in radians from the middle of the back, heights in game units (the waist is at about 0.53), sizes in pixels of the flat picture (788 for one unit).

| word | meaning |
| --- | --- |
| `open` | `top` for a waist that dips, `bottom` for a hem that rises; without it the hole has cloth all around |
| `half`, `side` | how far to each side the edge is wrong, and how far beside that it is right |
| `area` | spots to replace: `[angle, height, half width, half height]`, an oval, or a box when the last number is negative |
| `rim`, `ring` | how much around the hole always goes, and how far out the seam may lie |
| `trim`, `trimby` | a part that runs around the hole and goes as well |
| `near` | 0 is the piece that matches best, 1 the next one, and so on |
| `far`, `block`, `lost` | where pieces may come from, places they may not, and how much may be missing in them |
| `dv`, `dvs`, `dvc` | pieces may come from higher or lower: how far, in which steps, and how much that counts against them |
| `tilt`, `tilts` | a piece may lean, so that stripes and squares meet on both sides |
| `turn` | 0: no mirrored pieces, for patterns that run one way |
| `parts`, `cuts`, `pick` | several pieces side by side, where they meet, and pieces chosen by hand |
| `ext`, `fade`, `clear`, `keep` | copy an edge whole; let the waist line fade out downwards; take off loose bits past the edge; keep away from other edges |
| `stitch`, `ease`, `raise` | how large a step at the seam is levelled out, and over which width; let the piece stand off more |
| `maxe`, `nearby` | how fine the points at the seam are, and how far from the seam that goes; `nearby` .3 keeps a file small (the tests allow printed leggings 0.95 MB) |
| `tail` | 1: the piece keeps the small share of the tail bone that the cloth around it has. The game ties such cloth to the hips; without it a low hem follows the legs in a crouch and hangs down in the middle |
| `shade` | over which width the light on the piece blends into the light on the old cloth (matters on black cloth) |
| `skip`, `thin`, `loose`, `whole` | parts to leave alone; parts that do not count in the picture; loose things such as beads and stars that must stay whole |
| `smooth`, `after`, `noseam`, `tidy` | edges to smooth before and after sewing; only smooth; fill nicks first |
| `for` | `{"<file name>": {...}}`: other settings for one friend's file only; Penguin's tight leggings are `raise`d a little more, so that the wide foot of the tail stays under the cloth |
| `hem` | `[parts, {deep, out, from, press}]`: this waist gets a narrow rolled edge of its own cloth; `deep` = how wide, `from` = `[column, row, half width]` a clean spot whose colour the whole edge gets, `press` = parts that must stay below it |
| `inside` | `[parts, distance, height]`: bits of these parts above this height that lie deep inside the body go |
| `flap` | `[parts, height]`: faces of these parts that reach lower than this go |
| `iron` | `[angle, height, half width, half height, angle, height]`: the creased spot, then the place that gives the new patch its colour |

`snow-suit` keeps its white fluffy ring on purpose: only the hole inside the ring is closed.

## Good to know

- A dark or light patch although the colour fits: look for a rest of a rolled rim (`rim` or `area` must take all of it), then at `shade`.
- Tiny holes where several pieces meet are closed by `plan.py` itself; `near` or `cuts` moves the meeting point if one stays.
- `sew.mjs` says how differently the old edge moves from the cloth around it (`edge moved differently`, 0 to 2). Look at clothes with a high number in a yawn and a dance.
- `check_wear.mjs` lets cloth beside the tail move outward only, never up, so that a waist stays one straight line there.
