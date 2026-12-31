# Finer triangles, then the colour of each one, smoothed along the cloth (not across creases).
import sys,numpy as np,json
from PIL import Image
from lab import *; from classify_fn import classes
S=sys.argv[1]; img=np.asarray(Image.open(S+"/look/tex_Image_0.png").convert("RGB")).astype(np.float32)/255; H,Wd=img.shape[:2]
def refine(P,T,U,h):
    while True:
        e=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),axis=1); u,inv=np.unique(e,axis=0,return_inverse=True); inv=inv.ravel().reshape(3,-1).T; long=np.linalg.norm(P[u[:,0]]-P[u[:,1]],axis=1)>h
        if not long.any(): return P,T,U
        mid=np.full(len(u),-1); mid[long]=len(P)+np.arange(long.sum()); P=np.concatenate([P,(P[u[long,0]]+P[u[long,1]])/2]); m=mid[inv]; n=(m>=0).sum(1); outT=[T[n==0]]; outU=[U[n==0]]
        for k in range(3): # turn so that patterns are alike
            r=[(k+j)%3 for j in range(3)]; t=T[:,r]; q=U[:,r]; mm=m[:,r]; M=lambda a,b: (q[:,a]+q[:,b])/2
            s=(n==1)&(mm[:,0]>=0); a,b,c=t[s].T; x=mm[s,0]; w=M(0,1)[s]; outT+= [np.c_[a,x,c],np.c_[x,b,c]]; outU+=[np.stack([q[s,0],w,q[s,2]],1),np.stack([w,q[s,1],q[s,2]],1)]
            s=(n==2)&(mm[:,0]>=0)&(mm[:,1]>=0); a,b,c=t[s].T; x,y=mm[s,0],mm[s,1]; wx,wy=M(0,1)[s],M(1,2)[s]; outT+=[np.c_[x,b,y],np.c_[a,x,y],np.c_[a,y,c]]; outU+=[np.stack([wx,q[s,1],wy],1),np.stack([q[s,0],wx,wy],1),np.stack([q[s,0],wy,q[s,2]],1)]
        s=n==3; a,b,c=T[s].T; x,y,z=m[s].T; q=U[s]; wx,wy,wz=(q[:,0]+q[:,1])/2,(q[:,1]+q[:,2])/2,(q[:,2]+q[:,0])/2; outT+=[np.c_[a,x,z],np.c_[x,b,y],np.c_[z,y,c],np.c_[x,y,z]]; outU+=[np.stack([q[:,0],wx,wz],1),np.stack([wx,q[:,1],wy],1),np.stack([wz,wy,q[:,2]],1),np.stack([wx,wy,wz],1)]
        T=np.concatenate(outT); U=np.concatenate(outU)
B=np.array([[1,1,1],[4,1,1],[1,4,1],[1,1,4],[1,3,3],[3,1,3],[3,3,1]],float); B/=B.sum(1,keepdims=True)
for name,h in (("hair",.0058),("shoes",.0036),("skirt",.0048),("sleeve",.0042),("top",.0034)):
    z=np.load(f"{S}/work/{name}_raw.npz"); P,T,ok=weld(z["P"],z["T"]); U=z["U"][ok]; P,T,U=refine(P,T,U,h); c=np.zeros((len(T),5),np.float32)
    for w in B: uv=np.einsum("k,ikj->ij",w,U); c+=classes(img[np.clip(((1-uv[:,1]%1)*H).astype(int),0,H-1),np.clip((uv[:,0]%1*Wd).astype(int),0,Wd-1)])/len(B)
    print(name,len(P),len(T)); np.savez(f"{S}/work/{name}_fine.npz",P=P,T=T,C=c)
