# Turn the skeleton's head (rotated sideways on the mount) back in line with the body.
import bpy, sys, numpy as np, mathutils, math
a=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a[0])
ob=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]
ob.data.transform(ob.matrix_world); ob.matrix_world=mathutils.Matrix.Identity(4)
V=np.array([v.co[:] for v in ob.data.vertices]); X=V[:,0]; Z=-V[:,1]; Y=V[:,2]
cs=[]
for z0 in np.arange(4.6,6.01,0.2):
    s=(abs(Z-z0)<0.1)&(Y>2.2)
    if s.sum()>20: cs.append((z0,(X[s].min()+X[s].max())/2))
cs=np.array(cs); k=np.polyfit(cs[:,0],cs[:,1],1)[0]; th=math.atan(k)
zp=4.4; s=(abs(Z-zp)<0.1)&(Y>2.2); xp=(X[s].min()+X[s].max())/2
z0,z1=3.7,4.6
print('head yaw deg',math.degrees(th),'pivot x',xp)
for v in ob.data.vertices:
    x,z=v.co.x,-v.co.y
    t=min(max((z-z0)/(z1-z0),0),1); w=t*t*(3-2*t)
    if w<=0: continue
    ang=-th*w   # rotate offset (dz,dx) by ang so the head line becomes parallel to z
    dx,dz=x-xp,z-zp
    nz=dz*math.cos(ang)-dx*math.sin(ang); nx=dz*math.sin(ang)+dx*math.cos(ang)
    v.co.x=xp+nx+0.28*w; v.co.y=-(zp+nz)
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=a[1], export_format='GLB', export_yup=True, export_apply=True, export_animations=False)
