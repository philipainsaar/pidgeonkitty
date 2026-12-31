# Cuts the triangles along the borders between colours, so that every border is a smooth line: cut.py folder name,name
import sys,numpy as np
from lab import *; from areas import spots
from rules import RULES
S=sys.argv[1]
def cut(P,T,V):
    L=V.argmax(1); t=L[T]; same=(t[:,0]==t[:,1])&(t[:,1]==t[:,2]); out=[T[same]]; lab=[t[same,0]]; M=T[~same]; l=L[M]; new=[P]; n=len(P); at={}; more=[]
    def mid(a,b):
        k=(a,b) if a<b else (b,a)
        if k not in at: a,b=k; la,lb=L[a],L[b]; da=V[a,la]-V[a,lb]; db=V[b,lb]-V[b,la]; w=np.clip(da/max(da+db,1e-12),.04,.96); at[k]=n+len(more); more.append(P[a]*(1-w)+P[b]*w)
        return at[k]
    tri=[]; tl=[]
    for q,w in zip(M.tolist(),l.tolist()):
        if len(set(w))==3:
            m=[mid(q[i],q[(i+1)%3]) for i in range(3)]; c=n+len(more); more.append(sum(more[x-n] for x in m)/3)
            for i in range(3): tri+= [[q[i],m[i],c],[q[i],c,m[(i+2)%3]]]; tl+=[w[i]]*2
        else:
            i=0 if w[1]==w[2] else 1 if w[0]==w[2] else 2; a,b,c=q[i],q[(i+1)%3],q[(i+2)%3]; x,y=mid(a,b),mid(a,c); tri+=[[a,x,y],[x,b,c],[x,c,y]]; tl+=[w[i],w[(i+1)%3],w[(i+1)%3]]
    return np.concatenate([P,np.array(more)]),np.concatenate([out[0],np.array(tri)]),np.r_[lab[0],tl]
for name in sys.argv[2].split(","):
    z=np.load(f"{S}/work/{name}_area.npz"); P,T,L=cut(z["P"],z["T"],z["V"]); a=areas(P,T); L=spots(T,a,L,RULES[name]["least"]); np.savez(f"{S}/work/{name}_cut.npz",P=P,T=T,L=L,F=SHOW[L]); print(name,len(T),"areas",parts(T,L).max()+1)
