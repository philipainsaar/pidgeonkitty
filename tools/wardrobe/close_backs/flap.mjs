// flap.mjs <in.glb> <out.glb> <pattern of parts> <height> : takes off the faces of these parts that reach lower than this height (the lining of the penguin's hoods hung out at the tail)
import '../../character/control_rig/quiet.mjs';
const R=new URL('../../../',import.meta.url).href;
const {openGlb,openCharacter}=await import(R+'tools/character/control_rig/glb.mjs'), {V,THREE,SCALE,SHIFT}=await import(R+'tools/wardrobe/soft_shapes.mjs');
const [inn,out,which,low]=process.argv.slice(2), G=openGlb(inn), {g,acc,add}=G, REST=new THREE.Matrix4().set(0,0,SCALE,SHIFT, 0,SCALE,0,0, -SCALE,0,0,0, 0,0,0,1), char=openCharacter('alien-cat'); let gone=0, all=0;
for(const n of g.nodes){ if(n.mesh==null||n.skin==null) continue; const A=REST.clone().multiply(char.dequant(g,acc,g.skins[n.skin]));
 for(const q of g.meshes[n.mesh].primitives){ if(!new RegExp(which).test(g.materials[q.material]?.name||'')) continue; const P=acc(q.attributes.POSITION), ix=acc(q.indices), v=V(0,0,0), y=i=>v.fromArray(P,3*i).applyMatrix4(A).y, keep=[];
  for(let k=0;k<ix.length;k+=3){ all++; if(Math.min(y(ix[k]),y(ix[k+1]),y(ix[k+2]))<+low) gone++; else keep.push(ix[k],ix[k+1],ix[k+2]); }
  if(keep.length<ix.length) q.indices=add(P.length/3>65535?Uint32Array.from(keep):Uint16Array.from(keep),'SCALAR',{target:34963}); } }
G.pack(out); console.log('flap: took',gone,'of',all,'faces off');
