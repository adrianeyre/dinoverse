# blender -b -P variant.py -- <in.glb> <out.glb> <target_tris> <max_tex> <min_part_verts> [lengthM, default 12.3 (T. rex)] [AUTO|JPEG image format, default AUTO]
import bpy, sys, bmesh, numpy as np, mathutils
a=sys.argv[sys.argv.index('--')+1:]
src,out,target,maxtex,minpart=a[0],a[1],int(a[2]),int(a[3]),int(a[4])
length=float(a[5]) if len(a)>5 else 12.3
imgfmt=a[6] if len(a)>6 else 'AUTO'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]
ob.data.transform(ob.matrix_world); ob.matrix_world=mathutils.Matrix.Identity(4)
bpy.context.view_layer.objects.active=ob; ob.select_set(True)
if minpart>0:
    bm=bmesh.new(); bm.from_mesh(ob.data)
    nv=len(bm.verts); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005); print('welded',nv,'->',len(bm.verts)); bm.verts.ensure_lookup_table(); bm.verts.index_update()
    seen=set(); kill=[]
    for v in bm.verts:
        if v.index in seen: continue
        comp=[v]; stack=[v]; seen.add(v.index)
        while stack:
            x=stack.pop()
            for e in x.link_edges:
                y=e.other_vert(x)
                if y.index not in seen: seen.add(y.index); comp.append(y); stack.append(y)
        if len(comp)<minpart: kill+=comp
    print('removing',len(kill),'verts in small loose parts')
    for p in bm.faces: p.smooth=True
    bmesh.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(ob.data); bm.free()
tris=sum(len(p.vertices)-2 for p in ob.data.polygons)
if target<tris:
    m=ob.modifiers.new('d','DECIMATE'); m.ratio=target/tris; m.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier='d')
V=np.array([v.co[:] for v in ob.data.vertices]); mn,mx=V.min(0),V.max(0)
sc=length/(mx[1]-mn[1]); cy=(mn[1]+mx[1])/2
for v in ob.data.vertices:
    v.co.x*=sc; v.co.y=(v.co.y-cy)*sc; v.co.z=(v.co.z-mn[2])*sc
ob.data.update()
for im in bpy.data.images:
    w,h=im.size
    if max(w,h)>maxtex: im.scale(int(w*maxtex/max(w,h)),int(h*maxtex/max(w,h)))
V=np.array([v.co[:] for v in ob.data.vertices])
print('OUT tris',sum(len(p.vertices)-2 for p in ob.data.polygons),'bounds',V.min(0).round(3),V.max(0).round(3))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_image_format=imgfmt)
