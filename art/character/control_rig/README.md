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
    node tools/character/control_rig/fit.mjs --all --sleeves                                      # only find arms that push through sleeves in the clap (about a minute)

One item takes about 10 to 40 seconds. It is fitted to all six characters and all 55 moves, then checked at other moments than the ones it was fitted on, alone and with other clothes. The report says in words how it went:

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

`publish.mjs` writes two files into `public/models/`: `snow360-moves.glb` (all moves, 113 now, one file for all six) and `snow360-clothes-fit.json` (how each item follows the skin). The item files themselves are not changed by it. A test fails when the published fit is older than `clothes_fit.json`.

| File in `components/` | What it does |
| --- | --- |
| `useSnow360Character.js` | a friend with its moves, the same for the ride, the welcome screen, Style Studio and `/character` |
| `snow360Moves.js` | the moves, plus each friend's own eyelids |
| `snow360Dressing.js` | puts an outfit on. The fit is worked out in the background (`snow360FitWorker.js`, `snow360OutfitFit.js`); the old outfit stays on until then. Very detailed clothes appear in a simple version first |
| `snow360LegField.js`, `snow360ClothesFit.js`, `snow360PoseShapes.js` | the rules themselves. The preview and the checks use the same files |
| `snow360LayerRoom.js` | room between a top and the shorts, pants or skirt it is worn with, and a belt round them: the inner garment is pressed flat where it is covered, the outer one gives way for the rest, and the two move together there. Which one is the inner one says `snow360WearOrder.js`. Of a top tucked into shorts, pants or a see-through skirt only the upper end is drawn; a skirt that does not swing hangs under the tail as it does beside it (`evenBack`, or its hem would follow the feet in a crouch); a skirt under a top swings from the hem of the top on; a belt gathers what it lies on. Shorts always go under a skirt, and the pair in `OVER_SKIRT` keeps its corset outside. For outfits saved without an order, tops hang over shorts, the thin shirts in `TUCKED` go into shorts that stand further out, and all go into skirts. `check_wear.mjs` measures its layered sets without this step |
| `snow360WearOrder.js` | the piece that was put on last lies outside: an outfit keeps the order in which top, shorts and skirt were put on (`order`, saved with it), and `topLies()` tells whether the top lies over or is tucked in |
| `snow360ArmLayer.js` | arms that do something of their own while the legs walk or run on: waving and clapping (`ON_THE_GO` in `snow360OpenMoves.js` says which arms). They come out of the standing move; legs, feet and tail know nothing of it. On the way the wave is a bigger one, out to the side (`WAVES`), because a walking friend is seen from behind |
| `snow360PoseLayers.js` | arms join in less where clothes or a held item need it; a high arm leans out beside the round cheeks |
| `snow360HeadShape.js` | the round heads: for each friend one soft reshaping of itself and everything it wears |
| `snow360MetalShine.js` | silver and gold on clothes and held items reflect a small painted sky, so they shine |
| `snow360AntennaSpring.js` | bouncy antennae: they nod on a landing, lag in a turn and stay quiet on bumpy snow, always at the same length. Settings at the top of the file |
| `snow360Antennae.js` | where the antennae come out of each head, or out of the hat over it. They bend there, so the part you see never gets shorter. Each has a row of seven small bones of its own (`Stalk_L_1` ... `Stalk_R_7`), made when a friend is loaded. Low down only the skin of the stalk itself goes along (`BESIDE`), what is next to it belongs to the head and the ears; the model files, the moves and the fit do not know them. `folded` = which way the ball points when it lies on the head, for each friend |
| `snow360SoftBend.js` | ears and antennae bend when something touches them, and ease up again, an ear with its tip first, an antenna in one round curve with its ball kept round: the snow in a headstand or a roll, or something low overhead. For low things (a branch, a beam, a doorway) put their boxes in `character.userData.snow360Above`, in the world. Folded over, they need 8 cm over the head; lower than that a friend has to duck |
| `snow360Ears.js` | ears with two bones each, one for the ear and one for its tip, made when a friend is loaded. The model files and the fit do not know them. The ears of tiger, kangaroo and koala are pieces of their own (`apart`): there only the ear turns, not the head under it, and its fold begins inside the head (`OWN`) |
| `snow360SnowFold.js` | headstand and roll: ears and antennae lie on the snow (`snow360SoftBend.js`), everything else (hats, hair, tails, capes, the head) is pressed flat where it meets the snow. New clothes do this by themselves |
| `snow360FriendMoments.js` | which move comes when: waves on the welcome screen, a twirl for a new piece, a giggle after saving, a yawn after 40 to 50 quiet seconds, a cheer and a clap after a great run. Also what counts as a great run |
| `snow360FinishCamera.js`, `app/snow360-finish.css` | the friend beside the results |

**Small files.** The game does not load the big `public/models/alien-<friend>-wardrobe.glb` files. It loads `public/models/friends/`: each friend alone, and each built-in piece (Rainbow, Panda, tee, shorts, scarf, tutu, snow skirt) only when it is worn. The big files stay as the source, also for the tools here. After changing one of them, or a built-in piece in the catalog, run:

    node tools/character/split_friends.mjs

**The round heads.** The big files, all clothes and the tools here keep the head the friends were modelled with, so new clothes are made and fitted as always. `split_friends.mjs` gives the small files their round heads (`tools/character/head_shape.mjs`), and the game gives the same shape to each piece while it dresses a friend. The preview on port 8766 therefore still shows the old heads. To change a shape, edit the numbers of that friend at the top of `components/snow360HeadShape.js` and run `split_friends.mjs`.

**The fur and faces.** In `tools/character/`, in this order: `face_shapes.mjs` (noses, glass eyes), `plush_skins.mjs` (all colours, also of the eyelids), `split_friends.mjs`. Then delete the pictures in `public/models/friends/` that no file uses; a test names them.

A test fails when the small files do not match the big ones. Except for that head, shapes, weights and clothes pictures are exact copies; only the skin pictures of the cat and bear are smaller (2048 instead of 4096 pixels), and the snow pants and boots leave out their baked shadows.

**Clap, headstand and roll.** Friends do these by themselves on the welcome screen, clap after a great run, and all three are in the list in Style Studio. `likesMove()` in `snow360FriendMoments.js` leaves out what does not go together: with something in the paw they do none of the three, and in a hard helmet or with horns (`HARD`) they only clap. A new hard hat needs its name there. After a run the friend stands on the board, so there it only claps. On sloping snow, set `character.userData.snow360Ground` to a function (x, z) => height; a game that takes the friend along the slope by itself while it rolls also sets `character.userData.snow360Rolls = true`. When a roll takes the friend away from its place, the camera of the welcome screen and Style Studio goes along.

