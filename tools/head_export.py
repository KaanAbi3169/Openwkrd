# One head for the game: geometry, own 1024 texture atlas, generated hair cards and face morphs. Called by tools/mika.blend.py ("export").
# Writes <out>.json + .bin: positions in metres, y up, face towards +z.  tools/build-people.mjs turns it into assets/people.glb.
import numpy as np,json,os
N=1024;rng=np.random.default_rng(11)
MOUTH=[493,495]   # base mesh: upper and lower lip in the middle
MORPHS={'blink':{'eyeBlinkLeft':1,'eyeBlinkRight':1},'jaw':{'jawOpen':1},'smile':{'mouthSmileLeft':.8,'mouthSmileRight':1,'cheekSquintLeft':.45,'cheekSquintRight':.5},'frown':{'mouthFrownLeft':1,'mouthFrownRight':1,'mouthShrugLower':.3},
 'browUp':{'browInnerUp':.8,'browOuterUpLeft':.9,'browOuterUpRight':.8},'browDown':{'browDownLeft':1,'browDownRight':1,'noseSneerLeft':.25,'noseSneerRight':.3},'wide':{'eyeWideLeft':1,'eyeWideRight':1},'squint':{'eyeSquintLeft':1,'eyeSquintRight':1},
 'funnel':{'mouthFunnel':1},'pucker':{'mouthPucker':1},'press':{'mouthPressLeft':.8,'mouthPressRight':.8,'mouthRollLower':.4,'mouthRollUpper':.4},'stretch':{'mouthStretchLeft':1,'mouthStretchRight':1,'mouthLowerDownLeft':.6,'mouthLowerDownRight':.6},
 'lookX':{'eyeLookOutLeft':1,'eyeLookInRight':1},'lookY':{'eyeLookUpLeft':1,'eyeLookUpRight':1}}
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
GS=1.
def g(p):p=np.asarray(p);return np.stack([p[...,0],p[...,2],-p[...,1]],-1)*GS   # blender -> game axes, head size
def pix(bpy,p,data=False):
    i=bpy.data.images.load(os.path.abspath(p));i.colorspace_settings.name='Non-Color';w,h=i.size;a=np.empty(w*h*4,np.float32);i.pixels.foreach_get(a);bpy.data.images.remove(i);return a.reshape(h,w,4)[::-1]   # row 0 = top
def sample(T,u,v):   # v from the top, bilinear
    h,w=T.shape[:2];x=np.clip(u*w-.5,0,w-1.001);y=np.clip(v*h-.5,0,h-1.001);x0=x.astype(int);y0=y.astype(int);fx=(x-x0)[...,None];fy=(y-y0)[...,None];return(T[y0,x0]*(1-fx)+T[y0,x0+1]*fx)*(1-fy)+(T[y0+1,x0]*(1-fx)+T[y0+1,x0+1]*fx)*fy
