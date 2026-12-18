import bpy, sys, numpy as np, mathutils, math
a=sys.argv[sys.argv.index('--')+1:]
life_p,fos_p,out=a
def load(p):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=p)
    obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
    res=[]
    for o in obs:
        mw=o.matrix_world
        for poly in o.data.polygons:
            mat=o.data.materials[poly.material_index].name if o.data.materials else ''
            for vi in poly.vertices:
                co=mw@o.data.vertices[vi].co
                res.append((co.x,co.z,-co.y,mat))  # glTF coords
    P=np.array([r[:3] for r in res]); M=np.array([r[3] for r in res])
    return P,M
def g(v): return [round(float(x),2) for x in v]
H={}
P,M=load(life_p)
print('life mats',set(M))
tc=np.array(['TeethClaws' in m for m in M])
T=P[tc]
teeth=T[T[:,2]>4.0]; zt=teeth[:,2].max()-0.45
s=teeth[(abs(teeth[:,2]-zt)<0.15)&(teeth[:,0]>0)]
H['teeth']=s[s[:,0].argmax()]+[0.06,0,0]
feet=T[T[:,1]<0.5]; zhip=feet[:,2].mean()
hands=T[(T[:,1]>0.8)&(T[:,2]>zhip+1.0)&(T[:,2]<4.5)&(T[:,0]>0)]
hc=hands.mean(0)
# forearm: skin vertices just above/behind the hand claws, outermost on +x
near=P[(P[:,2]>3.3)&(P[:,2]<3.9)&(P[:,1]>1.75)&(P[:,1]<2.2)&(P[:,0]>0)&~tc]
H['arms']=near[near[:,0].argmax()]+[0.06,0,0]
th=P[(P[:,2]>-0.4)&(P[:,2]<0.4)&(P[:,1]>1.6)&(P[:,1]<2.3)&(P[:,0]>0)]
H['legs']=th[th[:,0].argmax()]+[0.06,0,0]
tl=P[abs(P[:,2]+3.3)<0.08]; H['tail']=tl[tl[:,1].argmax()]+[0,0.06,0]
print('life zhip',zhip,'hands',hc)
P,M=load(fos_p)
zmax=P[:,2].max()
sk=P[(P[:,2]>zmax-1.0)&(P[:,2]<zmax-0.6)]; ym_=(sk[:,1].min()+sk[:,1].max())/2
sk=sk[abs(sk[:,1]-ym_-0.15)<0.12]; H['skull']=sk[sk[:,0].argmax()]+[0.06,0,0]
# ribs: middle of the ribcage between hips and shoulders, outermost on +x at mid-height
zr=2.6
rb=P[(P[:,2]>2.3)&(P[:,2]<3.0)&(P[:,1]>2.2)&(P[:,1]<2.9)&(P[:,0]>0)]
H['ribs']=rb[rb[:,0].argmax()]+[0.06,0,0]
fm=P[(P[:,2]>-0.4)&(P[:,2]<0.6)&(P[:,1]>1.9)&(P[:,1]<2.4)&(P[:,0]>0)]
H['thigh-bone']=fm[fm[:,0].argmax()]+[0.06,0,0]
tb=P[abs(P[:,2]+3.3)<0.08]; H['tail-bones']=tb[tb[:,1].argmax()]+[0,0.06,0]
print('fossil zr',zr)
import json
H={k:g(v) for k,v in H.items()}
print('HOTSPOTS',json.dumps(H))
json.dump(H,open(out,'w'),indent=1)
