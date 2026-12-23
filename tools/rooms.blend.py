# Renders the rooms behind the windows of the city with Cycles (path traced light, scanned CC0 furniture from Poly Haven).
# Each picture is one perspective view into a 3.4 m cube whose open side fills the frame; the facade shader re-projects it as an interior map.
# product artwork: node tools/room-packs.mjs raw/rooms3/packs.png (or set PACKS)
# usage: python -I tools/rooms.blend.py <models dir> <textures dir> <out dir> <samples> <room index>...
import bpy,os,sys,math,random
from mathutils import Vector,Matrix
D,TX,OUT,SPP=sys.argv[1:5];PACKS=os.environ.get('PACKS','raw/rooms3/packs.png');WANT=[int(a) for a in sys.argv[5:]];S=3.4;H=math.pi/2
sc=None;lib={}
def reset():
    global sc
    bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;lib.clear();sc.render.engine='CYCLES';sc.cycles.samples=int(SPP);sc.cycles.use_denoising=True;sc.cycles.max_bounces=6;sc.render.resolution_x=sc.render.resolution_y=int(os.environ.get('RES','640'))
    sc.view_settings.view_transform='Standard';sc.render.image_settings.file_format='PNG'
    c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);o.location=(S/2,-S,S/2);o.rotation_euler=(H,0,0);c.angle=2*math.atan(.5);c.clip_start=.1;sc.camera=o
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.87,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=.35
def mat(col,rough=.7,metal=0,emit=0):
    m=bpy.data.materials.new('m');m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=(*col,1);b.inputs['Emission Strength'].default_value=emit
    return m
def tmat(i,scale,tint=(1,1,1)):
    m=mat((1,1,1));n=m.node_tree;b=n.nodes['Principled BSDF'];c=n.nodes.new('ShaderNodeTexCoord');mp=n.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1/scale,)*3;n.links.new(c.outputs['Object'],mp.inputs[0])
    def im(f,cs):
        t=n.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(f'{TX}/{i}/{f}.jpg');t.image.colorspace_settings.name=cs;t.projection='BOX';t.projection_blend=.1;n.links.new(mp.outputs[0],t.inputs[0]);return t
    mx=n.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;mx.inputs[7].default_value=(*tint,1);n.links.new(im('diff','sRGB').outputs[0],mx.inputs[6]);n.links.new(mx.outputs[2],b.inputs['Base Color']);n.links.new(im('rough','Non-Color').outputs[0],b.inputs['Roughness']);return m
def box(x0,x1,y0,y1,z0,z1,m,bev=.006):
    me=bpy.data.meshes.new('b');v=[(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)];me.from_pydata(v,[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]);o=bpy.data.objects.new('b',me);me.materials.append(m);sc.collection.objects.link(o)
    if bev: b=o.modifiers.new('b','BEVEL');b.width=min(bev,(x1-x0)/3,(y1-y0)/3,(z1-z0)/3);b.segments=2
    return o
def put(i,x,y,rot=0,z=0,h=None,s=1):
    if i not in lib:
        old=set(bpy.data.objects);g=[f for f in os.listdir(f'{D}/{i}') if f.endswith('.gltf')][0];bpy.ops.import_scene.gltf(filepath=f'{D}/{i}/{g}');bpy.context.view_layer.update();n=[o for o in bpy.data.objects if o not in old]
        P=[o.matrix_world@Vector(c) for o in n if o.type=='MESH' for c in o.bound_box];lo=[min(p[k] for p in P) for k in range(3)];hi=[max(p[k] for p in P) for k in range(3)]
        lib[i]=([(o.data,o.matrix_world.copy()) for o in n if o.type=='MESH'],Vector(((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2])),hi[2]-lo[2])
        for o in n: bpy.data.objects.remove(o)
    L,c,hh=lib[i];k=h/hh if h else s
    M=Matrix.Translation((x,y,z))@Matrix.Rotation(rot,4,'Z')@Matrix.Scale(k,4)@Matrix.Translation(-c)
    for d,m in L: o=bpy.data.objects.new(i,d);o.matrix_world=M@m;sc.collection.objects.link(o)
def light(x,y,z,w,size=.5,col=(1,.82,.6),sy=None):
    l=bpy.data.lights.new('l','AREA');l.energy=w;l.size=size;l.color=col
    if sy: l.shape='RECTANGLE';l.size_y=sy
    o=bpy.data.objects.new('l',l);o.location=(x,y,z);sc.collection.objects.link(o)
