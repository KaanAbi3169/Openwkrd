# Turns the six shop scenes of tools/rooms.blend.py into light 3D rooms with baked light: assets/shopfit.glb geometry + one picture per shop.
# usage: python -I tools/shops.blend.py <models dir> <textures dir> <out dir> <samples> <size> <room index>...
# Room space: x 0..3.4 along the window, y 0 at the glass .. 3.4 at the back wall, z up (Blender). Export: x, z, -y.
import bpy,sys,os,math,random,json,time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
here=os.path.dirname(os.path.abspath(__file__));A=sys.argv[1:];MODELS,TEX,OUT,SPP,SIZE=A[:5];ROOMS=[int(a) for a in A[5:]];SIZE=int(SIZE);S=3.4;BUDGET=int(os.environ.get('TRIS','7000'))
sys.argv=['rooms',MODELS,TEX,OUT,SPP];src=open(here+'/rooms.blend.py').read();ns={'__name__':'rooms'};exec(compile(src,'rooms.blend.py','exec'),ns)
R0=ns['RO']
# round packs with fewer sides: they are a hand wide on the screen at most
body=src.split('def turned(')[1].split('\ndef ')[0];exec(compile('def turned('+body.replace('N=20','N=8'),'turned','exec'),ns)
EYES=[Vector((x,-d,z)) for d in(.35,1.2,3) for x in(-5,-1.6,.2,1.7,3.2,5,8.4) for z in(.7,1.6,2.6)]
def tris(o): return sum(len(p.vertices)-2 for p in o.data.polygons)
for k in ROOMS:
    t0=time.time();ns['reset']();sc=bpy.context.scene;R0[k](random.Random(40+k));ns['light'](S/2,-.6,2.2,22,3,(.85,.93,1));sc.collection.objects[-1].rotation_euler=(math.pi*.45,0,0)
    # side walls of the shell hide nothing any more: neighbouring cells form one shop; they are tagged and shown at the ends only
    dg=bpy.context.evaluated_depsgraph_get();obs=[o for o in sc.collection.objects if o.type=='MESH'];new=[]
    for o in obs:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));n=bpy.data.objects.new('r',me);n.matrix_world=o.matrix_world.copy();sc.collection.objects.link(n);new.append(n)
    for o in obs: bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in new:
        o.data.transform(o.matrix_world);o.matrix_world.identity()
        if o.data.users>1: o.data=o.data.copy()
    # rays from the pavement decide which faces can be seen at all
    V=[];F=[];own=[]
    for oi,o in enumerate(new):
        b=len(V);V+=[v.co.copy() for v in o.data.vertices]
        for p in o.data.polygons: F.append([b+i for i in p.vertices]);own.append((oi,p.index))
    tr=BVHTree.FromPolygons(V,F);keep=[set() for _ in new];rnd=random.Random(1)
    for fi,(f,(oi,pi)) in enumerate(zip(F,own)):
        p=new[oi].data.polygons[pi];n=p.normal;c=sum((V[i] for i in f),Vector())/len(f);pts=[c]
        if p.area>.002: pts+=[c.lerp(V[i],.85) for i in f]
        if p.area>.05: pts+=[V[f[0]].lerp(V[f[1]],rnd.random()).lerp(V[f[2]],rnd.random()) for _ in range(24)]
        seen=False
        for q in pts:
            for e in EYES:
                d=q-e
                if d.dot(n)>-1e-4: continue
                # only through the window
                if e.y<0:
                    t=-e.y/(d.y or 1e-9);z=e.z+d.z*t
                    if z<.45 or z>3.35: continue
                L=d.length;h=tr.ray_cast(e,d/L,L+.01)
                if h[2]==fi or h[0] is not None and h[3]>L-.012: seen=True;break
            if seen: break
        if seen: keep[oi].add(pi)
    total=0;live=[]
    import bmesh
    for oi,o in enumerate(new):
        bm=bmesh.new();bm.from_mesh(o.data);bm.faces.ensure_lookup_table();bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.index not in keep[oi]],context='FACES');bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free();t=tris(o)
        if t: live.append((o,t));total+=t
        else: bpy.data.objects.remove(o)
    # heavy scans pay, boxes and packs stay
    heavy=[(o,t) for o,t in live if t>120];light_=sum(t for o,t in live if t<=120);room=max(BUDGET-light_,BUDGET*.35);hs=sum(t**.6 for o,t in heavy)
    for o,t in heavy:
        want=max(90,room*t**.6/hs)
        if want<t:
            m=o.modifiers.new('w','WELD');m.merge_threshold=.0008;m=o.modifiers.new('d','DECIMATE');m.ratio=want/t;m.use_collapse_triangulate=True;bpy.context.view_layer.objects.active=o
            for q in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=q.name)
    for o,_ in live:
        o.select_set(True)
        for u in o.data.uv_layers: u.name='UVMap'
        o.data.uv_layers.active_index=0
    bpy.context.view_layer.objects.active=live[0][0];bpy.ops.object.join();o=bpy.context.view_layer.objects.active;me=o.data
    lay=me.uv_layers.new(name='bake');me.uv_layers.active=lay
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0,scale_to_bounds=False);bpy.ops.object.mode_set(mode='OBJECT')
    # texels go where the eye goes: fronts in reach get more, floor, ceiling and undersides less
    uv=me.uv_layers['bake'].data
    import collections
    # islands by shared uv corners
    par=list(range(len(me.polygons)))
    def find(a):
        while par[a]!=a: par[a]=par[par[a]];a=par[a]
        return a
    key={}
    for p in me.polygons:
        for li in p.loop_indices:
            kk=(me.loops[li].vertex_index,round(uv[li].uv.x,5),round(uv[li].uv.y,5))
            if kk in key: par[find(p.index)]=find(key[kk])
            else: key[kk]=p.index
    isl=collections.defaultdict(list)
    for p in me.polygons: isl[find(p.index)].append(p)
    for ps in isl.values():
        a3=sum(p.area for p in ps);c=sum((p.center*p.area for p in ps),Vector())/max(a3,1e-9);n=sum((p.normal*p.area for p in ps),Vector());n=n/(n.length or 1);big=a3>1.5
        w=.42 if big else 1.0
        if n.y<-.5 and not big: w=1.5
        if n.z<-.6: w*=.5
        if n.z>.7 and c.z>1.7: w*=.45
        w*=1.15-.12*max(0,c.y)
        a2=0
        for p in ps:
            q=[uv[i].uv for i in p.loop_indices];a2+=abs((q[1]-q[0]).cross(q[2]-q[0]))/2
        s=w*math.sqrt(a3/max(a2,1e-12))
        for p in ps:
            for i in p.loop_indices: uv[i].uv*=s
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='FRACTION',margin=1.6/SIZE);bpy.ops.object.mode_set(mode='OBJECT')
    im=bpy.data.images.new('bake',SIZE,SIZE,float_buffer=True)
    for m in me.materials:
        n=m.node_tree;t=n.nodes.new('ShaderNodeTexImage');t.image=im;n.nodes.active=t;t.select=True
        for q in list(n.nodes):   # source pictures keep reading their own uv
            if q.type=='TEX_IMAGE' and q is not t and not q.inputs[0].is_linked: u=n.nodes.new('ShaderNodeUVMap');u.uv_map='UVMap';n.links.new(u.outputs[0],q.inputs[0])
        b=n.nodes.get('Principled BSDF')
        if b and not b.inputs['Metallic'].is_linked: b.inputs['Metallic'].default_value=min(.35,b.inputs['Metallic'].default_value)
    for q in me.polygons: q.use_smooth=q.use_smooth
    sc.cycles.samples=int(SPP);sc.cycles.use_denoising=False;sc.cycles.sample_clamp_indirect=2.5;b=sc.render.bake;b.margin=4;b.use_pass_direct=b.use_pass_indirect=b.use_pass_diffuse=b.use_pass_emit=True;b.use_pass_glossy=True;b.use_pass_transmission=False;b.view_from='ABOVE_SURFACE'
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.bake(type='COMBINED',use_clear=True)
    px=np.array(im.pixels[:],dtype=np.float32).reshape(SIZE,SIZE,4)[...,:3];c=np.clip(px,0,1);c=np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
    (np.clip(c[::-1],0,1)*255+.5).astype(np.uint8).tofile(f'{OUT}/shop_{k}.rgb')
    me=o.data;me.update();uv=me.uv_layers['bake'].data;vi=np.empty(len(me.loops),dtype=np.int32);me.loops.foreach_get('vertex_index',vi)
    P=[];U=[];I=[];W=[];seen={}
    for p in me.polygons:
        wall=1 if p.center.x<.004 and p.normal.x>.9 and p.area>.3 else 2 if p.center.x>S-.004 and p.normal.x<-.9 and p.area>.3 else 0
        for li in p.loop_indices:
            v=me.vertices[int(vi[li])].co;u=uv[li].uv;kk=(round(v.x,4),round(v.y,4),round(v.z,4),round(u.x,5),round(u.y,5),wall)
            if kk not in seen: seen[kk]=len(W);P+=[kk[0],kk[2],-kk[1]];U+=[kk[3],kk[4]];W.append(wall)
            I.append(seen[kk])
    json.dump({'p':P,'u':U,'w':W,'i':I},open(f'{OUT}/shop_{k}.json','w'));print('SHOP',k,'faces',len(F),'->',total,'->',len(I)//3,'verts',len(W),'%.0fs'%(time.time()-t0),flush=True)
