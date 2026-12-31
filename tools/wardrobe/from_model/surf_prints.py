# The pictures of Pink Surf Daydream as they are laid on the clothes. Run in the repo root:
#
#   python tools/wardrobe/from_model/surf_prints.py <folder with the drawn pictures: a-tee/a-tee.png, a-shorts/..., a-sleeves/..., b-..., c-tee/..., c-shorts/..., c-charms/..., c-pearl/...> [the looks to make: a b c; run them side by side]
#
# a-sleeves and b-sleeves hold three strips below each other on white: the cloth of the one sleeve, of the other sleeve, and what is seen in the clear soles.
# Without them the dolphin sleeves are the sky at the two ends of the shirt's picture, the flamingo sleeves its towel cloth with flowers of the shorts on it, and the water in the soles is calculated.
#
# -> art/wardrobe_prints/pink-surf-daydream/<dolphin|flamingo|pearl>-<tee|shorts>.webp, beside each one <...>-raised.webp (white: what stands up from the cloth, black: the cloth),
#    <look>-sea.webp (what is seen in the clear soles), pearl-charms.webp (see-through round the patches), pearl-leather.webp, <look>-soles.webp (seen from below) and scales.webp (repeating sequins, only made when missing). The two sleeve strips are put below the two bands of the shirt.
import sys,os,numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage.color import rgb2hsv
D='art/wardrobe_prints/pink-surf-daydream/'; os.makedirs(D,exist_ok=True); F=sys.argv[1]+'/'; ONLY=sys.argv[2:]
pic=lambda n:Image.open(f'{F}{n}/{n}.png').convert('RGB') if os.path.exists(f'{F}{n}/{n}.png') and (not ONLY or n[0] in ONLY) else None
def strips(im): # the three strips between the white gaps; left and right they meet softly
    a=np.asarray(im).astype(float); white=(a.min(-1)>240).mean(1)>.97; e=np.flatnonzero(np.diff(white.astype(int)))+1; e=[0]*bool(~white[0])+list(e)+[len(a)]*bool(~white[-1]); out=[]
    for t,b in zip(e[::2],e[1::2]):
        s=a[t+3:b-3].copy(); n=40; d=nd.gaussian_filter1d(s[:,-6:].mean(1)-s[:,:6].mean(1),5,axis=0)[:,None]; k=(np.linspace(.5,0,n)**1.5*2**.5)[None,:,None]; s[:,:n]+=d*k; s[:,-n:]-=d*k[:,::-1]; out.append(Image.fromarray(np.clip(s,0,255).astype('uint8')))
    assert len(out)==3,e; return out
def empty(sea): # the sea without the drawn dolphins, because little solid ones swim in front of it: water closes where they were
    a=np.asarray(sea).astype(float); H,W,_=a.shape; big=np.concatenate([a]*3,1); lum=big@[.3,.6,.1]; line=nd.binary_closing(lum<62,iterations=2); on=nd.binary_fill_holes(line); lab,n=nd.label(nd.binary_opening(on,iterations=3)); size=nd.sum(np.ones_like(lab),lab,range(1,n+1)); on=nd.binary_dilation(np.isin(lab,1+np.flatnonzero(size>3000)),iterations=9)
    fill=big.copy(); todo=on.copy()
    for r in (6,12,24,48,90): # from the edge inwards, wider and wider
        w=nd.gaussian_filter((~on).astype(float),(r*.5,r)); c=np.stack([nd.gaussian_filter(big[...,i]*~on,(r*.5,r)) for i in range(3)],-1)/np.maximum(w,1e-6)[...,None]; k=todo&(w>.12); fill[k]=c[k]; todo&=~k
    soft=np.stack([nd.gaussian_filter(fill[...,i],5) for i in range(3)],-1); rng=np.random.default_rng(3); grain=nd.gaussian_filter(rng.normal(size=on.shape),.8)*14; spark=nd.gaussian_filter((rng.random(on.shape)>.9985).astype(float),1.1)*900; m=nd.gaussian_filter(nd.binary_erosion(on,iterations=3).astype(float),3)[...,None]
    out=big*(1-m)+np.clip(soft+grain[...,None]+spark[...,None],0,255)*m; return Image.fromarray(np.clip(out[:,W:2*W],0,255).astype('uint8'))
