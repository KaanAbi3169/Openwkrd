# Models the 3D windows and shop fronts of the city and bakes their ambient occlusion with Cycles. usage: python -I tools/windows.blend.py out.json
# Units metres inside one facade cell (x right, y up, z out of the wall); exported x,y are cell relative (0..1), z stays in metres.
# parts: 0 wall 1 glass 2 painted frame 3 stone trim 4 dark metal 5 shutter/door paint 6 light sheet metal 7 raw wood
import bpy,sys,json,math
V=[];F=[];P=[]
def poly(pts,part):
    i=len(V);V.extend(pts);F.append(tuple(range(i,i+len(pts))));P.append(part)
def box(x0,x1,y0,y1,z0,z1,part,back=False,ch=0):
    if ch>0: # chamfered front edges
        c=min(ch,(x1-x0)/3,(y1-y0)/3,z1-z0);a=[(x0,y0,z1-c),(x1,y0,z1-c),(x1,y1,z1-c),(x0,y1,z1-c)];b=[(x0+c,y0+c,z1),(x1-c,y0+c,z1),(x1-c,y1-c,z1),(x0+c,y1-c,z1)]
        poly(b,part)
        for k in range(4): poly([a[k],a[(k+1)%4],b[(k+1)%4],b[k]],part)
        z1-=c
    else: poly([(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],part)
    poly([(x1,y0,z1),(x1,y0,z0),(x1,y1,z0),(x1,y1,z1)],part);poly([(x0,y0,z0),(x0,y0,z1),(x0,y1,z1),(x0,y1,z0)],part)
    poly([(x0,y1,z1),(x1,y1,z1),(x1,y1,z0),(x0,y1,z0)],part);poly([(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1)],part)
    if back: poly([(x1,y0,z0),(x0,y0,z0),(x0,y1,z0),(x1,y1,z0)],part)
def rod(x0,y0,x1,y1,z,r,part,n=6):
    vert=abs(x1-x0)<abs(y1-y0)
    for k in range(n):
        a=2*math.pi*k/n;b=2*math.pi*(k+1)/n
        if vert: poly([(x0+r*math.cos(a),y0,z-r*math.sin(a)),(x0+r*math.cos(b),y0,z-r*math.sin(b)),(x0+r*math.cos(b),y1,z-r*math.sin(b)),(x0+r*math.cos(a),y1,z-r*math.sin(a))][::-1],part)
        else: poly([(x0,y0+r*math.cos(a),z+r*math.sin(a)),(x0,y0+r*math.cos(b),z+r*math.sin(b)),(x1,y0+r*math.cos(b),z+r*math.sin(b)),(x1,y0+r*math.cos(a),z+r*math.sin(a))][::-1],part)
def reveal(x0,x1,y0,y1,d,part=0,sill=3):
    poly([(x0,y0,0),(x0,y0,-d),(x0,y1,-d),(x0,y1,0)],part);poly([(x1,y0,-d),(x1,y0,0),(x1,y1,0),(x1,y1,-d)],part)
    poly([(x0,y1,-d),(x1,y1,-d),(x1,y1,0),(x0,y1,0)],part);poly([(x0,y0,0),(x1,y0,0),(x1,y0,-d),(x0,y0,-d)],sill)
def glass(x0,x1,y0,y1,z): poly([(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)],1)
def frame(x0,x1,y0,y1,z0,z1,w,part,ch=.008,bot=None):
    b=w if bot is None else bot
    box(x0,x0+w,y0,y1,z0,z1,part,ch=ch);box(x1-w,x1,y0,y1,z0,z1,part,ch=ch);box(x0+w,x1-w,y1-w,y1,z0,z1,part,ch=ch);box(x0+w,x1-w,y0,y0+b,z0,z1,part,ch=ch)
def grid(x0,x1,y0,y1,nx,ny,z0,z1,w,part):
    for i in range(1,nx):
        c=x0+(x1-x0)*i/nx;box(c-w/2,c+w/2,y0,y1,z0,z1,part)
    for j in range(1,ny):
        c=y0+(y1-y0)*j/ny
        for i in range(nx): box(x0+(x1-x0)*i/nx+w/2,x0+(x1-x0)*(i+1)/nx-w/2,c-w/2,c+w/2,z0,z1-.002,part)
def sash(x0,x1,y0,y1,nx=1,nt=1,nb=1,d=.2,sill=True,lintel=True,arch=False):
    reveal(x0,x1,y0,y1,d+.06);frame(x0,x1,y0,y1,-d-.06,-d+.075,.055,2);a,b,c,e=x0+.055,x1-.055,y0+.055,y1-.055;m=(c+e)/2
    # upper sash in front, lower sash behind it
    frame(a,b,m-.02,e,-d-.03,-d+.03,.042,2);frame(a,b,c,m+.02,-d-.06,-d-.01,.042,2,bot=.065)
    grid(a+.042,b-.042,m+.022,e-.042,nx,nt,-d-.01,-d+.018,.02,2);grid(a+.042,b-.042,c+.065,m-.022,nx,nb,-d-.045,-d-.02,.02,2)
    glass(a,b,m,e,-d);glass(a,b,c,m,-d-.035)
    if sill: box(x0-.09,x1+.09,y0-.11,y0,-.02,.085,3,ch=.015)
    if lintel: box(x0-.13,x1+.13,y1,y1+.2,-.02,.045,3,ch=.012);box(x0-.17,x1+.17,y1+.2,y1+.27,-.02,.1,3,ch=.02)
def shutters(x0,x1,y0,y1):
    w=(x1-x0)*.48
    for a,b in((x0-w-.03,x0-.03),(x1+.03,x1+w+.03)):
        frame(a,b,y0,y1,.0,.045,.055,5,ch=.006);m=(y0+y1)/2;box(a+.05,b-.05,m-.03,m+.03,0,.04,5)
        n=16
        for i in range(n):
            y=y0+.055+(y1-y0-.11)*i/n;h=(y1-y0-.11)/n;poly([(a+.05,y,.036),(b-.05,y,.036),(b-.05,y+h*.95,.008),(a+.05,y+h*.95,.008)],5)
def arc(cx,cy,rx,ry,n=14): return[(cx+rx*math.cos(math.pi*(1-k/n)),cy+ry*math.sin(math.pi*(1-k/n)))for k in range(n+1)]
def archwin(x0,x1,y0,ys,y1,d,fw,nx,part=2,trim=.17,bars=False):
    # rectangle up to the springing line ys, elliptic head up to y1
    cx=(x0+x1)/2;rx=(x1-x0)/2;ry=y1-ys;o=arc(cx,ys,rx,ry);i=arc(cx,ys,rx-fw,ry-fw);t=arc(cx,ys,rx+trim,ry+trim)
    poly([(x0,y0,0),(x0,y0,-d-.05),(x0,ys,-d-.05),(x0,ys,0)],0);poly([(x1,y0,-d-.05),(x1,y0,0),(x1,ys,0),(x1,ys,-d-.05)],0);poly([(x0,y0,0),(x1,y0,0),(x1,y0,-d-.05),(x0,y0,-d-.05)],3)
    for k in range(len(o)-1):
        a,b=o[k],o[k+1];poly([(a[0],a[1],0),(a[0],a[1],-d-.05),(b[0],b[1],-d-.05),(b[0],b[1],0)],0)
        c,e=i[k],i[k+1];poly([(c[0],c[1],-d+.05),(e[0],e[1],-d+.05),(b[0],b[1],-d+.05),(a[0],a[1],-d+.05)],part);poly([(c[0],c[1],-d),(e[0],e[1],-d),(e[0],e[1],-d+.05),(c[0],c[1],-d+.05)],part)
        f,g=t[k],t[k+1];z=.07;poly([(a[0],a[1],z),(b[0],b[1],z),(g[0],g[1],z),(f[0],f[1],z)],3);poly([(f[0],f[1],z),(g[0],g[1],z),(g[0],g[1],0),(f[0],f[1],0)],3);poly([(a[0],a[1],0),(b[0],b[1],0),(b[0],b[1],z),(a[0],a[1],z)],3)
        poly([(c[0],ys,-d),(e[0],ys,-d),(e[0],e[1],-d),(c[0],c[1],-d)],1)
    box(x0-trim,x0,y0,ys,-.01,.07,3,ch=.01);box(x1,x1+trim,y0,ys,-.01,.07,3,ch=.01);box(cx-.1,cx+.1,y1-.05,y1+trim+.09,0,.13,3,ch=.02);box(x0-trim-.05,x1+trim+.05,y0-.12,y0,-.02,.12,3,ch=.02)
    box(x0,x0+fw,y0,ys,-d-.05,-d+.05,part);box(x1-fw,x1,y0,ys,-d-.05,-d+.05,part);box(x0+fw,x1-fw,y0,y0+fw,-d-.05,-d+.05,part);box(x0+fw,x1-fw,ys-.03,ys+.03,-d-.03,-d+.04,part)
    glass(x0+fw,x1-fw,y0+fw,ys,-d)
    for k in range(1,nx):
        c=x0+(x1-x0)*k/nx;u=(c-cx)/rx;box(c-.018,c+.018,y0+fw,ys+ry*math.sqrt(max(0,1-u*u))-fw*.5,-d-.01,-d+.028,part)
    m=(y0+ys)/2
    if not bars: box(x0+fw,x1-fw,m-.018,m+.018,-d-.01,-d+.026,part)
    if bars:
        n=8
        for k in range(1,n):
            c=x0+(x1-x0)*k/n;u=(c-cx)/rx;rod(c,y0,c,ys+ry*math.sqrt(1-u*u)-.01,-.07,.013,4)
        for y in(y0+(ys-y0)*.33,y0+(ys-y0)*.7): rod(x0,y,x1,y,-.07,.014,4)
def tall(): sash(.86,1.94,.5,2.6,2,1,1)
def slum(): sash(.78,2.02,.62,2.62,1,1,1,lintel=False);box(.7,2.1,2.62,2.82,-.02,.03,3,ch=.01)
def ac():
    sash(.8,2.0,1.18,2.66,1,1,1,lintel=False);box(.72,2.08,2.66,2.84,-.02,.03,3,ch=.01)
    x0,x1,y0,y1=1.1,1.7,1.235,1.62;box(x0,x1,y0,y1,-.2,.3,6,ch=.012);n=9
    for i in range(n):
        y=y0+.05+(y1-y0-.1)*i/n;h=(y1-y0-.1)/n;poly([(x0+.04,y,.318),(x1-.04,y,.318),(x1-.04,y+h*.8,.302),(x0+.04,y+h*.8,.302)],4)
    box(.856,x0,y0,y1,-.2,-.17,2);box(x1,1.944,y0,y1,-.2,-.17,2);box(x0+.05,x0+.08,1.0,y0,-.0,.03,4);box(x1-.08,x1-.05,1.0,y0,-.0,.03,4)
    for x in(x0+.065,x1-.065): poly([(x,1.0,.0),(x,y0,.28),(x,y0,.24),(x,1.03,0)],4);poly([(x,1.03,0),(x,y0,.24),(x,y0,.28),(x,1.0,.0)],4)
def board():
    reveal(.78,2.02,.62,2.62,.22);frame(.78,2.02,.62,2.62,-.22,-.12,.06,2);glass(.84,1.96,.68,2.56,-.18);box(.7,2.1,.52,.62,-.02,.07,3,ch=.01)
    for y,t in((.8,.03),(1.12,-.05),(1.5,.06),(1.86,-.03),(2.25,.05)):
        a,b=.66,2.14;h=.19;z=.045;q=[(a,y-t),(b,y+t),(b,y+t+h),(a,y-t+h)];poly([(x,yy,z) for x,yy in q],7)
        for k in range(4):
            u,v=q[k],q[(k+1)%4];poly([(u[0],u[1],.0),(v[0],v[1],.0),(v[0],v[1],z),(u[0],u[1],z)],7)
def low():
    sash(.74,2.1,1.24,2.56,1,1,1);
    for k in range(9): x=.8+k*(1.24/8);rod(x,1.2,x,2.6,.05,.011,4)
    for y in(1.42,2.38): rod(.72,y,2.12,y,.05,.012,4)
def shut(): sash(.98,1.82,.56,2.6,2,2,2,lintel=False);box(.92,1.88,2.6,2.74,-.02,.06,3,ch=.015);shutters(.98,1.82,.56,2.6)
def arch(): archwin(.92,1.88,.52,2.12,2.6,.18,.05,2)
def arcade(): archwin(.36,3.04,.32,2.0,3.1,.3,.09,3,part=5,trim=.2)
def house(): sash(.86,1.94,.86,2.42,2,2,2,lintel=False);frame(.78,2.02,.78,2.52,0,.035,.08,2);shutters(.8,2.0,.8,2.5)
def attic(): sash(.84,1.96,.52,2.42,2,1,1)
def gridw():
    x0,x1,y0,y1=.42,2.78,.5,2.84;reveal(x0,x1,y0,y1,.24);frame(x0,x1,y0,y1,-.24,-.13,.05,4);grid(x0+.05,x1-.05,y0+.05,y1-.05,4,4,-.2,-.155,.028,4);glass(x0+.05,x1-.05,y0+.05,y1-.05,-.18);box(x0-.08,x1+.08,y0-.12,y0,-.02,.09,3,ch=.015);box(x0-.1,x1+.1,y1,y1+.22,-.02,.03,3,ch=.01)
def deco():
    x0,x1,y0,y1=.6,2.2,.74,2.4;reveal(x0,x1,y0,y1,.18);frame(x0,x1,y0,y1,-.18,-.08,.05,2);grid(x0+.05,x1-.05,y0+.05,y1-.05,3,2,-.15,-.1,.025,2);glass(x0+.05,x1-.05,y0+.05,y1-.05,-.13);box(x0-.25,x1+.25,y1+.1,y1+.2,-.02,.42,3,ch=.02);box(x0-.1,x1+.1,y0-.1,y0,-.02,.08,3,ch=.015)
def front(rise,trans,nx,part,pl=5,mid=None,z=-.28):
    x0,x1,y0,y1=.0,3.4,.02,3.34;p=.13
    poly([(x0,0,0),(x1,0,0),(x1,0,z-.05),(x0,0,z-.05)],3)
    poly([(x0+p,y0,0),(x0+p,y0,z-.05),(x0+p,y1,z-.05),(x0+p,y1,0)],pl);poly([(x1-p,y0,z-.05),(x1-p,y0,0),(x1-p,y1,0),(x1-p,y1,z-.05)],pl);poly([(x0+p,y1,z-.05),(x1-p,y1,z-.05),(x1-p,y1,0),(x0+p,y1,0)],part)
    for a,b in((x0,x0+p),(x1-p,x1)):
        box(a,b,.28,3.1,-.02,.05,pl,ch=.012);box(a-.0,b+.0,0,.28,-.02,.075,pl,ch=.012);box(a,b,3.1,3.36,-.02,.09,pl,ch=.015)
    a,b=x0+p,x1-p
    if rise>0:
        box(a,b,0,rise,z-.05,z+.12,part,ch=.012);n=nx if nx>1 else 2;w=(b-a)/n
        for i in range(n): frame(a+w*i+.07,a+w*(i+1)-.07,.1,rise-.08,z+.12,z+.15,.035,part,ch=.01)
        box(a,b,rise,rise+.05,z-.05,z+.17,part,ch=.012)
    b0=rise+.05 if rise>0 else .06;frame(a,b,b0,y1-.02,z-.05,z+.045,.05,part)
    if trans: box(a+.05,b-.05,trans-.03,trans+.03,z-.05,z+.05,part,ch=.008)
    for i in range(1,nx): c=a+(b-a)*i/nx;box(c-.028,c+.028,b0,y1-.04,z-.05,z+.055,part,ch=.008)
    if trans:
        for i in range(1,nx*2,2): c=a+(b-a)*i/(nx*2);box(c-.015,c+.015,trans,y1-.04,z-.03,z+.02,part)
    glass(a+.03,b-.03,b0+.03,y1-.04,z)
def shop(): front(.5,2.62,2,5)
def shop2(): front(.0,None,2,4)
def lobby(): front(.0,2.7,3,4,pl=3,z=-.22)
def kiosk(): front(.62,2.5,3,5);[rod(.26+k*.24,.66,.26+k*.24,2.5,-.1,.011,4) for k in range(13)];[rod(.14,y,3.26,y,-.1,.013,4) for y in(1.0,2.1)]
def roll():
    x0,x1=.16,3.24;box(0,x0,0,3.34,-.02,.05,4,ch=.01);box(x1,3.4,0,3.34,-.02,.05,4,ch=.01);box(x0,x1,2.86,3.34,-.02,.24,6,ch=.03);n=34;h=2.86/n
    poly([(x0,0,0),(x1,0,0),(x1,0,-.12),(x0,0,-.12)],3)
    x0,x1=.034,3.366   # the slats run on behind the guide rails
    for i in range(n): y=i*h;poly([(x0,y,-.1),(x1,y,-.1),(x1,y+h*.5,-.065),(x0,y+h*.5,-.065)],6);poly([(x0,y+h*.5,-.065),(x1,y+h*.5,-.065),(x1,y+h,-.1),(x0,y+h,-.1)],6)
    box(x0,x1,.0,.07,-.12,-.04,4)
def bars(): archwin(.98,2.42,.6,2.3,3.02,.3,.06,2,part=4,trim=.16,bars=True)
# layer: (builder, cell w, cell h, opening x0,x1,y0,y1, spring line or 0, plain front: whole cell)
T={24:(slum,2.8,3.3,.78,2.02,.62,2.62,0),25:(board,2.8,3.3,.78,2.02,.62,2.62,0),26:(ac,2.8,3.3,.8,2.0,1.18,2.66,0),27:(low,2.8,3.3,.74,2.1,1.24,2.56,0),28:(tall,2.8,3.3,.86,1.94,.5,2.6,0),29:(shut,2.8,3.3,.98,1.82,.56,2.6,0),30:(arch,2.8,3.3,.92,1.88,.52,2.6,2.12),31:(arcade,3.4,3.4,.36,3.04,.32,3.1,2.0),
 34:(gridw,3.2,3.3,.42,2.78,.5,2.84,0),39:(shut,2.8,3.3,.98,1.82,.56,2.6,0),40:(house,2.8,3.3,.86,1.94,.86,2.42,0),45:(deco,2.8,3.3,.6,2.2,.74,2.4,0),63:(attic,2.8,3.3,.84,1.96,.52,2.42,0),
 48:(shop,3.4,3.4,0,3.4,0,3.4,0),49:(shop2,3.4,3.4,0,3.4,0,3.4,0),37:(lobby,3.4,3.4,0,3.4,0,3.4,0),62:(kiosk,3.4,3.4,0,3.4,0,3.4,0),50:(roll,3.4,3.4,0,3.4,0,3.4,0),53:(bars,3.4,3.6,.98,2.42,.6,3.02,2.3)}
sc=bpy.context.scene;bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=48;sc.cycles.device='CPU'
w=bpy.data.worlds.new('w');sc.world=w;w.light_settings.distance=1.6
def mesh(name,v,f):
    m=bpy.data.meshes.new(name);m.from_pydata([(x,-z,y) for x,y,z in v],[],f);m.update();o=bpy.data.objects.new(name,m);sc.collection.objects.link(o);return o
out={}
for lay,(fn,cw,ch,ox0,ox1,oy0,oy1,sp) in T.items():
    V.clear();F.clear();P.clear();fn();o=mesh('w%d'%lay,V,F)
    # occluders: the wall around the opening and a floor
    B=4;wv=[];wf=[]
    def q(*p): i=len(wv);wv.extend(p);wf.append((i,i+1,i+2,i+3))
    X0,X1,Y0,Y1=ox0,ox1,oy0,oy1
    q((-B,-1,0),(X0,-1,0),(X0,8,0),(-B,8,0));q((X1,-1,0),(cw+B,-1,0),(cw+B,8,0),(X1,8,0));q((X0,Y1,0),(X1,Y1,0),(X1,8,0),(X0,8,0));q((X0,-1,0),(X1,-1,0),(X1,Y0,0),(X0,Y0,0));q((-B,-.01,2),(cw+B,-.01,2),(cw+B,-.01,-1),(-B,-.01,-1)) if cw>3.3 else None
    oc=mesh('occ',wv,wf);mt=bpy.data.materials.new('m');o.data.materials.append(mt)
    ca=o.data.color_attributes.new('ao','FLOAT_COLOR','CORNER');o.data.color_attributes.active_color=ca
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
    sc.render.bake.target='VERTEX_COLORS';bpy.ops.object.bake(type='AO')
    pos=[];nor=[];pt=[];idx=[]
    for p,part in zip(o.data.polygons,P):
        b=len(pos)//3;n=p.normal
        for li in p.loop_indices:
            c=o.data.vertices[o.data.loops[li].vertex_index].co;a=o.data.color_attributes['ao'].data[li].color[0]
            pos+= [round(c.x/cw*4000),round(c.z/ch*4000),round(-c.y*4000)];nor+=[round(n.x*127),round(n.z*127),round(-n.y*127)];pt+=[part,max(0,min(255,round(a*255)))]
        for k in range(1,len(p.vertices)-1): idx+=[b,b+k,b+k+1]
    out[lay]={'p':pos,'n':nor,'a':pt,'i':idx,'o':[ox0/cw,oy0/ch,ox1/cw,oy1/ch,sp/ch]};print(lay,fn.__name__,'tris',len(idx)//3)
    bpy.data.objects.remove(o);bpy.data.objects.remove(oc)
json.dump(out,open(sys.argv[-1],'w'),separators=(',',':'))