def bulb(x,y,z,w,col=(1,.75,.48)):
    l=bpy.data.lights.new('p','POINT');l.energy=w;l.shadow_soft_size=.06;l.color=col;o=bpy.data.objects.new('p',l);o.location=(x,y,z);sc.collection.objects.link(o)
def shell(fl,wa,ce=(.8,.78,.74),skirt=(.75,.72,.66)):
    c=mat(ce,.9);T=.1;box(0,S,0,S,-T,0,fl,0);box(-T,0,0,S,-T,S+T,wa,0);box(S,S+T,0,S,-T,S+T,wa,0);box(0,S,S,S+T,-T,S+T,wa,0);box(0,S,0,S,S,S+T,c,0)
    if skirt: k=mat(skirt,.5);box(0,S,S-.02,S,0,.12,k);box(0,.02,0,S,0,.12,k);box(S-.02,S,0,S,0,.12,k)
def panels(col=(1,.95,.88),w=55):
    m=mat(col,.5,0,3)
    for y in(.9,2.4): box(1.1,2.3,y-.15,y+.15,S-.05,S-.02,m,0);light(1.7,y,S-.07,w*.5,1.1,col,.28)
def garment(x,y,z,rot,col,R,L=.75):
    n=9;m=mat(col,.9);v=[];f=[];w=.23
    for j in range(n):
        t=j/(n-1);ww=w*(.45+.55*min(1,t*6))*(1+.1*t)
        for i in range(n):
            u=i/(n-1)*2-1;v.append((u*ww,.018*math.sin(u*9+R.random()*.5+x*30)*t+R.random()*.004,-t*L-.03*abs(u)*(1-t)))
    for j in range(n-1):
        for i in range(n-1): a=j*n+i;f.append((a,a+1,a+n+1,a+n))
    me=bpy.data.meshes.new('g');me.from_pydata(v,[],f);me.materials.append(m)
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new('g',me);o.location=(x,y,z);o.rotation_euler=(0,0,rot);sc.collection.objects.link(o);q=o.modifiers.new('s','SOLIDIFY');q.thickness=.022
def rail(x0,x1,y,z,R,pal,along='x',step=.07):
    st=mat((.55,.55,.57),.25,1);n=int(abs(x1-x0)/step)
    if along=='x': box(x0,x1,y-.012,y+.012,z,z+.024,st);[box(a-.012,a+.012,y-.012,y+.012,0,z,st) for a in(x0,x1)]
    else: box(y-.012,y+.012,x0,x1,z,z+.024,st);[box(y-.012,y+.012,a-.012,a+.012,0,z,st) for a in(x0,x1)]
    for i in range(n):
        t=x0+(x1-x0)*(i+.5)/n;c=R.choice(pal);c=tuple(min(1,max(0,k*R.uniform(.8,1.2))) for k in c);L=R.choice([.62,.7,.95])
        if along=='x': garment(t,y,z-.05,H+R.uniform(-.2,.35),c,R,L)
        else: garment(y,t,z-.05,R.uniform(-.25,.25),c,R,L)
def shelf(x0,x1,y0,y1,levels,m,back=True):
    top=levels[-1]+.4
    for a in(x0,x1-.03): box(a,a+.03,y0,y1,0,top,m)
    for z in levels: box(x0+.03,x1-.03,y0,y1,z-.03,z,m)
    if back: box(x0,x1,y1-.012,y1,0,top,m,0)
