// Park layouts. The same maths exists in GLSL (park / green in terrain-mat.js): keep both in sync.
// Volkspark (3x4 blocks): irregular lake, lake ring path, winding perimeter loop, three winding crossings, round plaza, ball field.
export const LAKE={x:14,z:-290,a:46,b:25},PLAZA={x:8,z:-226,r:13},FIELD={x:-14,z:-168,r:24},PC={x:0,z:-246.75,hx:130,hz:117.25};
export const lakeR=t=>1+.1*Math.sin(2*t+1)+.08*Math.sin(3*t+.5);
export const lakeE=(x,z)=>{const u=(x-LAKE.x)/LAKE.a,v=(z-LAKE.z)/LAKE.b;return(Math.hypot(u,v)-lakeR(Math.atan2(v,u)))*30};   // ~metres to the shore, <0 water
export const POND_Y=.05;                                              // water level of the lake
export const pondIn=(x,z)=>Math.abs(x-LAKE.x)<60&&Math.abs(z-LAKE.z)<34&&lakeE(x,z)<-.8;
/** bottom of the lake: shelves off from the shore to 2.6 m */
export const pondBed=(x,z)=>pondIn(x,z)?-Math.min(2.6,(-lakeE(x,z)-.8)*.34):0;
export function pathD(x,z){const e=lakeE(x,z);let d=Math.abs(e-6);if(e>6){
    const px=Math.abs(x-PC.x+6*Math.sin(z*.045))-(PC.hx-56),pz=Math.abs(z-PC.z+6*Math.sin(x*.04+1))-(PC.hz-56);const o=Math.hypot(Math.max(px,0),Math.max(pz,0))+Math.min(Math.max(px,pz),0)-32;
    d=Math.min(d,Math.abs(o),Math.abs(z+226-9*Math.sin((x-8)*.045)),Math.abs(x+68-9*Math.sin(z*.05)),Math.abs(x-80-8*Math.sin(z*.045+2)))}return d-1.8}
export const plazaD=(x,z)=>Math.hypot(x-PLAZA.x,z-PLAZA.z)-PLAZA.r;
export function fieldD(x,z){const u=(FIELD.x-x+(FIELD.z-z))*.7071,v=(x-FIELD.x+(FIELD.z-z))*.7071;const l=Math.hypot(u,v),fan=Math.max(l-FIELD.r,-u-1.5,-v-1.5),dia=Math.max(Math.abs(u-9.5),Math.abs(v-9.5))-6.5;return Math.max(fan,-dia)}   // <0 = red clay
/** True where a tree / bench may stand: open lawn, clear of paths, water, plaza and ball field. pad = metres of clearance */
export const lawnFree=(x,z,pad=1)=>Math.abs(x-PC.x)<PC.hx-3.6-pad&&Math.abs(z-PC.z)<PC.hz-3.6-pad&&lakeE(x,z)>pad+1&&pathD(x,z)>pad&&plazaD(x,z)>pad&&Math.hypot(x-FIELD.x,z-FIELD.z)>FIELD.r+pad+4;
// small green squares: u,v = metres from the centre
export const greenD=(u,v)=>Math.min(Math.abs(v-5*Math.sin(u*.06))-1.7,Math.abs(u)-1.7,Math.hypot(u,v)-8,Math.abs(Math.abs(u)-Math.abs(v)*1.3-14)-1.3);
