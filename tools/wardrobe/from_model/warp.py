# Gives the pieces the friends' round shape (game units: front +x, up +y, right paw +z): warp.py folder name,name
import sys,json,numpy as np
from scipy.ndimage import gaussian_filter,distance_transform_edt,map_coordinates
from scipy.interpolate import PchipInterpolator
from lab import *
S=sys.argv[1]; B=json.load(open(S+"/work/body.json")); C=B["C"]; Y=np.array(B["ys"]); R=np.array(B["r"]); N=B["N"]
sm=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
lerp=lambda a,b,t: a+(b-a)*t
def fill(g,bad): i=distance_transform_edt(bad,return_distances=False,return_indices=True); return g[tuple(i)]
def body_table():
    g=R.copy(); bad=(g<.2)|(g>.62); g3=np.concatenate([g]*3,1); b3=np.concatenate([bad]*3,1); g=fill(g3,b3)[:,N:2*N]; g=.5*(g+g[:,(-np.arange(N))%N]); return gaussian_filter(g,(1.5,2),mode=("nearest","wrap"))
BODY=body_table()
def at(tab,ys,th,y): # th in radians from the front, y height
    iy=np.interp(y,ys,np.arange(len(ys))); it=(th/(2*np.pi)*tab.shape[1])%tab.shape[1]; t=np.concatenate([tab,tab[:,:1]],1); return map_coordinates(t,[iy,it],order=1,mode="nearest")
def layers(th,z,r,zs,n=72,q=(2,97),soft=(1.6,2)): # inner and outer edge of what lies around the middle, for each direction and height
    i=np.clip(np.searchsorted(zs,z)-1,0,len(zs)-2); k=((th/(2*np.pi)*n)%n).astype(int); key=i*n+k; o=np.argsort(key,kind="stable"); key=key[o]; rr=r[o]; m=(len(zs)-1)*n; st=np.searchsorted(key,np.arange(m)); en=np.searchsorted(key,np.arange(m),side="right"); lo=np.full(m,np.nan); hi=lo.copy()
    for j in range(m):
        if en[j]-st[j]>8: lo[j],hi[j]=np.percentile(rr[st[j]:en[j]],q)
    out=[]
    for g in (lo,hi): g=g.reshape(-1,n); g3=np.concatenate([g]*3,1); g=fill(g3,np.isnan(g3))[:,n:2*n]; g=.5*(g+g[:,(-np.arange(n))%n]) if SYM else g; out.append(gaussian_filter(g,soft,mode=("nearest","wrap")))
    return out,(zs[1:]+zs[:-1])/2
SYM=True
def curve(x,xs,ys): # a smooth line through the points
    from scipy.interpolate import PchipInterpolator; return PchipInterpolator(xs,ys,extrapolate=True)(x)
def soft_over(q,low,d=.012): return low+d*np.logaddexp(0,(q-low)/d)      # never below `low`, without a sharp bend
def skirt_map(P,lay,s=1.7):
    x,y,z=P.T; th=np.arctan2(x,-y); r=np.hypot(x,y); a=np.degrees(np.abs(th)); hi,zc=lay
    h=curve(z,[-.165,-.085,.085,.255,.30],[.06,.185,.395,.665,.74])    # heights
    ta=curve(a,[0,34,90,142,180],[0,31,90,152,180])                     # directions: apron and bow stay narrow
    d=curve(a,[0,45,90,135,180],[0,.25,1,.35,0]); back=sm(130,160,a)
    outer=lerp(curve(np.clip(h,.05,.75),[.05,.185,.40,.60,.66,.75],[.19,.19,.145,.095,.052,.03]),curve(np.clip(h,.05,.75),[.05,.185,.40,.55,.66,.75],[.25,.25,.265,.17,.08,.05]),d); outer=outer+.085*back*sm(.48,.60,h)
    env=np.maximum(BODY,BODY[(Y>.5)&(Y<.66)].max(0)*lerp(.90,1,sm(.18,.5,Y))[:,None]); env=np.where(Y[:,None]>.62,BODY,env); w=np.radians(ta); base=at(env,Y,w,h); q=base+outer+s*(r-at(hi,zc,th,z)); q=soft_over(q,at(BODY,Y,w,h)+.010); w=w*np.sign(th); return np.c_[C+q*np.cos(w),h,-q*np.sin(w)]