**Getting about.** Moves for a world to walk around in: walk, jump (three parts), crouch, tiptoe, crawl, climb a wall, hold on to a ledge, climb over it; sit, pick up, carry, put down, push; swim, tread water, glide. In the snow meadow (`/meadow`, see below) a friend walks about with them; the moves are in the list of Style Studio (those that need no wall) and on `/character` (all). `components/snow360OpenMoves.js` says how fast each one travels, how far the wall is and how high the edge, where a carried thing is and how deep the water, so that paws and feet stay where they are put down:

| Move | How to use it |
| --- | --- |
| `Walk` | 0.40 m a second, a soft waddle for small steps. Faster: play it faster by the same factor. The start of a run keeps the old `Run`, the friends hurry there |
| `Trot` | 1.38 m a second, a brisk bouncy walk: the usual walk in the meadow |
| `Scamper` | 3.24 m a second, a real run: both feet are off the snow between the long leaps |
| `Walk_Back` | 0.76 m a second, steps backwards; it peeks over one shoulder and then over the other. Eight steps, played forwards |
| `Roll_Forward`, `Roll_Backward` | once, head over heels on the way: out of a walk or a run, and out of `Walk_Back`. In place, the game moves the friend on; `ROLLS(speed)` says how many seconds it takes |
| `Jump_Start`, `Jump_Air`, `Jump_Land` | once, as long as it is in the air, once. The game moves the friend up and down |
| `Flip_Forward`, `Flip_Backward`, `Headstand_Air` | once, in the air: head over heels, and half a cartwheel that hangs upside down for a while. They turn round the belly and stay in place; how fast each part is played is up to the game (`IN_THE_AIR`) |
| `Crouch_Idle`, `Crouch_Walk` | 0.26 m a second. The head is 17 cm lower than standing |
| `Crawl` | 0.22 m a second. The head is 36 cm lower than standing: the way under low things. Give those things to `character.userData.snow360Above`, then ears and antennae bend out of the way |
| `Climb_Wall` | the wall is 0.42 m in front; the game moves the friend up, 0.19 m a second. Down: `animator.setSpeed` with a number below 0 plays it backwards |
| `Climb_Fast` | the same nearly as fast as it runs, 1.4 m in one round: a short grab, one paw and the other foot at a time, and a long leap to the next |
| `Ledge_Hold`, `Ledge_Up` | the edge is 0.64 m above the friend's feet, at its chin: higher the short arms do not reach. After `Ledge_Up` (once) set the friend 0.64 m higher and 0.75 m further on, and play the next move without a fade |
| `Sit_Down`, `Sit_Idle`, `Stand_Up` | once, as long as it sits, once. On a bench: put the friend's place on top of it, near its front |
| `Pick_Up`, `Carry_Idle`, `Carry_Walk`, `Put_Down` | the thing (up to 0.46 m wide) stands 0.54 m in front. `Pick_Up` once, then stand or walk with it, 0.57 m a second, and `Put_Down` once. While it is held its middle is at `carriedPlace(character)`; `CARRY` says from when to when |
| `Carry_Run`, `Carry_Low` | the same thing in its arms: running, 3.00 m a second, and ducked under something low, 0.33 m a second. In `Carry_Low` the thing is held lower, so that it stays clear of the chin |
| `Carry_Jump_Start`, `Carry_Jump_Air`, `Carry_Jump_Land` | jumps with it: the same times as `Jump_Start`, `Jump_Air`, `Jump_Land` |
| `Carry_Glide` | sails with it: tipped forward, feet trailing, the thing level under its chin. Then `Carry_Jump_Land` |
| `Carry_Swim`, `Carry_Float` | swims, or treads water, with something floating between its paws: 0.42 m and 0.52 m below the surface (`WATER`) |
| `Ring_Climb` | over the edge of a floating ring, once: starts `RING.back` before its middle and `RING.up` below its lowest point; both paws on it, a pull, its tummy over it, round and down into the seat. Meanwhile the game tips the ring (`ringTilt`) and turns the friend (`RING.turns`) |
| `Ring_Sit`, `Ring_Paddle`, `Ring_Carry` | in the ring: the friend's place is the middle of it, `SITS` above its lowest point |
| `Ring_Whee` | in the ring on the water slide: both paws up, hurray |
| `Skate`, `Skate_Glide`, `Skate_Spin` | on the ice: pushes with one foot and then the other (two pushes in 1.25 s); glides with its arms out for as long as it likes; whirls round three times, once. The game moves the friend, and lifts it by `BLADE` where it wears blades |
| `Give_Gift`, `Get_Gift` | two friends face each other, `GIVE.apart` from paw to paw: one holds the present out, the other takes it during `GIVE.over` (parts of the move) |
| `Hug_Gift` | hugs the present it was given, once |
| `Slide_Down`, `Swing`, `Sledge_Sit` | sitting on something that moves: the friend's place is the seat, `SEAT_HIGH` above its feet. In `Swing` the paws are where the ropes are |
| `Drink_Tea` | standing, a cup in both paws, one draught; in between the usual carrying moves |
| `Sit_Drink`, `Sit_Eat` | the same sitting on a cushion or a stool, and one bite of a piece of cake |
| `Sit_Wave`, `Sit_Clap`, `Sit_Dance` | the wave, the clap and the dance while sitting, as long and in the same time as the standing ones |
| `Hug_Friend`, `High_Five` | for two, once: both play the same one at the same moment, face to face, `PAIRS.apart` (1.3 m) from each other. The leap to each other and back is in the move. `meets` says when the arms close or the paws meet, `parts` from where a hug lets go early. With a hard helmet add `HELMET_ROOM` in the hug |
| `Bounce_Air` | in the air above the jelly, paws up |
| `Pull_Idle`, `Pull_Walk`, `Pull_Run`, `Pull_Low` | with the ropes of the sledge in both paws; the sledge stays `ROPE` behind |
| `Push`, `Push_Low` | 0.29 m a second, upright and ducked under something low. The thing begins 0.44 m in front and is no higher than the chin (0.6 m), or round: a snowball 1 m high begins at 0.36 m |
| `Push_Trot`, `Push_Run` | something light: jogging 1.01 m a second, running 2.93 m a second. For round things 0.9 to 1.16 m high, beginning at 0.36 m |
| `Push_Heavy` | something big and heavy, 0.26 m a second: a deep lean, slow hard steps. For round things 1.4 to 1.5 m high, beginning at 0.385 m |
| `Swim`, `Float_Idle` | the friend's place is 0.49 m and 0.66 m below the surface (`WATER`). Swim at about 0.45 m a second |
| `Swim_Fast` | front crawl, about 2.7 m a second, 0.47 m below the surface |
| `Dive_Down` | once, out of the swimming: a breath, head under, over it goes. Then one of the next three |
| `Dive_Swim`, `Dive_Dash` | under water: like a frog, about 1.5 m a second, and like a mermaid, about 3.2 m a second. The friend lies flat in the move and turns about its tummy; the game tips it down and up |
| `Dive_Idle` | under water, hovering: paws and feet stroke, looks about |
| `Water_Pop` | once, back at the surface: a big breath, shakes the drops out of its ears. 0.62 m below the surface |
| `Glide` | for as long as it sails through the air; then `Jump_Land` |

