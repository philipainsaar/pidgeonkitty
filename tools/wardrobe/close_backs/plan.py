# plan.py <folder> '<settings as json>' : decides which piece of the same cloth closes the gap, and along which line it is cut in.
# Reads the flat cloth written by flat.mjs, writes plan.json, label.bin, slow.bin, base.bin and look.png. See close_backs.mjs for the settings.
import sys,json,numpy as np
from scipy import ndimage as nd
from scipy.interpolate import RBFInterpolator
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import maximum_flow,breadth_first_order
from scipy.sparse.linalg import spsolve
from PIL import Image
d=sys.argv[1]; out=sys.argv[3] if len(sys.argv)>3 else d
import os; os.makedirs(out,exist_ok=True); O=dict(ease=30,shade=36,turn=1,tilt=0,tilts=3,stitch=.03,cuts=None,pick=None,rows=None,**{'raise':0},ext='',fade=0,block=[],open='',half=.8,rim=6,ring=60,trim='',trimby=110,far=1.9,dv=0,dvs=5,parts=0,near=0,keep=16,lost=.004,area=None,mid=.44,only='',under=0,clear=0,level=None,side=.55,dvc=.05); O.update(json.loads(sys.argv[2]))
I=json.load(open(d+'/info.json')); W,H,K,y1=I['W'],I['H'],I['K'],I['y1']; rd=lambda n,t,s: np.fromfile(f'{d}/{n}.bin',t).reshape(s)
col=rd('col','u1',(H,W,4))[...,:3].astype(np.float32); nor=rd('nor','f4',(H,W,3)).copy(); rad=rd('rad','f4',(H,W)); who=rd('who','u1',(H,W)); skin=rd('skin','f4',(H,W))
T=(np.arange(W)+.5)/W*2*np.pi-np.pi; cx=W//2; row=lambda y:(y1-y)*K; aT=np.abs(T)
names=[p['name'] for p in I['parts']]; pick=lambda s:[i+1 for i,p in enumerate(names) if any(x in p for x in s.split(','))]
ok=rad>0
if O['only']: ok&=np.isin(who,pick(O['only']))
def share(j): # how much of the waist's own curve is taken out at this height: all of it at the edge, nothing past the belt
    if not O['fade']: return 1.
    return np.clip(1-(j-R0)/O['fade'],0,1).astype(np.float32) if O['open']=='top' else np.clip(1-(R0-j)/O['fade'],0,1).astype(np.float32)
def fillin(X,m): q=nd.distance_transform_edt(~m,return_indices=True)[1]; return X[q[0],q[1]]
# ---- the level line of the waist (open=top) or hem (open=bottom)
line=np.zeros(W); R0=None
if O['open']:
    up=O['open']=='top'; edge=np.array([ (np.argmax(ok[:,i]) if up else H-1-np.argmax(ok[::-1,i])) if ok[:,i].any() else np.nan for i in range(W)],float); a=O['half']
    s=(aT>a)&(aT<a+O['side'])&np.isfinite(edge); q=np.polyfit(T[s]**2,edge[s],1); q[0]=np.clip(q[0],-60,60); q[1]=np.median(edge[s]-q[0]*T[s]**2) if O['level'] is None else row(O['level']); inn=np.polyval(q,T**2); sm=nd.gaussian_filter1d(np.where(np.isfinite(edge),edge,inn),6); w=np.clip((aT-a)/.12,0,1); ref=inn*(1-w)+sm*w; ref=np.where(aT>a+O['side'],ref[np.argmin(np.abs(aT-a-O['side']))],ref); line=ref-ref[cx]; R0=int(round(ref[cx]))
    def lay(X,o=1):
        jj,ii=np.mgrid[0:H,0:W].astype(np.float32); c=[jj+line[None,:].astype(np.float32)*share(jj),ii]; return np.stack([nd.map_coordinates(X[...,k],c,order=o,mode='nearest') for k in range(X.shape[2])],-1) if X.ndim==3 else nd.map_coordinates(X,c,order=o,mode='nearest')
    col=lay(fillin(col,ok)); nor=lay(fillin(nor,ok)); rad=lay(fillin(rad,ok)); who=lay(who,0); skin=lay(skin); ok=lay(ok.astype(np.float32),0)>.5