def skirt(P,T,L):
    x,y,z=P.T; th=np.arctan2(x,-y); r=np.hypot(x,y); use=z>-.10; (lo,hi),zc=layers(th[use],z[use],r[use],np.linspace(-.10,.31,42),q=(2,96),soft=(2.6,2.6)); lay=(hi,zc); Q=skirt_map(P,lay)
    # the ribbons that hang out below keep their form and hang from one place
    for m in (1,-1):
        A=np.array([[m*.205,-.045,-.055]]); s=(x*m>.15)&(z<-.045)&(y<.06)&(y>-.12); k=sm(-.05,-.078,z[s]); G=(P[s]-A)*np.array([1.75,1.75,1.3]); at0=skirt_map(A,lay)[0]; H=np.c_[-G[:,1],G[:,2],-G[:,0]]+at0; Q[s]=Q[s]*(1-k)[:,None]+H*k[:,None]
    return Q
def shoes(P,T,L):
    x,y,z=P.T; m=np.where(x>0,1.,-1.); x=np.abs(x)
    up=sm(-.86,-.72,z); cx=lerp(.137,.143,up); cy=lerp(-.171,-.103,up); dx=x-cx; dy=-(y-cy); th=np.arctan2(dx,dy); r=np.hypot(dx,dy)
    # the outline of the shoe itself, without bow and ruffle: outer edge up to the ankle, then a round ankle
    use=(z<-.715)&(x<.202); (lo,hi),zc=layers(th[use],z[use],r[use],np.linspace(-.955,-.715,25),q=(2,90),soft=(1.2,2.2)); env=at(hi,zc,th,np.minimum(z,-.735)); env=lerp(env,.046,sm(-.755,-.715,z))
    hs=lerp(-.862,-.803,sm(-.205,-.10,y)); toe=sm(-.18,-.235,y); zt=lerp(-.77,-.785,toe); ht=lerp(.125,.165,toe)
    h=np.where(z<hs,lerp(-.075,.03,(z+.952)/(hs+.952)),np.where(z<zt,lerp(.03,ht,(z-hs)/(zt-hs)),np.where(z<-.715,lerp(ht,.205,(z-zt)/(-.715-zt)),.205+(z+.715)*1.0)))
    v=np.clip((h-.05)/.155,0,1)**2.6; c,n=np.cos(th),np.sin(th); sole=np.stack([.078+np.sign(c)*np.abs(c)**.80*.338,np.sign(n)*np.abs(n)**.92*.204*(1+.05*c)],-1); ankle=np.stack([-.008+c*.250,n*.222],-1); mid=lerp(np.array([.078,0.]),np.array([-.008,0.]),v[:,None]); E=lerp(sole,ankle,v[:,None])-mid; e=np.hypot(E[:,0],E[:,1]); d=E/e[:,None]
    s=lerp(2.1,.8,sm(.2,-.5,n)); q=np.where(r<env,e*(r/env),e+s*(r-env)); G=mid+d*q[:,None]; return np.c_[.265+G[:,0],h,-m*(.264+G[:,1]+G[:,0]*.04)]
def keep_shoes(P,T,L): # the sock is left out: there the friend shows its own fur
    m=P[T].mean(1); x=np.abs(m[:,0]); r=np.hypot(x-.143,m[:,1]+.103); return ~((m[:,2]>-.69)&(r<.047+.10*np.clip(m[:,2]+.665,0,1)))
