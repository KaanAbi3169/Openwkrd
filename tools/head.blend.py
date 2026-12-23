# A person's own head, sculpted from the MakeHuman base mesh (CC0) with MPFB targets; who looks how: tools/heads.py
# usage: BLENDER_USER_RESOURCES=<dir with mpfb> python -I tools/head.blend.py <asset dir> <out dir>/<id> [export | front,q,side]
import bpy,sys,os,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import heads
A,OUT=sys.argv[1],sys.argv[2];ID=os.path.basename(OUT);SP=heads.PEOPLE[ID];SKIN=SP['skin'];HAIR='none';VIEWS=(sys.argv[3] if len(sys.argv)>3 else 'export').split(',')
bpy.ops.wm.read_factory_settings(use_empty=True)
import addon_utils;M='bl_ext.user_default.mpfb';addon_utils.enable(M,default_set=True)
from importlib import import_module as im
HS=im(M+'.services.humanservice').HumanService;TS=im(M+'.services.targetservice').TargetService
info=TS.get_default_macro_info_dict();info.update(SP['info']);info['race']=dict(asian=.04,caucasian=.92,african=.04)
b=HS.create_human(macro_detail_dict=info,scale=.1);b.name=ID
T=os.path.join(os.path.dirname(im(M).__file__),'data','targets')
LOOK={}
for k,v in SP['look'].items():
    d,n=k.split('/')
    if d in('eyes','cheek','ears') and n[:2] not in('l-','r-'):LOOK[f'{d}/l-{n}']=v;LOOK[f'{d}/r-{n}']=v*(1.12 if len(n)%2 else .9)
    else:LOOK[k]=v
for k,v in LOOK.items():
    if not v:continue
    f=os.path.join(T,k+'.target.gz')
    if not os.path.exists(f):print('missing',k);continue
    TS.load_target(b,f,weight=v)
ENV=bpy.context.scene
def img(p,data=False):
    i=bpy.data.images.load(os.path.abspath(p));
    if data:i.colorspace_settings.name='Non-Color'
    return i
def mat(n,p,alpha=False,rough=.5,nrm=None,sss=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;N=m.node_tree;B=N.nodes['Principled BSDF'];t=N.nodes.new('ShaderNodeTexImage');t.image=img(p);N.links.new(t.outputs[0],B.inputs['Base Color'])
    if alpha:N.links.new(t.outputs[1],B.inputs['Alpha'])
    B.inputs['Roughness'].default_value=rough;B.inputs['Subsurface Weight'].default_value=sss;B.inputs['Subsurface Scale'].default_value=.01
    if nrm:
        q=N.nodes.new('ShaderNodeTexImage');q.image=img(nrm,True);k=N.nodes.new('ShaderNodeNormalMap');N.links.new(q.outputs[0],k.inputs['Color']);N.links.new(k.outputs[0],B.inputs['Normal'])
    return m
def find(d,e):return next(os.path.join(d,f) for f in sorted(os.listdir(d)) if f.endswith(e))
def add(kind,n,typ):
    o=HS.add_mhclo_asset(find(f'{A}/{kind}/{n}','.mhclo'),b,asset_type=typ,subdiv_levels=0,material_type='NONE',set_up_rigging=False,interpolate_weights=False,import_subrig=False,import_weights=False);o.data.materials.clear();return o
S=f'{A}/skins/{SKIN}';dif=next(f for f in sorted(os.listdir(S)) if 'diffuse' in f.lower());nr=[f for f in os.listdir(S) if 'NRM' in f]
b.data.materials.clear();b.data.materials.append(mat('skin',f'{S}/{dif}',rough=.46,nrm=nr and f'{S}/{nr[0]}',sss=.12))
eyes=add('eyes','high-poly','Eyes');eyes.data.materials.append(mat('eye',f'{A}/eyes/materials/brown_eye.png',alpha=True,rough=.08))
parts={'eyes':eyes}
for kind,n in (('hair',HAIR),('eyebrows',SP['brow']),('eyelashes','eyelashes01')):
    if n=='none':continue
    o=add(kind,n,kind.capitalize());d=f'{A}/{kind}/{n}';p=[f for f in os.listdir(d) if f.endswith('.png') and not any(x in f.lower() for x in('norm','spec','bump','thumb'))][0];o.data.materials.append(mat(kind,f'{d}/{p}',alpha=True,rough=.55));parts[kind]=o
def render():
    import mathutils
    bpy.ops.object.select_all(action='DESELECT');dg=bpy.context.evaluated_depsgraph_get();e=eyes.evaluated_get(dg);c=sum((e.matrix_world@v.co for v in e.data.vertices),mathutils.Vector())/len(e.data.vertices);print('eye centre',tuple(c))
    w=bpy.data.worlds.new('w');ENV.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.65,.8,1);w.node_tree.nodes['Background'].inputs[1].default_value=.55
    for p,e2,s in (((1.6,-2.2,1.5),130,1.),((-2.4,-.6,.6),45,1.2)):
        l=bpy.data.lights.new('l','AREA');l.energy=e2;l.size=s;o=bpy.data.objects.new('l',l);ENV.collection.objects.link(o);o.location=c+mathutils.Vector(p);o.rotation_euler=(c-o.location).to_track_quat('-Z','Y').to_euler()
    cam=bpy.data.cameras.new('c');cam.lens=150;co=bpy.data.objects.new('c',cam);ENV.collection.objects.link(co);ENV.camera=co
    ENV.render.engine='CYCLES';ENV.cycles.samples=16;ENV.cycles.use_denoising=False;ENV.cycles.transparent_max_bounces=24;ENV.render.resolution_x=440;ENV.render.resolution_y=540;ENV.view_settings.view_transform='AgX'
    P={'front':(0,-1.35,.0),'q':(.85,-1.05,.06),'side':(1.35,0,0)}
    for v in VIEWS:
        a=c+mathutils.Vector((0,0,.0));co.location=a+mathutils.Vector(P[v]);co.rotation_euler=(a-co.location).to_track_quat('-Z','Y').to_euler();ENV.render.filepath=f'{OUT}-{v}.png';bpy.ops.render.render(write_still=True)
if VIEWS[0] in('front','q','side'):render()
if VIEWS[0]=='export':
    import head_export;head_export.run(b,parts,A,S,dif,OUT,bpy,TS,im(M+'.entities.clothes.mhclo').Mhclo,find,SP)
