# Removes the goggle-strap shadow baked into the Rainbow hood AO (ORM red channel).
# Uses the Panda hood ORM (same UVs, no strap shadow) to find the band.
# Usage: python remove_hood_strap_ao.py <rainbow_orm.webp> <panda_orm.webp> <out.webp> <preview.png>
# Then: node replace_glb_texture.mjs <in.glb> 37 <out.webp> <out.glb>  (texture 37 = Rainbow hood ORM)
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, ref, out, preview = sys.argv[1:5]
img = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
R = img[..., 0] / 255.0
P = np.asarray(Image.open(ref).convert("RGB")).astype(np.float32)[..., 0] / 255.0
disk = lambda r: (np.add.outer(np.arange(-r, r+1)**2, np.arange(-r, r+1)**2) <= r*r)
raw = (P - R > 0.15) & (P > 0.45)
raw = ndi.binary_opening(raw, structure=disk(3))
lab, n = ndi.label(raw); sizes = ndi.sum(raw, lab, range(1, n+1))
keep = lab == (1 + int(np.argmax(sizes)))
print("components", n, "kept sizes", sorted(sizes[sizes > 4000].astype(int)))
band = ndi.binary_dilation(keep, structure=disk(16)) & (R > 0.02) & (P > 0.3)
source = (R > 0.5) & ~band
_, (iy, ix) = ndi.distance_transform_edt(~source, return_indices=True)
smooth = ndi.gaussian_filter(R[iy, ix], 14)
alpha = np.clip(ndi.gaussian_filter(band.astype(np.float32), 5) * 1.6, 0, 1) * (P > 0.3)
newR = R * (1 - alpha) + smooth * alpha
o = img.copy(); o[..., 0] = np.clip(newR * 255, 0, 255)
Image.fromarray(o.round().astype(np.uint8)).save(out, "WEBP", quality=92, method=6)
viz = np.concatenate([R, newR, band.astype(np.float32)], axis=1)
Image.fromarray((viz * 255).astype(np.uint8)).resize((1536, 512)).save(preview)
