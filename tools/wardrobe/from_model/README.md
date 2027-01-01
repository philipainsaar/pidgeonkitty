# From a .blend to clothes in the game

For outfits that must look like the user's own model. The shapes come from the model or are measured on it, the fabrics are new
pictures, and every piece gets a new, evenly spread pattern layout (UV). First used for the Crimson Ribbon Maid
(`../crimson_ribbon.mjs`). `W` is a work folder outside the repo; the .blend is only read, never saved.

| Step | Command | What it does |
| --- | --- | --- |
| 1 | `blender -b --factory-startup -noaudio --python take_out.py -- file.blend W` | shapes and old picture |
| 2 | `node body.mjs W` | measures the cat's body |
| 3 | `python fine.py W`, `areas.py W names`, `cut.py W names` | sorts the cloth by colour and cuts it along clean lines |
| 4 | `python warp.py W names` | gives the pieces the friends' round shape |
| 5 | `node less.mjs W name=24000` | fewer triangles |
| 6 | `python uv.py W names` | unfolds every area with little stretching (prints the stretch, 1 = none) |
| 7 | `python save_shape.py W ../../../art/wardrobe_shapes name=file-name` | writes the shape the kit loads with `modelOf` |
| - | `python tile.py W ../../../art/wardrobe_prints/<set>` | makes the fabric pictures in `W/codex` seamless |
| - | `blender -b --python show.py -- jobs.json` | pictures of one step, one colour per area |

What belongs to one outfit only and must be written again for the next: `rules.py` (which colour is where),
`classify_fn.py` (the colours of the old picture), the lists at the end of `warp.py` (where each piece sits) and the
special cases in `save_shape.py` (melted bows that are replaced by clean ones).

What worked in the end: for the Crimson Ribbon Maid everything is drawn anew with `outfit_kit.mjs` after the model, and
nothing of the model's own mesh is left. Its pieces are melted together: reshaped to a friend they leave ragged scraps that
poke through, and the colour borders in its old picture are smudged. So use these steps to look at a model and to measure it,
and draw every lock, ruffle and colour as its own piece with its own edge:

- Hair: photograph the model with a grid of head angles (side, high), read the edges of each lock from it, and give them to
  `leaf` in `crimson_ribbon.mjs`. Move the side locks outwards so that the friends' wide eyes stay free. Keep hair at least
  0.02 above the head, the friends have fur.
- `gores` makes cloth with straight-hanging folds, `spring` a lock of a twin tail.
- Bows and clips: `lie` (outfit_kit.mjs) lays them on top of the hair under them, bent softly, so nothing cuts through them.
- Ribbon ends on ruffles: `hang` in `crimson_ribbon.mjs` lays them on the cloth, from under the hem, in the middle of a pleat;
  ruffles under a pleated skirt must follow its pleats (`inner`), otherwise they come through between them.
- Hair that moves: `swing: { chains, hold }` for `addSwing`: every tail, ribbon and curl has a chain of its own, with a light
  `breeze` for when the friend stands still. What lies on top of each other must move the same way. Keep `boost` low and
  `damping` high (0.8 and 5), otherwise the hair twitches while the friend only breathes.
- A loose skirt that moves: `swing: { name, parts, bone: "Bone_001", skirt: { top, count: 8, settings: SKIRT } }`, as in
  `crimson_ribbon.mjs`. Knees and shoes push it out from within (`components/snow360SkirtRoom.js`, setting `legs`), the tail
  goes through. Hang it from the hips only (following the legs flips it in a crouch), keep `damping` high, start frills well
  under the skirt, and make the back stand out over the penguin's little tail (`behind`), or its tip looks like a tear. A finished
  skirt, also an old one, gets the same movement with `tools/wardrobe/moving_skirts.mjs`.
- A top that ends too high, so that a strip of tummy shows: `tools/wardrobe/let_down.mjs <in.glb> <out.glb> --front 0.35 --back 0.42
- A fluffy collar or a hood lying on the shoulders that comes apart at the neck when the head tips: `tools/wardrobe/rest_on_shoulders.mjs <in.glb> <out.glb>`, then `fit.mjs` and `publish.mjs`. Made for the cherry chalet suit. Look at it in the crouch and in the climb, there also with long hair.
- A cord or ribbon whose loose end floats beside the cloth: `tools/wardrobe/lay_down.mjs <in.glb> <out.glb> --box ...`, for every file of the item, then `fit.mjs` and `publish.mjs`. Made for the back cords of the nautical doll dress (`--box 0.2,0.42,0.5,0.76,-0.3,-0.1`).
  --from 0.52` lets its lower part down to a soft, even hem. Then run `fit.mjs`, `publish.mjs` and `measure_room.mjs` for it.
