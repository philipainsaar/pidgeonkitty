# Pictures of pieces with one colour per triangle: show.py -- jobs.json   [{file, key, angles, out, only}]
import bpy,sys,json,math,numpy as np
from mathutils import Vector
jobs=json.load(open(sys.argv[sys.argv.index("--")+1])); sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine="BLENDER_WORKBENCH"; s=sc.display.shading; s.light="STUDIO"; s.color_type="VERTEX"; s.show_cavity=True; s.cavity_type="WORLD"; s.show_shadows=False; sc.view_settings.view_transform="Standard"; sc.render.film_transparent=False; sc.render.resolution_percentage=100
s.background_type="VIEWPORT"; s.background_color=(.55,.58,.63)
sc.world=bpy.data.worlds.new("w"); sc.world.color=(.5,.53,.58)
cam=bpy.data.objects.new("c",bpy.data.cameras.new("c")); sc.collection.objects.link(cam); cam.data.type="ORTHO"; sc.camera=cam
for j in jobs:
    z=np.load(j["file"]); z={k:z[k] for k in z.files}
    for more in j.get("with",[]):
        w=np.load(more); z["T"]=np.concatenate([z["T"],w["T"]+len(z["P"])]); z["P"]=np.concatenate([z["P"],w["P"]]); z["F"]=np.concatenate([z["F"],w["F"]])
    P=z["P"].astype(float); T=z["T"]; C=z[j.get("key","F")].astype(float); C=np.clip(C,0,1); C=np.where(C<=.04045,C/12.92,((C+.055)/1.055)**2.4)
    if j.get("up","z")=="y": P=np.c_[-P[:,2],-P[:,0],P[:,1]]   # game units: front +x, up +y -> front -y, up z
    me=bpy.data.meshes.new("m"); me.from_pydata(P.tolist(),[],T.tolist()); at=me.color_attributes.new("Col","FLOAT_COLOR","CORNER"); at.data.foreach_set("color",np.repeat(np.c_[C,np.ones(len(C))],3,0).ravel()); me.polygons.foreach_set("use_smooth",[True]*len(T)); o=bpy.data.objects.new("m",me); sc.collection.objects.link(o)
    lo=P.min(0) if "lo" not in j else np.array(j["lo"]); hi=P.max(0) if "hi" not in j else np.array(j["hi"]); m=Vector((lo+hi)/2); size=float((hi-lo).max())*1.04
    for k,(g,t) in enumerate(j["angles"]):
        d=Vector((math.sin(math.radians(g)),-math.cos(math.radians(g)),t)).normalized(); cam.data.ortho_scale=size; cam.data.clip_end=60; cam.data.clip_start=.001; cam.location=m+d*8; cam.rotation_euler=(-d).to_track_quat("-Z","Y").to_euler(); sc.render.resolution_x=sc.render.resolution_y=j.get("px",700); sc.render.filepath=f"{j['out']}_{k}.png"; bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(o)
