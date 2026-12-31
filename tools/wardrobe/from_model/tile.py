import sys, numpy as np
from PIL import Image
S,OUT=sys.argv[1:3]
def cut(a,axis,low,band=44,high=1.):
    a=np.moveaxis(a,axis,0); n=a.shape[0]; g=a[:,::3].mean(2); best=(9e9,0,0)
    for W in range(int(n*low),int(n*high)-band):
        for x in range(0,n-band-W+1,4):
            d=np.abs(g[x:x+band]-g[x+W:x+W+band]).mean()
            if d<best[0]: best=(d,x,W)
    d,x,W=best; out=a[x:x+W].copy(); k=np.linspace(1,0,band)[:,None,None]; k=k*k*(3-2*k); out[:band]=out[:band]*(1-k)+a[x+W:x+W+band]*k; print("   difference %.1f start %d length %d of %d"%(d,x,W,n)); return np.moveaxis(out,0,axis)
def edge(a,axis): a=np.moveaxis(a,axis,0).mean(2); return np.abs(a[0]-a[-1]).mean()/max(1e-6,np.abs(a[1:]-a[:-1]).mean())
sheet=Image.new("RGB",(2400,1200))
for i,n in enumerate(sys.argv[3].split(",")):
    a=np.asarray(Image.open(f"{S}/codex/{n}.png").convert("RGB")).astype(float); e=[edge(a,0),edge(a,1)]; print(n,"edges down %.2f across %.2f (1 = seamless)"%tuple(e)); low={"eyelet":.3,"hair":.55,"crepe":.6,"satin":.6,"ribbon":.5,"leather":.6}.get(n,.8)
    if e[1]>1.25: a=cut(a,1,low)
    if e[0]>1.25: a=cut(a,0,low)
    im=Image.fromarray(np.clip(a+.5,0,255).astype("uint8")); w=1024 if n in("brocade","eyelet") else 768; im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS); im.save(f"{OUT}/{n}.webp",quality=88,method=6); r=np.asarray(im); r=np.roll(np.roll(r,r.shape[0]//2,0),r.shape[1]//2,1); print("   saved",im.size); sheet.paste(Image.fromarray(r).resize((600,round(600*r.shape[0]/r.shape[1]))).crop((0,0,600,600)),(600*(i%4),600*(i//4)))
sheet.save(f"{S}/codex/tiled.jpg",quality=92)
