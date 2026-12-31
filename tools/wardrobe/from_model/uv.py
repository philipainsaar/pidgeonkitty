# Unfolds every cloth area with as little stretching as possible: uv.py folder name,name
# Areas are cut along their creases until each piece lies flat; threads run down the cloth (hair: along the strands); neighbours join up.
import sys,json,numpy as np
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import dijkstra
from lab import *
S=sys.argv[1]; B=json.load(open(S+"/work/body.json")); H=B["HEAD"]; HEADC=np.array([H["x"],H["y"],0.])
def unit(a): return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)
def frames(P,T,g): # the flat axes of every triangle: v along g
    n=unit(cross(P,T)); v=g-(g*n).sum(1)[:,None]*n; v=unit(v); return -np.cross(v,n),v,n   # seen from outside: u to the right, v down
class Flat:
    def __init__(s,P,T,u,v,fixed):
        s.ids,t=np.unique(T,return_inverse=True); s.t=t.reshape(-1,3); q=P[s.ids]; s.m=len(s.ids); e=[(0,1,2),(1,2,0),(2,0,1)]; s.loc=np.stack([np.stack([((q[s.t[:,k]]-q[s.t[:,0]])*a).sum(1) for a in (u,v)],1) for k in range(3)],1); s.fixed=fixed
        L=s.loc; s.area=.5*np.abs((L[:,1,0]*L[:,2,1]-L[:,1,1]*L[:,2,0])); s.cot=np.zeros((len(s.t),3))
        for i,j,k in e: a=L[:,i]-L[:,k]; b=L[:,j]-L[:,k]; s.cot[:,k]=np.clip((a*b).sum(1)/np.maximum(np.abs(a[:,0]*b[:,1]-a[:,1]*b[:,0]),1e-12),.02,50)
        I=[];J=[];V=[]
        for i,j,k in e: a,b,w=s.t[:,i],s.t[:,j],s.cot[:,k]; I+=[a,b,a,b]; J+=[a,b,b,a]; V+=[w,w,-w,-w]
        A=sp.coo_matrix((np.concatenate(V),(np.concatenate(I),np.concatenate(J))),(s.m,s.m)).tocsc(); A=A+sp.coo_matrix(([1.],([0],[0])),(s.m,s.m)).tocsc(); s.lu=splu(A,permc_spec="MMD_AT_PLUS_A",options=dict(SymmetricMode=True),diag_pivot_thresh=0.)
    def solve(s,c,n): # c,n: turn of every triangle
        b=np.zeros((s.m,2))
        for i,j,k in ((0,1,2),(1,2,0),(2,0,1)):
            d=(s.loc[:,i]-s.loc[:,j])*s.cot[:,k,None]; r=np.stack([c*d[:,0]-n*d[:,1],n*d[:,0]+c*d[:,1]],1)
            for x in (0,1): b[:,x]+=np.bincount(s.t[:,i],r[:,x],s.m)-np.bincount(s.t[:,j],r[:,x],s.m)
        return s.lu.solve(b)
    def run(s,times=14):
        c=np.ones(len(s.t)); n=np.zeros(len(s.t)); x=s.solve(c,n)
        if True:
            for _ in range(times if not s.fixed else 6):
                a=np.zeros(len(s.t)); b=a.copy()
                for i,j,k in ((0,1,2),(1,2,0),(2,0,1)): d=s.loc[:,i]-s.loc[:,j]; e=x[s.t[:,i]]-x[s.t[:,j]]; w=s.cot[:,k]; a+=w*(e*d).sum(1); b+=w*(e[:,1]*d[:,0]-e[:,0]*d[:,1])
                l=np.maximum(np.hypot(a,b),1e-12); c,n=a/l,b/l
                if s.fixed: c=c*.55+.45; n=n*.55; l=np.maximum(np.hypot(c,n),1e-9); c,n=c/l,n/l
                x=s.solve(c,n)
            g=0. if s.fixed else np.arctan2((n*s.area).sum(),(c*s.area).sum()); x=x@np.array([[np.cos(g),-np.sin(g)],[np.sin(g),np.cos(g)]])
        s.x=x; L=s.loc; a=L[:,1]; b=L[:,2]; det=a[:,0]*b[:,1]-a[:,1]*b[:,0]; det=np.where(np.abs(det)<1e-14,1e-14,det); p=x[s.t[:,1]]-x[s.t[:,0]]; q=x[s.t[:,2]]-x[s.t[:,0]]
        J=np.stack([(p*b[:,1:2]-q*a[:,1:2])/det[:,None],(q*a[:,0:1]-p*b[:,0:1])/det[:,None]],2); D=J[:,0,0]*J[:,1,1]-J[:,0,1]*J[:,1,0]; F=(J**2).sum((1,2)); r=np.sqrt(np.maximum(F**2-4*D**2,0)); s.big=np.sqrt((F+r)/2); s.small=np.sign(D)*np.sqrt(np.maximum((F-r)/2,0)); return x
