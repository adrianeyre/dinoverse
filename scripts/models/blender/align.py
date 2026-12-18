# blender -b -P align.py -- life_master.glb fossil_master.glb life_out.glb fossil_out.glb
import bpy, sys, numpy as np, mathutils
a=sys.argv[sys.argv.index('--')+1:]
def load(p):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=p)
    ob=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]
    ob.data.transform(ob.matrix_world); ob.matrix_world=mathutils.Matrix.Identity(4)
    return ob
def arr(ob): return np.array([v.co[:] for v in ob.data.vertices])
def centreline(V, axis, ys, zmin_frac=0.35):
    zmid=V[:,2].min()+zmin_frac*(V[:,2].max()-V[:,2].min())
    out=[]
    for lo,hi in zip(ys[:-1],ys[1:]):
        s=V[(V[:,1]>=lo)&(V[:,1]<hi)&(V[:,2]>zmid)]
        out.append((s[:,axis].min()+s[:,axis].max())/2 if len(s)>20 else np.nan)
    return np.array(out)
ys=np.linspace(-6.15,6.15,61); ym=(ys[:-1]+ys[1:])/2
def export(ob,p):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_yup=True, export_apply=True, export_animations=False)
# life: centre x on the body midline
life=load(a[0]); V=arr(life)
cx=np.nanmedian(centreline(V,0,ys)); print('life x shift',-cx)
zl=centreline(V,2,ys)
for v in life.data.vertices: v.co.x-=cx
export(life,a[2])
fos=load(a[1]); V=arr(fos)
cx=np.nanmedian(centreline(V,0,ys)); print('fossil x shift',-cx)
zf=centreline(V,2,ys)
# vertical tail match behind the hips: bend (not shear) the skeleton's tail onto the Life tail's centreline
yh=0.5
m=(ym>2.0)&~np.isnan(zl)&~np.isnan(zf)
t=ym[m]-yh; d=zl[m]-zf[m]
A=np.stack([t**2,t**3],1); (ka,kb),*_=np.linalg.lstsq(A,d,rcond=None)
delta=lambda t: ka*t**2+kb*t**3
ddelta=lambda t: 2*ka*t+3*kb*t**2
mf=(ym>yh)&~np.isnan(zf); cf=np.polyfit(ym[mf]-yh,zf[mf],3); dcf=np.polyder(cf)
print('delta samples',np.round(d,2)); print('delta at tip',delta(6.15-yh))
for v in fos.data.vertices:
    v.co.x-=cx
    if v.co.y>yh:
        t=v.co.y-yh
        bf=np.polyval(cf,t); sf=np.polyval(dcf,t)
        phi=np.arctan(sf+ddelta(t))-np.arctan(sf)
        off=v.co.z-bf
        v.co.y=v.co.y-np.sin(phi)*off
        v.co.z=bf+delta(t)+np.cos(phi)*off
# mirror left/right so the skeleton's stride matches the Life model (same leg forward); flip winding
for v in fos.data.vertices: v.co.x=-v.co.x
fos.data.flip_normals()
V=arr(fos); mn,mx=V.min(0),V.max(0)
sc=12.3/(mx[1]-mn[1]); c=(mn+mx)/2
for v in fos.data.vertices:
    v.co.y=(v.co.y-c[1])*sc; v.co.x*=sc; v.co.z=(v.co.z-mn[2])*sc
V=arr(fos); print('fossil bounds',V.min(0),V.max(0),'rescale',sc)
export(fos,a[3])
