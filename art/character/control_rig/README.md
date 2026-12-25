# Alien control rig

The rig, moves and clothes fit of the six aliens. The game uses them since 2026-12-24, see **In the game** below.
All six alien characters share the same bones, rest pose and body below the neck, so one rig and one set of moves fits everyone. PidgeonKitty is a separate model and is not covered.

## A new piece of clothing, accessory or thing to hold

The easy way: start the preview, scroll to **Try a new item**, choose the `.glb`, say what it is, press **Fit it**.

    node tools/character/control_rig/preview/server.mjs        # then open http://127.0.0.1:8766/

The same from the command line, in the repo root:

    node tools/character/control_rig/fit.mjs C:/new/star-cape.glb --as scarf --name "Star Cape"   # a new file
    node tools/character/control_rig/fit.mjs biker-jacket                                         # an item of the catalog
    node tools/character/control_rig/fit.mjs --as help                                            # all kinds of items
    node tools/character/control_rig/fit.mjs --all                                                # everything again, after changing moves (about 20 minutes)
    node tools/character/control_rig/fit.mjs --all --check                                        # only check everything again (about 7 minutes)

One item takes about 10 to 40 seconds. It is fitted to all six characters and all 31 moves, then checked at other moments than the ones it was fitted on, alone and with other clothes. The report says in words how it went:

| Result | Covered skin that shows through at the worst moment (held items: part of the item inside the body) |
| --- | --- |
| Fits great | up to 1.5% |
| Fits well | up to 4% |
| Take a look | more than 4%: press **Show me** in the preview. Often it is fine to the eye, such as a sleeve that rests on a skirt |
| Needs fixing first | wrong size, or not where it is worn |

What the file needs:

- `.glb`, in metres, placed where it is worn: the character is 1.6 m tall, feet at height 0, facing +Z.
- Bones are optional. Without them it gets the character's own, copied from the skin under it. Bones that not every character has are replaced, inside-out pieces are turned round, and solid cloth marked see-through is made solid. The report says so.
- Something to hold: the point the paw grips is at (0, 0, 0). It goes in the right paw.
- A shape that differs per character: name the files `star-hat-cat.glb`, `star-hat-bear.glb` and so on, next to each other, and use the command line.

It cannot redesign a shape: a hat modelled too small stays too small, and the report says where it shows.
New items stay in `try/` and in the preview. They are not added to the game or its catalog.
For an item that is in the catalog, put its new fit into the game afterwards:

    node tools/character/control_rig/publish.mjs

## In the game

`publish.mjs` writes two files into `public/models/`: `snow360-moves.glb` (the 31 moves, one file for all six) and `snow360-clothes-fit.json` (how each item follows the skin). The item files themselves are not changed by it. A test fails when the published fit is older than `clothes_fit.json`.

| File in `components/` | What it does |
| --- | --- |
| `useSnow360Character.js` | a friend with its moves, the same for the ride, the welcome screen, Style Studio and `/character` |
| `snow360Moves.js` | the moves, plus each friend's own eyelids |
| `snow360Dressing.js` | puts an outfit on. The fit is worked out in the background (`snow360FitWorker.js`, `snow360OutfitFit.js`); the old outfit stays on until then. Very detailed clothes appear in a simple version first |
| `snow360LegField.js`, `snow360ClothesFit.js`, `snow360PoseShapes.js` | the rules themselves. The preview and the checks use the same files |
| `snow360PoseLayers.js` | arms join in less where clothes or a held item need it |
| `snow360MetalShine.js` | silver and gold on clothes and held items reflect a small painted sky, so they shine |
| `snow360AntennaSpring.js` | bouncy antennae: they nod on a landing, lag in a turn and stay quiet on bumpy snow. Settings at the top of the file |
| `snow360FriendMoments.js` | which move comes when: waves on the welcome screen, a twirl for a new piece, a giggle after saving, a yawn after 40 quiet seconds, a cheer after a great run. Also what counts as a great run |
| `snow360FinishCamera.js`, `app/snow360-finish.css` | the friend beside the results |

**Small files.** The game does not load the big `public/models/alien-<friend>-wardrobe.glb` files. It loads `public/models/friends/`: each friend alone, and each built-in piece (Rainbow, Panda, tee, shorts, scarf, tutu, snow skirt) only when it is worn. The big files stay as the source, also for the tools here. After changing one of them, or a built-in piece in the catalog, run:

    node tools/character/split_friends.mjs

A test fails when the small files do not match the big ones. Shapes, weights and clothes pictures are exact copies; only the skin pictures of the cat and bear are smaller (2048 instead of 4096 pixels), and the snow pants and boots leave out their baked shadows.

PidgeonKitty keeps its own moves and results screen.

## Files

