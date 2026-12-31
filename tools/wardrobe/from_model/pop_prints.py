# The fabric pictures of the Pink Graffiti Pop Girl outfit, laid out for tools/wardrobe/pop_girl.mjs. Run: python pop_prints.py <folder with the drawn pictures> <art/wardrobe_prints/pink-graffiti-pop-girl>
# A jacket gets one square picture: front, back, one strip with both sleeves side by side, and a strip of plain cloth. Tufted wool also gets a picture that says what stands up (white).
import os, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
SPARE = {'a-shorts': 'a-jacket', 'c-sleeves': 'c-jacket', 'c-shorts': 'c-jacket', 'c-pile': 'c-jacket', 'b-jacket': 'a-jacket', 'b-shorts': 'a-jacket', 'b-velvet': 'a-quilt'}  # only to try the shapes before all pictures are there
def load(n, size=None):
    p = f'{SRC}/{n}/{n}.png'
    if not os.path.exists(p): print('not there yet:', n); p = f'{SRC}/{SPARE[n]}/{SPARE[n]}.png'
    im = Image.open(p).convert('RGB'); return im.resize(size, Image.LANCZOS) if size else im
def save(im, n, q=92): p = f'{OUT}/{n}.webp'; os.path.exists(p) and os.unlink(p); im.save(p, quality=q, method=6); print(n, im.size, os.path.getsize(p) // 1000, 'kB')
def golden(im):
    """A fuller yellow: the light of the game washes it out."""
    a = np.asarray(im).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]; k = np.clip((np.minimum(r, g) - b - 90) / 70, 0, 1) * np.clip((r - g + 25) / 40, 0, 1); a[..., 1] = g * (1 - 0.035 * k); a[..., 2] = b * (1 - k); return Image.fromarray(a.clip(0, 255).astype('uint8'))
def stage(im):
    """The ground goes from magenta on the left over violet to blue on the right, as in the drawing; gold and rainbow stay."""
    h, s, v = [np.asarray(c).astype(float) for c in im.convert('HSV').split()]; x = np.linspace(0, 1, h.shape[1])[None]; deg = h * 360 / 255; k = np.clip((deg - 222) / 14, 0, 1) * np.clip((338 - deg) / 16, 0, 1); goal = np.interp(x, [0, 0.3, 0.6, 0.85, 1], [322, 306, 286, 258, 240]); half = h.shape[0] // 2; y = np.arange(h.shape[0])[:, None]; back = np.interp(np.abs(x - 0.5), [0, 0.3, 0.5], [318, 292, 268]); goal = np.where(y < half, goal, back)
    deg = deg + 0.72 * k * (goal - deg); return Image.merge('HSV', [Image.fromarray(c.clip(0, 255).astype('uint8')) for c in (deg * 255 / 360, s, v)]).convert('RGB')
