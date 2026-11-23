import fs from "fs";
const [f,out]=process.argv.slice(2);
const b=fs.readFileSync(f); const len=b.readUInt32LE(12); const j=JSON.parse(b.slice(20,20+len).toString());
const binStart=20+len+8;
for (const n of j.nodes) if (/Hood|Glasses/.test(n.name||"")) { const m=j.meshes[n.mesh]; for (const p of m.primitives){ const mat=j.materials[p.material]; console.log(n.name, mat.name, JSON.stringify(mat, (k,v)=>k==="extras"?undefined:v).slice(0,600)); } }
j.textures.forEach((t,i)=>{ const src=t.extensions?.EXT_texture_webp?.source ?? t.source; const img=j.images[src]; const bv=j.bufferViews[img.bufferView]; fs.writeFileSync(`${out}/t${i}_${(img.name||"").replace(/[^\w-]/g,"_")}.${img.mimeType.split("/")[1]}`, b.slice(binStart+(bv.byteOffset||0), binStart+(bv.byteOffset||0)+bv.byteLength)); });
