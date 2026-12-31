# Takes the shapes and pictures out of a .blend (opened read-only, never saved):
#   blender -b --factory-startup -noaudio --python take_out.py -- <file.blend> <work folder>
import bpy,sys,os,numpy as np
blend,S=sys.argv[sys.argv.index("--")+1:][:2]; os.makedirs(S+"/work",exist_ok=True); os.makedirs(S+"/look",exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=blend,load_ui=False,use_scripts=False)
for o in [o for o in bpy.data.objects if o.type=="MESH"]:
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me=e.to_mesh(); me.calc_loop_triangles(); n=len(me.vertices)
    P=np.empty(3*n,np.float64); me.vertices.foreach_get("co",P); P=P.reshape(-1,3); M=np.array(o.matrix_world); P=P@M[:3,:3].T+M[:3,3]
    t=len(me.loop_triangles); T=np.empty(3*t,np.int32); me.loop_triangles.foreach_get("vertices",T); L=np.empty(3*t,np.int32); me.loop_triangles.foreach_get("loops",L); K=np.empty(t,np.int32); me.loop_triangles.foreach_get("material_index",K)
    U=np.empty(2*len(me.loops),np.float64); me.uv_layers[0].data.foreach_get("uv",U); U=U.reshape(-1,2)[L].reshape(-1,3,2)
    name=o.name.split(".")[0].lower().replace(" ","_"); np.savez(f"{S}/work/{name}_raw.npz",P=P,T=T.reshape(-1,3),U=U,K=K); print("OUT",name,n,"points",t,"triangles")
for i in bpy.data.images:
    if i.size[0]: i.file_format="PNG"; i.save(filepath=f"{S}/look/tex_{i.name.split('.')[0]}.png"); print("OUT picture",i.name,tuple(i.size))