def jacket(front_back, sleeves):
    """1536 x 1536: front 512, back 512, both sleeves 320 (each 768 wide), plain cloth 192."""
    o = Image.new('RGB', (1536, 1536)); fb = load(front_back, (1536, 1024)); o.paste(fb, (0, 0)); s = load(sleeves, (1536, 1024))
    for k in (0, 1): o.paste(s.crop((0, 512 * k, 1536, 512 * k + 512)).resize((768, 320), Image.LANCZOS), (768 * k, 1024))
    plain = fb.crop((8, 150, 72, 342)); w = plain.width
    for i in range(1536 // w): o.paste(plain if i % 2 == 0 else plain.transpose(Image.FLIP_LEFT_RIGHT), (i * w, 1344))
    return o
def raised(im, bands, sides=True):
    """White where a motif stands up: everything that is not the ground, which reaches the left and right edges of its band."""
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(4))).astype(float); h, w, _ = a.shape; mask = np.zeros((h, w), bool); y0 = 0
    for y1 in bands:
        for x0, x1 in ([(0, w)] if not isinstance(y1, tuple) else [(0, w // 2), (w // 2, w)]):
            e = y1[0] if isinstance(y1, tuple) else y1; b = a[y0:e, x0:x1]; edge = np.concatenate([b[:, :24].reshape(-1, 3), b[:, -24:].reshape(-1, 3)]); tone = np.median(edge, 0); like = np.sqrt(((b - tone) ** 2 * [1, 1.4, 1]).sum(2)) < 62
            lab, n = nd.label(like); keep = {l for l in np.unique(np.concatenate([lab[:, :6].ravel(), lab[:, -6:].ravel(), lab[:3].ravel()])) if l}; g = np.isin(lab, list(keep)); m = ~nd.binary_opening(g, iterations=2); lab, n = nd.label(m); size = nd.sum(m, lab, range(1, n + 1)); m = np.isin(lab, [i + 1 for i, s in enumerate(size) if s > 700]); mask[y0:e, x0:x1] = nd.binary_fill_holes(m)
        y0 = e
    return Image.fromarray((mask * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.5))
def daisy():
    """The smiling daisy of the tufted jacket for the slippers, on a square."""
    im = load('c-jacket', (1536, 1024)); return im.crop((158, 28, 678, 548)) if False else im.crop((170, 8, 678, 516)).resize((640, 640), Image.LANCZOS)
save(jacket('a-jacket', 'a-sleeves'), 'art-jacket'); save(golden(load('a-shorts', (1536, 1024))), 'art-shorts'); save(load('a-quilt', (768, 768)), 'art-quilt')
save(stage(load('b-jacket', (1536, 1024))), 'stage-jacket'); save(load('b-shorts', (1536, 1024)), 'stage-shorts'); save(Image.merge('RGB', [c.point(lambda x, f=f: min(255, int(x * f))) for c, f in zip(load('b-velvet', (768, 768)).split(), (1.05, 0.8, 1.5))]), 'stage-velvet')
j = jacket('c-jacket', 'c-sleeves'); save(j, 'tuft-jacket'); m = raised(j, [512, 1024, (1344,), 1536]); save(m.convert('L').resize((768, 768)), 'tuft-jacket-raised', 80)
s = load('c-shorts', (1536, 1024)); save(s, 'tuft-shorts'); save(raised(s, [512, 1024]).convert('L').resize((768, 512)), 'tuft-shorts-raised', 80)
save(load('c-pile', (768, 768)), 'tuft-pile'); save(daisy(), 'tuft-daisy')
# ---- the small parts: comic dots, the glossy comic heart, dotted lens glass and marbled frames, all cut out of drawn pictures
def dots():
    """The comic dots of the sleeves as a square that repeats: cut along whole steps of their grid."""
    a = np.asarray(load('a-sleeves', (1536, 1024))).astype(float)[668:968, 404:566]; g = a[..., 0]; best = {}
    for name, axis, n in (('x', 1, g.shape[1]), ('y', 0, g.shape[0])): best[name] = min(range(24, n // 2 + 20), key=lambda d: np.abs((g[:, d:] - g[:, :-d]) if axis == 1 else (g[d:] - g[:-d])).mean() + 0.02 * d)
    w, h = best['x'], best['y']; print('dots repeat every', w, h); y, x = min(((y, x) for y in range(0, g.shape[0] - h) for x in range(0, g.shape[1] - w)), key=lambda q: np.abs(g[q[0], q[1]:q[1] + w] - g[q[0] + h - 1, q[1]:q[1] + w]).mean() + np.abs(g[q[0]:q[0] + h, q[1]] - g[q[0]:q[0] + h, q[1] + w - 1]).mean())
    one = Image.fromarray(a[y:y + h, x:x + w].astype('uint8')); o = Image.new('RGB', (one.width * 4, one.height * round(4 * w / h)))
    for i in range(4):
        for j in range(round(4 * w / h)): o.paste(one, (i * one.width, j * one.height))
    return o.resize((512, 512), Image.LANCZOS)
def heart():
    """The glossy heart of the shorts without its dark outline; what lies outside goes on in the colour of its edge. The see-through part tells its shape."""
    a = np.asarray(load('a-shorts', (1536, 1024)).crop((820, 570, 1290, 990))).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]; red = (r > 120) & (g < 95) & (b < 95); lab, n = nd.label(nd.binary_opening(red, iterations=2)); red = lab == 1 + np.argmax(nd.sum(red, lab, range(1, n + 1))); red = nd.binary_erosion(nd.binary_fill_holes(nd.binary_closing(red, iterations=4)), iterations=2)
    ys, xs = np.where(red); x0, x1, y0, y1 = xs.min() - 6, xs.max() + 7, ys.min() - 6, ys.max() + 7; a, red = a[y0:y1, x0:x1], red[y0:y1, x0:x1]; near = nd.distance_transform_edt(~nd.binary_erosion(red, iterations=2), return_indices=True)[1]; a = a[near[0], near[1]]
    return Image.fromarray(np.dstack([a, red * 255]).astype('uint8')).resize((384, round(384 * a.shape[0] / a.shape[1])), Image.LANCZOS)
def lens():
    """Yellow glass with comic dots that fade towards the middle; pink becomes orange. Both sides mirror each other."""
    a = np.asarray(load('a-shorts', (1536, 1024)).crop((124, 600, 238, 766))).astype(float); k = np.clip((a[..., 2] - 40) / 60, 0, 1)[..., None]; a = np.array([255, 196, 10]) * (1 - k) + np.array([255, 96, 0]) * k; half = a.astype('uint8'); o = np.hstack([half, half[:, ::-1]]); return Image.fromarray(o).resize((384, 280), Image.LANCZOS)
def marble():
    """The marbled pearl of an earlier outfit in hot pink, orange and cream."""
    im = Image.open(f'{OUT}/../neon-surf-guardian/marble.webp').convert('RGB').resize((640, 640), Image.LANCZOS); h, s, v = [np.asarray(c).astype(float) for c in im.convert('HSV').split()]; deg = h * 360 / 255; pink = np.clip((95 - np.abs(((deg - 325 + 180) % 360) - 180)) / 26, 0, 1); full = np.clip((s - 20) / 26, 0, 1)
    light = np.clip(v / 255, 0, 1)[..., None] ** 1.3; tone = pink[..., None] * np.array([245, 20, 130]) + (1 - pink[..., None]) * np.array([255, 112, 8]); a = (tone * full[..., None] + np.array([255, 236, 210]) * (1 - full[..., None])) * (0.45 + 0.6 * light); return Image.fromarray(a.clip(0, 255).astype('uint8'))
save(dots(), 'art-dots', 88); save(heart(), 'art-heart', 90); save(lens(), 'art-lens', 88); save(marble(), 'tuft-marble', 88)