def disk(T):
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); u,n=np.unique(np.sort(e,axis=1),axis=0,return_counts=True)
    if n.max()>2: return False
    V=len(np.unique(T)); b=u[n==1]
    if V-len(u)+len(T)!=1 or not len(b): return False
    c=np.bincount(np.unique(b,return_inverse=True)[1].ravel()); return c.max()==2     # one closed border that never touches itself
def unfold(P,T,Lb,guide,fixed,tol,share):
    a,b,ed=face_neighbours(T); ok=Lb[a]==Lb[b]; a,b,ed=a[ok],b[ok],ed[ok]; m=P[T].mean(1); n=unit(cross(P,T)); A=areas(P,T); bend=1-(n[a]*n[b]).sum(1); w=np.linalg.norm(m[a]-m[b],axis=1)*(1+9*bend)+1e-6; G=sp.coo_matrix((np.r_[w,w],(np.r_[a,b],np.r_[b,a])),(len(T),)*2).tocsr(); lw=np.linalg.norm(P[ed[:,0]]-P[ed[:,1]],axis=1); W=sp.coo_matrix((np.r_[lw,lw],(np.r_[a,b],np.r_[b,a])),(len(T),)*2).tocsr()
    todo=[np.flatnonzero(p) for p in ()]; p=connected_components(G,directed=False)[1]; todo=[np.flatnonzero(p==i) for i in range(p.max()+1)] if p.max()<4000 else [x for x in np.split(np.argsort(p,kind="stable"),np.cumsum(np.bincount(p))[:-1])]; done=[]
    u,v,_=frames(P,T,guide)
    while todo:
        f=todo.pop(); g=None
        if disk(T[f]):
            g=Flat(P,T[f],u[f],v[f],fixed); g.run(); bad=(g.small<1/tol)|(g.big>tol)
            if g.area[bad].sum()<=share*g.area.sum() or len(f)<8: done.append((f,g)); continue
        elif len(f)<=2: g=Flat(P,T[f],u[f],v[f],fixed); g.run(); done.append((f,g)); continue
        s=G[f][:,f]; k=np.argmax(np.where(np.isfinite(d:=dijkstra(s,indices=0)),d,-1)); d1=dijkstra(s,indices=k); k2=np.argmax(np.where(np.isfinite(d1),d1,-1)); d2=dijkstra(s,indices=k2); side=(d2<d1).astype(float); near=W[f][:,f]; deg=np.asarray(near.sum(1)).ravel()+1e-12
        for _ in range(6): side=((near@side)/deg*.7+.3*side>.5).astype(float) if .04<side.mean()<.96 else side
        if side.min()==side.max(): side=(d2<d1).astype(float)
        if side.min()==side.max(): side[:len(side)//2]=1-side[0]
        for z in (0,1):
            h=f[side==z]; c=connected_components(G[h][:,h],directed=False)[1]; todo+=[h[c==i] for i in range(c.max()+1)]
    # small pieces go together with a neighbour as long as both lie flat as one
    for turn in range(4):
        of=np.zeros(len(T),int); 
        for i,(f,g) in enumerate(done): of[f]=i
        C=len(done); x,y=of[a],of[b]; t=x!=y; key=np.minimum(x,y)[t]*C+np.maximum(x,y)[t]; uk,inv=np.unique(key,return_inverse=True); ln=np.bincount(inv.ravel(),lw[t]*(1+2*(bend[t]<.12))); near=[[] for _ in done]
        for q,l in zip(uk.tolist(),ln): near[q//C].append((l,q%C)); near[q%C].append((l,q//C))
        size=np.array([g.area.sum() for f,g in done]); used=np.zeros(C,bool); new=[]
        for i in np.argsort(size):
            if used[i]: continue
            for l,j in sorted(near[i],reverse=True)[:4]:
                if used[j]: continue
                f=np.r_[done[i][0],done[j][0]]
                if not disk(T[f]): continue
                g=Flat(P,T[f],u[f],v[f],fixed); g.run(); bad=(g.small<1/tol)|(g.big>tol)
                if g.area[bad].sum()<=share*1.3*g.area.sum() and (g.small<=0).sum()<=(done[i][1].small<=0).sum()+(done[j][1].small<=0).sum(): used[i]=used[j]=True; new.append((f,g)); break
        if not new: break
        done=[d for i,d in enumerate(done) if not used[i]]+new
    # joining up: each piece is shifted so that the pattern runs on from its longest neighbour
    of=np.zeros(len(T),int); pos={}
    for i,(f,g) in enumerate(done): of[f]=i
    C=len(done); at=[dict(zip(g.ids.tolist(),g.x)) for f,g in done]; x,y=of[a],of[b]; s=x!=y; key=np.minimum(x,y)[s]*C+np.maximum(x,y)[s]; pair={}
    for q,e,l in zip(key.tolist(),ed[s].tolist(),lw[s].tolist()): pair.setdefault(q,[0,[]]); pair[q][0]+=l; pair[q][1]+=e
    near=[[] for _ in done]
    for q,(l,e) in pair.items(): near[q//C].append((l,q%C,e)); near[q%C].append((l,q//C,e))
    import heapq; seen=np.zeros(C,bool); shift=np.zeros((C,2)); order=np.argsort([-g.area.sum() for f,g in done])
    for r in order:
        if seen[r]: continue
        seen[r]=True; heap=[(-l,j,r,e) for l,j,e in near[r]]; heapq.heapify(heap); K=0
        while heap:
            l,j,i,e=heapq.heappop(heap)
            if seen[j]: continue
            seen[j]=True; shift[j]=np.mean([at[i][k]+shift[i]-at[j][k] for k in e],axis=0)
            for l2,k,e2 in near[j]:
                if not seen[k]: heapq.heappush(heap,(-l2,k,j,e2))
    return done,shift
def smooth_guide(P,T,g,times=30):
    n=unit(cross(P,T)); g=g-(g*n).sum(1)[:,None]*n; a,b,_=face_neighbours(T); m=len(T); A=smoothing(sp.coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),(m,m)).tocsr())
    for _ in range(times): h=.35*g+.65*(A@g); g=h-(h*n).sum(1)[:,None]*n; g*=np.minimum(1,1/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)) 
    return unit(g+1e-9)
