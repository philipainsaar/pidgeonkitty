# The pictures of Pink Surf Pop as they are laid on the clothes. Run in the repo root:
#
#   python tools/wardrobe/from_model/surf_pop_cloth.py <folder with the drawn sheets a_hoodie.png a_shorts.png a_small.png b_... c_...> [the looks to make: a b c; run them side by side]
#
# <x>_hoodie: three strips of cloth below each other on white (chest, back with hood, both sleeves side by side); <x>_shorts: front, back, and the cloth of the corset;
# <x>_small: what is seen in or on the side of the soles, then the glass of the sunglasses and the board of the necklace, then two rows of five close-ups.
#
# -> art/wardrobe_prints/pink-surf-pop/<soda|club|shark>-<hoodie|shorts|corset>.webp, beside each <...>-raised.webp (white: what stands up from the cloth),
#    <look>-<sole|lens|board|soles>.webp, <look>-lace.webp (see-through below), the close-ups <look>-<lining|rib|rope|cloth|upper|panel|mesh|sock|frame|trim>.webp,
#    which repeat without a seam, and <look>.json with the places the recipe needs (surf_pop.mjs)
import sys,os,json,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from skimage.color import rgb2lab,rgb2hsv
D='art/wardrobe_prints/pink-surf-pop/'; os.makedirs(D,exist_ok=True); F=sys.argv[1]+'/'; ONLY=[k for k in sys.argv[2:] if k in 'abc'] or list('abc'); JUST='shoes' in sys.argv; NAME={'a':'soda','b':'club','c':'shark'}; MARGIN={'hoodie':[.15,.15,.08],'shorts':[.05,.09]}
arr=lambda im:np.asarray(im.convert('RGB')).astype(float); pic=lambda a:Image.fromarray(np.clip(a+.5,0,255).astype('uint8')); soft=lambda a,s:np.dstack([nd.gaussian_filter(a[...,i],s) for i in range(a.shape[2])]) if a.ndim>2 else nd.gaussian_filter(a,s)
def gaps(white,least=60,trim=4): # the pieces between white lines
    e=np.flatnonzero(np.diff(white.astype(int)))+1; e=[0]*bool(~white[0])+[int(x) for x in e]+[len(white)]*bool(~white[-1]); return [(t+trim,b-trim) for t,b in zip(e[::2],e[1::2]) if b-t>least]
rows=lambda a,share=.95:gaps((a.min(-1)>236).mean(1)>share)
def plain_colour(lo,near=9): # the colour of the cloth that covers most
    flat=lo.reshape(-1,3); base=np.median(flat,0)
    for _ in range(6): d=np.linalg.norm(flat-base,axis=1); base=np.median(flat[d<max(near,np.percentile(d,12))],0)
    return base
def stands(a,thr,close=3,light=1.,least=700,opening=3,fill=True,base=None,fine=3.): # what has another colour than the cloth
    lo=soft(rgb2lab(a/255.),fine); base=plain_colour(lo) if base is None else base; on=np.linalg.norm((lo-base)*[light,1,1],axis=-1)>thr
    on=nd.binary_closing(np.pad(on,40),iterations=close)[40:-40,40:-40]; on=nd.binary_fill_holes(on) if fill else on; on=nd.binary_opening(on,iterations=opening); l,n=nd.label(on); s=nd.sum(on,l,range(1,n+1)); return np.isin(l,1+np.flatnonzero(s>least))
def even_light(a,on,r=46): # painted folds go, the weave stays
    w=nd.gaussian_filter((~on).astype(float),r)+1e-4; lum=a@[.3,.6,.1]; low=nd.gaussian_filter(lum*~on,r)/w; middle=np.median(lum[~on]); k=np.clip(middle/np.maximum(low,1),.5,2.)[...,None]; near=nd.gaussian_filter(on.astype(float),6)[...,None]; return a*(k*(1-near)+near)
