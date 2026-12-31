from lab import *
def comp(T,L,m,a):
    p=parts(T,L); n=p.max()+1; size=np.bincount(p,a,n); lo=np.full((n,3),9.); hi=-lo.copy()
    for k in range(3): np.minimum.at(lo[:,k],p,m[:,k]); np.maximum.at(hi[:,k],p,m[:,k])
    lab=np.zeros(n,int); lab[p]=L; return p,size,lo,hi,lab
def put(C,s,k,w=1.):  C[s]=C[s]*(1-w); C[s,k]+=w
def swap(C,s,a,b): C[s,b]+=C[s,a]; C[s,a]=0          # what was colour a there, is b
def xyz(m): return np.abs(m[:,0]),m[:,1],m[:,2]
def skirt(m,C,f):
    x,y,z=xyz(m); C=C.copy(); swap(C,slice(None),SKIN,WHITE); swap(C,slice(None),SKIN,WHITE)
    side=(x>.15)&(z>.135)&(y<.13); put(C,side,BLACK); put(C,(x>.165)&(z>.137)&(y>=.13),BLACK)
    C[z<.03,RED]*=1.7; pleats=(y<-.12)&(x>.052)&(x<.13)&(z>-.045)&(z<.1); swap(C,pleats,RED,BLACK); swap(C,(x>.25)&(z<.0),RED,WHITE)
    low=(z<-.082)|((z<-.058)&(x>.172)&(x<.3)&(y<.07)&(y>-.09)); swap(C,low,WHITE,RED); swap(C,low,BLACK,RED)
    bow=(y>.1)&(x<.165)&(z>.145); swap(C,bow&(z>.2),BLACK,WHITE); swap(C,bow,RED,WHITE)
    apron=(y<-.09)&(x<.105)&(z>.09); swap(C,apron,RED,WHITE); swap(C,apron&(x<.1)&(z>.115),BLACK,WHITE)
    frill=(y<-.125)&(x>.075)&(x<.15)&(z>.075)&(z<.225); swap(C,frill,RED,WHITE); C[frill&(y<-.135),WHITE]+=.35
    return C
def skirt2(m,L,f,T,a):
    p,s,lo,hi,lab=comp(T,L,m,a); new=lab.copy(); X=np.maximum(np.abs(lo[:,0]),np.abs(hi[:,0]))
    new[(lab==WHITE)&(lo[:,1]>.05)&(lo[:,2]>-.03)&(hi[:,2]<.14)&(s<.0025)&(X<.27)]=BLACK
    new[(lab==WHITE)&(hi[:,1]<-.02)&(hi[:,2]<.09)&(lo[:,2]>-.02)&(s<.0011)&(X<.2)]=BLACK; return new[p]
def top(m,C,f):
    x,y,z=xyz(m); C=C.copy(); swap(C,(z<.484)&(y<-.05),SKIN,WHITE); swap(C,z>.572,SKIN,WHITE)
    put(C,z<.3265-.0135*(y>0),BLACK); swap(C,(z<.349)&(z>.3265-.0135*(y>0)),BLACK,WHITE); jabot=(x<.03)&(y<-.05)&(z>.525)&(z<.548); put(C,jabot,WHITE)
    tie=(x<.026)&(y<-.05)&(z>.40)&(z<.455); swap(C,tie,BLACK,RED); frill=(x>.092)&(z>.44); swap(C,frill,RED,WHITE); C[frill&(x>.105),WHITE]+=.4; swap(C,(y>0)&(z>.36)&(z<.43)&(x<.12),WHITE,BLACK); return C
def shoes(m,C,f):
    x,y,z=xyz(m); C=C.copy(); outer=((x>.207)|((x>.198)&(y<-.05)&(y>-.115)))&(z>-.76); swap(C,outer,SKIN,RED); swap(C,outer,WHITE,RED); swap(C,slice(None),SKIN,WHITE)
    ruff=(z>-.678)&~outer; swap(C,ruff,RED,WHITE); C[(z>-.672)&~outer,WHITE]+=.6; vamp=(z<-.815)&(y<-.17); swap(C,vamp,WHITE,BLACK); swap(C,(z<-.80)&(y>-.17),WHITE,BLACK); swap(C,z<-.86,RED,BLACK); put(C,z<-.885,BLACK); return C
def shoes_fix(P,V): # the white band around the platform: a straight line, whatever the triangles are
    x,y,z=np.abs(P[:,0]),P[:,1],P[:,2]; d=np.minimum(np.minimum(-.8905-z,z+.9265),-.182-y)/.004; s=z<-.8785; V=V.copy(); V[s]=0; w=np.clip(.5+.5*d[s],0,1); V[s,WHITE]=w; V[s,BLACK]=1-w; return V
def hair(m,C,f): C=C.copy(); swap(C,slice(None),SKIN,WHITE); swap(C,slice(None),BLUE,BLACK); swap(C,(m[:,0]<-.2)&(m[:,2]<.62),RED,BLACK); return C
def sleeve(m,C,f): z=m[:,2]; C=C.copy(); C[:,RED]*=.55; swap(C,slice(None),SKIN,BLACK); swap(C,z<.42,WHITE,BLACK); return C
RULES={"hair":dict(edit=hair,r=.012,stop=.12,least=[6e-4,1.1e-3,5e-4,9,9],line=.008),
 "shoes":dict(edit=shoes,r=.010,stop=.10,least=[3e-4,3e-4,2.2e-4,9,9],fix=shoes_fix),
 "skirt":dict(edit=skirt,after=skirt2,r=.012,stop=.12,least=[1.1e-3,7e-4,4.5e-4,6e-4,9],line=.0075),
 "sleeve":dict(edit=sleeve,r=.012,stop=.12,least=[5e-4,5e-4,5e-4,9,9],line=.008),
 "top":dict(edit=top,r=.007,stop=.08,least=[1.6e-4,2e-4,1.6e-4,9,5e-4],line=.005)}