bad=~ok; inside=np.ones_like(ok)
if O['open']=='top': bad[:R0]=False; inside[:R0]=False
if O['open']=='bottom': bad[R0+1:]=False; inside[R0+1:]=False
bad&=aT[None,:]<O['half']; lab,n=nd.label(bad); m=int(row(O['mid'])); m=int(np.clip(m,40,H-40)); c=lab[m-50:m+50,cx-60:cx+60] if not O['open'] else (lab[R0:R0+45,cx-60:cx+60] if O['open']=='top' else lab[R0-45:R0+1,cx-60:cx+60]); ids=np.bincount(c[c>0],minlength=n+1)+np.bincount(lab[m-50:m+50,cx-60:cx+60][lab[m-50:m+50,cx-60:cx+60]>0],minlength=n+1); gap=np.isin(lab,np.where(ids>60)[0])
if O['area']: # spots given by hand: [side in radians, height, half width, half height]
    jj,ii=np.mgrid[0:H,0:W]
    for t,y,a,b in O['area']: gap|=((T[ii]-t)/a)**2+((jj+line[ii]-row(y))/(b*K))**2<1 if b>0 else (np.abs(T[ii]-t)<a)&(np.abs(jj+line[ii]-row(y))<-b*K)
if O['rows']: jj=np.arange(H)[:,None]; gap&=(jj>row(O['rows'][1]))&(jj<row(O['rows'][0]))
must=gap.copy()
if O['trim']: L,_=nd.label(np.isin(who,pick(O['trim']))|gap); must|=np.isin(L,np.unique(L[gap])[np.unique(L[gap])>0])&(nd.distance_transform_edt(~gap)<O['trimby']); must=nd.binary_fill_holes(must)
must=nd.distance_transform_edt(~must)<=O['rim']; outer=~ok&~must&inside
if O['open']: outer[max(0,R0-34):R0+34]=False # the open edge itself is always cut through
if O['keep']: inside&=nd.distance_transform_edt(~outer)>O['keep']
must&=inside
if O['ext']: must&=(np.maximum.accumulate(ok,0)&np.maximum.accumulate(ok[::-1],0)[::-1])&inside
ALL=must.copy(); assert ALL.any(),'nothing to close'
r=rad; src=ok&~nd.binary_dilation(must,iterations=2); src&=inside|(~ALL&ok)
every=src.copy()
for t0,t1,a,b in O['block']: src[int(row(b)):int(row(a)),int((t0+np.pi)/(2*np.pi)*W):int((t1+np.pi)/(2*np.pi)*W)]=False
src0=src; low=lambda X,m,s: nd.gaussian_filter(np.where(m,X,0),s)/np.maximum(nd.gaussian_filter(m.astype(np.float32),s),1e-4)
Rs=low(r,every,14); Rs=fillin(Rs,nd.binary_dilation(every,iterations=8));  state=ok&~must; label=np.zeros((H,W),'u1'); c0=col.copy(); n0=nor.copy(); P=[]
def lean(i,i0,i1,g): return np.rint(g[0]+(g[1]-g[0])*np.clip((i-i0)/max(1,i1-i0),0,1)).astype(int)
def costs(A,ok_,z,rg,shifts,mir,box,st,dist,G=((0,0),)):
    out=[]; a0,a1,b0,b1=box; Z=z[a0:a1:st,b0:b1:st]; tgt=A[a0:a1:st,b0:b1:st]; wt=1/(1+dist[a0:a1:st,b0:b1:st]/25)*rg[a0:a1:st,b0:b1:st]; jj=np.arange(a0,a1,st); ii=np.arange(b0,b1,st)
    for du,dv in shifts:
      for g_ in G:
        si=((du-ii) if mir else ii+du)%W; sj=jj[:,None]+dv+lean(ii,b0,b1,g_)[None,:]
        if sj.min()<0 or sj.max()>=H: continue
        lost=(Z&~ok_[sj,si[None,:]]).sum()/Z.sum()
        if lost>O['lost']: continue
        out.append(((np.abs(A[sj,si[None,:]]-tgt).sum(-1)*wt).sum()/wt.sum()+400*lost+(abs(dv)+.5*abs(g_[0])+.5*abs(g_[1]))*O['dvc'],du,dv,mir,g_))
    return out
