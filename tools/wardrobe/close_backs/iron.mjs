// iron.mjs <in.glb> <out.glb> <pattern of nodes> <angle> <height> <half width> <half height> <angle> <height of the spot that gives the colour>
// takes a crease out of cloth that is already closed with a plain patch: the old patch goes, the edge gets the soft shape of the cloth around it, and a new smooth patch reaches a little under that edge
import '../../character/control_rig/quiet.mjs';
const R=new URL('../../../',import.meta.url).href;
const {openGlb,openCharacter}=await import(R+'tools/character/control_rig/glb.mjs'), {V,THREE,SCALE,SHIFT}=await import(R+'tools/wardrobe/soft_shapes.mjs');
const [inn,out,which,...num]=process.argv.slice(2), [t0,y0,a0,b0,tc,yc]=num.map(Number), G=openGlb(inn), {g,acc,add}=G, char=openCharacter('alien-cat'), C=.2, BEHIND=.0008;
const REST=new THREE.Matrix4().set(0,0,SCALE,SHIFT, 0,SCALE,0,0, -SCALE,0,0,0, 0,0,0,1), soft=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
const TERMS=(t,y)=>[1,t,y,t*t,t*y,y*y,t*t*t,t*t*y,t*y*y,y*y*y,t**4,t*t*y*y,y**4];
const solve=(A,b)=>{ const n=b.length; for(let i=0;i<n;i++){ let p=i; for(let r=i;r<n;r++) if(Math.abs(A[r][i])>Math.abs(A[p][i])) p=r; [A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]]; for(let r=i+1;r<n;r++){ const f=A[r][i]/A[i][i]; for(let c=i;c<n;c++) A[r][c]-=f*A[i][c]; b[r]-=f*b[i]; } } for(let i=n-1;i>=0;i--){ for(let c=i+1;c<n;c++) b[i]-=A[i][c]*b[c]; b[i]/=A[i][i]; } return b; };
const TYPE={5120:[Int8Array,127],5121:[Uint8Array,255],5122:[Int16Array,32767],5123:[Uint16Array,65535],5126:[Float32Array,1]};
for(const n of g.nodes){ if(n.mesh==null||n.skin==null||!new RegExp(which).test(n.name)) continue;
 const A=REST.clone().multiply(char.dequant(g,acc,g.skins[n.skin])), Ai=A.clone().invert(), nm=new THREE.Matrix3().getNormalMatrix(A), nmi=nm.clone().invert();
 for(const q of g.meshes[n.mesh].primitives){
  const a={}, refs={}; for(const k in q.attributes) refs[k]=q.attributes[k]; (q.targets??[]).forEach((t,ti)=>{ for(const k in t) refs['shape '+ti+' '+k]=t[k]; }); for(const k in refs) a[k]=Array.from(acc(refs[k])); const P=a.POSITION, N=a.NORMAL, M=P.length/3, I=Array.from(acc(q.indices)), v=V(0,0,0), at=[]; let near=0, gone=0;
  for(let i=0;i<M;i++){ v.fromArray(P,3*i).applyMatrix4(A); const dx=v.x-C, r=Math.hypot(dx,v.z), t=Math.atan2(v.z,-dx), x=(t-t0)/a0, y=(v.y-y0)/b0, d=Math.hypot(x,y); at.push({x,y,r,d,t,h:v.y}); if(d<1) near++; }
  if(!near) continue; let c=null; const use=at.map(p=>p.d>1.25&&p.d<2.1&&Math.abs(p.x)<1.7); // the cloth around the spot; anything far off its surface (linings, pockets) does not count
  for(let round=0;round<6;round++){ const L=TERMS(0,0).length, S=Array.from({length:L},(_,i)=>Array.from({length:L},(_,j)=>i===j?1e-4:0)), b=new Array(L).fill(0); at.forEach((p,i)=>{ if(!use[i]) return; const e=TERMS(p.x,p.y), off=c?Math.abs(p.r-e.reduce((s,x,k)=>s+x*c[k],0)):0, w=1/(1+(off/.006)**2); for(let k=0;k<L;k++){ b[k]+=w*e[k]*p.r; for(let m=0;m<L;m++) S[k][m]+=w*e[k]*e[m]; } }); c=solve(S,b); }
  const f=(x,y)=>TERMS(x,y).reduce((s,e,k)=>s+e*c[k],0), look=(x,y)=>{ const h=.01, r=f(x,y), t=t0+x*a0, ct=Math.cos(t), st=Math.sin(t), gt=(f(x+h,y)-f(x-h,y))/(2*h)/a0/r, gy=(f(x,y+h)-f(x,y-h))/(2*h)/b0; return V(-ct-gt*st,-gy,st-gt*ct).normalize(); };
  // the old patch goes: every face inside the spot that lies on the cloth, with its rim
  { const on=at.map(p=>p.d<1.0&&Math.abs(f(p.x,p.y)-p.r)<.05), keep=[]; for(let i=0;i<I.length;i+=3) if(!(on[I[i]]&&on[I[i+1]]&&on[I[i+2]])) keep.push(I[i],I[i+1],I[i+2]); gone=(I.length-keep.length)/3; I.length=0; for(const i of keep) I.push(i); }
  let moved=0, most=0, one=-1, best=9; const place=(t,h,r)=>v.set(C-Math.cos(t)*r,h,Math.sin(t)*r).applyMatrix4(Ai).toArray();
  at.forEach((p,i)=>{ if(p.d>1.5) return; const w=1-soft((p.d-1.05)/.45), r1=f(p.x,p.y); if(Math.abs(r1-p.r)>.05) return; const r=p.r+w*(r1-p.r); most=Math.max(most,Math.abs(r-p.r)); moved++;
   const at3=place(p.t,p.h,r); for(let z=0;z<3;z++) P[3*i+z]=at3[z]; const m=look(p.x,p.y); v.fromArray(N,3*i).applyMatrix3(nm).normalize(); if(v.dot(m)<0) m.negate(); v.lerp(m,w).applyMatrix3(nmi).normalize(); for(let z=0;z<3;z++) N[3*i+z]=v.getComponent(z); const miss=Math.hypot((p.t-tc)*.4,p.h-yc); if(miss<best){ best=miss; one=i; } });
  // the new patch: rings around the middle, colour of one spot at the edge, bones of the nearest cloth
  const rings=6, sides=36, first=M, own=at.map((p,i)=>i).filter(i=>at[i].d<1.4&&Math.abs(f(at[i].x,at[i].y)-at[i].r)<.05); let made=0; const put=(x,y)=>{ const at3=place(t0+x*a0,y0+y*b0,f(x,y)-BEHIND), m=look(x,y).applyMatrix3(nmi).normalize(); let b=own[0], bd=9; for(const i of own){ const d=Math.hypot(at[i].x-x,at[i].y-y); if(d<bd){bd=d;b=i;} }
   for(const k in a){ const size=a[k].length/(M+made), from=/TEX|COLOR/.test(k)?one:b; if(k==='POSITION') a[k].push(...at3); else if(k==='NORMAL') a[k].push(m.x,m.y,m.z); else for(let z=0;z<size;z++) a[k].push(a[k][size*from+z]); } made++; };
  put(0,0); for(let r=1;r<=rings;r++) for(let s=0;s<sides;s++){ const d=1.2*r/rings, w=s/sides*2*Math.PI; put(d*Math.cos(w),d*Math.sin(w)); }
  const id=(r,s)=>r?first+1+(r-1)*sides+(s+sides)%sides:first, faces=[]; for(let r=0;r<rings;r++) for(let s=0;s<sides;s++){ faces.push([id(r,s),id(r+1,s),id(r+1,s+1)]); if(r) faces.push([id(r,s),id(r+1,s+1),id(r,s+1)]); }
  { const [i,j,k]=faces[40].map(i=>V(0,0,0).fromArray(a.POSITION,3*i)), nn=V(0,0,0).fromArray(a.NORMAL,3*faces[40][0]); const turn=j.sub(i).cross(k.sub(i)).dot(nn)<0; for(const t of faces) I.push(...(turn?[t[0],t[2],t[1]]:t)); }
  const total=M+made; for(const k in a){ const O=g.accessors[refs[k]], [T,top]=TYPE[O.componentType], size=a[k].length/total, st=Math.ceil(size*T.BYTES_PER_ELEMENT/4)*4/T.BYTES_PER_ELEMENT, o=new T(st*total), s=O.normalized?top:1; for(let i=0;i<total;i++) for(let z=0;z<size;z++) o[st*i+z]=T===Float32Array?a[k][size*i+z]:Math.max(-top,Math.min(top,Math.round(a[k][size*i+z]*s)));
   const nid=add(o,O.type,{target:34962,normalized:O.normalized,stride:st*T.BYTES_PER_ELEMENT}); if(/POSITION$/.test(k)){ const B=g.accessors[nid]; B.min=[1e9,1e9,1e9];B.max=[-1e9,-1e9,-1e9]; for(let i=0;i<total;i++) for(let z=0;z<3;z++){B.min[z]=Math.min(B.min[z],o[st*i+z]);B.max[z]=Math.max(B.max[z],o[st*i+z]);} } if(k.startsWith('shape ')){ const [,ti,name]=k.split(' '); q.targets[ti]={...q.targets[ti],[name]:nid}; } else q.attributes[k]=nid; }
  q.indices=add(total>65535?Uint32Array.from(I):Uint16Array.from(I),'SCALAR',{target:34963}); console.log('ironed',g.materials[q.material]?.name,'points',moved,'of',M,'most',(1000*most).toFixed(1),'| old faces',gone,'new points',made); } }
G.pack(out);
