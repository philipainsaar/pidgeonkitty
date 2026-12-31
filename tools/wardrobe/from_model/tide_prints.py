# The pictures of Pink Tide Graffiti as they are laid on the clothes. Run in the repo root:
#
#   python tools/wardrobe/from_model/tide_prints.py <folder with the drawn pictures: a-tee/a-tee.png, a-shorts/..., a-sleeves/..., a-board/..., b-..., c-...>
#
# -> art/wardrobe_prints/pink-tide-graffiti/<wave|bubble|monster>-<tee|shorts|board|ribbon>.webp. The two sleeve strips are put below the two bands of the shirt, the ribbon becomes a picture of its own.
import sys,os,numpy as np
from PIL import Image
D='art/wardrobe_prints/pink-tide-graffiti/'; os.makedirs(D,exist_ok=True); F=sys.argv[1]+'/'
pic=lambda n:Image.open(f'{F}{n}/{n}.png').convert('RGB') if os.path.exists(f'{F}{n}/{n}.png') else None
def strips(im): # the strips between the gaps of pure white paper, from top to bottom
    a=np.asarray(im).astype(float); full=(a.min(-1)<250).mean(1)>.6; out=[]; y=0; H=len(full)
    while y<H:
        if full[y]:
            e=y
            while e<H and full[e:e+4].any(): e+=1
            if e-y>40: out.append((y,e))
            y=e
        y+=1
    return [im.crop((0,a_+3,im.width,b_-3)) for a_,b_ in out]
for k,n in {'a':'wave','b':'bubble','c':'monster'}.items():
    tee,shorts,sleeves,board=[pic(f'{k}-{p}') for p in ('tee','shorts','sleeves','board')]
    if tee:
        out=Image.new('RGB',(1536,1600)); out.paste(tee.resize((1536,1024),3),(0,0))
        s=strips(sleeves) if sleeves else [tee.crop((0,120,1536,407)),tee.crop((0,632,1536,919))]*2; print(n,'strips',[x.size for x in s])
        for i in (0,1): out.paste(s[i].resize((1536,288),3),(0,1024+288*i))
        out.save(D+n+'-tee.webp',quality=92,method=5)
        r=s[2] if sleeves and len(s)>2 else tee.crop((0,300,1536,460)); r.resize((1024,round(1024*r.height/r.width)),3).save(D+n+'-ribbon.webp',quality=92,method=5)
    (shorts or tee) and (shorts or tee).resize((1536,1024),3).save(D+n+'-shorts.webp',quality=92,method=5)
    b=board or (tee and tee.crop((420,0,1100,1020)).resize((1024,1536),3)); b and b.save(D+n+'-board.webp',quality=92,method=5)