def clothing(R):
    shell(tmat('herringbone_parquet',2),mat((.80,.78,.73)));panels();pal=[(.05,.07,.13),(.55,.5,.42),(.35,.06,.06),(.8,.78,.74),(.1,.2,.16),(.45,.27,.13),(.12,.12,.13),(.5,.55,.62)]
    rail(.35,1.55,2.9,1.75,R,pal);rail(1.95,3.1,2.9,1.75,R,pal);rail(.9,2.5,.45,1.6,R,pal,'y');rail(1.0,2.6,2.95,1.6,R,pal,'y')
    w=tmat('wood_floor',1.5);box(1.1,2.3,1.1,1.8,.68,.74,w);[box(a,a+.05,b,b+.05,0,.68,w) for a in(1.12,2.23) for b in(1.12,1.73)]
    for i in range(4):
        for j in range(R.randint(2,5)): c=R.choice(pal);box(1.17+i*.28,1.40+i*.28,1.28,1.6,.745+j*.035,.777+j*.035,mat(c,.95),.014)
    b=mat((.86,.84,.8));[box(.4+k*.9,1.1+k*.9,3.15,3.38,2.2,2.24,b) for k in range(3)]
    for k in range(9): c=R.choice(pal);box(.45+k*.3,.62+k*.3,3.18,3.36,2.245,2.4+R.random()*.1,mat(c,.9),.02)
    put('ornate_mirror_01',1.72,3.36,0,.35,h=1.7);put('potted_plant_04',3.1,.6)
def cafe(R):
    shell(tmat('floor_tiles_08',2),tmat('brick_wall_006',3));wd=tmat('wood_floor',1.4);dk=mat((.09,.08,.075),.5)
    box(.15,2.5,2.35,2.75,0,1.02,wd);box(.1,2.55,2.28,2.8,1.02,1.08,mat((.3,.29,.28),.3));put('CoffeeCart_01',3.0,2.9,0,h=1.6);put('CashRegister_01',2.15,2.5,0,1.08,h=.4)
    for z in(1.6,2.05):
        box(.3,2.4,3.12,3.38,z-.04,z,wd)
        for i in range(8): put(R.choice(['ceramic_vase_01','ceramic_vase_02','brass_vase_01','wine_bottles_01','ceramic_vase_01']),.45+i*.26,3.25,R.random()*6,z,h=R.uniform(.16,.3))
    box(.5,2.2,3.36,3.39,2.45,3.05,dk);w=mat((.9,.88,.8),.9)
    for i in range(3):
        for j in range(5): box(.6+i*.55,.6+i*.55+R.uniform(.25,.42),3.35,3.36,2.92-j*.09,2.945-j*.09,w,0)
    for x,y in((.75,1.0),(2.6,1.15)): put('round_wooden_table_01',x,y,0,h=.76);[put('dining_chair_02',x+.62*math.cos(a),y+.62*math.sin(a),a-H,h=.88) for a in(.5,3.4)];put('ceramic_vase_02',x,y,0,.76,h=.2)
    for x in(.6,1.3,2.0): put('bar_chair_round_01',x,2.0,0,h=.78)
    for x in(.7,1.5,2.6): put('hanging_industrial_lamp',x,1.5,0,2.3,h=1.1);bulb(x,1.5,2.25,28)
    light(1.7,2.0,3.3,40,1.5);put('potted_plant_01',3.05,.5,0,h=1.3)
ATLAS=[None]
def pack_mat():
    if ATLAS[0] and ATLAS[0][0] is sc: return ATLAS[0][1]
    m=mat((1,1,1),.42);n=m.node_tree;t=n.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(os.path.abspath(PACKS));n.links.new(t.outputs[0],n.nodes['Principled BSDF'].inputs['Base Color']);ATLAS[0]=(sc,m);return m
