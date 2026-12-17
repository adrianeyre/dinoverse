# Like the "side" probe of hero-dpp/hotspots.py, but without the x > 0 limit, for heads or necks
# that are turned to the left. Usage: blender -b -P side_any.py -- <model.glb> id:z:y:tol ...
import bpy, sys
import numpy as np
a=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a[0])
P=np.concatenate([np.array([((o.matrix_world@v.co).x,(o.matrix_world@v.co).z,-(o.matrix_world@v.co).y) for v in o.data.vertices]) for o in bpy.context.scene.objects if o.type=='MESH'])
for spec in a[1:]:
    k,z,y,t=spec.split(':'); z,y,t=float(z),float(y),float(t)
    s=P[(abs(P[:,2]-z)<t)&(abs(P[:,1]-y)<t*2)]
    p=s[s[:,0].argmax()]+[0.06,0,0]
    print('ANY',k,[round(float(x),2) for x in p])