def toned(p,m,k): w=nd.gaussian_filter((~m).astype(float),2.5)[...,None]; return p*(1-w+w*np.array(k)) # the cloth in another shade, what stands up stays as it is
def mask(m,size): return Image.fromarray((np.clip(nd.gaussian_filter(m.astype(float),1.4),0,1)*255).astype('uint8')).resize(size,3)
def bands(name,parts,masks,wide=1536): # strips of cloth below each other, and what stands up on them; returns where each ends
    hs=[round(p.shape[0]*wide/p.shape[1]) for p in parts]; out=Image.new('RGB',(wide,sum(hs))); up=Image.new('L',out.size); y=0
    for p,m,h in zip(parts,masks,hs): out.paste(pic(p).resize((wide,h),3),(0,y)); up.paste(mask(m,(wide,h)),(0,y)); y+=h
    out.save(D+name+'.webp',quality=92,method=5); up.save(D+name+'-raised.webp',quality=82,method=5); return [round(h/wide,4) for h in hs]
# ---- close-ups that repeat
def best_repeat(a,axis,lo=.55,m=14): # where the picture looks like its own beginning again
    b=soft(np.moveaxis(a,axis,0),1.); n=len(b); first=b[m:3*m]; best=None
    for d in range(int(lo*n),n-3*m+1): e=np.abs(b[m+d:3*m+d]-first).mean()/(1+.12*d/n); best=min(best or (9e9,0),(e,d))
    return best[1]
def mirrored(a,part=.9): h,w=a.shape[:2]; a=a[:int(part*h),:int(part*w)]; a=np.concatenate([a,a[:,::-1]],1); return np.concatenate([a,a[::-1]]) # for what has no threads: glass, lacquer, satin
def endless(a,lo=.55,m=14,light=False,axes=(0,1)):
    if light: a=even_light(a,np.zeros(a.shape[:2],bool),34)
    for ax in axes:
        b=np.moveaxis(a,ax,0); d=best_repeat(a,ax,lo,m); tile=b[m:m+d].copy(); k=np.linspace(0,1,m)[:,None,None]; tile[-m:]=tile[-m:]*(1-k)+b[:m]*k; a=np.moveaxis(tile,0,ax)
    return a
def lace(a,first,wide,top,parts,name,tip=5,holes=0): # one motif of the close-up and what lies between it and the next becomes a hem: closed above, cut round the motif below. first: middle of the motif, wide: how far the next one is away, parts: round pieces (dx, dy, r) that stay
    x0,y=int(first[0]),first[1]; h=int(y-top+max(q[1]+q[2] for q in parts)+tip); c=a[int(top):int(top)+h,x0:x0+int(wide)].copy(); w=c.shape[1]; yy,xx=np.mgrid[0:h,0:w]; on=yy<(y-top)*.8
    for dx,dy,r in parts: on|=np.hypot((xx-dx+1.5*w)%w-w/2,yy-(y-top)-dy)<r
    k=12; d=a[int(top):int(top)+h,x0-k:x0]; q=np.linspace(0,1,k)[None,:,None]; c[:,-k:]=c[:,-k:]*(1-q)+d*q
    al=np.clip(nd.gaussian_filter(np.pad(on.astype(float),((0,0),(20,20)),mode='wrap'),1.)[:,20:-20]*2-.5,0,1)
    if holes: g=nd.gaussian_filter(c.mean(-1),1.)+6*nd.gaussian_filter(c.max(-1)-c.min(-1),1.5); al*=np.clip((g-holes)/14,0,1) # the holes of the lace are grey; a pink heart is none
    Image.fromarray(np.dstack([np.clip(c,0,255),al*255]).astype('uint8'),'RGBA').save(D+name+'.webp',quality=92,method=5,exact=True); return [w,h]