def tile(k,u,v): return ((k%8+.01+.98*u)/8,1-(k//8+.01+.98*(1-v))/8)
def carton(x,y,z,w,d,h,rot,k):
    """carton with printed front, facing -y before rotation; origin bottom centre of the front"""
    v=[(a,b,c) for c in(0,h) for b in(0,d) for a in(-w/2,w/2)];me=bpy.data.meshes.new('p');me.from_pydata(v,[],[(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6),(4,5,7,6)]);uv=me.uv_layers.new()
    for f in range(5):
        for q in range(4): uv.data[f*4+q].uv=tile(k,*([(0,0),(1,0),(1,1),(0,1)][q] if f in(0,2) else [(.0,.0),(.03,0),(.03,.1),(0,.1)][q]))
    me.materials.append(pack_mat());o=bpy.data.objects.new('p',me);o.location=(x,y,z);o.rotation_euler=(0,0,rot);sc.collection.objects.link(o)
def turned(x,y,z,prof,rot,k,cap):
    """round pack from (radius, height, label v or None)"""
    N=20;v=[];f=[];U=[];M=[]
    for r,h,_ in prof:
        for i in range(N+1): a=i/N*2*math.pi;v.append((r*math.cos(a),r*math.sin(a),h))
    for j in range(len(prof)-1):
        lab=prof[j][2] is not None and prof[j+1][2] is not None
        for i in range(N): a=j*(N+1)+i;f.append((a,a+1,a+N+2,a+N+1));M.append(0 if lab else 1);U+=[tile(k,(i+e)/N,prof[j+g][2] if lab else 0) for e,g in((0,0),(1,0),(1,1),(0,1))]
    me=bpy.data.meshes.new('t');me.from_pydata(v,[],f);uv=me.uv_layers.new()
    for i,q in enumerate(U): uv.data[i].uv=q
    me.materials.append(pack_mat());me.materials.append(cap)
    for p,q in zip(me.polygons,M): p.material_index=q;p.use_smooth=True
    o=bpy.data.objects.new('t',me);o.location=(x,y,z);o.rotation_euler=(0,0,rot);sc.collection.objects.link(o)
def grocery(R):
    shell(tmat('floor_tiles_06',2),mat((.66,.64,.58)),skirt=None);panels((1,.96,.9),34);wh=mat((.6,.6,.58),.45,.3);tin=mat((.6,.6,.6),.25,1);yel=mat((.85,.7,.2),.6);tag=mat((.9,.9,.86),.6)
    caps=[mat(c,.35) for c in((.5,.05,.04),(.05,.12,.35),(.7,.7,.68),(.06,.06,.06))];glass=[mat(c,.08) for c in((.02,.09,.03),(.12,.045,.012),(.5,.55,.55))]
    def row(a,b,y,z,rot,kind,hm=.33):
        """fills a shelf from a to b; rot turns the fronts into the room"""
        P=lambda t,d: ((t,y+d) if rot==0 else (y+d,t) if rot<0 else (y-d,t))
        t=a+.015
        while t<b-.06:
            n=R.randint(2,5);k0=R.random()
            if kind=='can' or kind=='mix' and k0<.38:
                k=40+R.randrange(8);rr=R.choice([.036,.04,.05]);h=rr*R.choice([2.1,2.7])
                for _ in range(n):
                    if t+2*rr>b: break
                    for dd in(.05,.15):
                        for up in(0,1):
                            if up and (R.random()<.35 or 2*h>hm): continue
                            turned(*P(t+rr,dd),z+up*h,[(0,0,None),(rr*.97,0,None),(rr,.006,None),(rr,.006,0),(rr,h-.006,1),(rr,h-.006,None),(rr*.95,h,None),(rr*.9,h-.004,None),(0,h-.004,None)],R.uniform(-.25,.25)-H+rot,k,tin)
                    t+=2*rr+.006
            elif kind=='drink' or kind=='mix' and k0<.5:
                k=48+R.randrange(8);h=min(hm-.03,R.choice([.24,.27,.31]));g=R.choice(glass);rr=R.choice([.034,.042]);sh=h*.62
                for _ in range(n+2):
                    if t+2*rr>b: break
                    for dd in(.05,.15): turned(*P(t+rr,dd),z,[(0,0,None),(rr,.004,None),(rr,sh*.25,None),(rr,sh*.25,0),(rr,sh*.95,1),(rr,sh*.95,None),(rr*.9,sh*1.08,None),(rr*.36,h*.86,None),(rr*.36,h*.95,None),(rr*.4,h*.95,None),(rr*.4,h,None),(0,h,None)],R.uniform(-.3,.3)-H+rot,k,g)
                    t+=2*rr+.008
            else:
                k=R.randrange(40);w=R.uniform(.11,.2);h=min(hm-.03,R.uniform(.17,.3));d=R.uniform(.05,.09)
                for _ in range(R.randint(1,3)):
                    if t+w>b: break
                    carton(*P(t+w/2,.02+R.random()*.012),z,w,d,h,rot+R.uniform(-.04,.04),k);carton(*P(t+w/2,.03+d),z,w,d,h,rot,k);t+=w+.004
            if R.random()<.12: t+=R.uniform(.03,.1)
    # back wall: two lit fridges and a shelf
    fr=mat((.1,.1,.11),.4)
    for x in(.06,.86):
        box(x,x+.8,2.72,3.38,0,.22,fr);box(x,x+.8,2.72,3.38,2.12,2.4,mat([(.5,.07,.05),(.05,.16,.32)][x>.5],.4));box(x,x+.04,2.72,3.38,.2,2.14,fr);box(x+.76,x+.8,2.72,3.38,.2,2.14,fr);box(x,x+.8,3.34,3.38,.2,2.14,mat((.75,.78,.8),.5),0)
        light(x+.4,2.85,2.1,9,.6,(.9,.96,1),.08)
        for z in(.25,.63,1.01,1.39,1.77): box(x+.04,x+.76,2.8,3.3,z-.012,z,wh);row(x+.05,x+.75,2.82,z,0,'drink',.36)
        box(x+.07,x+.085,2.69,2.71,.9,1.5,tin)
    lv=[.15,.52,.89,1.26,1.63,2.0];box(1.72,3.36,3.36,3.39,0,2.35,wh,0)
    for i,z in enumerate(lv): box(1.72,3.36,3.0,3.38,z-.025,z,wh);box(1.72,3.36,2.985,3.0,z-.045,z+.005,yel,0);[box(q,q+.07,2.98,2.985,z-.042,z+.002,tag,0) for q in [1.78+k*.2+R.random()*.06 for k in range(8)]];row(1.74,3.34,3.02,z,0,['box','mix','can','box','mix','box'][i],.34)
    # side shelves
    for z in lv[:5]:
        box(.0,.36,.55,2.6,z-.025,z,wh);box(.36,.372,.55,2.6,z-.045,z+.005,yel,0);row(.56,2.58,.34,z,H,'mix',.34)
        box(3.04,3.4,1.5,2.9,z-.025,z,wh);box(3.028,3.04,1.5,2.9,z-.045,z+.005,yel,0);row(1.52,2.88,3.06,z,-H,'mix',.34)
    # magazines at the right front
    wd=tmat('wood_floor',1.4)
    for j,z in enumerate((.45,.85,1.25,1.65)):
        box(3.1+j*.05,3.4,.3,1.4,z-.03,z,wd)
        for q in range(5): carton(3.12+j*.05,.42+q*.215,z,.19,.012,.27,-H,56+(j*3+q)%8)
    for x,f in((1.25,'food_apple_01'),(1.8,'bananas'),(2.35,'food_apple_01')):
        put('wooden_crate_01',x,1.5,0,.42,h=.22);box(x-.26,x+.26,1.25,1.75,0,.42,wd)
        for k in range(22 if 'apple' in f else 7): put(f,x+R.uniform(-.17,.17),1.5+R.uniform(-.1,.1),R.random()*6,.53+R.random()*.05,h=.085 if 'apple' in f else .11)
        box(x-.09,x+.09,1.235,1.245,.46,.58,tag,0)
def antique(R):
    shell(tmat('wood_floor',2),tmat('worn_plaster_wall',2,(.75,.8,.72)));put('vintage_cabinet_01',.95,3.05,0,h=2.2);put('wooden_bookshelf_worn',2.55,3.08,0,h=2.05);put('wooden_display_shelves_01',.3,1.9,H,h=1.5)
    w=tmat('wood_floor',1.4);box(1.0,3.2,1.0,1.55,.02,.8,w);box(.95,3.25,.95,1.6,.8,.84,w)
    for i,n in enumerate(['Television_01','boombox','mantel_clock_01','Camera_01','marble_bust_01']): put(n,1.2+i*.45,1.27,R.uniform(-.3,.3),.84,h=[.42,.26,.38,.2,.5][i])
    put('Ukulele_01',3.3,2.2,-H,1.5,h=.7);put('ArmChair_01',.75,1.0,.6,h=1.0);put('brass_vase_01',.95,3.0,0,2.2,h=.4)
    [put('fancy_picture_frame_01',x,3.36,0,z,h=.5) for x,z in((1.75,2.35),(1.75,1.7),(3.15,2.4))];put('modern_ceiling_lamp_01',1.7,1.7,0,2.7,h=.7);bulb(1.7,1.7,2.75,90);light(1.7,1.2,3.3,40,1.4)
def barber(R):
    shell(tmat('floor_tiles_06',1.4),tmat('floor_tiles_08',1.6,(.95,1,.97)));panels((1,.94,.86),65);w=tmat('wood_floor',1.4)
    for x in(.75,1.75,2.75):
        put('BarberShopChair_01',x,1.9,math.pi*.93,h=1.2);box(x-.4,x+.4,3.3,3.36,1.05,2.2,mat((.12,.1,.08),.4));box(x-.36,x+.36,3.29,3.302,1.09,2.16,mat((.85,.87,.88),.03,1),0)
        box(x-.45,x+.45,3.0,3.38,.85,.9,w)
        for k in range(6): box(x-.35+k*.12,x-.3+k*.12,3.12,3.17,.9,.9+R.uniform(.1,.22),mat(R.choice([(.1,.3,.6),(.7,.1,.1),(.9,.9,.85),(.1,.4,.3)]),.2),.012)
        bulb(x,3.2,2.35,14)
    put('GreenChair_01',.45,.7,H,h=.95);put('GreenChair_01',.45,1.3-.02,H,h=.95) if 0 else None;put('potted_plant_02',3.05,.6,0,h=1.0)
def books(R):
    shell(tmat('wood_floor',2),mat((.23,.3,.27)));w=tmat('wood_floor',1.3,(.6,.5,.42));lv=[.12,.5,.88,1.26,1.64,2.02,2.4]
    def fill(x0,x1,y,z,ax):
        x=x0
        while x<x1-.05:
            if R.random()<.05: x+=R.uniform(.06,.2);continue
            t=R.uniform(.018,.05);h=R.uniform(.19,.31);c=R.choice([(.35,.05,.04),(.05,.12,.25),(.07,.2,.12),(.6,.5,.33),(.1,.08,.07),(.7,.66,.58),(.5,.25,.06),(.25,.1,.2)]);a=(x,x+t-.002,y,y+.17,z,z+h) if not ax else (y,y+.17,x,x+t-.002,z,z+h);box(*a,mat(c,.7),.004);x+=t
    for a,b in((.06,1.12),(1.17,2.23),(2.28,3.34)): shelf(a,b,3.1,3.38,lv,w);[fill(a+.04,b-.04,3.13,z,0) for z in lv]
    for z in lv: box(.0,.28,1.0,2.95,z-.03,z,w);fill(1.02,2.93,.08,z,1)
    put('sofa_02',2.45,1.9,-.5,h=.75);put('coffee_table_round_01',1.6,1.3,0,h=.45);put('book_encyclopedia_set_01',1.6,1.3,.4,.45,h=.24);put('desk_lamp_arm_01',3.05,2.6,2.6,.0,h=1.4);bulb(2.95,2.45,1.35,25);put('modern_ceiling_lamp_01',1.7,1.6,0,2.7,h=.7);bulb(1.7,1.6,2.7,80);light(1.7,1.0,3.3,35,1.4)
def livingA(R):
    shell(tmat('herringbone_parquet',2),mat((.62,.66,.6)));put('sofa_03',1.6,2.85,0,h=1.0);put('throw_pillows_01',1.3,2.7,0,.45,h=.36);put('modern_coffee_table_01',1.6,1.75,0,h=.4);put('potted_plant_01',3.0,2.9,0,h=1.6);put('drawer_cabinet',.3,1.7,H,h=.8);put('Television_01',.35,1.7,H,.8,h=.5)
    [put('fancy_picture_frame_01',.9+k*.75,3.37,0,1.65,h=.6) for k in range(3)];box(.8,2.5,1.1,2.4,0,.015,tmat('dirty_carpet',1.2,(.9,.5,.42)),0);put('modern_ceiling_lamp_01',1.7,1.8,0,2.7,h=.7);bulb(1.7,1.8,2.7,95)
def livingB(R):
    shell(tmat('wood_floor',2),mat((.7,.62,.5)));put('mid_century_lounge_chair',.8,2.3,.7,h=.9);put('ArmChair_01',2.6,2.2,-.7,h=1.0);put('coffee_table_round_01',1.7,1.8,0,h=.42);put('ceramic_vase_01',1.7,1.8,0,.42,h=.28);put('wooden_bookshelf_worn',1.7,3.1,0,h=2.0);put('anthurium_botany_01',3.0,3.0,0,h=1.0);put('fancy_picture_frame_01',.6,3.37,0,1.5,h=.7);put('fancy_picture_frame_01',2.85,3.37,0,1.7,h=.6);bulb(.5,2.9,1.6,30);light(1.7,1.7,3.35,45,.5);box(.6,2.8,1.0,2.6,0,.015,tmat('dirty_carpet',1.2,(.5,.55,.7)),0)
def bedroom(R):
    shell(tmat('wood_floor',2),mat((.55,.6,.68)));put('vintage_day_bed',1.6,2.75,0,h=1.1);put('throw_pillows_01',1.5,2.75,0,.5,h=.35);put('ClassicNightstand_01',2.95,2.95,0,h=.65);put('desk_lamp_arm_01',2.95,2.95,.4,.65,h=.6);bulb(2.8,2.75,1.2,28);put('painted_wooden_cabinet',.4,1.6,H,h=1.7);put('fancy_picture_frame_01',1.6,3.37,0,1.7,h=.7);light(1.7,1.7,3.35,40,.5);box(.9,2.6,1.0,2.2,0,.015,tmat('dirty_carpet',1.2,(.8,.75,.65)),0)
def kitchen(R):
    shell(tmat('floor_tiles_06',1.6),mat((.78,.75,.62)));w=mat((.74,.76,.72),.4);c=mat((.12,.11,.1),.25)
    for x in(.1,.7,2.0,2.65):
        box(x,x+.58,2.8,3.38,.1,.86,w);box(x+.03,x+.55,2.785,2.8,.14,.82,w);box(x+.2,x+.38,2.765,2.78,.74,.755,mat((.6,.6,.6),.2,1));box(x,x+.58,3.05,3.38,1.55,2.3,w);box(x+.03,x+.55,3.035,3.05,1.59,2.26,w)
    box(.1,1.28,2.76,3.38,.86,.9,c);box(2.0,3.23,2.76,3.38,.86,.9,c);put('electric_stove',1.65,3.05,0,h=.92);box(.1,3.3,3.37,3.385,.9,1.55,tmat('floor_tiles_08',.8),0);put('dining_table',1.7,1.5,0,h=.75,);[put('dining_chair_02',1.7+a*.75,1.5,-a*H,h=.9) for a in(-1,1)];put('ceramic_vase_02',1.7,1.5,0,.75,h=.22);put('ceramic_vase_01',.5,3.1,0,.9,h=.25);bulb(1.7,1.5,2.5,85)
def officeA(R):
    shell(tmat('dirty_carpet',1.5,(.45,.5,.6)),mat((.78,.79,.8)),skirt=None);panels((.9,.96,1),70);
    for x in(.9,2.5): put('metal_office_desk',x,2.2,math.pi,h=.76);put('classic_laptop',x,2.15,.2,.76,h=.26);put('modern_arm_chair_01',x,2.85,0,h=.95)
    put('steel_frame_shelves_02',.4,3.1,0,h=2.1);put('drawer_cabinet',1.7,3.1,0,h=.9);put('potted_plant_02',3.05,3.0,0,h=1.1);[box(.95+k*.5,1.33+k*.5,3.37,3.385,1.6,2.15,mat(q,.6),0) for k,q in enumerate([(.2,.35,.5),(.8,.78,.7),(.6,.25,.15)])]
def officeB(R):
    shell(tmat('marble_01',2),tmat('marble_01',2.6,(.9,.85,.76)),skirt=None);panels((1,.93,.82),80);w=tmat('wood_floor',1.6,(.7,.55,.42));box(.7,2.7,2.5,3.0,0,1.1,w);box(.62,2.78,2.42,3.06,1.1,1.16,mat((.1,.1,.1),.15));box(.4,3.0,3.33,3.38,0,2.6,w);put('classic_laptop',1.4,2.75,math.pi,1.16,h=.26);put('sofa_02',.75,1.25,H,h=.72);put('modern_coffee_table_01',1.75,1.25,H,h=.38);put('potted_plant_04',3.0,2.1,0,h=1.5);put('anthurium_botany_01',.35,2.3,0,h=1.1);[bulb(x,3.05,2.3,10) for x in(.9,1.7,2.5)]
RO=[clothing,cafe,grocery,antique,barber,books,livingA,livingB,bedroom,kitchen,officeA,officeB]
for k in WANT:
    reset();RO[k](random.Random(40+k));light(S/2,-.6,2.2,22,3,(.85,.93,1));sc.collection.objects[-1].rotation_euler=(H*.9,0,0)
    sc.render.filepath=f'{OUT}/room_{k}.png';bpy.ops.render.render(write_still=True);print('ROOM',k,flush=True)