While the paws are busy (`NEEDS_PAWS`) a friend puts away what it holds and takes it out again afterwards. `tests/snow360OpenMoves.test.mjs` checks all of this for all six.

**The snow meadow** (`/`, the first page; the old address `/meadow` leads there): a place to walk around in with the friend and the clothes from Style Studio. The snowboard before the rainbow leads to the slope (`/snowboard`), and SNOW MEADOW on its start and pause screens leads back, beside the snowboard (`/#snowboard`). The meadow saves the clothes chosen in the tent, the friend that rides to the slope, and that the sound was turned off (`snow360-meadow-quiet`).

- `components/snow360Meadow.js`: the map in numbers: how high the snow is, the pond, blocks to climb or duck under, trees, gifts, the snowball. Change the place here; the tests notice a tunnel that is too low or a tree in the way.
- The way to the slope: `components/snow360Board.js` (numbers; `friend.board`) and `components/Snow360MeadowBoard.jsx` (the board, the rainbow, the clouds). `BOARD` in `snow360Meadow.js` says where it stands, `takeOff` is the small hill under it. When `friend.board.gone` is set, the page changes. `components/Snow360LetsGo.jsx` is on both pages: it gives the graphics memory back when a page is left; without it a browser is full after about five trips. `Prepares` in `Snow360Meadow.jsx` has all drawing programs made at once behind the loading screen, which halves the wait. `tests/snow360Board.test.mjs`, `tests/snow360Pages.test.mjs`.
- `components/snow360Explorer.js`: how a friend gets about. It knows no three.js: `step(dt, { x, z, run, jump, crouch, action, trick })` moves `place` and says which move to play (`move`) and what the action button does (`offer`). A move always plays as fast as the friend really gets on, so feet do not slide. `SPEED` says how fast it wants to go, `AMBLES` and `RUNS` when it changes from `Walk` to `Trot` to `Scamper`. For a much higher speed make longer steps in `moves.py`: playing a move faster looks hectic from about six steps a second. Climbing goes the same way: `SPEED.climb`, and `SPEED.scurry` with the run button, in `Climb_Fast`; then the friend also goes over the edge without waiting on it. On a ring over the snow (`SPEED.hover`, with the run button `SPEED.dash`) it is faster than running; `GRIP` says how soon the ring goes where it is steered, and water slows it down. Whatever has a `size` in the list of things can be picked up, carried, run, jumped and sailed with and taken under low places. It goes along into the pond too: where the friend has to swim it lets go of it, and it floats (`draughtOf` says how deep) until somebody swims there and takes it along. What has a `seat` in the map can be sat on, such as the ring: the friend climbs over its edge (with its arms full it hops), rows it over the pond, and over the snow it hovers (`HOVER`). Whatever has an `r` can be pushed: its `weight` (1 = a snowball of one metre, 0.15 = the striped ball, 6 = the big snowball) says how fast (`pushSpeed`), how quickly it gets going, how tight it turns, how far it rolls on when it is let go and what happens when two of them bump into each other. `tests/snow360Explorer.test.mjs` walks it all over the meadow.
- Rolling on the go and walking backwards (in `snow360Explorer.js`): `back` in the input says that the friend is steered towards the camera. Then it walks backwards and keeps looking ahead; with the run button, on a slide or with the stick pulled all the way it turns round instead. The roll button while it walks or runs starts the mode `tumble`: forwards out of a walk or a run, backwards out of steps backwards, and it goes on without stopping. `clear` looks whether there is room; if not, the wish waits up to two seconds. Standing still it is the old `Roll_Over`. With something in the arms it does not roll, and only what is carried or low (`Carry_Walk`, `Crouch_Walk`, `Crawl`) is played backwards. In the tuck the hips go no lower than in `Roll_Over`: 2 cm more and shins came through leg guards and boots. On a slide it rolls along the slide, up and down and round every bend: `onward` is the way of a roll over hills and slides, `free` says whether there is room, and `toys.along` goes on along the same slide. The standing roll (`Roll_Over`, 1.05 m there and back, `rolledFar`) follows that way too: `friend.rolls` says where the body is meanwhile. The ground under a roll is `friend.under(x, z)`, on a slide always the slide itself: `floor` finds the snow far below as soon as the slide rises by more than one step, and the friend fell through. On its head it stands across a slide, so that long ears lie along it. `tests/snow360Rolling.test.mjs` rolls all over the meadow.
- `components/snow360Neighbours.js` and `components/Snow360MeadowNeighbour.jsx`: the other five friends. Each stands at its home (`homesFor`), waves once when the steered friend comes, does along what it shows (see below) and wishes for a present (`PRESENTS`: what is in it and is worn afterwards). With all five given there is a party, then the page offers new gifts.
- Waving and clapping on the go: with the wave or clap button while it walks, runs, walks backwards or hops, `friend.arms` lists what the arms do (`share`, `weight`, `wide`) and the walk goes on just as fast; the animator lays them on with `setArms`. Begun standing, the same wave goes on when it walks off. Ducking, rolling, swimming or something in both arms ends it. Friends near by answer, and its head turns to them (`friend.looks`). Dance and headstand still need a standing friend. `tests/snow360OnTheGo.test.mjs`.
- Tricks in the air (in `snow360Explorer.js`): the roll button in a jump is a flip, forwards or, out of a jump backwards, backwards; the headstand button turns the friend upside down and it hangs there for as long as there is time; waving and clapping begin at once. `falls` looks how long it is still in the air the way it goes now, and `turnsOver` plays the move so fast that the feet are down again just before it lands, so a trick on a high jelly is a long one. Asked for late, a jump gets one little lift (`lifted`); right above the snow the wish waits and is done there. `airy` looks for room: with a wall in front it flips backwards, with none it only jumps. Gliding works too, near the ground it hops up for it. With something in both arms it only jumps. The flip on every second high jelly bounce is the same move. `friend.flip` says what goes on. `tests/snow360AirTricks.test.mjs`.
- Rolling with the run button is faster than running (`SPEED.roll`), where there is room; after it the friend eases into its run.
- Doing things together: whoever is nearer than `TOGETHER` (4 m) turns to the steered friend and joins in with the wave, clap, dance, roll and headstand. Clap and dance run in the same time; a roll goes side by side, and where there is no room the friend claps instead. Who sits does it sitting (`SEATED`), or gets up for roll and headstand and sits down again. Who holds something puts it away meanwhile; who rides on the sledge cheers. The camera goes to the side so that both faces show. Every new trick works by itself; for one that can be done sitting add a line to `SEATED`.
- A hug and a high five (keys 6 and 7, two buttons that show only near a friend): `partner` in `snow360Neighbours.js` picks the nearest one, `meets` in `snow360Explorer.js` walks there and round it if something is in the way, then both begin at once (mode `pair`). Who sits gets up, who rides on the sledge hops off, the others near clap. Steering away in the middle of a hug lets go.
- Nobody stays in the water: a friend gets off the sledge on its dry side (`beside`), and whoever is in the water all the same, when the ice melts for example, swims to the nearest shore (`shore` in `snow360Explorer.js`), hops out and shakes itself (mode `paddle`).
- The sign of the bubble tea café has no words but tells small stories, as pictures made of characters (ASCII art) with kaomoji and tapioca pearls: pearls rain into a cup, are sipped through a straw, ride by on a train, and everybody sleeps on them. `components/snow360CafeSign.js` holds them (`SCENES`, 41 x 5 characters each; `draw(p, { t, beat })` types with `p.text`, `p.face`, `p.pearl`), all drawn as lines, never typed. `SIGN` in `Snow360MeadowTreats.jsx` paints them 8 times a second while the sign is in view, over two layers of bubbles that drift at different speeds. A new story is one more entry in `SCENES`. `tests/snow360CafeSign.test.mjs`.
- The bubble tea glasses and the big cup on the café's roof wear kaomoji that move and change: `components/snow360CupFaces.js` holds the faces (`FACES`: two pictures each, drawn as lines, because many phones have no letters for these signs) and what makes them change (`createCupFace`: by itself, and when a cup is taken along, given away or drunk). A new face is one more line in `FACES`; keep it within 86 x 43 from its middle, or it slips round the glass. `tests/snow360CupFaces.test.mjs`.
- The goal, the hoop and their balls: `components/snow360BallGames.js` (numbers; `friend.sports`; tests in `tests/snow360BallGames.test.mjs`) and `components/Snow360MeadowGoals.jsx` (posts, nets, the heart with its face, the balls). `SPORTS` in `snow360Meadow.js` says where they stand. The three balls (`public/models/meadow`, made with `tools/wardrobe/pop_girl.mjs`) are things of the meadow (`play` in `createThings`), not things to wear: they roll along before whoever runs into them (`rollsAbout`), the two big ones are picked up, carried in both arms (the arms of `Throw_Ball` at `HUGS.share` over the `Carry_` moves) and put down again, and hop home after a shot. The moves are `Kick_Ball` and `Throw_Ball`: when the foot meets the ball and when it leaves the paws stands in `KICK` and `THROW` and must fit to `KICKS` and `THROWS` in `moves.py`. Every shot goes in; from farther away (`WORTH`) it earns more trick stars.
- Tennis: `components/snow360Tennis.js` (numbers; `friend.tennis`; tests in `tests/snow360Tennis.test.mjs`) and `components/Snow360MeadowTennis.jsx` (the cloud, the net with ten pearls that are the score, the candy canes and snow pearls round the court, the racket, the ball). It is a whole match: one runs with the usual controls to the small star, presses (`action` or `jump`), and steers where the ball shall fly while the racket swings; the last half step goes by itself (`RUNNER`), when to press is generous (`RALLY.early`), five points win (`MATCH`). The cloud hops to the ball (`CLOUD`), breathes it in, has it in its cheeks and spits it out (phases `out`, `sucks`, `in`, `spat`); a ball it could not reach it breathes in from behind (`over`, `turns`). No lines are painted on the snow. At the edge of the court one stops; whoever pushes on outwards leaves. The moves are `Tennis_Ready` (between two strokes) and `Tennis_Swing`: when and where the racket meets the ball stands in `STROKE` and must fit to `STROKES` in `moves.py`; how the racket is held on the way is `HOLDS` in the drawing. What all of this is made of (cushions, ropes, candy canes, faces) is in `components/Snow360MeadowCandy.jsx`.
- `components/snow360Toys.js` and `components/Snow360MeadowToys.jsx`: the swing, two slides, the jellies to bounce on and the sledge, which takes a friend or two gifts along. Where they stand is in the map (`SWING`, `SLIDE`, `SPIRAL`, `JELLIES`, the sledge in the list of things). Both slides can also be walked on, from both ends; `components/Snow360MeadowSlides.jsx` draws them in the same rainbow. One goes down the waffle hill, the other from the last jelly round its pole. There one turn lies above the other, so `bed(x, z, near, y)` asks for the height too, and `levels` gives all of them. Whoever holds a direction there keeps running up or down (`leads`), and the camera circles half as fast as the friend.
- Hyper speed on the swing (key Q, a rainbow button): `components/snow360Sky.js` (`HYPER`, `FLIGHT`) and `components/Snow360MeadowSky.jsx`. `swings` lets the seat go higher and higher and then all the way round the beam; `powerOf` says how fast, the rainbow wheel shows it. Hopping off then waits (well under a second) for the moment in front of the beam where the seat is under the friend (`opens`), and flings it up, the faster the higher: mode `fling`, one somersault, then it sails by itself through the stars (`STARS` in the map: 4 to 7 m apart, lower and lower, never in a tree). Every star lifts a little; all ten in one flight make a big rainbow. A wind turns the friend round before the edge. What stands near the swing has to stay out of the big circle, and everything a friend can fly over needs its `top` in `round`; the tests check both. While the seat goes round, `character.userData.snow360Pull` tells hair and skirts which way they are pulled (outwards, not down). Everywhere else key Q rolls, like key 4: walking, running, backwards, standing, and in the air.
- The wavy water slide and the heart pool: `components/snow360WaterSlide.js` (the way, how fast the water runs, riding with and without a ring, the lift up), `components/Snow360MeadowWaters.jsx` (slide, rings, spray) and `components/Snow360MeadowPool.jsx` (basin, water, waterfall). Where it goes is `RAPIDS` in the map. For it the meadow grew: `MID` is its middle, `EDGE` how far it reaches. `tests/snow360WaterSlide.test.mjs`.
- The snowman: `components/snow360Snowman.js` and `components/Snow360MeadowSnowman.jsx`. Two small balls (`snow-0`, `snow-1`) grow while they are pushed; near `SNOWMAN` they hop into place, then the action button gives it a face, scarf and arms, and antennas. Then it is awake: looks, waves, dances along. Three sets of colours, one after the other.
- The changing tent: `components/snow360Tent.js` and `components/Snow360MeadowTent.jsx`, at `TENT`. "Change clothes" opens the wardrobe of Style Studio (`Snow360StyleStudioPanel.jsx` with `tent`) without leaving the meadow; Save keeps the clothes, X or Escape puts the old ones on again. The curtains close, open, and ta-da. Other shoes also change the prints.
- Stars for tricks: `components/snow360TrickStars.js`. Flips, waves in the air, long hangs, high bounces, the big splash and a pirouette earn stars (`TRICKS_OF_THE_AIR`), more for each one in a row (`WAITS` seconds in between, at most `MOST` each); friends near by cheer. `SPREE` stars in one row make a star shower. The number stays for this visit. What pops up has no words, only pictures: the trick, above it the ones before it in this row (`row`), below it the stars; the words are there for screen readers.
- All small pictures, on the slope and in the meadow, come from one list: `PICTURES` in `components/snow360Pictures.js`, drawn by `components/Snow360Picture.jsx`. A line there is an emoji, a sign with its colour (`{ text, color }`), or an own image from `public/images/pictures`. The slope tells the words of the game in pictures with `components/snow360SlopePictures.js`; the words stay in the page, unseen, for screen readers and for the music.
- The controls show no words and no keys: see-through glass buttons (`.s360-m-glass`) with a picture from the same list; `buttonPicture(label, kind)` says which one. The words stay as names for screen readers. Which key does what is behind the "i" in the menu, and there only: the lists are in `components/Snow360Controls.jsx`.
- The ice: `components/snow360Ice.js` and `components/Snow360MeadowIce.jsx`. When it gets dark a round piece of the pond (`ICE`) freezes from the middle, in the morning it melts. Who steps on it skates (`SKATES`: how fast, how long it glides, how well the blades hold), with golden blades under bare paws or any shoes; the action button is a spin. The friend whose home has `skates: true` walks there by `ICE.way`, skates and spins along, and goes home in the morning. Lamps and friends are mirrored in it by sums, not by drawing everything twice. What cannot float and is left on the ice is back at its first place in the morning.
- Swimming fast and diving: `components/snow360Dive.js` (`DIVES`: how fast, how far from the bottom and the surface). The run button swims `SPEED.dart`; crouch dives where the water is deep enough and then goes deeper, jump goes up, the stick steers level. Coming up fast it leaps like a dolphin, and jump while swimming fast does the same from the surface; crouch in a jump or while gliding over deep water is a dive head first. With something in its paws it stays on top. While it dives `friend.dives` is where its tummy is, and `friend.dips` is the word on the small phone button. At night the ice opens round it when it comes up. `tests/snow360Dive.test.mjs`.
- Under water: `components/snow360Deep.js` (`PLANTS`, the shoal of gummy fish) and `components/Snow360MeadowDeep.jsx` (clams with a pearl, corals, weed, fish, bubbles, light, the colour of the water). Fish flee from who swims fast and come to who hovers quietly. `UNDER` is 1 while the camera is under water; everything that looks different then reads it. How deep pond and pool are: `pit` of `POND` and `POOL` in the map. What only lies there (clams, shells, pebbles) needs level ground (last number in `BEDS`) and is put down so that its lowest point just touches what is drawn (`puts`, `bedAt`); the face on the tiles stays free (`onFace`).
- `components/Snow360MeadowJellies.jsx`: nine fruit jellies on macaron towers behind the hill, levels to leap up, with a golden star over the highest one. A leap finds the next jelly by itself. Their places and heights are in the map.
- `components/snow360Treats.js` and `components/Snow360MeadowTreats.jsx`: the bubble tea café and the picnic mat: cups to take, carry, drink and give to the other friends, places to sit, cakes eaten in three bites. What is empty or forgotten comes back by itself. `tests/snow360Treats.test.mjs`.
- `components/snow360MeadowDay.js`: day (210 s), dusk (45 s), night (150 s), dawn (45 s); `turn()` is the sun and moon button. `components/Snow360MeadowLamps.jsx`: strawberry lamps and string lights that glow at night. Only one of them is a real light, the one near the friend: a second one doubled the drawing time.
- `components/snow360MeadowSounds.js`: all sounds and the lullaby, made by the browser itself, without sound files. `LEVELS` says how loud each one is. Nothing sounds before the first touch or key, and nothing after the sound button was pressed.
- `components/Snow360MeadowFriend.jsx`: draws the friend, its tracks and puffs, carries the gift, moves the camera. `components/Snow360MeadowScenery.jsx`: snow, water, waffles, trees. `components/snow360Spots.js`: puffs, rings and soft shadows. `components/Snow360Meadow.jsx`: keys, touch and buttons.
- `components/snow360Prints.js`: tracks in the snow. The outline is measured from the real soles of the friend in whatever it wears; bare feet get the pads of that friend (`PADS_OF`), shoes a sole with a star. Hands (crawl), seat (sitting) and the furrow of the snowball are there too. A print stays `STAYS` = 10 seconds and then fills with snow in `FILLS` = 14 seconds. It is a flat picture with heights that is given depth while drawing. Never put a `break` into a loop of that drawing code: it made the graphics card hang for minutes. `tests/snow360Prints.test.mjs`.
- `components/snow360LookThrough.js`: trees and the waffle hill dissolve where they would hide the friend, and right in front of the camera.
- Another friend goes on where the last one stood: `leave()` of the explorer hands over the place, the gifts and the snowball, and the tracks stay until they have faded.
- With `next dev`, `window.snow360Meadow` holds the friend, the controls and the animator, to try things or to film.