def above(p,m,share,near=7.,base=None): # a strip with plain cloth of the same kind above it, `share` of its width high
    lo=soft(rgb2lab(p/255.),3.); plain=~nd.binary_dilation(m,iterations=8)&(np.linalg.norm(lo-(plain_colour(lo) if base is None else base),axis=-1)<near); d=nd.distance_transform_cdt(np.pad(plain,1),'chessboard')[1:-1,1:-1]; y,x=np.unravel_index(d.argmax(),d.shape); r=int(d[y,x])-1
    far=next((e for e in range(r,900,6) if not plain[max(0,y-r):y+r,max(0,x-e):x+e].mean()>.995),r)-6; far=max(far,r); q=p[max(0,y-r):y+r,max(0,x-far):x+far]; t=endless(q,.6,min(14,r//4)); h,k=round(share*p.shape[1]),24; w=p.shape[1]
    fill=np.tile(t,((h+k)//t.shape[0]+1,w//t.shape[1]+1,1))[-(h+k):,:w]; top=p[:k]; ok=~nd.binary_dilation(m,iterations=4)[:k]; fill=fill*(np.median(top[ok],0) if ok.sum()>400 else np.median(t.reshape(-1,3),0))/np.median(t.reshape(-1,3),0)
    a=np.linspace(0,1,k)[:,None]*1.; a=np.where(nd.binary_dilation(m,iterations=3)[:k],1.,a)[...,None]; print('   plain cloth',t.shape[:2]); return np.concatenate([fill[:h],fill[h:]*(1-a)+top*a,p[k:]]),np.concatenate([np.zeros((h,w),bool),m])
def beside(p,m,share,near=7.): # the same at both sides, `share` of its width each, so that the cloth of a wide piece goes on without a fold up to its seams
    w=p.shape[1]
    for _ in range(2): p,m=above(p.transpose(1,0,2),m.T,share*w/p.shape[0],near); p,m=p.transpose(1,0,2)[:,::-1],m.T[:,::-1]
    return p,m
# ---- shapes put down by hand, where patches have the colours of the stripes below them
def drawn(shape,ovals=(),sticks=(),polys=()):
    im=Image.new('L',(shape[1],shape[0])); d=ImageDraw.Draw(im)
    for x,y,rx,ry,t in ovals: a=np.linspace(0,2*np.pi,72); c,s=np.cos(np.radians(t)),np.sin(np.radians(t)); d.polygon([(x+rx*np.cos(q)*c-ry*np.sin(q)*s,y+rx*np.cos(q)*s+ry*np.sin(q)*c) for q in a],fill=255)
    for (x0,y0),(x1,y1),r in sticks: d.line((x0,y0,x1,y1),fill=255,width=int(2*r)); [d.ellipse((x-r,y-r,x+r,y+r),fill=255) for x,y in ((x0,y0),(x1,y1))]
    for p in polys: d.polygon(p,fill=255)
    return np.asarray(im)>128
flower=lambda c,tips,r,mid:dict(ovals=[(*c,mid,mid,0)],sticks=[((c[0]+.35*(x-c[0]),c[1]+.35*(y-c[1])),(x,y),r) for x,y in tips])
def coloured(a,box,test,close=6): # everything of one colour in a box
    x0,y0,x1,y1=box; on=np.zeros(a.shape[:2],bool); c=soft(a[y0:y1,x0:x1],2.); h,s,v=np.moveaxis(rgb2hsv(np.clip(c,0,255)/255.),-1,0); k=test(h,s,v); k=nd.binary_closing(np.pad(k,20),iterations=close)[20:-20,20:-20]; k=nd.binary_opening(nd.binary_fill_holes(k),iterations=5); l,n=nd.label(k); k=l==1+np.argmax(nd.sum(k,l,range(1,n+1))); on[y0:y1,x0:x1]=k; return on
palm=lambda h,s,v:((h>.14)&(h<.48)&(v<.9)&((h>.17)|(v<.6)))|((h<.1)&(h>.02)&(v<.72)&(s>.5)); shell=lambda h,s,v:((h>.93)|(h<.03))&(s<.66)&(s>.25)&(v>.5)
def club(k,a): # the patches of the retro hoodie
    S=a.shape[:2]; on=np.zeros(S,bool); add=lambda **q:np.logical_or(on,drawn(S,**q),out=on)
    if k==0:
        on|=coloured(a,(315,25,725,515),palm)|coloured(a,(1725,190,2100,505),shell); add(ovals=[(948,240,142,127,0),(1606,282,244,97,-67.5)],sticks=[((938,170),(938,42),33),((870,160),(803,92),30),((1025,160),(1078,75),32),((850,215),(752,193),27),((1050,210),(1155,172),28),((850,285),(748,315),25),((1050,280),(1155,308),25),((880,320),(812,402),25),((938,330),(940,437),30),((1010,320),(1085,395),28)]); add(**flower((1320,290),[(1320,212),(1385,240),(1402,298),(1370,362),(1298,368),(1240,312),(1255,245)],27,36))
    if k==1:
        on|=coloured(a,(235,80,700,600),palm)|coloured(a,(1735,285,2110,595),shell); sun=drawn(S,ovals=[(1125,385,276,278,0)],sticks=[((1125,140),(1125,20),48),((990,190),(915,55),44),((1260,190),(1345,55),44),((930,255),(752,142),42),((1330,255),(1515,140),42),((880,318),(742,316),40),((1380,318),(1523,316),40)]); x=np.arange(S[1]); line=np.interp(x,[0,690,850,900,950,1000,1100,1200,1300,1400,1560,2336],[400,372,374,405,428,447,460,450,417,372,372,372]); on|=sun&(np.arange(S[0])[:,None]<line[None]); add(ovals=[(1681,350,226,98,-70.5)]); add(**flower((668,502),[(670,428),(735,452),(752,516),(706,582),(636,582),(584,528),(600,458)],27,36)); add(**flower((1450,520),[(1465,450),(1518,486),(1520,548),(1470,588),(1410,584),(1377,528),(1402,464)],24,34))
    if k==2:
        on|=coloured(a,(260,88,665,402),shell); add(**flower((815,238),[(834,152),(894,196),(900,262),(842,320),(768,312),(724,240),(763,170)],24,37)); add(**flower((1563,232),[(1578,120),(1664,168),(1676,262),(1608,338),(1504,334),(1446,250),(1486,148)],34,46)); add(ovals=[(1900,228,100,100,0)],sticks=[((1910,150),(1920,76),24),((1850,160),(1816,106),22),((1970,160),(2030,122),21),((1830,215),(1742,212),21),((1980,216),(2066,214),22),((1840,280),(1766,318),21),((1970,285),(2036,320),22),((1872,310),(1855,378),25),((1935,310),(1958,374),24)])
    return on
def soles(look,cuts,ground): # what is seen through the clear soles from below: left half one shoe, right half the other, toes up
    out=Image.new('RGB',(1024,768)); g=ground.resize((1500,340),3)
    for i,(c,turn,wide) in enumerate(cuts):
        h=768; tile=g.transpose(Image.Transpose.ROTATE_90).resize((340*768//1000,1500*768//1000),3); base=Image.new('RGB',(512,768)); t=ground.crop((200+900*i,20,200+900*i+300,ground.height-20)).resize((512,384),3); base.paste(t,(0,0)); base.paste(t.transpose(Image.Transpose.FLIP_TOP_BOTTOM),(0,384)); base=pic(soft(arr(base),2.)); c=c.resize((wide,round(c.height*wide/c.width)),3).rotate(turn,3,True); x,y=256-c.width//2,384-c.height//2; sh=Image.new('L',base.size); sh.paste(c.getchannel('A'),(x+5,y+11)); base=pic(arr(base)*(1-.4*nd.gaussian_filter(np.asarray(sh)/255.,8)[...,None])); base.paste(c,(x,y),c); out.paste(base,(512*i,0))
    out.save(D+look+'-soles.webp',quality=88,method=5)
def cut_out(a,on,mint=False):
    if mint: l=rgb2lab(soft(a,1.5)/255.); on=on&~nd.binary_opening((l[...,1]<-4)&(l[...,2]<12),iterations=3)
    on=nd.binary_erosion(on,iterations=2); al=np.clip(nd.gaussian_filter(on.astype(float),1.),0,1); im=Image.fromarray(np.dstack([np.clip(a,0,255),al*255]).astype('uint8'),'RGBA'); return im.crop(Image.fromarray((al*255).astype('uint8')).getbbox())
# ---- the sneakers: <x>_shoes is the outer side, the inner side, then the heel, the toe cap, the tongue and the sock
def padded(p,m,sides,near=9.,low=0,top=0): # plain material of the same kind beside it, in shares of its width
    T=lambda x:np.swapaxes(x,0,1); lo=soft(rgb2lab(p/255.),3.); base=np.median(lo[~m],0); share=sides*p.shape[1]/p.shape[0]
    p,m=above(T(p),T(m),share,near,base); p,m=above(p[::-1],m[::-1],share,near,base); p,m=T(p[::-1]),T(m[::-1]); w=p.shape[1]/(1+2*sides)
    if top: p,m=above(p,m,top*w/p.shape[1],near,base)
    if low: p,m=[x[::-1] for x in above(p[::-1],m[::-1],low*w/p.shape[1],near,base)]
    return p,m
def shoes(k,look):
    a=arr(Image.open(f'{F}{k}_shoes.png')); W=a.shape[1]; (A0,A1),(B0,B1),H,X,TOE,LOW,TX,SX={'a':((4,508),(534,1005),(1052,1712),(30,830),(1030,1274),(1302,1734),(880,1398),(1428,2326)),'b':((5,564),(591,1115),(1142,1738),(6,860),(1141,1368),(1394,1738),(886,1410),(1438,2330)),'c':((5,562),(591,1082),(1112,1738),(6,855),(1112,1354),(1384,1738),(884,1322),(1351,2330))}[k]
    tone=lambda p:np.median(soft(rgb2lab(p/255.),2.4).reshape(-1,3),0); side=[a[A0:A1,6:W-6],a[B0:B1,6:W-6]]; base=[tone(p[:int(.1*len(p))]) for p in side]
    if k=='a': M=[stands(p,8,4,.5,500,3) for p in side]; M=[m|(np.arange(len(m))[:,None]>len(m)*.86) for m in M]
    else: M=[stands(p,13 if k=='b' else 9.5,5,1.,500,3,base=c,fine=2.4) for p,c in zip(side,base)]
    flat=[np.median(p[:int(.1*len(p))].reshape(-1,3),0) for p in side]; side[1]=toned(side[1],M[1],flat[0]/flat[1]); base[1]=tone(side[1][:int(.1*len(side[1]))]) # both sides in the same shade
    if k=='a': side=[toned(p,m,(1.,.965,.89)) for p,m in zip(side,M)]; base=[tone(p[:int(.1*len(p))]) for p in side] # warmer: cream
    Q=[above(p,m,.17,12.,c) for p,m,c in zip(side,M,base)]; bands(look+'-shoe',*zip(*Q),1280); info={'shoe':[[.17,round(p.shape[0]/p.shape[1],4)] for p in side]}
    # the caps: the toe above, 0.5 units wide, and below it the heel, whose picture is 0.26 units wide
    toe=a[TOE[0]:TOE[1],886:W-8]; tm=stands(toe,{'a':20,'b':16,'c':16}[k],3,1.,300,3,base=tone(toe[:9]) if k=='b' else None); heel=a[H[0]:H[1],X[0]:X[1]]; h,w=heel.shape[:2]; lo=soft(rgb2lab(heel/255.),3.)
    if k=='a': # red cherries on red: their rounds by hand, leaf and stalks by their green, foam by its white
        z=W/1400.; oval=drawn((h,w),ovals=[(u*z-X[0],v*z-H[0],q*z,r_*z,0) for u,v,q,r_ in ((203,890,82,82),(354,890,82,82))]); green=nd.binary_opening((lo[...,1]<12)&(lo[...,2]>18),iterations=2); foam=nd.binary_opening((lo[...,0]>71)&(lo[...,1]<30),iterations=3); hm=nd.binary_fill_holes(nd.binary_closing(oval|green|foam,iterations=3)); MID=(.535,.40)
    else: hm=stands(heel,{'b':16,'c':7.5}[k],6,1.,1500,5); MID=(.5,.36) if k=='b' else (.5,.395)
    heel,hm=padded(heel,hm,.16,{'a':16.,'b':9.,'c':9.}[k]); U=1024/.5; small=lambda x,wide:pic(x).resize((round(wide*U),round(wide*U*x.shape[0]/x.shape[1])),3); ms=lambda m,wide:mask(m,(round(wide*U),round(wide*U*m.shape[0]/m.shape[1])))
    th,hh,wh=small(toe,.5),small(heel,.26*1.32),.26*1.32; caps=Image.new('RGB',(1024,th.height+hh.height)); up=Image.new('L',caps.size); caps.paste(th,(0,0)); up.paste(ms(tm,.5),(0,0)); caps.paste(hh.transpose(Image.FLIP_LEFT_RIGHT),(hh.width,th.height)); caps.paste(hh,(0,th.height)); up.paste(ms(hm,wh),(0,th.height))
    caps.save(D+look+'-caps.webp',quality=92,method=5); up.save(D+look+'-caps-raised.webp',quality=82,method=5); info['caps']={'high':round(caps.height/1024,4),'toe':round(th.height/1024,4),'middle':[round((.16+MID[0])/1.32*hh.width/1024,4),round((th.height+MID[1]*.26*U)/1024,4)]}
    t=a[LOW[0]:LOW[1],TX[0]:TX[1]]; m=stands(t,26,4,1.,2500,6); l,n=nd.label(m); m=l==1+np.argmax(nd.sum(m,l,range(1,n+1))) if k!='b' else m; y,x=np.where(m); w0=t.shape[1]; c=((x.min()+x.max())/2/w0,(y.min()+y.max())/2/w0); t,m=padded(t,m,.65,{'a':30.,'b':12.,'c':30.}[k],1.5,.12); size=(700,round(700*t.shape[0]/t.shape[1])); pic(t).resize(size,3).save(D+look+'-tongue.webp',quality=90,method=5); mask(m,size).save(D+look+'-tongue-raised.webp',quality=82); info['tongue']=[round(size[1]/700,4),round((c[0]+.65)/2.3,4),round((c[1]+.12)/2.3,4)] # more of the plain cloth round it, mostly below, behind the laces
    s=endless(a[LOW[0]:LOW[1],SX[0]:SX[1]],{'a':.6,'b':.5,'c':.5}[k],axes=(1,)); h=len(s); rib=s[int(.87*h):int(.975*h)]; s[:int(.225*h)]=np.concatenate([rib,rib[::-1]]*3)[:int(.225*h)] if k=='a' else s[:int(.225*h)]; # the cherries have no stripe above them, it would only peep out below the cuff
    s=np.concatenate([s[:int(.975*h)]]+[rib[::-1],rib]*3); pic(s).save(D+look+'-socks.webp',quality=90,method=5); info['socks']=[s.shape[1],s.shape[0],h]
    json.dump(info,open(D+look+'-shoes.json','w')); print(look,info)
for k in ONLY:
    look=NAME[k]; info={}
    if os.path.exists(f'{F}{k}_shoes.png'): shoes(k,look)
    if JUST: continue
    # ---- the hoodie
    a=arr(Image.open(f'{F}{k}_hoodie.png')); P=[a[t:b] for t,b in rows(a)]; M=[stands(p,7.5) for p in P] if k=='a' else [club(i,p) for i,p in enumerate(P)] if k=='b' else [stands(p,9.5,5,fine=2.4) for p in P]; Q=[above(p,m,q,17. if k=='b' else 7.) for p,m,q in zip(P,M,MARGIN['hoodie'])]; Q=[(toned(p,m,(1.04,.9,1.2)),m) for p,m in Q] if k=='a' else Q; bands(look+'-hoodie',*zip(*Q)); info['hoodie']=[[q,round(p.shape[0]/p.shape[1],4)] for p,q in zip(P,MARGIN['hoodie'])] # of each strip: how much plain cloth lies above it, and how high it is, in widths
    # ---- the shorts and the corset
    a=arr(Image.open(f'{F}{k}_shorts.png')); P=[a[t:b] for t,b in rows(a)]; M=[stands(p,*{'a':(15,4,.45),'b':(17,5,.9),'c':(12,3)}[k]) for p in P[:2]]
    if k=='a': P[:2]=[even_light(p,m) for p,m in zip(P[:2],M)]
    N=[beside(p,m,.14,12.) for p,m in zip(P[:2],M)]; Q=[above(p,m,q/1.28,12.) for (p,m),q in zip(N,MARGIN['shorts'])]; bands(look+'-shorts',*zip(*Q),wide=1920); info['shorts']=[[round(q/1.28,5),round(p.shape[0]/p.shape[1],4)] for (p,_),q in zip(N,MARGIN['shorts'])]; shorts=P[:2],M
    c=P[2]
    if k=='a': m=stands(c,26,4,.6,1500,7); c=even_light(c,m)
    lo,hi={'a':(.5,.7),'b':(.58,.64),'c':(.6,.72)}[k]; n=c.shape[1]; d=best_repeat(c[:,:int(hi*n)+44],1,lo*n/(hi*n+44)); w=14; t=c[:,w:w+d].copy(); q=np.linspace(0,1,w)[None,:,None]; t[:,-w:]=t[:,-w:]*(1-q)+c[:,:w]*q; c=t
    if k=='a': m=stands(c,26,4,.6,1500,7)
    if k=='b': # the pink and orange daisies by their colour, the white one petal by petal
        l=rgb2lab(soft(c,2.)/255.); h,w_=c.shape[:2]; near=drawn((h,w_),ovals=[(x+e,275,178,172,0) for x in (216,1158,1626) for e in (-d,0,d)]); m=nd.binary_fill_holes(nd.binary_closing(near&(np.abs(l[...,1])>13),iterations=5))|drawn((h,w_),ovals=[(x+e,276,62,62,0) for x in (216,1158) for e in (-d,0,d)])
        for e in (-d,0,d): m|=drawn((h,w_),ovals=[(693+e,278,70,70,0)],sticks=[((693+e+.45*(x-707),278+.45*(y-292)),(x-14+e,y-14),r) for x,y,r in ((707,162,50),(808,210,48),(828,322,48),(757,402,50),(655,402,50),(583,322,50),(600,210,52))])
    if k=='c': m=stands(c,14,3,1.,900,4)
    info['corset']=[round(c.shape[0]/c.shape[1],4),round(c.shape[1]/n,4)]; bands(look+'-corset',[c],[m],1024)
    # ---- the small things
    a=arr(Image.open(f'{F}{k}_small.png')); R=rows(a,.93); print(look,[y for y in R]); top,mid,one,two=R[:4]; W=a.shape[1]
    s=endless(a[top[0]+(8 if k=='c' else 0):top[1]-(10 if k=='c' else 0)],.8,axes=(1,)); pic(s).resize((1536,round(s.shape[0]*1536/s.shape[1])),3).save(D+look+'-sole.webp',quality=90,method=5); sea=pic(s)
    white=(a[mid[0]:mid[1],int(.47*W):int(.53*W)].min(-1)>228).mean(0)>.9; x=np.flatnonzero(white)+int(.47*W); x0,x1=x.min(),x.max(); pic(a[mid[0]:mid[1],4:x0-5]).resize((640,round(640*(mid[1]-mid[0])/(x0-9))),3).save(D+look+'-lens.webp',quality=90,method=5); b=a[mid[0]:mid[1],x1+6:W-6]
    if k=='c': # the drawn board on white: cut along its outline; its colours go on beyond it
        on=(np.abs(soft(b,1.)-np.array([236,234,244])).max(-1)>26); on=nd.binary_fill_holes(nd.binary_opening(on,iterations=3)); l,n_=nd.label(on); on=l==1+np.argmax(nd.sum(on,l,range(1,n_+1))); y_,x_=np.where(on); box=(y_.min(),y_.max()+1,x_.min(),x_.max()+1); on=nd.binary_erosion(on,iterations=5); i=nd.distance_transform_edt(~on,return_distances=False,return_indices=True); b=b[i[0],i[1]][box[0]:box[1],box[2]:box[3]]
    pic(b).resize((512,round(512*b.shape[0]/b.shape[1])),3).save(D+look+'-board.webp',quality=90,method=5)
    cols=[(0,233),(242,475),(483,716),(725,958),(966,1200)]; cell=lambda r,i:a[r[0]+6:r[1]-6,int(cols[i][0]*W/1200)+12:int(cols[i][1]*W/1200)-12]
    def save(im,name,q=90): pic(im).save(D+f'{look}-{name}.webp',quality=q,method=5); info[name]=[im.shape[1],im.shape[0]]
    for i,(name,light) in enumerate((('lining',k=='b'),('rib',False),('rope',False),(None,0),('cloth',True))):
        if name: q=cell(one,i); q=q[:,26:] if (name,k)==('lining','a') else q; im=mirrored(even_light(q,np.zeros(q.shape[:2],bool),11)) if (name,k)==('cloth','a') else endless(q,.6 if name!='lining' else .5 if k=='a' else .75,light=light,axes=(1,) if (name,k)==('rib','b') else (0,1)); save(im,name)
        if name=='rope': # how many turns of colour it has across and down, and where the red or pink strand lies
            g=rgb2lab(im/255.)[...,1]; yy,xx=np.mgrid[0:g.shape[0],0:g.shape[1]]; n,F=max(((n,((g-g.mean())*np.exp(-2j*np.pi*n*(xx/g.shape[1]+yy/g.shape[0]))).mean()) for n in range(1,7)),key=lambda q:abs(q[1])); info['strands']=[n,round(float(-np.angle(F)/2/np.pi%1),3)]
    for i,(name,light) in enumerate((('upper',True),('panel',True),('mesh',False),('sock',False),('frame',False))): q=cell(two,i); save(mirrored(q) if name=='frame' else endless(even_light(q[int(.45*len(q)):,:int(.68*q.shape[1])],np.zeros((len(q)-int(.45*len(q)),int(.68*q.shape[1])),bool),20),.6) if (name,k)==('panel','a') else endless(q,.6,light=light,axes=(1,) if name=='sock' else (0,1)),name)
    L=cell(one,3); save(endless(L,.5),'trim')
    if k=='a': info['lace']=lace(L,(112,298),219,226,[(0,0,30)]+[(54*np.cos(np.radians(q)),-54*np.sin(np.radians(q)),31) for q in (90,18,162,-54,-126)],look+'-lace')
    if k=='b': info['lace']=lace(L,(70,307),144.5,232,[(0,0,50)]+[(40*np.cos(np.radians(q)),40*np.sin(np.radians(q)),20) for q in range(0,360,45)],look+'-lace')
    if k=='c': info['lace']=lace(L,(77,92),142,6,[(0,-2,58)],look+'-lace',holes=150)
    if k=='b': # the rubber below: rows of the same moulded waves in caramel, every second row moved by half a wave
        t=np.asarray(sea.convert('RGB').resize((1536,round(s.shape[0]*1536/s.shape[1])),3)).astype(float); t=t[3:int(.6*len(t))]; t=np.asarray(pic(np.tile(t,(1,2,1))[:,:2048]).resize((1024,round(len(t)/2)),3)).astype(float)
        g=t@np.array([.3,.59,.11]); g=(g/np.median(g))[...,None]; t=np.clip(g**1.5*np.array([186,98,42.]),0,255); rows=[np.roll(t,64*(i%2),1) for i in range(1+757//len(t))]; pic(np.concatenate(rows)[:757]).save(D+look+'-soles.webp',quality=88,method=5)
    if k=='a': soles(look,[(cut_out(shorts[0][0][:,1200:2160],shorts[1][0][:,1200:2160],True),-8,470),(cut_out(shorts[0][0][:,150:1180],shorts[1][0][:,150:1180],True),8,480)],sea)
    if k=='c': soles(look,[(cut_out(shorts[0][0][:,120:1000],shorts[1][0][:,120:1000]),8,500),(cut_out(shorts[0][0][:,1290:2210],shorts[1][0][:,1290:2210]),-8,490)],sea)
    if k=='b': save(endless(b[6:int(.2*len(b)),60:420],.5,5),'wood') # the bare wood of the board, for beads
    json.dump(info,open(D+look+'.json','w')); print(look,info)
