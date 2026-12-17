# Usage: blender -b -P normalise.py -- <src.glb> <out.glb> <life|fossil> <lengthM>
import bpy, sys, math, mathutils, bmesh
import numpy as np
argv=sys.argv[sys.argv.index('--')+1:]
src,out,mode,L=argv[0],argv[1],argv[2],float(argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scn=bpy.context.scene
LIFE_MATS={'TrexColor_Brown2','TeethClaws2','EyeColor6','EyeBlack2','EyeClear3'}
keep=[]
for o in list(scn.objects):
    if o.type!='MESH': continue
    if mode=='life':
        mats={m.name for m in o.data.materials if m}
        if not (mats & LIFE_MATS): continue
    keep.append(o)
# bake world transforms into mesh data, drop everything else
for o in keep:
    o.data=o.data.copy()
    o.data.transform(o.matrix_world)
    o.parent=None; o.matrix_world=mathutils.Matrix.Identity(4)
for o in list(scn.objects):
    if o not in keep: bpy.data.objects.remove(o, do_unlink=True)
def verts(objs):
    return np.concatenate([np.array([v.co[:] for v in o.data.vertices]) for o in objs])
# decimate dense teeth in the life model
if mode=='life':
    for o in keep:
        if 'Teeth' in o.name:
            m=o.modifiers.new('d','DECIMATE'); m.ratio=0.3
            bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='d')
V=verts(keep)
if mode=='life':
    skin=[o for o in keep if o.name.startswith('TrexSkin')][0]
    teeth=[o for o in keep if 'Teeth' in o.name]
    fwd=verts(teeth).mean(0)-verts([skin]).mean(0)
else:
    H=V[:,:2]-V[:,:2].mean(0)
    w,vec=np.linalg.eigh(np.cov(H.T)); ax=vec[:,-1]
    p=H@ax; lo,hi=p.min(),p.max(); span=hi-lo
    nhi=(p>hi-span*0.12).sum(); nlo=(p<lo+span*0.12).sum()
    print('ends',nlo,nhi)
    fwd=np.array([ax[0],ax[1],0.0]) * (1 if nhi>nlo else -1)
fwd=np.array([fwd[0],fwd[1]]); fwd/=np.linalg.norm(fwd)
# rotate about Z so fwd -> (0,-1) (Blender -Y == glTF +Z)
ang=math.atan2(-1,0)-math.atan2(fwd[1],fwd[0])
R=mathutils.Matrix.Rotation(ang,4,'Z')
for o in keep: o.data.transform(R)
# straighten the tail sideways (lateral bend only) so Life and Fossil line up for the crossfade
V=verts(keep)
yh=float(np.median(V[:,1]))
zmid=V[:,2].min()+0.35*(V[:,2].max()-V[:,2].min())
ymax=V[:,1].max()
ys=np.linspace(yh,ymax,40); cs=[]
for a,b in zip(ys[:-1],ys[1:]):
    sel=V[(V[:,1]>=a)&(V[:,1]<b)&(V[:,2]>zmid)]
    if len(sel)>20: cs.append(((a+b)/2,(sel[:,0].min()+sel[:,0].max())/2))
cs=np.array(cs)
coef=np.polyfit(cs[:,0]-yh,cs[:,1],3)
base=np.polyval(coef,0.0)
print('TAIL deviation at tip',np.polyval(coef,ymax-yh)-base)
for o in keep:
    for v in o.data.vertices:
        if v.co.y>yh:
            t=v.co.y-yh
            v.co.x-= (np.polyval(coef,t)-base)
V=verts(keep)
mn,mx=V.min(0),V.max(0)
s=L/(mx[1]-mn[1])
c=(mn+mx)/2
T=mathutils.Matrix.Scale(s,4)@mathutils.Matrix.Translation((-c[0],-c[1],-mn[2]))
for o in keep: o.data.transform(T)
V=verts(keep); print('NORM bounds',V.min(0),V.max(0),'scale',s,'yaw deg',math.degrees(ang))
# join
bpy.ops.object.select_all(action='DESELECT')
for o in keep: o.select_set(True)
bpy.context.view_layer.objects.active=keep[0]
bpy.ops.object.join()
ob=bpy.context.view_layer.objects.active
ob.name='T_rex_'+mode
for p in ob.data.polygons: p.use_smooth=True
for m in ob.data.materials:
    if m is None: continue
    if m.name.startswith('EyeClear'): continue
    m.surface_render_method='DITHERED' if False else m.surface_render_method
    try: m.blend_method='OPAQUE'
    except Exception: pass
    for n in m.node_tree.nodes:
        if n.type=='BSDF_PRINCIPLED':
            a=n.inputs['Alpha']
            for l in list(a.links): m.node_tree.links.remove(l)
            a.default_value=1.0
print('TRIS',sum(len(p.vertices)-2 for p in ob.data.polygons))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=False, export_yup=True, export_apply=True, export_animations=False, export_image_format='AUTO')