def sleeve(P,T,L):
    m=np.where(P[:,0]>0,1.,-1.); x,y,z=np.abs(P[:,0]),P[:,1],P[:,2]; A=B["arms"]["1"]; a,d,u0,v0=(np.array(A[k]) for k in "aduv")
    zs=[.29,.35,.41,.45,.50,.535]; mx=PchipInterpolator(zs,[.197,.200,.182,.165,.150,.135],extrapolate=True); my=PchipInterpolator(zs,[-.010,-.002,-.002,.003,.006,.010],extrapolate=True)
    global SYM; SYM=False; use=np.ones(len(P),bool); use[T[L==RED].ravel()]=False; dx,dy=x-mx(z),-(y-my(z)); (lo,hi),zc=layers(np.arctan2(dx,dy)[use],z[use],np.hypot(dx,dy)[use],np.linspace(.29,.54,21),q=(2,93),soft=(1.6,3)); SYM=True
    f=np.array([1.,0,0])-d[0]*d; f/=np.linalg.norm(f); o=np.cross(f,d); o*=np.sign(o[2]); ta=np.array(A["at"]); ar=np.array(A["r"]); ar=np.clip(np.where(ar<0,.05,ar),.05,.19); ar=gaussian_filter(ar,(1.2,1.2),mode=("nearest","wrap"))
    def go(x,y,z):
        dx,dy=x-mx(z),-(y-my(z)); th=np.arctan2(dx,dy); r=np.hypot(dx,dy); t=curve(z,[.293,.42,.535],[.29,.11,-.05]); D=np.cos(th)[:,None]*f+np.sin(th)[:,None]*o; arm=at(ar,ta,np.arctan2(D@v0,D@u0),t); inside=sm(.15,-.75,np.sin(th))*sm(.17,.03,t)
        outer=curve(t,[-.05,.04,.11,.18,.25,.30],[.045,.085,.035,.085,.10,.06])*(1-.75*inside); q=arm+outer+1.5*(1-.5*inside)*(r-at(hi,zc,th,z)); q=soft_over(q,arm+.012,.008); return a+d*t[:,None]+D*q[:,None]
    G=go(x,y,z); K=np.zeros(len(P)); K[T[L==RED].ravel()]=1; M=smoothing(graph(P,T))
    for _ in range(40): K=np.maximum(M@K,0)
    K=np.clip(K*1.5,0,1); k0=np.array([.190,-.066,.445]); g=np.c_[x,y,z]-k0; e=1e-3; J=np.stack([(go(*[np.array([v]) for v in k0+np.eye(3)[i]*e])-go(*[np.array([v]) for v in k0]))[0]/e for i in range(3)]); U,_,Vt=np.linalg.svd(J); Rg=U@Vt
    H=go(*[np.array([v]) for v in k0])+(g*np.array([1.75,1.6,1.5]))@Rg+.012*((np.array([.35,-1.,0])/1.06)@Rg); G=G*(1-K[:,None])+H*K[:,None]
    G[:,2]*=m; return np.c_[G[:,0],G[:,1],-G[:,2]]
def hair(P,T,L):
    H=B["HEAD"]; ct=np.array([H["x"],H["y"],0]); rt=np.array(H["r"]); x,y,z=P.T; ax=np.abs(x); tail=sm(.150,.190,ax+.35*y); hair.k=tail
    cs=np.array([0,0,.745]); g=P-cs; r=np.linalg.norm(g,axis=1); az=np.arctan2(g[:,0],-g[:,1]); el=np.degrees(np.arcsin(np.clip(g[:,2]/r,-1,1))); global SYM; SYM=False; use=(tail<.3)&(el>-75); (lo,hi),ec=layers(az[use],el[use],r[use],np.linspace(-75,90,34),n=48,q=(2,90),soft=(1.3,1.6)); SYM=True; env=at(hi,ec,az,el); hair.o=r-env
    A=np.degrees(np.abs(az)); face=sm(62,38,A); et=lerp(curve(el,[-75,-50,-20,20,90],[-62,-42,-16,22,90]),curve(el,[-75,-50,-28,10,90],[-28,-8,19,42,90]),face); at_=curve(A,[0,18,26,34,60,90,180],[0,27,40,52,78,99,180]); a2=np.radians(at_)*np.sign(az); e2=np.radians(et); D=np.c_[np.cos(e2)*np.cos(a2),np.sin(e2),-np.cos(e2)*np.sin(a2)]; skin=1/np.sqrt((D**2/rt**2).sum(1))
    q=skin+.062+2.6*(r-env); q=soft_over(q,skin+.012,.010); out=ct+D*q[:,None]
    for m in (1,-1): # the two tails hang from their ribbons and keep their own form
        tie=np.array([[m*.158,.045,.80]]); k=tail*(x*m>0); g=P-tie; tt=np.array([ct[0]-.045*2.2,1.62,-m*.60]); Q=tt+np.c_[-g[:,1]*1.95,g[:,2]*1.85,-g[:,0]*1.95]; out=out*(1-k)[:,None]+Q*k[:,None]
    w=(1-tail)*sm(1.00,1.10,out[:,1])*sm(1.62,1.50,out[:,1]); o=out-ct; a=np.degrees(np.arctan2(o[:,2],o[:,0])); f=np.hypot(o[:,0],o[:,2]); b=np.abs(a); b=b+w*sm(15,25,b)*(soft_over(b,46,5.)-b); b=np.radians(b)*np.sign(a); out=ct+np.c_[np.cos(b)*f,o[:,1],np.sin(b)*f]   # the eyes stay free
    e=out-ct; r=np.linalg.norm(e,axis=1); e/=r[:,None]; skin=1/np.sqrt((e**2/rt**2).sum(1)); return ct+e*soft_over(r,skin+.012,.006)[:,None]
