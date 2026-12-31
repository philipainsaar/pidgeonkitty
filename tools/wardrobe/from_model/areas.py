import sys,numpy as np,json,time
from lab import *
from rules import RULES,comp
S=sys.argv[1]; names=sys.argv[2].split(",")
def to_v(P,T,a,X):
    V=np.zeros((len(P),X.shape[1])); s=np.zeros(len(P))
    for k in range(3):
        for c in range(X.shape[1]): V[:,c]+=np.bincount(T[:,k],X[:,c]*a,len(P))
        s+=np.bincount(T[:,k],a,len(P))
    return V/np.maximum(s,1e-12)[:,None]
def field(P,T,V,N,r,stop):
    """Lets values spread along the cloth over about r. stop: how strongly inner creases hold them back."""
    def w(e):
        d=P[e[:,1]]-P[e[:,0]]; l=np.maximum(np.linalg.norm(d,axis=1),1e-5); bend=((N[e[:,1]]-N[e[:,0]])*d).sum(1)/l**2; return np.exp(-np.maximum(0,-bend)*stop)/np.maximum(l,6e-4)
    M=smoothing(graph(P,T,w)); e=edges(T); h=np.median(np.linalg.norm(P[e[:,0]]-P[e[:,1]],axis=1)); n=max(2,int(round((r/h)**2*1.6)))
    for _ in range(n): V=.25*V+.75*(M@V)
    return V
def spots(T,a,L,least):
    x,y,_e=face_neighbours(T); m=len(T)
    for _ in range(14):
        same=L[x]==L[y]; p=connected_components(sp.coo_matrix((np.ones(same.sum()),(x[same],y[same])),(m,m)),directed=False)[1]; size=np.bincount(p,a); lab=np.zeros(len(size),int); lab[p]=L; small=size<np.asarray(least)[lab]
        if not small.any(): break
        ok=~same; u,v=np.r_[x[ok],y[ok]],np.r_[y[ok],x[ok]]; vote=np.zeros((len(size),5)); np.add.at(vote,(p[u],L[v]),1.); ch=small&(vote.sum(1)>0); ch&=size<=max(np.median(size[ch]),1e-7) if ch.sum()>6 else True; L=np.where(ch[p],vote.argmax(1)[p],L)
    return L
if __name__=="__main__":
    jobs=[]
    for name in names:
        R=RULES[name]; z=np.load(f"{S}/work/{name}_fine.npz"); P,T,C=z["P"],z["T"],z["C"].astype(float); a=areas(P,T); m=P[T].mean(1); f=cross(P,T); f/=np.maximum(1e-14,np.linalg.norm(f,axis=1,keepdims=True))
        N=vnormals(P,T); M=smoothing(graph(P,T))
        for _ in range(R.get("calm",6)): N=N+M@N; N/=np.maximum(1e-12,np.linalg.norm(N,axis=1,keepdims=True))
        C=R["edit"](m,C,f); V=field(P,T,to_v(P,T,a,C),N,R["r"],R["stop"]); L=V[T].mean(1).argmax(1); L=spots(T,a,L,R["least"]); L=R.get("after",lambda *q:q[1])(m,L,f,T,a); L=spots(T,a,L,R["least"])
        V=field(P,T,to_v(P,T,a,np.eye(5)[L]),N,R.get("line",.0065),R["stop"]*.15)
        if "fix" in R: V=R["fix"](P,V)
        np.savez(f"{S}/work/{name}_area.npz",P=P,T=T,L=L,V=V,F=SHOW[V[T].mean(1).argmax(1)]); print(name,"areas",parts(T,L).max()+1)