def guides(name,P,T):
    m=P[T].mean(1)
    if name=="sleeve": A=B["arms"]["1"]; d=np.array(A["d"]); return np.where(m[:,2:3]>0,d,d*np.array([1,1,-1])),False,1.35,.045
    if name=="hair": # along the strands: away from the crown, over the ties and down the tails
        W=P; k=np.round(W/2e-5).astype(np.int64); _,first,of=np.unique(k,axis=0,return_index=True,return_inverse=True); of=of.ravel(); t=of[T]; Q=W[first]; e=edges(t); l=np.linalg.norm(Q[e[:,0]]-Q[e[:,1]],axis=1); n=len(Q); G=sp.coo_matrix((l,(e[:,0],e[:,1])),(n,n)).tocsr()
        crown=np.array([.36,1.86,0.]); D=np.linalg.norm(Q-crown,axis=1); start=np.flatnonzero(D<.10); extra=np.argsort(D)[:1]; start=np.unique(np.r_[start,extra]); d=dijkstra(G,directed=False,indices=start,min_only=True); far=~np.isfinite(d); d[far]=D[far]; M=smoothing(G+G.T+sp.eye(n)*1e-3)
        for _ in range(12): d=.5*d+.5*(M@d)
        q=Q[t]; N=cross(Q,t); A2=np.maximum((N**2).sum(1),1e-16)[:,None]; g=(d[t[:,0]][:,None]*np.cross(N,q[:,2]-q[:,1])+d[t[:,1]][:,None]*np.cross(N,q[:,0]-q[:,2])+d[t[:,2]][:,None]*np.cross(N,q[:,1]-q[:,0]))/A2; return g,True,2.0,.09
    r=unit(np.c_[m[:,0]-B["C"],np.zeros(len(m)),m[:,2]]); return .55*r-np.array([0,1.,0]),False,1.35,.045