def noise(h,w,c):
    a=rng.random((h//c+3,w//c+3));y,x=np.mgrid[0:h,0:w]/c;i=y.astype(int);j=x.astype(int);f=lambda t:t*t*(3-2*t);fy=f(y-i);fx=f(x-j);return(a[i,j]*(1-fx)+a[i,j+1]*fx)*(1-fy)+(a[i+1,j]*(1-fx)+a[i+1,j+1]*fx)*fy
class Axis:   # magnifies the middle of an axis: the face gets more texels than the back of the head
    def __init__(s,a,b,c,w,k):
        x=np.linspace(a,b,2001);d=1+k*np.exp(-((x-c)/w)**2);F=np.concatenate([[0],np.cumsum((d[1:]+d[:-1])/2)]);s.x=x;s.F=F/F[-1]
    def to(s,x):return np.interp(x,s.x,s.F)
    def back(s,t):return np.interp(t,s.F,s.x)
def run(b,parts,A,S,dif,OUT,bpy,TS,Mhclo,find,SP):
    global GS;GS=SP['size'];style=SP['hair'];BROW=SP['brow']
    b.modifiers.clear();base=np.array([k.co[:] for k in b.data.shape_keys.key_blocks[0].data]);co=base.copy()
    for k in b.data.shape_keys.key_blocks[1:]:
        if k.value:co+=k.value*(np.array([q.co[:] for q in k.data])-base)
    D={}
    for m,src in MORPHS.items():
        d=np.zeros_like(co)
        for n,w in src.items():
            k=TS.load_target(b,f'{A}/targets/faceunits/{n}.target',weight=0.,name='fu_'+n) if ('fu_'+n) not in b.data.shape_keys.key_blocks else b.data.shape_keys.key_blocks['fu_'+n];d+=w*(np.array([q.co[:] for q in k.data])-base)
        D[m]=d
    print('morph reach mm',{k:round(float(np.abs(d[:13380]).max()*1000),1) for k,d in D.items()})
    V=[];NR=[];UV=[];SL=[];AL=[];MK=[];DL={m:[] for m in D};IX=[];tex=np.zeros((N,N,4),np.float32);tex[...,3]=1;n0=0
    def push(p,n,uv,slot,alpha,mask,deltas,tri):
        nonlocal n0;k=len(p);V.append(p);NR.append(n);UV.append(uv);SL.append(np.full(k,slot));AL.append(np.full(k,alpha));MK.append(mask if mask is not None else np.zeros(k))
        for m in D:DL[m].append(deltas[m] if deltas else np.zeros((k,3)))
        IX.append(np.asarray(tri).reshape(-1,3)+n0);n0+=k
    def vnormals(P,F):
        n=np.zeros_like(P)
        for f in F:
            for i in range(1,len(f)-1):
                c=np.cross(P[f[i]]-P[f[0]],P[f[i+1]]-P[f[0]])
                for q in(f[0],f[i],f[i+1]):n[q]+=c
        return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    # ---- skin
    P=g(co);faces=[tuple(f.vertices) for f in b.data.polygons if max(f.vertices)<13380];nrm=vnormals(P,faces);uvl=b.data.uv_layers[0].data
    el=[v.co[:] for v in parts['eyes'].data.vertices];E=g(np.array(el));eye=E.mean(0);ey,ez=eye[1],eye[2];zc=ez-.09;print('eye',eye)
    AX,AY=Axis(.632,1.,.87,.075,1.5),Axis(.165,.862,.505,.13,1.7);HF=704      # texture x = down the face, y = around the head
    def fuv(u,v):t=1-v;return AY.to(t),AX.to(u)*HF/N                            # new u, new v (from the top)
    key={};pv=[];pn=[];pu=[];src=[];tri=[]
    for f in b.data.polygons:
        q=list(f.vertices)
        if max(q)>=13380:continue
        c=P[q].mean(0);U=np.array([uvl[l].uv[:] for l in f.loop_indices]);um=U.mean(0);t=1-um[1]
        head=um[0]>.632 and .165<t<.862 and c[1]>ey-.3 and abs(c[0])<.16
        mouth=not head and t>.3 and c[1]>ey-.13 and abs(c[0])<.06 and c[2]>zc
        chest=not head and not mouth and c[1]>ey-(.232 if c[2]>zc-.01 else .165) and abs(c[0])<.075
        if not(head or mouth or chest):continue
        o=[]
        for v,uu in zip(q,U):
            if head:w=fuv(*uu);w=(min(max(w[0],.002),.998),w[1])
            elif mouth:w=((960+uu[0]*30)/N,(720+uu[1]*30)/N)
            else:w=((778+(uu[0]-.15)/.47*156)/N,(706+(1-uu[1])/.13*124)/N)
            k=(v,round(w[0]*8192),round(w[1]*8192))
            if k not in key:key[k]=len(pv);pv.append(P[v]);pn.append(nrm[v]);pu.append(w);src.append(v)
            o.append(key[k])
        for i in range(1,len(o)-1):tri+=[o[0],o[i],o[i+1]]
    pv=np.array(pv);src=np.array(src);q=np.array([779/N<=u[0]<=.92 and u[1]>.689 for u in pu]);hem=np.where(pv[:,2]>zc+.01,ey-.205,ey-.150);k=1-.34*sst(0,.045,hem-pv[:,1])*(pv[:,1]<ey-.14);pv[:,0]*=k;pv[:,2]=zc-.02+(pv[:,2]-zc+.02)*k
    ex=np.maximum(0,np.abs(pv[:,0])-.066)*sst(-(ey-.105),-(ey-.14),-pv[:,1]);pv[:,0]-=np.sign(pv[:,0])*ex*.75;pv[:,1]-=ex*1.1   # its corners sink into the collar
    # hairline: height above the eyes by direction around the head (0 = front)
    HL=np.array(SP['line'])
    phi=lambda p:np.degrees(np.arctan2(np.abs(p[:,0]),p[:,2]-zc));line=lambda p:ey+np.interp(phi(p),HL[:,0],HL[:,1])
    hair=sst(-.004,.012,pv[:,1]-line(pv));ax=np.abs(pv[:,0]);lim=ey-.056+.05*sst(.034,.07,ax);mz=ey-.073;mz=float(P[MOUTH].mean(0)[1]) if MOUTH else ey-.073;lip=np.hypot(pv[:,0]/.030,(pv[:,1]-mz)/.0125)
    beard=sst(0,.012,lim-pv[:,1])*sst(ey-.155,ey-.12,pv[:,1])*sst(zc-.014,zc+.012,pv[:,2])*sst(.85,1.3,lip)*(pn_:=1)
    mask=np.where(hair>.02,hair,-beard);inn=np.array([u[0]>.93 and u[1]>.69 for u in pu]);mask[inn]=0
    push(pv,np.array(pn),np.array(pu),0,0,mask,{m:g(D[m])[src] for m in D},tri)
    # texture of the face: photo colour + creases of a second scan + own pores
    T=pix(bpy,f'{S}/{dif}');R=pix(bpy,f'{A}/skins/mindfront_aksel_skin/Aksel_Skin_NRM.png');yy,xx=np.mgrid[0:HF,0:N];u=AX.back((yy+.5)/HF);t=AY.back((xx+.5)/N);C=sample(T,u,t)[...,:3];q=sample(R,u,t);tilt=np.hypot(q[...,0]*2-1,q[...,1]*2-1);tilt=np.minimum(tilt,tilt[:,::-1])   # wrinkles are on both sides, that scan's scars are not
    pore=noise(HF,N,3)*.55+noise(HF,N,2)*.45;blot=noise(HF,N,46)*.6+noise(HF,N,17)*.4
    C=C*(1-SP['crease']*np.clip(tilt,0,1))[...,None]*(1+.10*(pore-.5))[...,None]*(1+np.array([.05,.09,.11])*(blot-.5)[...,None]*1.2);C=C*np.array([.95,.89,.86]);C=C.mean(-1,keepdims=True)+(C-C.mean(-1,keepdims=True))*SP['sat']
    tex[:HF,:,:3]=np.clip(C,0,1);sk=np.median(C[300:420,440:580].reshape(-1,3),0)
    nk=np.median(C[596:676,470:560].reshape(-1,3),0);tex[704:832,776:936,:3]=np.clip(nk*(1+.07*(noise(128,160,3)-.5)+.06*(noise(128,160,40)-.5))[...,None],0,1);tex[704:768,944:1024,:3]=(.30,.10,.09)
    uvp=np.array(pu)[:,:]*N;tr=np.array(tri).reshape(-1,3);hs=(pv[:,1]-line(pv));cov=np.zeros((HF,N),np.float32);hit=np.zeros((HF,N),bool)
    def raster(A3,vals,fn,H,W):
        x0=int(max(0,np.floor(A3[:,0].min())));x1=int(min(W-1,np.ceil(A3[:,0].max())));y0=int(max(0,np.floor(A3[:,1].min())));y1=int(min(H-1,np.ceil(A3[:,1].max())))
        d=(A3[1,1]-A3[2,1])*(A3[0,0]-A3[2,0])+(A3[2,0]-A3[1,0])*(A3[0,1]-A3[2,1])
        if x1<x0 or y1<y0 or abs(d)<1e-9:return
        Y,X=np.mgrid[y0:y1+1,x0:x1+1];X=X+.5;Y=Y+.5;a=((A3[1,1]-A3[2,1])*(X-A3[2,0])+(A3[2,0]-A3[1,0])*(Y-A3[2,1]))/d;b_=((A3[2,1]-A3[0,1])*(X-A3[2,0])+(A3[0,0]-A3[2,0])*(Y-A3[2,1]))/d;c=1-a-b_;k=(a>-.02)&(b_>-.02)&(c>-.02)
        if k.any():fn(y0,x0,k,a[...,None]*vals[0]+b_[...,None]*vals[1]+c[...,None]*vals[2])
    ragged=(noise(HF,N,5)-.5)*.010+(noise(HF,N,2)-.5)*.010
    def fh(y0,x0,k,q):
        S_=np.s_[y0:y0+k.shape[0],x0:x0+k.shape[1]];v=sst(-.007,.010,q[...,0]+ragged[S_]);cov[S_]=np.where(k,v,cov[S_]);hit[S_]|=k
    bcov=np.zeros((HF,N),np.float32)
    def fbd(y0,x0,k,q):
        S_=np.s_[y0:y0+k.shape[0],x0:x0+k.shape[1]];v=sst(.12,.85,q[...,0]+ragged[S_]*26*(q[...,0]>.01));bcov[S_]=np.where(k,v,bcov[S_])
    for t in tr:
        if (uvp[t,1]<HF).all():raster(uvp[t],hs[t][:,None],fh,HF,N);raster(uvp[t],np.maximum(0,-mask[t])[:,None],fbd,HF,N)
    if SP['lips']:
        lc=np.array(SP['lips']);lv=1-sst(.72,1.12,np.hypot(pv[:,0]/(.027 if style!='perm' else .025),(pv[:,1]-mz)/.0105));lv*=pv[:,2]>zc+.05
        def fl_(y0,x0,k,q):
            S_=np.s_[y0:y0+k.shape[0],x0:x0+k.shape[1]];a=(np.clip(q[...,0],0,1)*k)[...,None];tex[S_][...,:3]=tex[S_][...,:3]*(1-a+a*lc)
        for t in tr:
            if lv[t].max()>.01 and (uvp[t,1]<HF).all():raster(uvp[t],lv[t][:,None],fl_,HF,N)
    for _ in range(10):                       # bleed over the seam, or mip levels draw a parting down the back
        for ax,d in((0,1),(0,-1),(1,1),(1,-1)):
            h2=np.roll(hit,d,ax);c2=np.roll(cov,d,ax);n=h2&~hit;cov[n]=c2[n];hit|=n
    tex[:HF,:,3]=1-.5*np.maximum(np.clip(cov,0,1)*(.86+.14*noise(HF,N,2)),np.clip(bcov,0,1)*(.45+.55*noise(HF,N,2)))
    from mathutils.bvhtree import BVHTree;from mathutils import Vector;from mathutils.interpolate import poly_3d_calc
    if 'eyebrows' in parts:
        o=parts['eyebrows'];d='EYEBROW';dd=[f'{A}/eyebrows/'+x for x in os.listdir(f'{A}/eyebrows') if x==BROW][0];p=[f for f in os.listdir(dd) if f.endswith('.png')][0];E_=pix(bpy,f'{dd}/{p}');bv=BVHTree.FromPolygons([Vector(q) for q in pv],[tuple(int(z) for z in t) for t in tr]);bp=g(np.array([v.co[:] for v in o.data.vertices]));bu=[]
        for q in bp:
            l,_,i,_=bv.find_nearest(Vector(q));w=poly_3d_calc([Vector(pv[z]) for z in tr[i]],l);bu.append(sum(w[z]*uvp[tr[i][z]] for z in range(3)))
        bu=np.array(bu);ul=o.data.uv_layers[0].data
        def fb(y0,x0,k,q):
            a=np.clip(sample(E_,q[...,0],1-q[...,1])[...,3]*1.15,0,1)*k*SP['browk'];S_=np.s_[y0:y0+k.shape[0],x0:x0+k.shape[1]];tex[S_][...,:3]=tex[S_][...,:3]*(1-a[...,None])+np.array(SP['browcol'])*a[...,None]
        for f in o.data.polygons:
            v=list(f.vertices);L=[ul[l].uv[:] for l in f.loop_indices]
            for i in range(1,len(v)-1):
                z=[0,i,i+1];raster(bu[[v[a] for a in z]],np.array([L[a] for a in z]),fb,HF,N)
        del parts['eyebrows']
    # ---- eyes: both use one disc
    B=pix(bpy,f'{A}/eyes/materials/bluegreen_eye.png');cs=[(.292,.71),(.707,.298)];r=.292;w=288;yy,xx=np.mgrid[0:w,0:w]/w*2-1;I=sample(B,cs[0][0]+xx*r,cs[0][1]+yy*r)[...,:3];d=np.hypot(xx,yy);iris=1-sst(.37,.40,d);I=I*(1-iris[...,None]*.0);I=np.where((d<.40)[...,None],(I.mean(-1,keepdims=True)*(1-SP['iris'][3])+I*SP['iris'][3])*np.array(SP['iris'][:3])+.006,I*np.array([.97,.93,.9]));tex[720:720+w,472:472+w,:3]=np.clip(I,0,1)
    o=parts['eyes'];m=Mhclo();m.load(find(f'{A}/eyes/high-poly','.mhclo'))
    def bind(m,n):
        r={}
        for k in D:
            d=np.zeros((n,3))
            for i in range(n):
                v=m.verts[i];d[i]=sum(w*D[k][q] for q,w in zip(v['verts'],v['weights']))
            r[k]=g(d)
        return r
    def part(o,m,cell,slot,alpha,uvf):
        me=o.data;P=g(np.array([v.co[:] for v in me.vertices]));F=[tuple(f.vertices) for f in me.polygons];n=vnormals(P,F);B=bind(m,len(P))
        if o is parts['eyes']:                                                 # the ball turns, the lids follow by their own targets
            for sd in(1,-1):
                q=np.sign(P[:,0])==sd;c=P[q].mean(0);v=P[q]-c;a=.42;B['lookX'][q]=np.stack([v[:,0]*np.cos(a)+v[:,2]*np.sin(a),v[:,1],-v[:,0]*np.sin(a)+v[:,2]*np.cos(a)],1)-v;B['lookY'][q]=np.stack([v[:,0],v[:,1]*np.cos(a)+v[:,2]*np.sin(a),-v[:,1]*np.sin(a)+v[:,2]*np.cos(a)],1)-v
                for k in B:
                    if k[:4]!='look':B[k][q]=0
        key={};pi=[];pu=[];tri=[];ul=me.uv_layers[0].data
        for f in me.polygons:
            o2=[]
            for v,l in zip(f.vertices,f.loop_indices):
                uu=uvf(ul[l].uv[0],1-ul[l].uv[1],P[v]);
                if uu is None:break
                k=(v,round(uu[0]*4096),round(uu[1]*4096))
                if k not in key:key[k]=len(pi);pi.append(v);pu.append(((cell[0]+uu[0]*cell[2])/N,(cell[1]+uu[1]*cell[3])/N))
                o2.append(key[k])
            else:
                for i in range(1,len(o2)-1):tri+=[o2[0],o2[i],o2[i+1]]
        push(P[pi],n[pi],np.array(pu),slot,alpha,None,{k:B[k][pi] for k in B},tri)
    def euv(u,v,p):
        c=cs[0] if (u-cs[0][0])**2+(v-cs[0][1])**2<(u-cs[1][0])**2+(v-cs[1][1])**2 else cs[1];a=(u-c[0])/r;b_=(v-c[1])/r
        if max(abs(a),abs(b_))>1.25:return None                                   # clear cornea shell is not needed
        return(min(max(a*.5+.5,.01),.99),min(max(b_*.5+.5,.01),.99))
    part(o,m,(472,720,w,w),5,0,euv)
    for kind,cell in(('eyebrows',(776,848,240,88)),('eyelashes',(776,944,240,72))):
        if kind not in parts:continue
        o=parts[kind];n=[d for d in os.listdir(f'{A}/{kind}') if d in o.name or d in str(o.get('MPFB_GEN_asset_source',''))]or[{'eyebrows':BROW,'eyelashes':'eyelashes01'}[kind]];d=f'{A}/{kind}/{n[0]}';m=Mhclo();m.load(find(d,'.mhclo'));p=[f for f in os.listdir(d) if f.endswith('.png')][0];T=pix(bpy,f'{d}/{p}');a=np.array([l.uv[:] for l in o.data.uv_layers[0].data]);u0,u1=a[:,0].min(),a[:,0].max();v0,v1=1-a[:,1].max(),1-a[:,1].min()
        yy,xx=np.mgrid[0:cell[3],0:cell[2]];Q=sample(T,u0+(xx+.5)/cell[2]*(u1-u0),v0+(yy+.5)/cell[3]*(v1-v0));al=np.clip(Q[...,3]*(2.1 if kind=='eyebrows' else SP['lash']),0,1);tex[cell[1]:cell[1]+cell[3],cell[0]:cell[0]+cell[2],:3]=np.array([.085,.055,.04]) if kind=='eyebrows' else np.array([.03,.022,.02]);tex[cell[1]:cell[1]+cell[3],cell[0]:cell[0]+cell[2],3]=al
        part(o,m,cell,5,1,(lambda u,v,p:((u-u0)/(u1-u0),(v-v0)/(v1-v0))) if kind=='eyebrows' else (lambda u,v,p:((u-u0)/(u1-u0),(v-v0)/(v1-v0)) if (v-v0)/(v1-v0)<.52 else None))
    # ---- teeth: two curved strips behind the lips, lower one moves with the jaw
    tw,th=128,64;yy,xx=np.mgrid[0:th,0:tw];k=(xx/tw*10)%1;to=.80-.35*np.abs(k*2-1)**7;to*=.80+.2*sst(0,.5,yy/th);tex[776:776+th,944-0:944+76,:3]=0
    cx=944;cw=76;yy,xx=np.mgrid[0:th,0:cw];k=(xx/cw*8)%1;to=(.78-.42*np.abs(k*2-1)**7)*(1-.35*(yy/th)**2);G_=np.clip(sst(.72,.8,yy/th),0,1)[...,None];tex[776:776+th,cx:cx+cw,:3]=to[...,None]*np.array([.95,.88,.76])*(1-G_)+np.array([.45,.18,.17])*G_
    jaw=g(D['jaw']);lipv=[v for v in range(13380) if abs(P[v][0])<.004 and abs(P[v][1]-(mz-.012))<.02 and P[v][2]>ez-.02];lz=max(P[v][2] for v in lipv) if lipv else ez+.02;low=min(range(13380),key=lambda v:abs(P[v][0])+abs(P[v][1]-(mz-.022))+abs(P[v][2]-lz));print('lip z',lz,'jaw drop',jaw[low])
    my=mz-.0005;cand=sorted((abs(P[v][0])+abs(P[v][1]-(ey-.073)),v,P[v].round(4).tolist()) for v in range(13380) if P[v][2]>lz-.012)[:8];print('mouth',cand)
    for up in(1,0):
        a=np.linspace(-1,1,13);pp=[];pu=[];nn=[]
        for t in a:
            x=.0245*np.sin(t*1.35)/np.sin(1.35);z=lz-.0155-.026*(1-np.cos(t*1.35))
            for h in(0,1):pp.append((x,my+(.0015+h*.0105 if up else -.0005-h*.0095),z));pu.append(((cx+2+(t*.5+.5)*(cw-4))/N,(776+3+h*(th-6))/N));nn.append((np.sin(t*1.2),0,np.cos(t*1.2)))
        tr=[]
        for i in range(12):q=i*2;tr+=[q,q+2,q+1,q+1,q+2,q+3] if up else [q,q+1,q+2,q+1,q+3,q+2]
        dl={k:np.zeros((26,3)) for k in D};
        if not up:dl['jaw']=np.tile(jaw[low]*.92,(26,1))
        push(np.array(pp),np.array(nn),np.array(pu),5,0,None,dl,tr)
    # ---- hair cards, combed over the scalp
    hx,hy,hw,hh=8,720,448,296;H=np.zeros((hh,hw,4),np.float32);var=4;vw=hw//var
    for i in range(var):
        for s in range(46):
            x0=rng.uniform(.07,.93)*vw;le=rng.uniform(.55,1.)*(1-.28*abs(x0/vw*2-1)**2);wd=rng.uniform(1.6,3.4);cv=rng.uniform(-9,9);cv2=rng.uniform(-6,6);br=rng.uniform(.55,1.25)
            for y in range(int(hh*le)):
                t=y/hh;x=x0+cv*t*t+cv2*np.sin(t*4+s);ww=wd*(1-(y/(hh*le))**3*.8);x1=int(max(1,np.floor(x-ww)));x2=int(min(vw-2,np.ceil(x+ww)))
                for c in range(x1,x2+1):
                    a=np.clip(ww-abs(c-x)+.4,0,1);
                    if a>.05:
                        q=H[y,i*vw+c];l=br*(.55+.45*min(1,t*2.2))*(1-.3*abs(c-x)/max(ww,.1));q[:3]=q[:3]*(1-a)+l*a;q[3]=max(q[3],a)
    al=H[...,3];col=np.where(al[...,None]>.02,H[...,:3],.6);tex[hy:hy+hh,hx:hx+hw,:3]=np.clip(col*np.array([.30,.215,.15]),0,1);tex[hy:hy+hh,hx:hx+hw,3]=al
    tr=np.array(tri).reshape(-1,3) if False else IX[0];hm=np.clip(mask,0,1);tt=tr[(hm[tr].min(1)>.35)];a,b_,c=pv[tt[:,0]],pv[tt[:,1]],pv[tt[:,2]];ar=np.linalg.norm(np.cross(b_-a,c-a),axis=1);cen=(a+b_+c)/3;ear=(np.abs(cen[:,0])>.066)&(cen[:,1]<ey+.012)&(np.abs(cen[:,2]-(zc-.005))<.03);ar[ear]=0;pick=rng.choice(len(tt),9000,p=ar/ar.sum());pn=np.array(pn);roots=[];top=pv[:,1].max();print('top',top-ey,'zc',zc)
    for i in pick:
        w=rng.dirichlet((1,1,1));p=w@pv[tt[i]];n=w@pn[tt[i]];n/=np.linalg.norm(n);up=sst(ey+.055,ey+.085,p[1]);gap={'crop':.0062,'mohawk':.0062,'back':.0070,'perm':.0080}.get(style,.0098)+.0012*up
        if all((p-r[0])@(p-r[0])>gap*gap for r in roots):roots.append((p,n,up))
        if len(roots)>=(760 if style in('crop','back','perm') else 330):break
    if style=='bald':roots=[]
    hv=[];hn=[];hu=[];ht=[];whorl=np.array([.012,0,zc-.052])
    SK=BVHTree.FromPolygons([Vector(q) for q in pv],[tuple(int(z) for z in t) for t in tr])
    def out(q,h):                              # keep a strand at least h above the skin
        l,m,_,_=SK.find_nearest(Vector(q));l=np.array(l);m=np.array(m);c=(q-l)@m
        return q+m*max(0,h-c),m
    if style in('bob','long'):                 # both sides of the parting are covered from the first millimetre
        for p,n,up in [r for r in roots if abs(r[0][0]-.018)<.024 and r[2]>.2]:
            for s_ in(-1,1):q,m=out(np.array([.018+s_*.0022,p[1]+.004,p[2]+rng.uniform(-.004,.004)]),0);roots.append((SK.find_nearest(Vector(q))[0]+0*Vector(q),m,up));roots[-1]=(np.array(roots[-1][0]),m,up)
    def comb(p,n,up):
        P_=[p-n*.0012];Nn=[n];side=1. if p[0]>.018 else -1.;fr=sst(zc+.02,zc+.075,p[2]);lay=.0035+.006*rng.random()+.004*up;j1=rng.normal(0,.12,3)
        if style=='back':L=.050+.030*up+rng.uniform(-.008,.01);seg=5
        elif style=='perm':L=.044*rng.uniform(.8,1.2);seg=5
        elif style=='tied':L=.40;seg=9
        else:L=.42;seg=11
        end=ey-(.118 if style=='bob' else .165)+rng.uniform(-.010,.010);K=np.array([0,ey+.022,zc-.112]);q=P_[0];sg=[side,rng.normal(0,1,3)];d=None
        for j in range(seg):
            if style=='back':m=out(q,0)[1];t=np.array([.25*side*(1-up),-.75 if q[2]<zc-.02 else -.22,-1.])+j1;t=t-m*min(0,t@m)-m*max(0,t@m)*.75
            elif style=='perm':
                if d is None:a=np.cross(n,sg[1]);a/=np.linalg.norm(a);d=n*.9+a*.6
                an=1.15*(1 if sg[1][0]>0 else -1);a=np.cross(n,np.array([.3,1,.2])+.3*sg[1]);a/=np.linalg.norm(a);t=d*np.cos(an)+np.cross(a,d)*np.sin(an)+a*(a@d)*(1-np.cos(an))
            elif style=='tied':t=K-q;t/=np.linalg.norm(t)+1e-6;t=t+np.array([0,.10*(1-j/seg),0])
            else:
                g_=1-sst(ey+.02,ey+.085,q[1]);m=out(q,0)[1] if q[1]>ey+.05 else np.array([q[0],0,q[2]-zc])/(np.hypot(q[0],q[2]-zc)+1e-6);t=np.array([side*.55*(1-g_),-1.,(-.55 if q[2]<zc+.05 else -.30)*(1-g_)])+j1*.4*(1-g_);c_=t@m;t=t-m*(c_ if c_<0 else c_*.9*(1-g_))
            t=t/np.linalg.norm(t);d=t if d is None or style=='perm' else d*.35+t*.65;d/=np.linalg.norm(d)
            if style=='tied' and np.linalg.norm(K-q)<.022:break
            if style in('bob','long') and q[1]<=end:break
            st=L/seg if style!='tied' else max(.012,np.linalg.norm(K-P_[0])/7);q=q+d*st
            if style in('bob','long'):
                q[1]=max(q[1],end-.004)
                if q[2]>zc+.045 and q[1]<ey+.052:q=q+np.array([side*max(0,.069-abs(q[0]))*sst(ey+.055,ey+.02,q[1]) if False else side*max(0,.069-abs(q[0]))*.6,0,-.006])
            if style in('bob','long') and q[1]<ey+.092:   # hangs over the ears and past the neck on a smooth oval
                s_=sst(ey+.092,ey+.022,q[1]);cz=zc-.004;tk=1-.10*sst(ey-.06,end,q[1])*(style=='bob');ax_,az_=(.0915+lay*.7)*tk,(.101+lay*.7)*tk;e_=np.hypot(q[0]/ax_,(q[2]-cz)/az_);h_=np.array([q[0]/ax_,0,(q[2]-cz)/az_]);h_/=np.linalg.norm(h_)+1e-6
                dome=np.sqrt(max(.05,1-(max(0,q[1]-ey-.012)/.112)**2))
                fl=s_*dome*(1-sst(zc+.02,zc+.065,q[2])*sst(ey+.02,ey+.06,q[1]))
                if e_<fl or e_>dome:f_=(fl if e_<fl else dome+(e_-dome)*.25)/max(e_,.05);q=np.array([q[0]*f_,q[1],cz+(q[2]-cz)*f_])
                if q[2]>zc+.05:q[0]=side*max(abs(q[0]),.071*sst(ey+.078,ey+.03,q[1]));q=out(q,lay)[0]
                m=out(q,0)[1]*(1-s_)+h_*s_;m/=np.linalg.norm(m)+1e-6
            else:q,m=out(q,lay if style!='perm' else .003)
            P_.append(q);Nn.append(m if style!='perm' else m*.6+d*.4)
        return P_,Nn
    def ribbon(P_,Nn,wd,iv,taper=.35):
        k=len(hv);S_=len(P_)-1
        if S_<1:return
        for j in range(S_+1):
            d=P_[min(j+1,S_)]-P_[max(j-1,0)];d/=np.linalg.norm(d)+1e-9;sd=np.cross(d,Nn[j]);sd/=np.linalg.norm(sd)+1e-9;ww=wd*(1-taper*j/S_)
            for e in(-1,1):hv.append(P_[j]+sd*e*ww);m_=Nn[j]+sd*e*.3+rng.normal(0,.02,3);hn.append(m_/np.linalg.norm(m_));hu.append(((hx+(iv+.04+(e*.5+.5)*.92)*vw)/N,(hy+3+j/S_*(hh-(8 if style in('back','perm','crop') else 110)))/N))
        for j in range(S_):a=k+j*2;ht.extend([a,a+1,a+2,a+1,a+3,a+2])
    if style not in('crop','mohawk','bald'):
        for p,n,up in roots:P_,Nn=comb(p,n,up);ribbon(P_,Nn,{'back':.0085,'perm':.0095,'tied':.0125,'bob':.0125,'long':.0125}[style]*rng.uniform(.85,1.2),rng.integers(var),.25)
        if style=='tied':                      # the knot: strands wound round a ball
            K=np.array([0,ey+.022,zc-.128]);
            for i in range(46):
                a=rng.normal(0,1,3);a/=np.linalg.norm(a);b_=np.cross(a,rng.normal(0,1,3));b_/=np.linalg.norm(b_);c=np.cross(a,b_);R_=.027*rng.uniform(.9,1.08);t0=rng.uniform(0,6.28);w=[b_*np.cos(t0+t*.42)+c*np.sin(t0+t*.42) for t in range(6)];ribbon([K+q*R_*np.array([1.1,1,.8]) for q in w],w,.0095,rng.integers(var),.1)
        roots_done=len(roots);roots=[]
    for p,n,up in roots:
        fr=sst(zc+.02,zc+.075,p[2]);side=np.sign(p[0])*min(1,abs(p[0])/.05);flat=p-whorl;flat[1]=0;flat/=np.linalg.norm(flat)+1e-6
        dirT=np.array([.45,0,.9])*.55+flat*.6+rng.normal(0,.24,3);dirS=np.array([0,-1,-.28])+rng.normal(0,.16,3);d=dirT*up+dirS*(1-up);d-=n*(d@n);d/=np.linalg.norm(d)
        le=(.034+.018*fr+rng.uniform(-.006,.008))*up+(1-up)*(.010+.014*sst(ey-.03,ey+.055,p[1]));lift=.55*up*(1+.6*fr)+.10;wd=(.0088*up+.0068*(1-up))*rng.uniform(.85,1.2);sd=np.cross(d,n);sd/=np.linalg.norm(sd);iv=rng.integers(var);seg=4 if up>.4 else 2;k=len(hv);q=p-n*.0012
        for j in range(seg+1):
            t=j/seg;ang=lift*(1-1.35*t);step=le/seg
            if j:q=q+(d*np.cos(ang)+n*np.sin(ang))*step;c0=np.array([0,ey+.02,zc]);v=q-c0;
            ww=wd*(1-.35*t);nn=n*.8+d*.25*t+rng.normal(0,.03,3)
            for e in(-1,1):hv.append(q+sd*e*ww);m_=nn+sd*e*.35;hn.append(m_/np.linalg.norm(m_));hu.append(((hx+(iv+.04+(e*.5+.5)*.92)*vw)/N,(hy+3+t*(hh-8))/N))
        for j in range(seg):a=k+j*2;ht+=[a,a+1,a+2,a+1,a+3,a+2]
    # ---- full beard: short tufts on the jaw, chin and upper lip; they follow the skin when the mouth moves (SP['beard'] = length in metres)
    hsrc=[-1]*len(hv)
    if SP.get('beard'):
        bm=np.clip(-mask,0,1);bt=tr[(bm[tr].min(1)>.30)];a,b_,c=pv[bt[:,0]],pv[bt[:,1]],pv[bt[:,2]];ar=np.linalg.norm(np.cross(b_-a,c-a),axis=1);R0=[];LB=SP['beard']
        for i in rng.choice(len(bt),7000,p=ar/ar.sum()):
            w=rng.dirichlet((1,1,1));p=w@pv[bt[i]];n=w@pn[bt[i]];n/=np.linalg.norm(n)
            if p[1]<ey-.118 and p[2]<zc+.045:continue      # no tufts on the throat, they would stand in the collar
            if all((p-r[0])@(p-r[0])>.0052**2 for r in R0):R0.append((p,n,int(bt[i][int(np.argmax(w))]),float(w@bm[bt[i]])))
            if len(R0)>=620:break
        for p,n,vi,bw in R0:
            low=sst(ey-.085,ey-.125,p[1]) if False else 1-sst(ey-.125,ey-.085,p[1]);lipz=np.hypot(p[0]/.034,(p[1]-(mz+.014))/.012)<1
            d=np.array([np.sign(p[0])*(.75 if lipz else .10),-1.,.25*low*(p[2]>zc+.05)])+rng.normal(0,.20,3);d-=n*(d@n);d/=np.linalg.norm(d)
            le=LB*(.42 if lipz else .45+.75*low)*(.5+.5*bw)*rng.uniform(.75,1.2);wd=.0062*rng.uniform(.8,1.2);lift=.30+.18*low;sd=np.cross(d,n);sd/=np.linalg.norm(sd);iv=rng.integers(var);k=len(hv);q=p-n*.0012;seg=2
            for j in range(seg+1):
                t=j/seg;ang=lift*(1-.9*t)
                if j:q=q+(d*np.cos(ang)+n*np.sin(ang))*le/seg
                for e in(-1,1):hv.append(q+sd*e*wd*(1-.45*t));m_=n*.8+d*.3*t+sd*e*.35+rng.normal(0,.03,3);hn.append(m_/np.linalg.norm(m_));hu.append(((hx+(iv+.04+(e*.5+.5)*.92)*vw)/N,(hy+3+t*(hh-8))/N));hsrc.append(vi)
            for j in range(seg):a=k+j*2;ht+=[a,a+1,a+2,a+1,a+3,a+2]
        print('beard cards',len(R0))
    if not hv:hv=[[0,ey,zc]]*3;hn=[[0,1,0]]*3;hu=[[0,0]]*3;ht=[0,1,2]
    hv=np.array(hv);print('cards',len(roots),'tris',len(ht)//3)
    c=hv[ht[::3]];nq=np.cross(hv[ht[1::3]]-c,hv[ht[2::3]]-c);fl=(nq*np.array(hn)[ht[::3]]).sum(1)<0;ht=np.array(ht).reshape(-1,3);ht[fl]=ht[fl][:,::-1]
    # brows/raised forehead carry the front hair a little
    hs=np.array(hsrc if len(hsrc)==len(hv) else [-1]*len(hv));SD={m:g(D[m])[src] for m in D}
    push(hv,np.array(hn),np.array(hu),1,1,None,{m:np.where(hs[:,None]>=0,SD[m][np.maximum(hs,0)],0) for m in D},ht)
    cat=lambda l:np.concatenate(l);V,NR,UV,SL,AL,MK,IX=map(cat,(V,NR,UV,SL,AL,MK,IX));names=list(D);DD=np.stack([cat(DL[m]) for m in names],1)
    meta=dict(n=len(V),tri=len(IX),tex=N,morphs=names,eye=[float(x) for x in eye],zc=float(zc),skin=[float(x) for x in sk]);json.dump(meta,open(OUT+'.json','w'))
    with open(OUT+'.bin','wb') as f:
        for a in(V,NR,UV,MK,DD):f.write(np.asarray(a,np.float32).tobytes())
        f.write(np.asarray(IX,np.uint32).tobytes());f.write(np.asarray(SL,np.uint8).tobytes());f.write(np.asarray(AL,np.uint8).tobytes());f.write(np.clip(tex*255+.5,0,255).astype(np.uint8).tobytes())
    print('exported',meta)
