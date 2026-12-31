// inside.mjs <in.glb> <out.glb> <pattern of parts> <distance> <height> : takes off the faces of these parts that lie nearer to the middle of the body than this, above this height (belts whose ends ran through the body)
import '../../character/control_rig/quiet.mjs';
const R=new URL('../../../',import.meta.url).href;
const {openGlb,openCharacter}=await import(R+'tools/character/control_rig/glb.mjs'), {V,THREE,SCALE,SHIFT}=await import(R+'tools/wardrobe/soft_shapes.mjs');
const [inn,out,which,near,low]=process.argv.slice(2), G=openGlb(inn), {g,acc,add}=G, REST=new THREE.Matrix4().set(0,0,SCALE,SHIFT, 0,SCALE,0,0, -SCALE,0,0,0, 0,0,0,1), char=openCharacter('alien-cat'); let gone=0, all=0; const list=[];
for(const n of g.nodes){ if(n.mesh==null||n.skin==null) continue; const A=REST.clone().multiply(char.dequant(g,acc,g.skins[n.skin]));
 for(const q of g.meshes[n.mesh].primitives){ const name=n.name+'/'+(g.materials[q.material]?.name||''), P=acc(q.attributes.POSITION), ix=acc(q.indices), v=V(0,0,0), r=i=>{ v.fromArray(P,3*i).applyMatrix4(A); return v.y<+low?9:Math.hypot(v.x-.2,v.z); }, keep=[]; let lo=9, hi=0, k0=0;
  for(let k=0;k<ix.length;k+=3){ const d=Math.min(r(ix[k]),r(ix[k+1]),r(ix[k+2])); lo=Math.min(lo,d); hi=Math.max(hi,d); if(d<+near) k0++; else keep.push(ix[k],ix[k+1],ix[k+2]); } list.push(`${name} ${ix.length/3} faces, ${lo.toFixed(2)}..${hi.toFixed(2)}, inside ${k0}`);
  if(!new RegExp(which).test(name)) continue; all+=ix.length/3; if(!k0) continue; gone+=k0; q.indices=add(keep.some(x=>x>65535)?Uint32Array.from(keep):Uint16Array.from(keep),'SCALAR',{target:34963}); } }
G.pack(out); console.log(process.env.LIST?list.join('\n'):`inside: took ${gone} of ${all} faces off`);
