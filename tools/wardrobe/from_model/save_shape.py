# Stores finished pieces for the build script: export.py folder outfolder name=file ...
import sys,numpy as np
S,O=sys.argv[1:3]
for j in sys.argv[3:]:
    name,file=j.split("="); z=np.load(f"{S}/work/{name}_uv.npz"); P,N,U,T,L,K=[z[k] for k in "PNUTLK"]; L=L.astype(int).copy()
    if name=="skirt": # the apron gets the embroidered cloth: whole pattern pieces, so its border lies on a crease
        c=P[T].mean(1); A=np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1)
        for k in np.unique(K):
            f=np.flatnonzero(K==k); m=(c[f]*A[f,None]).sum(0)/A[f].sum(); az=abs(np.degrees(np.arctan2(m[2],m[0]-.2)))
            if L[f[0]]==1 and az<46 and m[1]>.33 and A[f].sum()/2>.004: L[f]=5
    if name=="hair": # the two tails swing: they are cloths of their own (10, 11, 12)
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        t=z["H"][T].mean(1); c=P[T].mean(1); A=.5*np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1); g=P-np.array([.25,1.35,0]); r=np.linalg.norm(g,axis=1); off=r-1/np.sqrt(((g/r[:,None]/np.array([.515,.52,.59]))**2).sum(1)); red=L==2; small=red&(c[:,1]<1.02)&(t>.5)   # small: the ribbon at the end of one tail
        drop=red&~small&(t<=.55)&(off[T].max(1)>.075); L[red&~small]=0; L=L+10*(t>.55); keep=~drop
        _,w=np.unique(np.round(P/4e-5).astype(np.int64),axis=0,return_inverse=True); w=w.ravel()[T]
        for _ in range(2): # scraps that hang on nothing
            f=np.flatnonzero(keep&~small); n=w.max()+1; q=connected_components(coo_matrix((np.ones(2*len(f)),(np.r_[w[f,0],w[f,1]],np.r_[w[f,1],w[f,2]])),(n,n)),directed=False)[1][w[f,0]]; size=np.bincount(q,A[f]); keep[f[size[q]<.012]]=False
        print("   left out",int((~keep).sum()),"triangles of the old bows"); T,L=T[keep],L[keep]; used=np.unique(T); m=np.zeros(len(P),int); m[used]=np.arange(len(used)); T=m[T]; P,N,U=P[used],N[used],U[used]
    o=np.argsort(L,kind="stable"); T,L=T[o],L[o]; a,b=P.min(0),np.ptp(P,axis=0); u,w=U.min(0),np.ptp(U,axis=0); q=lambda x,a,b: np.round((x-a)/b*65535).astype("<u2")
    data=np.array([len(P),len(T)],"<u4").tobytes()+np.r_[a,b,u,w].astype("<f4").tobytes()+q(P,a,b).tobytes()+q(U,u,w).tobytes()+np.round(np.clip(N,-1,1)*127).astype("i1").tobytes()+L.astype("u1").tobytes(); data+=b"\0"*(-len(data)%2)+T.astype("<u2").tobytes()
    open(f"{O}/{file}.bin","wb").write(data); print(name,len(data)//1000,"kB",len(P),"points",len(T),"triangles",{int(k):int((L==k).sum()) for k in np.unique(L)},"flat size",np.round(w,2))