PidgeonKitty keeps its own moves and results screen.

## Files

- `Aliens_ControlRig.blend`: open in Blender 5.3 (last built with it). All six bodies are inside, only the cat is shown. Pick a move in the Action editor.
- `aliens_motion.json`: 113 moves baked to the game's own bones (the 23 existing moves remade, 8 new, and on 2026-12-28 the clap, the headstand, the roll and 22 moves for getting about; on 2026-12-29 `Trot`, `Carry_Run`, `Carry_Low`, `Push_Low`, then `Push_Trot`, `Push_Run`, `Push_Heavy`, the three `Carry_Jump_` moves, `Carry_Glide`, then `Carry_Swim`, `Carry_Float` and the four `Ring_` moves, then the three `_Gift` moves, `Slide_Down`, `Swing`, `Sledge_Sit`, `Bounce_Air` and the four `Pull_` moves, then `Drink_Tea`, `Sit_Drink` and `Sit_Eat`, the three `Sit_` moves for joining in, `Hug_Friend` and `High_Five`; on 2026-12-30 `Walk_Back`, `Roll_Forward` and `Roll_Backward`, then `Flip_Forward`, `Flip_Backward` and `Headstand_Air`; on 2026-12-31 `Ring_Whee`, `Skate`, `Skate_Glide` and `Skate_Spin`, then `Swim_Fast`, the four `Dive_` moves and `Water_Pop`, then `Kick_Ball`, `Throw_Ball`, `Tennis_Ready` and `Tennis_Swing`; on 2027-01-02 `Climb_Fast`). The Blender file has the first 108, not yet the last five.
- `clothes_fit.json`: how each catalog item follows the skin. `try/`: new items and their fit.
- `reports/`: the last result per item, `all.json` for the last full run.
- `six_friends.mp4`: all six characters, dressed, in the new moves, then today against new (made before the latest round of fitting).
- `tails.png`: the cape on kangaroo and tiger, and the twin tails on tiger, in moves with a lot of tail.
- `new_items.mp4`: held items, the two repaired catalog items and two brand-new test items, today against new.
- `AlienCat_ControlRig.blend`, `control_rig_motion.json`, `before_after.mp4`: the first test (cat, four moves), kept as it was.