def keep_hair(P,T,L,Q): # what lies deep inside is never seen
    o=hair.o[T].max(1); n=cross(Q,T); n/=np.maximum(1e-12,np.linalg.norm(n,axis=1,keepdims=True)); m=Q[T].mean(1)-np.array([B["HEAD"]["x"],B["HEAD"]["y"],0]); m/=np.linalg.norm(m,axis=1,keepdims=True); k=hair.k[T].min(1); g=P[T].mean(1)-np.array([0,0,.745]); curl=(o>.016)&(g[:,2]>.105)&(np.abs(g[:,0])<.135)&(g[:,0]<-.04)&(L==BLACK)&(k<.5)
    c=P[T].mean(1); p=parts(T,L); clip=np.unique(p[(L==RED)&(c[:,0]>.06)&(c[:,0]<.12)&(c[:,1]<-.105)]); L[np.isin(p,clip)&(c[:,1]<-.10)]=BLACK; near=np.linalg.norm(Q[T].mean(1)-np.array([B['HEAD']['x'],B['HEAD']['y'],0]),axis=1)<.66; L[(L==WHITE)&((n*m).sum(1)<.1)&((k<.35)|near)]=BLACK
    return ~(curl|((k<.5)&((o<-.030)|((o<-.012)&((n*m).sum(1)<-.35)))))
CALM={"hair":4,"sleeve":10,"skirt":8}
def calm(P,T,times): # rounds the flat faces of the old mesh without making anything thinner; open edges stay where they are
    e=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),axis=1); u,n=np.unique(e,axis=0,return_counts=True); free=np.ones(len(P)); free[u[n==1].ravel()]=0; M=smoothing(graph(P,T)); P=P.copy()
    for _ in range(times):
        for k in (.55,-.58): P=P+k*free[:,None]*(M@P-P)
    return P
KEEP={"shoes":keep_shoes}
WARP={"skirt":skirt,"shoes":shoes,"sleeve":sleeve,"hair":hair}
if __name__=="__main__":
    for name in sys.argv[2].split(","):
        z=np.load(f"{S}/work/{name}_cut.npz"); P,T,L=z["P"],z["T"],z["L"]; ok=KEEP[name](P,T,L) if name in KEEP else np.ones(len(T),bool); T,L=T[ok],L[ok]; P=calm(P,T,CALM.get(name,8)); Q=WARP[name](P,T,L)
        if name=='hair': ok=keep_hair(P,T,L,Q); T,L=T[ok],L[ok]
        H=hair.k if name=='hair' else np.zeros(len(Q)); used=np.unique(T); H=H[used]; of=np.zeros(len(Q),int); of[used]=np.arange(len(used)); Q=Q[used]; T=of[T]; N=vnormals(Q,T); np.savez(f"{S}/work/{name}_fit.npz",P=Q,T=T,L=L,F=SHOW[L]); D=np.zeros(4,np.uint32); key=T.ravel()*8+np.repeat(L,3); uk,inv=np.unique(key,return_inverse=True); own=uk//8
        with open(f"{S}/work/{name}_fit.bin","wb") as f: f.write(np.array([len(own),len(T)],np.uint32).tobytes()); f.write(Q[own].astype(np.float32).tobytes()); f.write(N[own].astype(np.float32).tobytes()); f.write(inv.ravel().astype(np.uint32).tobytes())
        np.savez(f"{S}/work/{name}_split.npz",L=(uk%8).astype(np.int8),H=H[own]); print(name,np.round(Q.min(0),3),np.round(Q.max(0),3))
