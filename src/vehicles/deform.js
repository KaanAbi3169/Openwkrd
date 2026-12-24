// Deformation cage: 7 x 4 x 13 control points per vehicle, each with a displacement in metres and a scuff value.
// The vertex shader bends every part of the body with it (skin, doors, cabin, glass), so each car keeps its own shape while all share one mesh.
export const NX=7,NY=4,NZ=13,NODES=NX*NY*NZ;
/** bend(): moves a point and turns its normal by the cage of row r. Returns strain (x) and scuff (y) */
export const BEND_GLSL=/*glsl*/`
uniform highp sampler2D uDef;
vec4 dfn(int x,int y,int z,int r){return texelFetch(uDef,ivec2(x+${NX}*(y+${NY}*z),r),0);}
float fold(vec3 p){float a=abs(fract(dot(p,vec3(1.3,2.1,3.7)))-.5),b=abs(fract(dot(p,vec3(3.9,-1.7,2.3))+.3)-.5),c=abs(fract(dot(p,vec3(-5.3,4.1,6.1))+.6)-.5);return (a+b)*1.3+c*.7-.8;}
vec2 bend(inout vec3 p,inout vec3 n,int r,vec3 lo,vec3 inv){
 vec3 m=vec3(${NX-1}.,${NY-1}.,${NZ-1}.),q=clamp((p-lo)*inv,0.,1.)*m,b=min(floor(q),m-1.),f=q-b;int x=int(b.x),y=int(b.y),z=int(b.z);
 vec4 a0=dfn(x,y,z,r),a1=dfn(x+1,y,z,r),a2=dfn(x,y+1,z,r),a3=dfn(x+1,y+1,z,r),a4=dfn(x,y,z+1,r),a5=dfn(x+1,y,z+1,r),a6=dfn(x,y+1,z+1,r),a7=dfn(x+1,y+1,z+1,r);
 vec4 e0=mix(a0,a1,f.x),e1=mix(a2,a3,f.x),e2=mix(a4,a5,f.x),e3=mix(a6,a7,f.x),g0=mix(e0,e1,f.y),g1=mix(e2,e3,f.y),d=mix(g0,g1,f.z);
 vec3 s=inv*m,X=mix(mix(a1-a0,a3-a2,f.y),mix(a5-a4,a7-a6,f.y),f.z).xyz*s.x,Y=mix(e1-e0,e3-e2,f.z).xyz*s.y,Z=(g1-g0).xyz*s.z;
 float st=length(X)+length(Y)+length(Z);p+=d.xyz+n*min(.055,st*.05)*fold(p);
 X.x+=1.;Y.y+=1.;Z.z+=1.;vec3 w=n.x*cross(Y,Z)+n.y*cross(Z,X)+n.z*cross(X,Y);n=w/max(length(w),1e-4);return vec2(st,d.w);}
`;
/** cracks in a pane: u = position on the pane in metres, c = point of impact, k 0..1 = size, s = seed. Returns white lines and frosting */
export const CRACK_GLSL=/*glsl*/`
float ch(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float cracks(vec2 u,vec2 c,float k,float s){vec2 d=u-c;float r=length(d),a=atan(d.y,d.x)*2.2282+s*7.,R=k*1.15+.05,px=max(fwidth(u.x)+fwidth(u.y),.0008);
 a+=.07*sin(r*17.+s*9.)+.03*sin(r*47.+s*31.);float i=floor(a),f=fract(a);float h=ch(vec2(i,s*17.));float ln=smoothstep(.0022+px,.0005,abs(f-.5-.3*(h-.5))*r*.449)*step(r,R*(.35+.75*h));
 float a2=a*2.+.5,h2=ch(vec2(floor(a2),s*5.+3.));ln=max(ln,smoothstep(.002+px,.0004,abs(fract(a2)-.5)*r*.224)*step(r,R*.55*h2)*step(.04,r));
 float g=r*(11.+3.*h)+h*2.3+.35*abs(f-.5),gi=floor(g);ln=max(ln,smoothstep(.018+px*12.,.0,abs(fract(g)-.5))*step(ch(vec2(gi,i+s)),.62)*step(r,R*.62));
 float far=.0024/(.0016+px);   // thin lines get fainter with distance instead of thicker, a haze stays
 return min(1.,ln*clamp(far,.16,.85)+smoothstep(.07*k+.02,.0,r)*.7+smoothstep(R*.8,.0,r)*.13*k);}
`;
/** row header for a body: cage origin and inverse size */
export const cage=m=>{const e=.015,lo=m.min.map(v=>v-e),sz=m.max.map((v,k)=>v+e-lo[k]);return{lo,sz,inv:sz.map(v=>1/v)}};
export const at=(i,j,k)=>(i+NX*(j+NY*k))*4;
/** displacement of a point in body space */
export function sampleCage(d,c,x,y,z,out){const qx=Math.min(1,Math.max(0,(x-c.lo[0])*c.inv[0]))*(NX-1),qy=Math.min(1,Math.max(0,(y-c.lo[1])*c.inv[1]))*(NY-1),qz=Math.min(1,Math.max(0,(z-c.lo[2])*c.inv[2]))*(NZ-1),i=Math.min(NX-2,qx|0),j=Math.min(NY-2,qy|0),k=Math.min(NZ-2,qz|0),u=qx-i,v=qy-j,w=qz-k;out[0]=out[1]=out[2]=0;
  for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let e=0;e<2;e++){const f=(a?u:1-u)*(b?v:1-v)*(e?w:1-w);if(!f)continue;const o=at(i+a,j+b,k+e);out[0]+=d[o]*f;out[1]+=d[o+1]*f;out[2]+=d[o+2]*f}return out}
/** compact text form for the save file: 6 mm steps */
export const pack=d=>{let s='';for(let i=0;i<d.length;i++)s+=String.fromCharCode(Math.max(-127,Math.min(127,Math.round(i%4===3?d[i]*100:d[i]*160)))+128);return btoa(s)};
export const unpack=t=>{const s=atob(t),d=new Float32Array(NODES*4);if(s.length!==d.length)return null;for(let i=0;i<d.length;i++)d[i]=(s.charCodeAt(i)-128)/(i%4===3?100:160);return d};