## How it works

- **Moves** are written in `tools/character/control_rig/moves.py`: one function per move, for hips, chest, head, arms, feet, tail, antennae and eyes. Feet are locked, so lowering the hips bends the knees. Antennae and tail are a baked spring simulation.
- **Arms** (`tools/character/control_rig/soft_arms.py`, `snow360LegField.js`): skin and sleeves are spread over shoulder, elbow and paw bones by their place at rest. In the clap the arm bends softly to where the pose wants the paw (`paw_L`, `paw_R`). In the crawl, the climb, on the ledge, with something in its arms and in the water the paw holds on to a place in the world (`place` = out, up, front in metres) while the body moves; out of reach, 0.20 m from the shoulder, it lets go, so the arm keeps its length (a test measures it; in the clap alone the arms get longer, that is how the paws meet). In all other moves the three turn as one piece, exactly as before.
- **On the snow** (`ON_SNOW` in `moves.py`): these moves are set down on the snow at every moment. `press` presses the head like a cushion, `sink` is how deep it lies. In the headstand a friend stands on its forehead, leaning a little over to the back (`tip`): right on the top of its head it would stand on its antennae, and the balls would lie in its face. The paws cannot reach the snow in a headstand: the arms are 0.27 m long and the head is far bigger. Even a head pressed to half its height does not bring them down, it only squashes the face.
- **Leg weights** (`components/snow360LegField.js`): one rule based on rest position, used for the body and every garment. The back of the neck (not its front) goes with the back and the seat around the tail with the hips, not with the head and the legs: otherwise a fold and a shelf show in the climb, the crawl and the crouch. After changing the rule check all clothes (`fit.mjs --all --check`).
- **Clothes** (`components/snow360ClothesFit.js`), worked out while the preview or an outfit loads:
  - A strap round a sleeve stays an even band when an arm reaches out (`holdBands`): all points across it move alike and the cloth right beside it goes along. Its material asks for it with `extras: { band: [x, y, z] }`, the way across the strap on the arm at x > 0; `split_friends.mjs` keeps that note. Sew such a strap as a real band beside the cuff: a wide patch still looks like a triangle, however evenly it moves.
  - Cloth follows the skin right under it at the neck, shoulders and arms. How loosely is tried out per item, and only kept when it clearly helps without pulling the cloth out of shape.
  - Small pieces sewn on (tufts of fluff, buttons, hearts, tassels) ride on the cloth next to them, not on the skin below (`sewn`). Otherwise a fluffy collar comes apart at the nape, where the skin changes from back to head.
  - Skirts, coat hems and capes blend widely across both legs. Trouser legs, socks and boots follow their own leg.
  - Skin safely under solid cloth is not drawn, and near the edge of that area it steps back by up to 8 mm (inner clothes 4 mm). Where cloth slides away in some move, and under see-through cloth, the skin stays.
  - Hats and bows hold the antennae they enclose, as firmly as that item needs. The game holds the antenna's bones, so it stays round when it bends; the check and the preview hold its points, which comes to the same in small swings.
  - Where big arm moves would still pull the cloth through the skin (capes, stiff sleeves), both arms join in a little less in that move, mostly 12 to 32%. Board grabs are left alone.
  - In the clap the round back of an arm would push through its sleeve, as coarse cloth cuts straight across it. `k` marks those points of the arms, one bit for each point in `components/snow360ArmPoints.js`. While both arms are in front (`CLAP_TIME`) they are not drawn, in every other move they are. New clothes get their `k` from `fit.mjs`; after a change to the arms or the clap run `--all --sleeves`, then `publish.mjs`.
  - The penguin's feet are tucked in while it wears boots or shoes.