def mirrored(im,wide): # goes on to both sides in its own mirror image
    a=np.asarray(im); w=a.shape[1]; x=np.arange(wide)-(wide-w)//2; x=np.abs((x+2*w*9)%(2*w)); x=np.where(x>=w,2*w-1-x,x); return Image.fromarray(a[:,x])
def ends(tee,left,right,top,high): # the right end of the picture and, going on from it, its left end
    out=Image.new('RGB',(left+right,high)); out.paste(tee.crop((1536-right,top,1536,top+high)),(0,0)); out.paste(tee.crop((0,top,left,top+high)),(right,0)); a=np.asarray(out).astype(float); n=36
    for c in range(3): # the two ends meet softly
        d=(a[:,right,c]-a[:,right-1,c]); d=nd.gaussian_filter1d(d,14); k=np.linspace(0,.5,n); a[:,right-n:right,c]+=d[:,None]*k; a[:,right:right+n,c]-=d[:,None]*k[::-1]
    return Image.fromarray(np.clip(a,0,255).astype('uint8'))
def sky(tee,top,stars): # the clouds of both ends, with golden stars
    a=np.asarray(mirrored(ends(tee,250,185,top,288),1536)).astype(float); y,x=np.mgrid[0:288,0:1536]
    for cx,cy,r in stars: dx,dy=np.abs(x-cx)/r,np.abs(y-cy)/r; d=dx**.55+dy**.55; k=np.clip((1-d)*3,0,1)[...,None]; g=np.exp(-(dx**2+dy**2)*5)[...,None]*.55; a=a+(np.array([255,190,90])-a)*g; a=a+(np.array([255,236,120])-a)*k; a=a+(255-a)*np.clip((.55-d)*4,0,1)[...,None]
    return Image.fromarray(np.clip(a,0,255).astype('uint8'))
