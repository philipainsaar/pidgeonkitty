# Legwear builder

Builds the fitted Legwear garments (socks, leggings, leg warmers, net leggings) from each
character's own body skin, so they share its weights and fit every pose.

They are three layers worn together (catalog slots `legs`, `socks`, `legwarmers`, all in the Legs
tab): tights (Pastel Leggings or Net Leggings) on the skin, socks over them, leg warmers over both.
Each layer is a shell offset along the skin normal; keep the `eps` in GARMENTS in that order.
Leggings, net and warmers leave the penguin's flipper feet bare (`skip_feet`); socks cover them
and follow its Feet_Tuck into boots. fit.py adds the shorts fit morphs: `UnderShorts_Fit` sinks
tights and socks under the skin wherever the skin-tight Starry Plush Shorts cover them,
`OverShorts_Fit` lifts the warmers over the shorts' legs (the catalog's shorts set both), and
`UnderSnowPants_Fit` tucks the tights' top in where the snow pants' front sits below it.
The tights rise to WAIST (0.392): under the tutu's and the snowbell skirt's waistbands, the shorts
and the suits; never the arms or the tail. Legwear carries the body's animated shape keys
(Shoulder_Lift_*, Wave_Round); Snow360SkinnedWardrobe copies the body's values onto them every
frame, so the body and the clothes over it can't move out from under the legwear.
`UnderSailor_Fit` (set for the Pastel Sailor swimsuit by the catalog's WARDROBE_LEGWEAR_FIT_MORPHS)
also sinks the tights wherever the swimsuit's open back would show them.
The tights' UVs come from uv.py (`field_uv`): the pattern follows the surface (down from the
waist, around the body and legs) at one size everywhere, with hidden seams at the centre back
(through the tail hole) and the inseams where it carries on unbroken. Socks and warmers keep the
simpler cylindrical mapping.

```
# 1. decode each character body (meshopt + quantized GLB) into tools/legwear/work
mkdir tools/legwear/work
for c in cat bear penguin; do
  node tools/legwear/dump_body.mjs . public/models/alien-$c-wardrobe.glb tools/legwear/work/$c.json tools/legwear/work/$c.bin
  # the shorts and snow pants (Panda_Pants has the same shape), for the fit morphs
  # (cat and bear also: the sailor swimsuit, from public/models/pastel-sailor-$c.glb node Sailor_Body -> $c-sailor.json/.bin)
  node tools/legwear/dump_body.mjs . public/models/alien-$c-wardrobe.glb tools/legwear/work/$c-shorts.json tools/legwear/work/$c-shorts.bin Base_Pants
  node tools/legwear/dump_body.mjs . public/models/alien-$c-wardrobe.glb tools/legwear/work/$c-pants.json tools/legwear/work/$c-pants.bin Rainbow_Pants
done
# 2. build public/models/<id>-<cat|bear|penguin>.glb and art/wardrobe_previews/<id>-cat.png
#    (optionally name garment ids after the repo to rebuild only those, e.g. ... . knit-socks leg-warmers)
cp tools/legwear/body.py tools/legwear/fit.py tools/legwear/uv.py tools/legwear/work/ && python tools/legwear/build_legwear.py tools/legwear/work .
node tools/wardrobe/shrink_previews.mjs   # the small lookbook pictures the game loads
```

`review/` holds before/after screenshots from the fit review and `review/harness/`, the headless
three.js page used for it (same garment binding and catalog resolution as the game; see its README).
Needs Python with numpy, scipy and Pillow. Rebuild after a character GLB changes.
