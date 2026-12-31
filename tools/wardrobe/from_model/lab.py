# Small mesh helpers: joining points, neighbours, smoothing.
import numpy as np, scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
BLACK,WHITE,RED,BLUE,SKIN=range(5); NAMES=["black","white","red","blue","skin"]
SHOW=np.array([[.10,.10,.12],[.93,.93,.95],[.85,.08,.12],[.10,.25,.75],[1,.75,.6],[.2,.8,.4],[.9,.7,.1]])
def weld(P,T,tol=1e-5):
    k=np.round(P/tol).astype(np.int64); _,first,of=np.unique(k,axis=0,return_index=True,return_inverse=True); of=of.ravel(); T=of[T]; ok=(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,2]!=T[:,0]); return P[first],T[ok],ok
def cross(P,T): return np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
def areas(P,T): return .5*np.linalg.norm(cross(P,T),axis=1)
def vnormals(P,T):
    c=cross(P,T); N=np.zeros_like(P)
    for k in range(3): np.add.at(N,T[:,k],c)
    return N/np.maximum(1e-12,np.linalg.norm(N,axis=1,keepdims=True))
def edges(T): e=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),axis=1); return np.unique(e,axis=0)
def graph(P,T,w=None):
    e=edges(T); w=np.ones(len(e)) if w is None else w(e); n=len(P); A=sp.coo_matrix((np.r_[w,w],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)).tocsr(); return A
def smoothing(A): d=np.asarray(A.sum(1)).ravel(); return sp.diags(1/np.maximum(d,1e-12))@A
def face_neighbours(T):
    e=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),axis=1); f=np.tile(np.arange(len(T)),3); o=np.lexsort((e[:,1],e[:,0])); e=e[o]; f=f[o]; same=(e[1:]==e[:-1]).all(1); return f[:-1][same],f[1:][same],e[:-1][same]
def parts(T,label,n=None):
    a,b,_=face_neighbours(T); ok=label[a]==label[b]; a,b=a[ok],b[ok]; m=len(T); return connected_components(sp.coo_matrix((np.ones(len(a)),(a,b)),(m,m)),directed=False)[1]
