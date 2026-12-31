# The pictures of Pastel Prism Guardian in strong colours, for the looks prism-aurora, prism-ruby and prism-royal. Run in the repo root:
#
#   python tools/wardrobe/from_model/bold_prints.py [crystal-front glass-back ...]
#
# art/wardrobe_prints/pastel-prism-guardian/*.webp -> .../bold/*.webp. Colours are turned and deepened in OKLab; white sparkles and gold lines stay.
import sys,os,numpy as np
from PIL import Image
D='art/wardrobe_prints/pastel-prism-guardian/'; os.makedirs(D+'bold',exist_ok=True)
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); cod=lambda c:np.where(c<=.0031308,12.92*c,1.055*np.maximum(c,0)**(1/2.4)-.055)
A=np.array([[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]]); B=np.array([[.2104542553,.7936177850,-.0040720468],[1.9779984951,-2.4285922050,.4505937099],[.0259040371,.7827717662,-.8086757660]])
def lab(c): return np.cbrt(lin(c)@A.T)@B.T
def rgb(l):
    out=((l@np.linalg.inv(B).T)**3)@np.linalg.inv(A).T; return out
s_=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
AUR=[(0,-52),(60,52),(95,92),(150,150),(200,174),(250,232),(305,281),(350,306),(360,308)]; CHU=[(0,16),(30,28),(60,64),(95,90),(150,152),(195,170),(250,262),(305,302),(345,364),(360,376)]; ROY=[(0,-6),(60,60),(95,92),(150,155),(200,206),(250,258),(305,303),(350,350),(360,354)]
S={ # hue map, chroma gain, most chroma, darkest (where a pastel of lightness lo lands), lo, bend, cloth colour for grey grounds
 'crystal-front':(AUR,2.7,.27,.2,.62,1.5,None),'crystal-back':(AUR,2.5,.27,.2,.6,1.4,None),'crystal-film':(AUR,2.6,.27,.22,.6,1.45,None),
 'glass-front':(CHU,2.2,.25,.26,.5,1.15,None),'glass-back':(CHU,1.9,.24,.26,.42,1.1,None),'glass-petal':(CHU,2.6,.26,.3,.6,1.2,None),'glass-tulip':(CHU,2,.25,.3,.5,1.1,None),'glass-leaves':(CHU,2.8,.23,.26,.6,1.25,None),'glass-vine':(CHU,2.8,.23,.26,.6,1.25,None),
 'jewel-pearl':(ROY,2.8,.25,.42,.66,1.3,None),'embroidery':(CHU,3.2,.23,.36,.4,1.25,(.33,.15,300))}
FROM={'crystal-film':'prism-light','jewel-pearl':'prism-light'} # both from one picture, a mirrored piece of crystal-back: the pale film and pearl of the pastel looks lose their stars and their colour when deepened
for n,(H,gain,most,low,lo,bend,ground) in S.items():
    if sys.argv[1:] and n not in sys.argv[1:]: continue
    c=np.asarray(Image.open(D+FROM.get(n,n)+'.webp').convert('RGB')).astype(np.float64)/255
    l=lab(c); L,a,b=l[...,0],l[...,1],l[...,2]; C=np.hypot(a,b); h=np.degrees(np.arctan2(b,a))%360
    hi=c.max(-1); mn=c.min(-1); sat=np.where(hi>0,(hi-mn)/np.maximum(hi,1e-6),0); r,g,bb=c[...,0],c[...,1],c[...,2]; hv=np.where(r>=hi,60*(g-bb)/np.maximum(hi-mn,1e-6),200)
    gold=s_(16,24,hv)*s_(54,46,hv)*s_(.1,.22,sat) if n.startswith('glass') else 0*L
    h2=np.radians(np.interp(h,[x for x,_ in H],[y for _,y in H])); t=np.clip((L-lo)/(1-lo),0,1); L2=np.where(L<lo,L*low/lo,low+(1-low)*t**bend); white=s_(.93,.985,L)*s_(.05,.02,C); C2=np.minimum(C*gain,most*(1-np.exp(-C*gain/most*1.6)))*1.0
    # strong colour needs room: very light tones are taken down as far as they are colourful
    L2=L2-(L2-.62).clip(0)*s_(.03,.11,C)*.75*(1-white)
    if ground:
        gl,gc,gh=ground; dh=np.abs((h-80+180)%360-180); k=s_(.5,.7,L)*np.maximum(s_(.02,.012,C),s_(23,14,dh)*s_(.085,.06,C)); from_=Image.fromarray((k*255).astype(np.uint8)); from PIL import ImageFilter; k=np.asarray(from_.filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(.8)))/255.; L2=L2*(1-k)+k*(gl+.55*(L-.86)); a2=C2*np.cos(h2)*(1-k)+k*gc*np.cos(np.radians(gh)); b2=C2*np.sin(h2)*(1-k)+k*gc*np.sin(np.radians(gh))
    else: a2,b2=C2*np.cos(h2),C2*np.sin(h2)
    L2=L2*(1-gold)+gold*L*.97; a2=a2*(1-gold)+gold*a*1.25; b2=b2*(1-gold)+gold*b*1.35
    out=rgb(np.stack([L2,a2,b2],-1)); # fit into what a screen can show: less colour, same lightness
    for _ in range(12):
        bad=(out.max(-1)>1.0)|(out.min(-1)<0)
        if not bad.any(): break
        a2=np.where(bad,a2*.93,a2); b2=np.where(bad,b2*.93,b2); out=rgb(np.stack([L2,a2,b2],-1))
    Image.fromarray((np.clip(cod(np.clip(out,0,1)),0,1)*255+.5).astype(np.uint8)).save(D+'bold/'+n+'.webp',quality=90,method=5); print(n,end=' ')