def attempt(parts):
    global state,label,col,nor,P
    S0=(state.copy(),label.copy(),col.copy(),nor.copy()); P=[]; D=O['dv']; DV=range(-D,D+1,O['dvs']) if D else [0]; xs=np.where(ALL.any(0))[0]; cuts=np.array([xs.min(),*O['cuts'],xs.max()+1]) if O['cuts'] else np.linspace(xs.min(),xs.max()+1,parts+1).astype(int)
    for k in sorted(range(parts),key=lambda k:-abs(k-(parts-1)/2)):
        must=ALL.copy(); must[:,:cuts[k]]=False; must[:,cuts[k+1]:]=False; must&=~state
        if not must.any(): continue
        dist=nd.distance_transform_edt(~must); zone=(dist<=O['ring'])&inside&(state|must); ring=zone&~must; ys,xx=np.where(zone); j0,j1,i0,i1=ys.min(),ys.max()+1,xx.min(),xx.max()+1; box=(j0,j1,i0,i1)
        blur=low(col[...,0],state,2.5)[...,None]; blur=np.concatenate([blur]+[low(col[...,q],state,2.5)[...,None] for q in (1,2)]+[60*low(nor[...,q],state,2.5)[...,None] for q in (0,1)],-1)
        c2=src&(aT[None,:]<O['far']); al=costs(blur,c2,zone,ring,[(u,v) for u in range(-W//2,W//2,4) for v in DV if abs(u)>20 or abs(v)>40],False,box,5,dist)+costs(blur,c2,zone,ring,[(u,v) for u in range(W,3*W,4) for v in DV],True,box,5,dist); al=[x for x in al if O['turn'] or not x[3]]; al.sort()
        if not al and O['pick'] and O['pick'][k]: al=[(0,*O['pick'][k],(0,0))]
        if not al: state,label,col,nor=S0; return f'no piece is large enough for {i1-i0} x {j1-j0}'
        # different places, not neighbours of the same one
        seen=[]; [seen.append(a) for a in al if all(a[3]!=b[3] or abs((a[1]-b[1]+W//2)%W-W//2)+abs(a[2]-b[2])>24 for b in seen)]; nr=O['near'][k] if isinstance(O['near'],list) else O['near']; c,u,v,mi,g_=seen[min(nr,len(seen)-1)]
        best=costs(blur,c2,zone,ring,[(u+a,v+b) for a in range(-4,5) for b in ((-3,-2,-1,0,1,2,3) if D else (0,))],mi,box,3,dist) or [(c,u,v,mi,(0,0))]; c,du,dv,mir,g_=min(best)
        if O['tilt']: t_=range(-O['tilt'],O['tilt']+1,O['tilts']); c,du,dv,mir,g_=min(costs(blur,c2,zone,ring,[(du+a,dv) for a in (-6,-3,0,3,6)],mir,box,4,dist,[(a,b) for a in t_ for b in t_])+[(c,du,dv,mir,g_)])
        if O['pick'] and O['pick'][k]: du,dv,mir=O['pick'][k]
        ix=(np.clip(np.arange(j0,j1)[:,None]+dv+lean(np.arange(i0,i1),i0,i1,g_)[None,:],0,H-1),(((du-np.arange(i0,i1)) if mir else np.arange(i0,i1)+du)%W)[None,:]); A,B=col[j0:j1,i0:i1].copy(),col[ix].copy(); NA,NB=nor[j0:j1,i0:i1].copy(),nor[ix].copy()
        if mir: NB[...,0]*=-1
        Z,M,Q=zone[j0:j1,i0:i1],must[j0:j1,i0:i1],ring[j0:j1,i0:i1]; idx=-np.ones(Z.shape,int); n=int(Q.sum()); idx[Q]=np.arange(n); E=np.abs(A-B).sum(-1)+60*np.abs(NA-NB).sum(-1); rows=[];cols=[];cap=[]
        for a,b in ((0,1),(1,0)): p,q=idx[:Z.shape[0]-a,:Z.shape[1]-b],idx[a:,b:]; e=((E[:Z.shape[0]-a,:Z.shape[1]-b]+E[a:,b:])*4+6).astype(int); kk=(p>=0)&(q>=0); rows+=[p[kk],q[kk]];cols+=[q[kk],p[kk]];cap+=[e[kk],e[kk]]
        nm=nd.binary_dilation(M,iterations=1)&Q; ot=nd.binary_dilation((dist[j0:j1,i0:i1]>O['ring']-2)&Z,iterations=1)&Q&~nm; big=10**7
        for v_,x,y in ((idx[nm],n,None),(idx[ot],None,n+1)): rows.append(np.full(len(v_),n) if x is not None else v_); cols.append(v_ if x is not None else np.full(len(v_),n+1)); cap.append(np.full(len(v_),big))
        g=csr_matrix((np.concatenate(cap).astype(np.int32),(np.concatenate(rows),np.concatenate(cols))),shape=(n+2,n+2)); f=maximum_flow(g,n,n+1); res=g-f.flow; res.data[res.data<0]=0; res.eliminate_zeros(); s=breadth_first_order(res,n,return_predecessors=False); side=np.zeros(n+2,bool); side[s]=True
        new=M.copy(); new[Q]=side[:n]; new=nd.binary_fill_holes(new)&Z; col[j0:j1,i0:i1][new]=B[new]; nor[j0:j1,i0:i1][new]=NB[new]; state|=must; P.append(dict(g=[int(x) for x in g_],i0=int(i0),i1=int(i1),du=int(du),dv=int(dv),mir=bool(mir),differs=round(float(c),1),of=len(seen))); label[j0:j1,i0:i1][new]=len(P)
for parts in ([len(O['cuts'])+1] if O['cuts'] else [O['parts']] if O['parts'] else (1,2,3,4)):
    why=attempt(parts)
    if not why: break
if why: print(why); sys.exit(1)
# ---- how far the closed cloth stands off
new=label>0; dist=nd.distance_transform_edt(~ALL); ys,xx=np.where(new); j0,j1,i0,i1=max(0,ys.min()-20),min(H,ys.max()+21),max(0,xx.min()-20),min(W,xx.max()+21)
rr=(dist>6)&(dist<130)&src&nd.binary_erosion(ok|ALL,iterations=3); 
if rr.sum()<500: rr=(dist>3)&(dist<160)&src
yy,xx=np.where(rr); pk=np.random.default_rng(1).permutation(len(yy))[:900]; med=np.median(Rs[rr]); rbf=RBFInterpolator(np.c_[xx[pk],yy[pk]]/100.,Rs[yy[pk],xx[pk]],smoothing=.02,kernel='thin_plate_spline'); gy,gx=np.mgrid[j0:j1+5:6,i0:i1+5:6]; lw=rbf(np.c_[gx.ravel(),gy.ravel()]/100.).reshape(gx.shape); h,w=j1-j0,i1-i0; jj,ii=np.mgrid[0:h,0:w]; lw=nd.map_coordinates(lw,[jj/6.,ii/6.],order=1,mode='nearest')
off=np.median((r-skin)[rr&(skin>0)]); lw=np.maximum(lw,nd.gaussian_filter(skin[j0:j1,i0:i1],8)+max(.006,.55*off)); 
base=Rs.copy()
def stitch(): # at the cut line itself the new cloth touches the old one, bump for bump
    add=np.zeros((H,W),np.float32); lb=np.where(label==255,0,label)
    for k,p in enumerate(P):
        m=lb==k+1
        if not m.any(): continue
        y,x=np.where(m); a,b,c,e=max(0,y.min()-40),min(H,y.max()+41),max(0,x.min()-40),min(W,x.max()+41); ii=np.arange(c,e); sj=np.clip(np.arange(a,b)[:,None]+p['dv']+lean(ii,p['i0'],p['i1'],p['g'])[None,:],0,H-1); si=((p['du']-ii) if p['mir'] else ii+p['du'])%W; si=si[None,:]
        M=m[a:b,c:e]; ln=nd.binary_dilation(M,iterations=2)&~nd.binary_erosion(M,iterations=2)&nd.binary_dilation((lb[a:b,c:e]==0)&ok[a:b,c:e]&~ALL[a:b,c:e],iterations=3)&ok[a:b,c:e]&~ALL[a:b,c:e]&ok[sj,si]
        if not ln.any(): continue
        dif=np.where(ln,rad[a:b,c:e]-(base[a:b,c:e]+rad[sj,si]-Rs[sj,si]),0); dif=np.where(np.abs(dif)>O['stitch'],0,dif); wg=np.maximum(nd.gaussian_filter(ln.astype(np.float32),1.6),1e-5); val=nd.gaussian_filter(dif.astype(np.float32),1.6)/wg; ds,q=nd.distance_transform_edt(~ln,return_indices=True); soft=nd.gaussian_filter(dif.astype(np.float32),9)/np.maximum(nd.gaussian_filter(ln.astype(np.float32),9),1e-5); f=soft[q[0],q[1]]*np.exp(-(ds/O['ease'])**2)+(val-soft)[q[0],q[1]]*np.exp(-(ds/11)**2); f=nd.gaussian_filter(f,1.); near=nd.binary_dilation(M,iterations=8); add[a:b,c:e]=np.where(near&((lb[a:b,c:e]==0)|M),f,add[a:b,c:e])
    return add
def shade(): # the light falls on the new cloth as on the old one at the cut line, and changes softly from there
    D=np.zeros((2,H,W),np.float32); lb=np.where(label==255,0,label); a=O['shade']
    if not a: return D
    gx=lambda X:(np.roll(X,-3,1)-np.roll(X,3,1))/6; gy=lambda X:(np.roll(X,-3,0)-np.roll(X,3,0))/6; tilt=lambda n:n[...,:2]/np.maximum(n[...,2:],.35); bx,by,sx,sy=gx(base),gy(base),gx(Rs),gy(Rs); told=tilt(n0)
    for k,p in enumerate(P):
        m=lb==k+1
        if not m.any(): continue
        y,x=np.where(m); a_,b,c,e=max(0,y.min()-60),min(H,y.max()+61),max(0,x.min()-60),min(W,x.max()+61); ii=np.arange(c,e); sj=np.clip(np.arange(a_,b)[:,None]+p['dv']+lean(ii,p['i0'],p['i1'],p['g'])[None,:],0,H-1); si=((p['du']-ii) if p['mir'] else ii+p['du'])%W; si=si[None,:]; g=-1 if p['mir'] else 1; M=m[a_:b,c:e]; oth=(lb[a_:b,c:e]==0)&ok[a_:b,c:e]&~ALL[a_:b,c:e]
        n=n0[sj,si].copy(); n[...,0]*=g; px=2*np.pi*np.maximum(base[a_:b,c:e],.05)/W; n[...,0]-=n[...,2]*(bx[a_:b,c:e]-g*sx[sj,si])/px; n[...,1]+=n[...,2]*(by[a_:b,c:e]-sy[sj,si])*K; tn=tilt(n)
        inn=M&ok[sj,si]&~nd.binary_erosion(M,iterations=7); out_=oth&nd.binary_dilation(M,iterations=7); both=(nd.gaussian_filter(inn.astype(np.float32),4)>.02)&(nd.gaussian_filter(out_.astype(np.float32),4)>.02); ln=both&nd.binary_dilation(M,iterations=2)&~nd.binary_erosion(M,iterations=2)
        if not ln.any(): continue
        av=lambda X,w:nd.gaussian_filter(np.where(w,X,0).astype(np.float32),5)/np.maximum(nd.gaussian_filter(w.astype(np.float32),5),1e-4); ds,q=nd.distance_transform_edt(~ln,return_indices=True)
        for z in (0,1):
            d=np.clip(av(told[a_:b,c:e,z],out_)-av(tn[...,z],inn),-.6,.6); d=nd.gaussian_filter(np.where(ln,d,0).astype(np.float32),3)/np.maximum(nd.gaussian_filter(ln.astype(np.float32),3),1e-4); f=nd.gaussian_filter(d[q[0],q[1]]*np.exp(-(ds/a)**2),2); D[z,a_:b,c:e]=np.where(nd.binary_dilation(M,iterations=8)&((lb[a_:b,c:e]==0)|M),f,D[z,a_:b,c:e])
    return D
def join(L): # the new cloth starts exactly where the old one ends, and changes softly in between
    q=4; h,w=j1-j0,i1-i0; reg=L[j0:j1,i0:i1]; dif=Rs[j0:j1,i0:i1]-lw; k=(~reg)&nd.binary_dilation(reg,iterations=7)&src[j0:j1,i0:i1]&~ALL[j0:j1,i0:i1]
    hh,ww=h//q,w//q; cut=lambda X: X[:hh*q,:ww*q].reshape(hh,q,ww,q); kn=cut(k.astype(float)).sum((1,3)); val=np.where(kn>0,cut(np.where(k,dif,0)).sum((1,3))/np.maximum(kn,1),0); known=kn>2; un=~known; ix=-np.ones((hh,ww),int); ix[un]=np.arange(un.sum()); R_,C_,V_=[],[],[]; rhs=np.zeros(un.sum()); dg=np.zeros(un.sum())
    for dy,dx in ((0,1),(1,0),(0,-1),(-1,0)):
        yy,xx=np.where(un); y2,x2=yy+dy,xx+dx; g=(y2>=0)&(y2<hh)&(x2>=0)&(x2<ww); me=ix[yy[g],xx[g]]; dg[me]+=1; o=ix[y2[g],x2[g]]; kk=o>=0; R_.append(me[kk]);C_.append(o[kk]);V_.append(-np.ones(kk.sum())); np.add.at(rhs,me[~kk],val[y2[g],x2[g]][~kk])
    n=len(dg); R_.append(np.arange(n));C_.append(np.arange(n));V_.append(dg+1e-5); sol=spsolve(csr_matrix((np.concatenate(V_),(np.concatenate(R_),np.concatenate(C_))),shape=(n,n)),rhs); F=val.copy(); F[un]=sol; F=nd.gaussian_filter(F,1)
    jj,ii=np.mgrid[0:h,0:w]; return nd.map_coordinates(F,[(jj-1.5)/q,(ii-1.5)/q],order=1,mode='nearest')
base[j0:j1,i0:i1]=lw+join(label>0); base+=O['raise']*np.clip(nd.distance_transform_edt((label>0)&(label<255))/26,0,1); e=nd.binary_dilation(label>0,iterations=40); base=np.where(e,base,Rs)
if O['stitch']: base=(base+stitch()).astype(np.float32)
for z,x in enumerate(shade()): x.tofile(out+f'/turn{z}.bin')
if O['clear']: # loose bits that hang out below the hem
    b=np.zeros_like(new)
    if O['open']=='top': b[max(0,R0-int(O['clear'])):R0]=aT[None,:]<O['half']
    else: b[R0+1:min(H,R0+int(O['clear']))]=aT[None,:]<O['half']
    label[b&(label==0)]=255
if O['under']: label[nd.binary_dilation(label>0,iterations=O['under'])&(label==0)&(aT[None,:]<O['half'])]=1
if O['open']: # past the open edge the cut goes straight on, so that the hem keeps its own thickness
    up=O['open']=='top'; far=45
    for q in range(1,far): 
        t=R0-q if up else R0+q; f=label[R0+2 if up else R0-2]
        if 0<=t<H: label[t]=np.where((label[t]==0)|(label[t]==255),np.where(f>0,f,label[t]),label[t])
    label[R0-1 if up else R0+1]=label[R0+2 if up else R0-2]; label[R0]=label[R0+2 if up else R0-2]; label[R0+1 if up else R0-1]=label[R0+2 if up else R0-2]
for e in O['ext'].split(',') if O['ext'] else []: # a piece that reaches an outer edge goes on past it, so that the edge is copied whole
    for i in range(W):
        z=np.where(ok[:,i]|ALL[:,i])[0]; f=np.where((label[:,i]>0)&(label[:,i]<255))[0]
        if not len(z) or not len(f): continue
        if e=='top' and f[0]-z[0]<8: label[max(0,z[0]-45):f[0]+1,i]=label[f[0]+1,i]
        if e=='bottom' and z[-1]-f[-1]<8: label[f[-1]:z[-1]+45,i]=label[f[-1]-1,i]
def dist_to(m,s=2.2): return nd.gaussian_filter(np.where(m,nd.distance_transform_edt(m)-.5,.5-nd.distance_transform_edt(~m)),s).astype('f4')
s0=dist_to(label>0); sk=[dist_to(label==k+1) for k in range(len(P))]
for _ in range(3): # where several pieces meet, soft corners would leave a pinhole: the nearest piece reaches a little further there
    cover=np.maximum(-s0,np.max(sk,0)+1); bad=cover<.45
    if not bad.any(): break
    l_,n_=nd.label(nd.binary_dilation(bad,iterations=2))
    for q in range(1,n_+1): m=l_==q; k=int(np.argmax([x[m].mean() for x in sk])); sk[k]=(sk[k]+3*nd.gaussian_filter(nd.binary_dilation(m,iterations=2).astype('f4'),1.5)).astype('f4')
s0.tofile(out+'/sd0.bin'); [x.tofile(out+f'/sd{k+1}.bin') for k,x in enumerate(sk)]
ALL.astype('u1').tofile(out+'/all.bin'); label.tofile(out+'/label.bin'); Rs.astype('f4').tofile(out+'/slow.bin'); base.astype('f4').tofile(out+'/base.bin'); json.dump(dict(R0=R0,pieces=P,line=line.round(3).tolist(),O=O,off=float(off)),open(out+'/plan.json','w'))
sh=np.where((state|new)[...,None],col,[140,255,170]); a,b,c,e=max(0,j0-60),min(H,j1+60),max(0,i0-170),min(W,i1+170); old=np.where(ok[...,None],c0,[140,255,170]); two=sh.copy(); two[new^nd.binary_erosion(new)]=[255,0,90]; Image.fromarray(np.hstack([x[a:b,c:e] for x in (old,sh,two)]).clip(0,255).astype('u1')).save(out+'/look.png')
print('gap',int(ALL.sum()),'stands off',round(float(off),3),' '.join(f"[{p['du']%W},{p['dv']}{'m' if p['mir'] else ''} {p['differs']}{' lean '+str(p['g']) if any(p['g']) else ''}]" for p in P))
