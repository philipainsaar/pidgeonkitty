# Lace Stripe Polo build

`public/models/lace-polo.glb` is built from `lace-polo.glb` in `lace-polo-game.zip` (black version) in three steps:

```
# in a scratch folder: npm i @gltf-transform/core @gltf-transform/extensions meshoptimizer sharp
node uvfix.mjs  lace-polo.glb  step1.glb          # level the slanted lace UV islands at the side seams
node teeth.mjs  step1.glb      step2.glb 0.03 go zone   # drop the fabric's stair-step "teeth" under the white lace
python plush_neon.py step2.glb public/models/lace-polo.glb <dir for texture PNGs>   # neon green plush pile + sheen
```

Why: the source's green (black) stripes come from the opaque LP_Fabric mesh, whose decimated stripe edges
step into the lace strips and showed as squares/triangles inside the lace. With those triangles removed the
stripe edge is the lace texture's own scalloped edge; the lace band and the fabric get the same pile so
they read as one surface. `review/` holds Style Studio shots and harness sheets (before/after in 08-*).
