# Legwear review harness

Headless three.js page that dresses a character from a catalog outfit (resolveWardrobe + the same
skeleton binding as Snow360SkinnedWardrobe), poses it at a point of a clip and renders legs close-ups.
`highlight` paints legwear flat: tights magenta, socks cyan, warmers yellow, so any legwear showing
through a garment over it stands out (and sweep.mjs counts those pixels per clip, frame and view).

```
node tools/legwear/review/harness/server.mjs .          # serves on http://127.0.0.1:8765/harness/index.html
# in a scratch folder: npm i playwright-core   (uses the installed Edge: channel "msedge")
node mk.mjs jobs.json 1 cat:stack:shorts penguin:socks:rb   # <character>:<legwear set>:<over>, 1 = highlight
node shoot.mjs jobs.json out/        # one 4x2 sheet per job: idle front/side/back, Run, Dance, trick clips
node sweep.mjs jobs.json counts.json # highlight pixel counts over 9 clips x 6 frames x 4 views
```