- Colours: soften the model's black and red. The user chose bright, neon-like pastels (lilac, pink, aqua).
- Baggy cloth (first used for the Floating Bubblegum Streetwear, `../floating_bubblegum.mjs`): `../draped_shapes.mjs` shapes wide
  trousers with folds that pile up on the shoes, a cropped tee with a big print, and a hoodie tied round the waist. Wide trousers get
  `overBoots: 0.1` in the catalog, then high boots stay inside the legs (`components/snow360Boots.js`).
- Garlands, bead chains and flower collars: `lies` with `addLying` (`../outfit_kit.mjs`) makes every flower a stiff piece of its own
  that lies on the clothes and gives way to the head and the arms (`components/snow360Garland.js`). Tied to the skin like cloth, petals
  tear apart at the neck. Judge them frame by frame in all moves, not only in still pictures.
- Goggles: made for the forehead; `components/snow360Goggles.js` puts them on a hat or over the eyes when the user chooses that in the
  Style Studio. A cap needs `overGoggles`, a wide hat `aboveGoggles` in the catalog, a new pair its id in that file.
- Real fabric: give every `fabric()` and `lacework()` the option `full: { high, puffy, dark, gloss, size }`, as in `../ribbon_doll.mjs`. It then has
  all pictures: colour, bumps of every size, shadow in the hollows and shine. `components/snow360ClothRelief.js` lights the bumps in the game's
  soft light, which hides them otherwise. Keep `high` for the single threads, and compare with the old picture from the same spot in the game.
- Clothes that were finished without these pictures: `../full_fabrics.mjs` adds them, shapes and colours stay (Durian Candy, Crimson Ribbon Maid,
  Floating Bubblegum, and the hair and shield of the Golden Maiden). Run it again after making one of these with its own script.
- Huge prints: one Codex picture (1536 x 1024) that meets itself left and right, laid round the body three times (`roundPrint` in
  `../daydream_sports.mjs`), so that a big motif sits on each side of a zip or on each leg. `gelPrint()` in `../outfit_kit.mjs` raises the
  bubbles in it and makes them glossy: read their places from the picture and list them.
- Trims and embroidered pictures: never paint them small on one big picture, they get blurry (hearts were 12 dots wide). `embroidered()` in
  `../outfit_kit.mjs` takes close-up photos of ribbons and motifs from Codex; ribbons repeat along the edge, motifs are small patches on
  the cloth (`patches()` in `../golden_maiden.mjs`). Cloth photos of hair: use only the single hairs, wide light streaks look like straw.