def towel(tee,shorts,top,box,at=(768,132),high=226,turn=0): # one flower of the shorts on towel cloth
    ground=mirrored(ends(tee,128,132,top,288),1536); cut=raised(shorts,'flamingo-shorts').crop(box); m=np.asarray(cut)>128; lab,n=nd.label(m); m=lab==1+np.argmax(nd.sum(m,lab,range(1,n+1))); h,s,v=np.moveaxis(rgb2hsv(np.asarray(shorts.crop(box))/255.),-1,0); pink=(np.abs(h-.93)<.03)&(s>.84)&(v>.6); lab,n=nd.label(nd.binary_opening(pink|~m,iterations=1)); m&=~np.isin(lab,np.unique(lab[~m])[1:]) # without the pink ground between the leaves
    m=nd.binary_erosion(m,iterations=3); m=Image.fromarray((np.clip(nd.gaussian_filter(m.astype(float),.8),0,1)*255).astype('uint8'))
    bb=m.getbbox(); f=shorts.crop(box).crop(bb); m=m.crop(bb); w=round(f.width*high/f.height); f,m=f.resize((w,high),3),m.resize((w,high),3); f,m=f.rotate(turn,3,True),m.rotate(turn,3,True)
    shade=Image.new('L',ground.size,0); shade.paste(m,(at[0]-f.width//2+3,at[1]-f.height//2+7)); k=1-.45*nd.gaussian_filter(np.asarray(shade)/255.,5)[...,None]; ground=Image.fromarray((np.asarray(ground)*k).astype('uint8')); ground.paste(f,(at[0]-f.width//2,at[1]-f.height//2),m); up=Image.new('L',ground.size,0); up.paste(m,(at[0]-f.width//2,at[1]-f.height//2)); return ground,up
def water(name,top,middle,bottom,foam,net,W=1536,H=320): # what is seen in the clear soles; it meets itself left and right
    rng=np.random.default_rng(7); y,x=np.mgrid[0:H,0:W]/np.array([H,W])[:,None,None]; t,m,b=[np.array([int(c[i:i+2],16) for i in (1,3,5)])/255. for c in (top,middle,bottom)]; k=y[...,None]; a=np.where(k<.5,t+(m-t)*2*k,m+(b-m)*(2*k-1)); T=2*np.pi
    if net: # a net of light, as on the floor of a pool
        px=np.concatenate([rng.random((46,2)) for _ in range(1)]); P=np.concatenate([px+[d,e] for d in (-1,0,1) for e in (-1,0,1)]); q=np.stack([x+.012*np.sin(T*(3*y+2*x))+.008*np.sin(T*(5*x-2*y)),y+.05*np.sin(T*(4*x+y))+.03*np.sin(T*(7*x+2*y))],-1); from scipy.spatial import cKDTree; d,_=cKDTree(P*[W/H,1]).query(q*[W/H,1],k=2); e=np.exp(-((d[...,1]-d[...,0])/.045)**1.3); a=a+(1-a)*(e*(.85-.35*y))[...,None]
    if foam: # rows of small waves with white tips
        for j,(h,n,c) in enumerate([(.16,9,'#ff9fd6'),(.3,8,'#c77af0'),(.46,7,'#7a8cf2'),(.64,6,'#35b8e8'),(.82,5,'#19cfe0')]):
            c=np.array([int(c[i:i+2],16) for i in (1,3,5)])/255.; f=(x*n*2+j*.37)%1; crest=h-.075*(np.abs(np.sin(np.pi*f))**.7)-.02*np.sin(T*(2*x+j*.2)); d=y-crest; body=np.clip(d*H/2,0,1)*(.75-.2*j/4); shade=c*(1.08-1.1*np.clip(d,0,.4))[...,None]; a=a+(shade-a)*body[...,None]; w=np.exp(-((d-.012)/.012)**2)*.95+.5*np.exp(-((d-.05)/.008)**2); a=a+(1-a)*np.clip(w,0,1)[...,None]
    for _ in range(70 if foam else 90): # bubbles
        cx,cy,r=rng.random(),rng.random(),(4+13*rng.random()**2.5)/H; dx=((x-cx+.5)%1-.5)*W/H; d=np.hypot(dx,y-cy)/r; ring=np.exp(-((d-.88)/.12)**2)*.8+(d<.9)*.14; g=np.exp(-(np.hypot(dx/r+.35,(y-cy)/r+.38)/.22)**2); a=a+(1-a)*np.clip(ring+g,0,1)[...,None]
    im=Image.fromarray((np.clip(a,0,1)*255).astype('uint8'))
    if not name: return im
    im.save(D+name+'-sea.webp',quality=90,method=5)
def laid(ground,cut,at,wide,turn=0): # a cut-out motif on the ground, with a soft shadow
    cut=cut.crop(cut.getchannel('A').getbbox()); cut=cut.resize((wide,round(cut.height*wide/cut.width)),3).rotate(turn,3,True); x,y=at[0]-cut.width//2,at[1]-cut.height//2; sh=Image.new('L',ground.size,0); sh.paste(cut.getchannel('A'),(x+5,y+11)); k=1-.4*nd.gaussian_filter(np.asarray(sh)/255.,8)[...,None]; ground=Image.fromarray((np.asarray(ground)*k).astype('uint8')); ground.paste(cut,(x,y),cut); return ground
def cut_out(im,on): # im where `on`, with a soft edge
    on=nd.binary_erosion(on,iterations=2); a=np.clip(nd.gaussian_filter(on.astype(float),.9),0,1); return Image.fromarray(np.dstack([np.asarray(im),(a*255).astype('uint8')]).astype('uint8'),'RGBA')
def soles(look): # what is seen through the clear soles from below: left half one shoe, right half the other, toes up; put together from the pictures of the shirt and the shorts
    pics=[]; read=lambda n:Image.open(D+n+'.webp').convert('RGB')
    if look=='dolphin':
        tee=read('dolphin-tee')
        for x in (268,768): # one dolphin each, side by side they meet at one sunset; the sky above and the sea below go on
            a=np.asarray(tee.crop((x,0,x+500,512)).resize((512,524),3)); w=52; rows=np.abs((np.arange(-150,0)+w*20)%(2*w)-w); rows=w-rows; pics.append(Image.fromarray(np.concatenate([a[np.abs(rows)],a,a[-95:-1][::-1]])))
    if look=='flamingo':
        tee,sh=read('flamingo-tee').crop((0,0,1536,512)),read('flamingo-shorts'); y,x=np.mgrid[0:512,0:1536]; on=(np.asarray(raised(tee,'flamingo'))>128)&(x>484)&(x<990)&~((x>850)&(y<232)); hue=rgb2hsv(np.asarray(tee)/255.)[...,0]; on&=~nd.binary_dilation((hue>.2)&(hue<.62)&(np.asarray(tee).min(-1)<190),iterations=2); on=nd.binary_opening(on,iterations=7); lab,_=nd.label(on); on=lab==lab[360,560]; ring=cut_out(tee,nd.binary_fill_holes(nd.binary_dilation(on,iterations=2)&~((x>850)&(y<232))))
        lab,n=nd.label(np.asarray(raised(sh,'flamingo-shorts'))>128); on=lab==lab[250,350]; h,q,v=np.moveaxis(rgb2hsv(np.asarray(sh)/255.),-1,0); pink=(np.abs(h-.93)<.03)&(q>.84)&(v>.6); lab,_=nd.label(nd.binary_opening(pink|~on,iterations=1)); on&=~np.isin(lab,np.unique(lab[~on])[1:]); on&=~nd.binary_opening(pink,iterations=2); flower=cut_out(sh,on)
        sea=read('flamingo-sea'); h=sea.height
        for m,t,w,x in ((ring,0,440,620),(flower,14,430,20)): pics.append(laid(sea.crop((x,0,x+h*3//2,h)).transpose(Image.Transpose.ROTATE_90).resize((512,768),3),m,(256,372),w,t)) # the same water as at the sides
    if look=='pearl':
        c=Image.open(D+'pearl-charms.webp').convert('RGBA'); q=lambda i,j:c.crop((i*341,j*512,(i+1)*341,(j+1)*512)); lea=read('pearl-leather').resize((768,768),3)
        for k,(m,n) in enumerate(((q(0,0),q(1,0)),(q(2,1),q(0,1)))): g=lea.crop((k*256,0,k*256+512,768)); pics.append(laid(laid(g,m,(256,290),360),n,(262,560),210,-12))
    out=Image.new('RGB',(1024,768)); [out.paste(q,(512*i,0)) for i,q in enumerate(pics)]; out.save(D+look+'-soles.webp',quality=90,method=5)
def raised(im,look): # what is sewn or printed on top of the cloth
    a=np.asarray(im)/255.; h,s,v=np.moveaxis(rgb2hsv(a),-1,0); r,g,b=np.moveaxis(a,-1,0); lum=.3*r+.6*g+.1*b
    if look=='flamingo': on=((h<.42)|(h>.8))&(s>.3)|(v<.36)            # everything that is neither turquoise nor white; the white flower is closed by its outline
    elif look=='flamingo-shorts': on=((h>.03)&(h<.5)&(s>.3))|(v<.42)|((h>.96)|(h<.03))&(s>.45)&(b<.62*r)&(g>.2*r)|(s<.35)
    elif look=='pearl': on=((h>.02)&(h<.17)&(s>.22)&(v>.4))|(((h>.94)|(h<.06))&(s>.3)&(b<.72*r)&(v>.5))|(s<.42)&(v>.62)
    elif look=='pearl-shorts': on=((h>.02)&(h<.6)&(s>.2)&(v>.36))|(((h>.93)|(h<.06))&(b<.8*r)&(v>.6))|(s<.42)&(v>.62)
    else: on=np.zeros_like(h,bool)
    on=nd.binary_opening(on,iterations=1); on=nd.gaussian_filter(on.astype(float),2.2)>.5; close=lambda k:nd.binary_closing(np.pad(on,20),iterations=k)[20:-20,20:-20]; first=on; on=close(15 if look=='flamingo-shorts' else 5)
    if look=='pearl': on[:,:120]=on[:,-120:]=False; H=len(on); rows=np.zeros_like(on); rows[int(.36*H):int(.49*H)]=rows[int(.84*H):int(.99*H)]=True; wide=nd.binary_closing(np.pad(first,20),iterations=11)[20:-20,20:-20]; wide[:,:180]=wide[:,-180:]=False; on|=wide&rows # the ribbons of water are as blue as the sequins
    on=nd.binary_fill_holes(on)
    lab,n=nd.label(on); size=nd.sum(on,lab,range(1,n+1)); keep=np.isin(lab,1+np.flatnonzero(size>900)); keep=nd.binary_dilation(keep,iterations=2)
    return Image.fromarray((nd.gaussian_filter(keep.astype(float),1.2)*255).astype('uint8'))
def save(im,name,up=None):
    im.save(D+name+'.webp',quality=92,method=4)
    if up: up.save(D+name+'-raised.webp',quality=80,method=4)
for k,n in {'a':'dolphin','b':'flamingo','c':'pearl'}.items():
    tee,shorts=[pic(f'{k}-{p}') for p in ('tee','shorts')]
    drawn=pic(f'{k}-sleeves') if k!='c' else None; drawn=drawn and strips(drawn)
    if drawn: (empty(drawn[2]) if k=='a' else drawn[2]).save(D+n+'-sea.webp',quality=90,method=5)
    elif k!='c' and (not ONLY or k in ONLY): water('dolphin','#ff6cc0','#a45cf0','#12c6de',True,False) if k=='a' else water('flamingo','#4fe4ec','#17c2d6','#0a93b8',False,True)
    if tee:
        arms=[(x,None if k=='a' else raised(x,n)) for x in (q.resize((1536,288),3) for q in drawn[:2])] if drawn else {'a':lambda:[(sky(tee,44,[(700,70,34),(905,120,22),(560,46,16),(1010,48,28),(420,96,20)]),None),(sky(tee,574,[(850,66,34),(640,112,22),(975,40,16),(520,52,28),(1150,96,20)]),None)],'b':lambda:[towel(tee,shorts,96,(100,40,760,500),turn=8),towel(tee,shorts,96,(800,540,1500,1010),turn=-8)],'c':lambda:[]}[k]() # the pearl shirt has see-through sleeves
        out,up=[Image.new(q,(1536,1600 if arms else 1024)) for q in ('RGB','L')]; out.paste(tee.resize((1536,1024),3),(0,0)); k!='a' and up.paste(raised(tee.resize((1536,1024),3),n),(0,0))
        for i,(x,u) in enumerate(arms): out.paste(x,(0,1024+288*i)); u and up.paste(u,(0,1024+288*i))
        save(out,n+'-tee',None if k=='a' else up)
    if shorts: q=shorts.resize((1536,1024),3); save(q,n+'-shorts',None if k=='a' else raised(q,n+'-shorts'))
p=pic('c-pearl'); p and p.save(D+'pearl-leather.webp',quality=90,method=5)
p=pic('c-charms')
if p: # the paper outside the gold cords becomes see-through; the colours of the edge go on below it
    a=np.asarray(p).astype(float); paper=(a.min(-1)>226)&(a.max(-1)-a.min(-1)<20); lab,n=nd.label(paper); rim=np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])); out=np.isin(lab,rim[rim>0]) # only what is joined to the edge: the white glints on pearls stay
    solid=~nd.binary_dilation(out,iterations=2); far=nd.distance_transform_edt(~nd.binary_erosion(solid,iterations=2),return_distances=False,return_indices=True); rgb=a[far[0],far[1]]; al=np.clip(nd.gaussian_filter(solid.astype(float),1.0)*1.25-.12,0,1)
    Image.fromarray(np.dstack([rgb,al*255]).astype('uint8'),'RGBA').save(D+'pearl-charms.webp',quality=92,method=5,exact=True)
p=pic('c-tee')
if p and not os.path.exists(D+'scales.webp'): # repeating sequins for the pearl sneakers, from the lower right corner of the shirt
    n,b=196,28; a=np.asarray(p.crop((1300,540,1300+n+b,540+n+b))).astype(float); k=np.linspace(0,1,b); k=k*k*(3-2*k)
    o=a[:,:n].copy(); o[:,:b]=a[:,n:n+b]*(1-k)[None,:,None]+a[:,:b]*k[None,:,None]; a=o; o=a[:n].copy(); o[:b]=a[n:n+b]*(1-k)[:,None,None]+a[:b]*k[:,None,None]
    Image.fromarray(np.clip(o,0,255).astype('uint8')).resize((512,512),3).save(D+'scales.webp',quality=90,method=5)
for k,n in {'a':'dolphin','b':'flamingo','c':'pearl'}.items(): (not ONLY or k in ONLY) and soles(n)