- `Aliens_ControlRig.blend`: open in Blender 5.1 or newer. All six bodies are inside, only the cat is shown. Pick a move in the Action editor.
- `aliens_motion.json`: 31 moves baked to the game's own bones (the 23 existing moves remade, 8 new).
- `clothes_fit.json`: how each catalog item follows the skin. `try/`: new items and their fit.
- `reports/`: the last result per item, `all.json` for the last full run.
- `six_friends.mp4`: all six characters, dressed, in the new moves, then today against new (made before the latest round of fitting).
- `tails.png`: the cape on kangaroo and tiger, and the twin tails on tiger, in moves with a lot of tail.
- `new_items.mp4`: held items, the two repaired catalog items and two brand-new test items, today against new.
- `AlienCat_ControlRig.blend`, `control_rig_motion.json`, `before_after.mp4`: the first test (cat, four moves), kept as it was.

## How it works

- **Moves** are written in `tools/character/control_rig/moves.py`: one function per move, for hips, chest, head, arms, feet, tail, antennae and eyes. Feet are locked, so lowering the hips bends the knees. Antennae and tail are a baked spring simulation.
- **Leg weights** (`components/snow360LegField.js`): one rule based on rest position, used for the body and every garment.
- **Clothes** (`components/snow360ClothesFit.js`), worked out while the preview or an outfit loads:
  - Cloth follows the skin right under it at the neck, shoulders and arms. How loosely is tried out per item, and only kept when it clearly helps without pulling the cloth out of shape.
  - Skirts, coat hems and capes blend widely across both legs. Trouser legs, socks and boots follow their own leg.
  - Skin safely under solid cloth is not drawn, and near the edge of that area it steps back by up to 8 mm (inner clothes 4 mm). Where cloth slides away in some move, and under see-through cloth, the skin stays.
  - Hats and bows hold the antennae they enclose, as firmly as that item needs.
  - Where big arm moves would still pull the cloth through the skin (capes, stiff sleeves), both arms join in a little less in that move, mostly 12 to 32%. Board grabs are left alone.
  - The penguin's feet are tucked in while it wears boots or shoes.