- Lace: ask Codex for one straight strip of thick lace on pure blue (#0000ff), with its own light and shade, and cut the blue out. Thin white lines
  on see-through tulle looked flat, the user did not like it. Lay it in small gathers that stand away from the cloth, narrow on coloured ruffles.
- Glitter: `glitter: { across, down, share, bright, threads }` for a material (flakes per picture across and down, how many, how bright, 1 = only on
  the threads), drawn by `components/snow360Glitter.js`. White sparkles do not show on pastel cloth, so the flakes are pink, lilac and aqua.
- Rainbow foil (first used for Neon Sugar Punk, `../neon_sugar_punk.mjs`): `foil: { shift, shine }` for a material, drawn by `components/snow360Foil.js`. It starts
  from the colour of the picture, so chosen colours work. Neon trims: `glow`, a little of their own colour as light.
- Clear holographic vinyl: `foil: { ..., clear: [middle, edge] }`, with `glitter: { ..., round: 1 }`. Everything under it is seen: the fur, inner cuffs, the edge of a
  glove. So keep inner parts short, give soles a solid core, and look at the clap, the ring climb and long gloves from other sets.
- One huge print round a whole shirt: `allRound()` in the same file, from three Codex pictures (front, back, sides). Round armholes: the strap and the body are
  filled up to an oval (`hole()`) by a ring of the same print, and one closed binding goes round. Two bindings that meet leave a corner.
- Spikes: the three long ones of a choker must fit into the opening of the jacket, the others lie down under it (`CardiganOn_Fit`). Spiky hair is combed back behind
  the antennas; its material is called `..._SwingSpikes`, then goggles do not go round the spikes.
- Shared small parts: stitches, caps and goggles in `../sewn_shapes.mjs`; buckles, studs, spikes, chains, padded pieces, the tank top and
  prints that go all round (`allRound()`, `landscape()`) in `../foil_shapes.mjs`; snug shorts in `../draped_shapes.mjs`.
- Pixel prints (first used for Pastel Cyberdream, `../pastel_cyberdream.mjs`): `gelPrint({ tiles })` turns every square of a drawn pixel picture into a small dome of
  gel. On clear cloth, `world()` and `pixelVinyl()` lay out a little game scene in squares, and `pixels()` stands figures on it. Where an arm bends, raised squares
  drift apart, so the same figure is also printed flat into the clear cloth below (`printed_()`). White squares do not show on white fur.
- Loose sleeves over other tops: slot `scarf`, and the id in `OVER` and `SLEEVES` of `components/snow360OverLayer.js`. They press only what moves with the arm.
- A cropped top whose hem lifts with the arm: `this.rooted = { still: (p) => ... }` in the item keeps its lower part with the body.
- Hard armour (first used for Neon Surf Guardian, `../neon_surf_guardian.mjs`): `plate_shapes.mjs` puts plates with round edges, rims, walls and knobs on any surface,
  drawn as an outline in centimetres. A plate that folds over itself needs its own `centre`. `closedUp()` sews a shape together before `light()`, or fine dark cracks
  show in flat places, such as soles.
- Several looks of one outfit: one list `LOOKS` and `item(id, slot, make)`, so that a mended shape is mended in all of them.
- An edge of a glove or sleeve that touches the side facing the body is pulled into a spike when the arm lifts, because the game takes over the movement of the
  nearest skin (`snow360ClothesFit.js`). Let it begin lower there (`under(q)`); changing the weights in the file does not help.
- Neon signs that glow (first used for Neon Daydream, `../neon_daydream.mjs`): give a material `neon` in the item's material list; `components/snow360Neon.js` draws it as light. A sign has three
  parts: the bright tube, the air round it and the pool of light on the ground below. It keeps its own colours when the item gets another colour. A sign on a shin is only seen when it is large.
- Faces on clothes: the user wants thin, crisp letters as in a typed emoji (> ᵕ <, •⩊•), not raised lines. `inlay()` in `../daydream_shapes.mjs` cuts letters from
  `art/wardrobe_prints/neon-daydream/emoji_letters.json` into the front of a sweet or a cushion. Letters only laid on top sink in when a friend bends, because the game moves small loose pieces by themselves.
- Cut jewels, crystals, stained glass and pearls (first used for Pastel Prism Guardian, `../pastel_prism.mjs`): `../prism_shapes.mjs`. A plate that bends round the body in a V needs `spine` in `plate()`,
  or it gets a fold in the middle. Metal wires stay round (8 sides, not simplified): thinned out wires show edges and dark kinks.
- An outfit in strong colours from the same shapes: `bold_prints.py` turns and deepens the drawn pictures, and `STRONG` in `../pastel_prism.mjs` holds the other colours. The shapes stay the same, point by point. The game's light
  washes colours out, so jewels and prints must be darker in the file than they should look. The inside of a guard needs a light colour, a dark one looks like a hole.
- A body armour that ends in a point over its skirt: both ids in `OVER_SKIRT` of `components/snow360LayerRoom.js`.
- Gloves under shoulder pads: put the pads in `PADS` of `components/snow360OverLayer.js`, or the gloves are pressed flat.
- An open cardigan or jacket over other tops: put it in the slot `scarf` and its id in `OVER` of `components/snow360OverLayer.js`, then
  every top, suit and glove under it lies flat. Look at it over the thick hoodies, also in moves.
- Thick rubber prints (first used for Pink Tide Graffiti, `../pink_tide.mjs`): `../puff_print.mjs` lets every shape with a dark outline in a drawn picture swell up, the cloth beside it stays flat.
  `tide_prints.py` lays out the Codex pictures. The drawings need a clear dark outline round every shape. No readable words on clothes: the user wants graffiti shapes that spell nothing (separate figures with faces, an ice cream swirl and a cloud on a cone were tried in their place and liked less).
- Ribbons that hang from cuffs and ankle straps: a chain of `swing` may have a `bone` of its own (`addSwing()` in `../outfit_kit.mjs`). They hang straight down in every pose when `stiffness` is about
  `gravity` divided by the length of the ribbon; `backRoom: -9` keeps the rule for long hair off them, and a small `inward` keeps them out of the paw.
- A surfboard looks best in the paw (`held/...`): on the back long hair hides it.
- Short hair with depth (first used for Pink Surf Daydream, `../surf_daydream.mjs`): smooth locks on a round shell look like a cap. `lock()` lets every lock run from one curl over places on the head; its body ends early and finer hairs go on from it.
  `covered()` works out how much light reaches each place between the locks and darkens the gaps, and only the middle of a lock shines: that is what gives depth. Peach and orange hair turns brown in such shadows, so `dusk` gives it pink ones.
- A star like the one on the foreheads of the friends: `starBand()` there (straight sides, sharp inner corners, round points, a flat band). It is made lower than it should look (`tall`), because the game stretches the heads upwards (`components/snow360HeadShape.js`).
- Small things that must keep their shape in every move, such as a bow of laces: `asOne` in `finish()` of `../outfit_kit.mjs`. Embroidery that stands up from towel cloth: `raised`, `stitch`, `coarse` and `strong` in `../puff_print.mjs`; `surf_prints.py` makes the pictures for it.
- Dolphins, swimming rings, lemon slices, shells, starfish and pearls for clear soles and hems: `../sea_friends.mjs`.
- Clear soles and other thick gel or glass: `gel` in the material options of `../outfit_kit.mjs`, drawn by `components/snow360Gel.js`: reflections of a window, colour that gathers along the edges, a bright and a dark line on the rim.
  Keep `thick` low (0.12), so what floats in it stays bright, and put a second, deeper coloured gel into the lip (`order: -1`, drawn first, like the air bubbles). A picture inside gets `core` and `deep`, so it lies behind the surface. A side wall that bulges catches the long light.
- Long hair that is cut straight (first used for Pink Graffiti Pop Girl, `../pop_girl.mjs`): the game rounds the heads (`components/snow360HeadShape.js`), so the hair is shaped against that and only looks straight in the game. What hangs free swings with `tailRoom: -9, backRoom: -9`.
- Real sequins from a drawn picture, one light each: `../sequin_cloth.mjs`. Tufted wool from a drawn picture: `fur` over `../puff_print.mjs`.
- Every part gets a drawn picture, also zips, seams, hair clips, cords and stones: the user looks for it. `SMALL` in `../small_cloth.mjs` has close-ups in shades of white, so the part keeps its colour; `emblem()` lays a drawn motif exactly on a cushion of the same shape.
- Balls to play with: `../ball_cloth.mjs` works out seams, dots and bumps for every spot of a ball, so nothing is stretched. They lie in the right paw (`held/...`), a third as high as the friend's body or smaller. A small cage of loops at the wrist was tried first: nobody saw what the ball was.
- `gel` hides `glitter`. Glittery clear plastic: `foil: { clear: [...] }` with `glitter`.
- Flat pictures for clothes from a picture maker (first used for Pink Surf Pop, `../surf_pop.mjs`): hand it a grey layout of the strips and a drawing of the whole look; `surf_pop_cloth.py` cuts the sheet up, finds what stands out from the cloth (`<name>-raised.webp`) and works out where each strip lies. A fold of the picture has to lie on a row or column of the cloth's mesh, or it smears.
- Foam and towel loops that stand up while everything else raised shines: `foam` in `../puff_print.mjs`.
- A sleeve seam that stays closed when the arm pushes or climbs: `joined` in `finish()` and `across` in the materials of `../outfit_kit.mjs`; everything at one place of the seam then moves alike.
- Shoes need drawn pictures too, on sides, toe, heel, tongue and socks: plain leather and mesh read as "no texture". The main figure belongs a little in front of the middle of the side.
- A piece that is wider than its strip needs more plain cloth at both sides of the picture (`beside` in `surf_pop_cloth.py`): mirrored at the edge, the cloth shows folds at the seams and cut-off ends of the nearest motif. Look at the sides too, not only at front and back.