- **Held items** (`check_held.mjs`): in moves where the item would dip into the body, the holding arm joins in less, or holds it a little further out or forward (the flag, clear of the koala's ears). The other arm does the full move.
- Arm shape keys (`Shoulder_Lift_*`, `Wave_Round`, `Corrective_*`) were made for the old weights, so they stay at their resting value.

In the preview, left is the game as it was before, right is the new version. Tables below say "game now" for the old one.

## Rebuild the rig and moves (run in the repo root)

    node tools/character/control_rig/dump_rig_data.mjs <temp>/all/cat alien-cat              # once per character
    blender -b --factory-startup -P tools/character/control_rig/build_control_rig.py -- <temp>/all art/character/control_rig
    node tools/character/control_rig/fit.mjs --all                                           # clothes again, for the new moves
    node tools/character/control_rig/publish.mjs                                             # into the game

The three moves of 2026-12-28 were only checked, not fitted again: `fit.mjs --all --check` with those moves, then settings for them were added by hand for the held items and for two jackets with very wide sleeves (`rainbow-jacket`, `panda-jacket`). A full `fit.mjs --all` works out the held items by itself, but not the two jackets: put `"Clap_Hands": 0.3` back into their `m` afterwards (a test reminds you).

The ten moves for getting about were only checked too, in the same way. Added by hand: how things are held in the walk, the jump and the tiptoe. In the crawl, the climb and on the ledge nothing is held, so there are no settings for those, although a new `fit.mjs` run may write some; they do no harm. `Scamper` was checked with all 210 items and needed nothing by hand; the closest call is the penguin in `star-scrunch-warmers` (4% at its feet).

Blender 5.1 and 5.3 give the same moves. Set `BLENDER_USER_RESOURCES` to an empty folder first: the script starts from factory settings, and without that Blender removes Python libraries of your own add-ons.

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
- Rainbow and Panda jacket (`Rainbow_Jacket`, `Panda_Jacket` in the six `alien-*-wardrobe.glb`): the sleeves ended 63 mm beyond the paws, so a wave or a clap showed an empty cuff. `tools/wardrobe/push_sleeves.mjs` pushed them back with cuff, strap and buttons (2026-12-29); it refuses a sleeve that is already pushed. Afterwards: `split_friends.mjs`, `fit.mjs`, `measure_room.mjs`, `publish.mjs`. The old jackets are in `originals/jacket-sleeves/` (the small files). The check says "Take a look" for the rainbow jacket (4.3%, before 3.6%): that is the collar under the chin, which did not change; with 9000 instead of 700 points it is 3.4% (before 3.3%).
- Rainbow jacket: it had no real collar, only a thin jagged edge that ran inside the neck in front and at the sides and stood 4 cm off behind, so fur came through. `tools/wardrobe/soft_collar.mjs --out <folder>` turns the edge into a soft roll that ends just under the fur, and takes the dark smudges out of its shadow picture (2026-12-29). It refuses a jacket that already has the roll. Order after remaking the jacket: `push_sleeves.mjs`, `soft_collar.mjs`, `clear_spots.mjs`, `tools/character/split_friends.mjs`, `fit.mjs rainbow-jacket`, `soft_collar.mjs --finish`, `publish.mjs`. The `--finish` step is needed after every fit of this jacket.
- Rainbow jacket: two dark round spots on the chest were the stored shadows of the hood's pompoms. `tools/wardrobe/clear_spots.mjs --out <folder>` takes them out of the shadow picture (2026-12-29); the shape stays, so no new fit.
- Rainbow jacket: its old painted cloth had flat black patches under the arms. `tools/wardrobe/rainbow_fabric.mjs --out <folder>` sews it from real cloth (photos in `art/wardrobe_prints/rainbow-puffer`): quilted satin with small stars, webbing straps, fluffy cuff edges, a gold zip and cream cords, each with colour, bumps, shadow and shine. The rainbow and a soft shade are colours per point; fit stays, so only `split_friends.mjs` and `fit.mjs rainbow-jacket --check` follow. Its old straps were wide patches aslant over the shoulder, a triangle in every reach; since 2026-12-30 they are even bands beside the cuff with a gold button on each end, and the fold they hid in the sleeve is smooth. It is the last step, after `clear_spots.mjs`, and refuses a jacket that has its new cloth already: `push_sleeves.mjs`, `soft_collar.mjs` and `clear_spots.mjs` need the older jacket of one cloth, which is in the Git history (`009541f`).
- `node tools/wardrobe/new_cloth.mjs <item or group> --out <folder>` sews older painted clothes anew from photographed fabrics with all pictures (`art/character/control_rig/originals/new-cloth` holds the old files). Same shape, bones and movement, plus small repairs from `mend_cloth.mjs` (room for ears, level hems into boots, round buttons, smooth sash ends). Sleeves carry a second pattern for reaching arms (`components/snow360ReachingSleeves.js`), so embroidery stays true in a clap.
- `node tools/wardrobe/soft_legs.mjs <items|all|leggings|legs> --out <folder> [--only cat|bear|penguin]` knits leggings, socks and leg warmers anew from photographed fabrics (`art/wardrobe_prints/legwear`; `cut_embroidery.mjs` cuts the embroidered motifs out of their photo). Embroidery and cuffs are parts with `extras.patch`: they go exactly with the cloth below. Worn together, `components/snow360LegLayers.js` keeps leggings under socks, both under leg warmers, and leggings under shorts.
- `node tools/wardrobe/soft_tops.mjs <items|all> --out <folder>` knits and sews the six knitted and felt tops anew from photographed fabrics (`art/wardrobe_prints/tops`; `cut_embroidery.mjs … --into tops` cuts the motifs out of their photos, `dye_knit.mjs` makes the wool and the checks). It starts from the older files in `originals/new-cloth`. Their older shoulder shapes are built in, so the skin alone moves the shoulders. `embroider.mjs` holds what it shares with `soft_legs.mjs`.
- `node tools/wardrobe/raise_prints.mjs <items|all> --from <folder with the older files> --out <folder>` keeps the look of an older printed outfit (shape, fit, colours) and only raises its print: roses, bows, lace, pearls and single hairs get bumps, shadow and shine; `neon` lets roses, bows and pearls glow like the Neon Signs, in lines along their petals and folds (part "print" of `components/snow360Neon.js`), `glow` is a softer light of its own; black dashes in painted lace are softened. Used for the Rose Ribbon outfit (`rose-ribbon-hair-cat` is the hair of one friend); a new outfit needs its materials in `CLOTHS`. The older files are in `originals/new-cloth`.
- `tools/wardrobe/raise_night.mjs` is the part of `raise_prints.mjs` for dark clothes with painted light (`night` in `CLOTHS`): painted silver becomes metal, gems and bright paint give their own light (white hot where the paint is nearly white), black stays black, and black hair gets single hairs with a violet shine. Used for the Demonette Princess outfit (`demonette-princess-hair-cat`, `demonette-princess-horns-cat` are the files of one friend). Its belt had two patterns; `twin` gives both halves the same.
- `tools/wardrobe/raise_satin.mjs` is the part of `raise_prints.mjs` for bows of smooth satin (`satin` in `CLOTHS`): it ties the bows of the Rose Ribbon skirt anew with real open loops, rounded edges and hanging tails, and paints them as woven satin with folds at the knot and one thin line of light along both edges. New shapes need a new fit (`fit.mjs rose-ribbon-skirt`).
- `tools/wardrobe/rose_cloth.mjs` is the part of `raise_prints.mjs` that paints skirt, petticoat, bodice, sleeves and frills of the Rose Ribbon dress anew (`roses` in `CLOTHS`) from two Codex pictures, `art/wardrobe_prints/rose-ribbon/motifs.webp` and `trims.webp`: satin, stitched roses with leaves, white lace, pearls, lace with a pink ribbon. Each pixel knows its place on the body, so nothing is stretched and no seam cuts a rose; it stops when any part of a cloth stays unpainted. `blossoms` makes the small raised flowers.
- `node tools/wardrobe/crusader.mjs <belt skirt cape arm-guards leg-guards boots|all> --out <folder> [--quick]` sews the Crusader outfit anew from its older files in `originals/new-cloth` and three Codex pictures (`tools/wardrobe/crusader_prints.mjs <folder>` cuts them into `art/wardrobe_prints/crusader`): real flounces with lace, a velvet cape with a crystal heart between fluffy wings, plump stars, raised pearl hearts, quilting, real stitches, gold as metal. The whole outfit follows the Codex picture `art/wardrobe_prints/crusader/target.webp`; `tools/wardrobe/crusader_target.mjs <that picture>` takes the soft folds of the velvet and the wing out of it, and every fold is painted where the picture has it. Light is part "print" (in the cloth) and part "pool" (a soft shine on the cloth round a jewel) of `components/snow360Neon.js`; `cut_cloth.mjs` writes it (`light`, `glow`, `pool`, also `foil`, `sheen`, `coat`). Heart and wings move like the cloth at their middle, so they stay whole in a deep crouch; the cape has room for the belt. New shapes need `fit.mjs crusader-skirt crusader-cape crusader-belt crusader-boots crusader-leg-guards crusader-arm-guards`, `publish.mjs` and `measure_room.mjs`.
- `galaxy-star-boots-*.glb`: one boot and one cuff were inside-out.
- `star-socks`, `star-scrunch-warmers`, `fluffy-cuff-warmers`, `fluffy-ankle-cuffs` (cat, bear, penguin): the star badges were inside-out.
- `butterfly-ballgown-*.glb` (the old gown, replaced since): solid cloth was marked see-through, so inner layers showed over outer ones.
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

The jagged edge of the ballgown's ruffles is in the model itself. Smoothing it was tried in several strengths, but the purple layer then showed through the collar, so the dress was replaced on 2026-12-29 by a new one: `butterfly-ballgown.glb`, one file for all six friends, made by `tools/wardrobe/butterfly_ballgown.mjs` (bloomers underneath, because the skirt opens in crawling, swimming and climbing). The three old files are still in `originals/`.

## The lamb

The seventh friend (since 2027-01-01) is made from the bear: the same body, bones, head, eyes, nose, antennas and round tail, with ears and curly wool of its own. So every move works, and it wears the bear's files (`WARDROBE_FITTED_FROM` in `components/snow360WardrobeCatalog.js`). Only the hoods and the racing helmet are its own (`made` there), because the bear's have holes for round ears.

    node tools/character/make_lamb.mjs            # the bear becomes alien-lamb-wardrobe.glb; run it again after a change to the bear or its built-in clothes
    node tools/character/plush_skins.mjs lamb     # paints it; LOOK=milk is the one in the game, vanilla, strawberry, lavender, cocoa and cream are there too
    node tools/character/lamb_hoods.mjs           # its hoods, balaclava and racing helmet
    node tools/character/split_friends.mjs        # the small files the game loads

- The wool is about 320 round puffs (`tools/character/lamb_wool.mjs`), kept for each point as `_WOOL` and `_PUFF`. It is raised when it is drawn and pressed flat under clothes by its own height (`snow360PlushPress.js`).
- Speed on a phone (vivo Y200, slope): with four layers of wool the lamb rode at 28 pictures a second, the cat at 39. Now wool gets half the layers on phones and tablets, and only looks up the hairs that show: 36. The picture on a laptop is the same dot for dot.
- Speed of the Style Studio on a phone (vivo Y200): the lamb went from 21 to 35 pictures a second, the cat from 28 to 42, the lamb in the fluffy Rainbow hoodie from about 15 to 27. The mirror is only painted when its glass is in the picture, and twice a second for a sliver of it (`components/snow360MirrorView.js`). Small on a touch screen, a friend gets two layers of hairs, and fluffy clothes get as many as can be told apart (`fluffWanted` in `snow360GarmentFur.js`). Tried and left out: painting only the outside of the body. The stalks of antennas turn inside out where they fold, so a headstand showed gaps.
- Something new to wear: make it for the bear as always, the lamb takes the same file. `fit.mjs` also fits it to the lamb. With `--for lamb` only the lamb's fit is written and the others stay.
- Clothes fit: the lamb's entries in `clothes_fit.json` began as the bear's. After a change to the bear's fit, fit the item to the lamb as well.

## Finding clothes in the Style Studio

- The ring: the categories stand on a ring that lies on the snow around the friend. `components/snow360StudioRing.js` has its measures, `components/Snow360StudioCircles.jsx` draws it in the 3D scene of the slope and of the meadow's tent, and the panel lays buttons over the circles, so that taps, keys and screen readers work as with any button. They carry the signs of the circles in front, because on a phone the 3D picture is less sharp than the page; those behind the friend are painted in 3D, so that the friend can hide them. The signs (`components/snow360CategoryIcons.js`) are drawn, one for every category; the name only shows under the mouse. The camera rises while the ring shows (`near: "ring"` in `snow360StudioFrame.js`); in the tent it stays lower because of the canopy.
- The small groups inside a category (Hair, Hats, Helmets ...): `components/snow360WardrobeGroups.js`. Most new items find their group by the words in their name; `tests/snow360WardrobeGroups.test.mjs` names every item that has none, then it is added there.

## The friends' colours

Players choose them in the Style Studio ("Colours"). The painted pictures never change: `components/snow360FriendColours.js` works out how much fur, tummy, star, stripe and cheek paint is in each colour and gives the fur a small table to look its new colours up in. Whoever changes a colour in `tools/character/plush_skins.mjs`, or adds a friend, changes `PAINTS` there too; `tests/snow360FriendColours.test.mjs` notices dirty colours. The ready-made looks are in `components/snow360FriendLooks.js`.