- **Held items** (`check_held.mjs`): in moves where the item would dip into the body, the holding arm joins in less, or holds it a little further out or forward (the flag, clear of the koala's ears). The other arm does the full move.
- Arm shape keys (`Shoulder_Lift_*`, `Wave_Round`, `Corrective_*`) were made for the old weights, so they stay at their resting value.

In the preview, left is the game as it was before, right is the new version. Tables below say "game now" for the old one.

## Rebuild the rig and moves (run in the repo root)

    node tools/character/control_rig/dump_rig_data.mjs <temp>/all/cat alien-cat              # once per character
    blender -b --factory-startup -P tools/character/control_rig/build_control_rig.py -- <temp>/all art/character/control_rig
    node tools/character/control_rig/fit.mjs --all                                           # clothes again, for the new moves
    node tools/character/control_rig/publish.mjs                                             # into the game

Rebuilding overwrites `Aliens_ControlRig.blend` and `aliens_motion.json`, so save hand edits under another name. Hand edits in Blender are not baked to JSON on their own.

## Results of the last full run

172 catalog items: 117 fit great, 53 fit well, 2 to look at, 0 need fixing first. Covered skin that shows through, game now → new:

| Character | Items | Average over all moves | Worst moment, average over items | Items with a worst moment over 2% | Layered outfits, average over all moves |
| --- | --- | --- | --- | --- | --- |
| Cat | 159 | 1.08% → 0.22% | 2.15% → 0.72% | 65 → 7 | 1.06% → 0.36% |
| Bear | 159 | 0.88% → 0.21% | 1.92% → 0.70% | 49 → 8 | 0.72% → 0.31% |
| Penguin | 158 | 0.85% → 0.19% | 1.74% → 0.67% | 38 → 8 | 0.77% → 0.31% |
| Koala | 160 | 0.65% → 0.14% | 1.49% → 0.55% | 37 → 4 | 0.67% → 0.27% |
| Kangaroo | 160 | 0.72% → 0.16% | 1.54% → 0.58% | 41 → 7 | 0.77% → 0.31% |
| Tiger | 160 | 0.78% → 0.16% | 1.58% → 0.59% | 42 → 8 | 1.16% → 0.34% |

Of 956 character-and-item pairs, 331 improve by more than 1 point at their worst moment and 50 get worse, by at most 2.7 points. "Game now" is measured on the 23 moves it has, "new" on all 31, which include higher arms and deeper crouches.

48 more outfits, put together at random, were checked on the cat, penguin and tiger: 0.90% → 0.24%, 0.47% → 0.15% and 0.83% → 0.23% of the covered skin on average.

To look at (both looked fine in pictures of their hardest moment):

- Puffbeard Pirate Pants (`puffbeard-pants`), run, around the tail (bear, 7.6% of the covered skin): a very coarse mesh around the tail.
- Star Scrunch Warmers (`star-scrunch-warmers`), carve right, at the feet (penguin, 4.3% of the covered skin): at the penguin's bare toes.

Swinging hair and capes (`check_sway.mjs`, with the game's own spring), share of the swinging part that dips into the body at the worst moment:

| Part | Cat, bear, penguin, koala | Kangaroo, today's moves / new moves | Tiger, today's moves / new moves |
| --- | --- | --- | --- |
| Rose Ribbon twin tails | 0% | 0% / 0% | 1.6% / 2.6% (was 16.8% / 19.7%) |
| Demonette long hair | up to 1.7% | 3.3% / 3.0% (was 3.6% / 4.5%) | 4.0% / 5.0% (was 5.8% / 8.4%) |
| Crusader cape | up to 2.8% (was 5.4%) | 2.9% / 4.2% (was 4.7% / 14.8%) | 2.9% / 5.2% (was 4.2% / 12.4%) |

The kangaroo and the tiger have big tails. The game's spring (`components/snow360HairSway.js`) now knows where the tail is: hair and cloth keep a little room from it, and a cape that is modelled with the tail through it moves along with the tail there. `tails.png` shows both. Its settings `tailRoom`, `tailRide` and `tailIn` are at the top of that file, and any item with `Sway_` bones gets this by itself.

What the check does not cover: the balloon on its string, the live antenna swing, PidgeonKitty, and every possible outfit. Layers that rest on each other, such as hair on wings, are counted as touching even when it looks right.

## Repairs made in the game itself

`game_repairs.png` shows them before and after. The originals are in `originals/`; to undo one, copy it back to `public/models/`.

- `sakura-kimono.glb`: used a bone (`neutral_bone`) that Alien Cat and Alien Bear do not have, so it did not show on them.
- `galaxy-star-boots-*.glb`: one boot and one cuff were inside-out.
- `star-socks`, `star-scrunch-warmers`, `fluffy-cuff-warmers`, `fluffy-ankle-cuffs` (cat, bear, penguin): the star badges were inside-out.
- `butterfly-ballgown-*.glb`: solid cloth was marked see-through, so inner layers showed over outer ones.
- `nautical-doll-dress-*.glb`: the same; its solid part is now drawn as solid (the ship's wheel and sash were hidden), the lace stays sheer.
- `components/snow360RiderAnimator.js` and `Snow360SkinnedWardrobe.jsx`: every move reset the penguin's tucked feet, so they stuck out of low shoes. A test in `tests/snow360RiderAnimator.test.mjs` guards this. (`originals/*.before` are the versions from before.)

- `ugg-mocha-boots-*.glb` (not in the menu yet): the sheepskin was inside-out.
- `components/snow360HairSway.js`: hair and capes make room for the tail, see the swing table above. Two tests in `tests/snow360HairSway.test.mjs` guard this.
- `demonette-princess-hair-tiger.glb`: only its swing settings: the strand beside the tail keeps more room. The tail still comes out through the long hair, as modelled.
- `public/textures/snow64-*.png`: the game asked for three snow pictures that did not exist, so snowflakes were little squares. `tools/textures/make_snow_pictures.mjs` draws them. The third one (the flash) is only used if the obstacle models cannot load.
- `components/snow64ModelConfig.js`: four models that do not exist yet (rock, course marker, explosion shard and burst) are set to `null`, so the game no longer asks for them. To add one, put its path back.
- `components/Snow360StartupLoader.jsx` and `Snow64Welcome.jsx`: the loading screen drew itself again for every file that loaded, which sometimes gave the error "Maximum update depth exceeded".
- `components/CharacterViewer.jsx`: the "Loading character" label sat inside the 3D scene and could be removed twice, which gave an error on `/character`.

**From picture sheet 19** (`art/wardrobe_sheets/`), made with `node tools/wardrobe/repair_close_ups.mjs`. It starts from the files in `originals/close_ups/`; to undo one, copy it back to `public/models/`, then fit and publish it again.

- `icecream-hoodie-*.glb`: the picture held only the chocolate spots, so the fleece was black. It is cream now, like the hood.
- `rose-ribbon-leggings.glb`: one leg was folded over and lower. Both legs and the waist are new: the shape of the Pastel Leggings with this item's own pattern, lace and pearl roses.
- `scarlet-rose-boots.glb`: the boot's torn upper edge stuck out of the pink cuffs. It now ends inside the cuff.
- `demonette-princess-hair-*.glb`: a hidden inner layer went through the chest and came out in front. It is cut out.
- `cherry-chalet-boots.glb`, and the Rainbow and Panda snow pants and boots: baked shadows that do not match the shape made dark smudges on the white fur, so they are left out. For the snow pants and boots `split_friends.mjs` does this (`WRONG_SHADOWS` in `shapes.mjs`); the big wardrobe files still have them.
- Silver and gold on all clothes and held items were black, because the game has nothing for metal to reflect. `components/snow360MetalShine.js` gives them a small painted sky. Its colours are at the top of that file. Cloth is not changed by it.

Shape, pictures and movement of the items are otherwise unchanged. To look for such faults again:

    node tools/character/control_rig/repair_items.mjs --split                                    # only reports
    node tools/character/control_rig/repair_items.mjs --split --write C:/repaired                # writes repaired copies there

The jagged edge of the ballgown's ruffles is in the model itself. Smoothing it was tried in several strengths, but the purple layer then showed through the collar, so the dress was left as it is; it needs a new version of the model.