if __name__=="__main__":
    for name in sys.argv[2].split(","):
        raw=open(f"{S}/work/{name}_fit.bin","rb").read(); n,_t=np.frombuffer(raw,np.uint32,2); P=np.frombuffer(raw,np.float32,3*n,8).reshape(-1,3).astype(float); N=np.frombuffer(raw,np.float32,3*n,8+12*n).reshape(-1,3).astype(float); z0=np.load(f"{S}/work/{name}_split.npz"); Lp=z0["L"]; T=np.frombuffer(open(f"{S}/work/{name}_less.bin","rb").read(),np.uint32).reshape(-1,3).astype(int)
        ok=areas(P,T)>1e-10; T=T[ok]; Lb=Lp[T[:,0]].astype(int); g,fixed,tol,share=guides(name,P,T); g=smooth_guide(P,T,g,12 if fixed else 30); done,shift=unfold(P,T,Lb,g,fixed,tol,share)
        pos,nor,uv,tri,lab,ch=[],[],[],[],[],[]; k=0; W=np.zeros(4); big=np.concatenate([d.big for f,d in done]); small=np.concatenate([d.small for f,d in done]); A=np.concatenate([d.area for f,d in done])
        for i,(f,d) in enumerate(done): pos.append(P[d.ids]); nor.append(N[d.ids]); uv.append(d.x+shift[i]); tri.append(d.t+k); k+=d.m; lab.append(Lb[f]); ch.append(np.full(len(f),i))
        s=lambda q: A[q].sum()/A.sum(); lab=np.concatenate(lab); sz=np.sort([d.area.sum() for f,d in done])[::-1]; cum=np.cumsum(sz)/sz.sum(); print(name,"largest %d pieces hold 80%% of the cloth"%(np.searchsorted(cum,.8)+1),"triangles",len(T),"pieces",len(done),"points",k,"| stretched >10%%: %.1f%%  >25%%: %.1f%%  >50%%: %.2f%%  folded: %.3f%% | mean stretch %.3f"%(100*s((big>1.1)|(small<1/1.1)),100*s((big>1.25)|(small<.8)),100*s((big>1.5)|(small<1/1.5)),100*s(small<=0),(np.maximum(big,1/np.maximum(small,.05))*A).sum()/A.sum()),"| cloth",[(NAMES[c],int((lab==c).sum())) for c in range(5) if (lab==c).any()])
        np.savez(f"{S}/work/{name}_uv.npz",P=np.concatenate(pos),N=np.concatenate(nor),H=np.concatenate([z0['H'][d.ids] for f,d in done]),U=np.concatenate(uv),T=np.concatenate(tri),L=lab,K=np.concatenate(ch))
