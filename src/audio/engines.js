// Engine data (used by the driver module, the recipes and the tests). Every real number is a crank order: firing frequency = rpm/60*cyl/2.
// layers: rpm points of the loops; <class>_l0..l3 pulling, <class>_o0..o1 closed throttle.
export const CLASSES={
  //        cylinders, idle, redline, layer rpm points, gears
  i3:     {cyl:3,idle:880, red:6200,rpm:[880,2100,3700,5600],gears:5,vol:0},
  i4s:    {cyl:4,idle:850, red:6300,rpm:[850,2100,3700,5700],gears:5,vol:0},
  i4:     {cyl:4,idle:780, red:6200,rpm:[780,1950,3500,5500],gears:6,vol:0},
  i6:     {cyl:6,idle:700, red:6600,rpm:[700,1900,3600,5800],gears:7,vol:.5},
  v6t:    {cyl:6,idle:850, red:7600,rpm:[850,2500,4600,6900],gears:7,vol:1.5,turbo:1,pops:1},
  f6:     {cyl:6,idle:900, red:7800,rpm:[900,2600,4800,7100],gears:6,vol:1.5,pops:.8},
  v8:     {cyl:8,idle:640, red:5800,rpm:[640,1700,3200,5100],gears:6,vol:1},
  v8m:    {cyl:8,idle:720, red:6200,rpm:[720,1800,3400,5500],gears:5,vol:3,pops:1},
  v8b:    {cyl:8,idle:750, red:6000,rpm:[750,1800,3400,5400],gears:1,vol:3},
  tdi:    {cyl:4,idle:830, red:4600,rpm:[830,1600,2700,4000],gears:6,vol:0,turbo:.6,diesel:1},
  hd:     {cyl:6,idle:560, red:2500,rpm:[560,1000,1550,2200],gears:9,vol:2,turbo:.8,diesel:1,air:1},
  single: {cyl:1,idle:1400,red:8500,rpm:[1400,3000,5200,7800],gears:5,vol:-1},
  twin:   {cyl:2,idle:820, red:5600,rpm:[820,1900,3300,4900],gears:5,vol:2,pops:.7},
  four:   {cyl:4,idle:1250,red:12000,rpm:[1250,3600,6800,10400],gears:6,vol:1,pops:.6},
  boat:   {cyl:6,idle:700, red:5400,rpm:[700,1700,3100,4800],gears:1,vol:1},
  ev:     {cyl:0,idle:0,   red:14000,rpm:[1500,4500,9000,12500],gears:1,vol:-3}};
/** vehicle id -> class; unknown ids fall back to the engine family, then to mass */
export const OF={compact:'i3',hatchback:'i4s',sedan:'i4',wagon:'tdi',minivan:'tdi',taxi:'tdi',pickup:'v8',offroad:'v8',suv:'i6',coupe:'i6',muscle:'v8m',limo:'i6',police:'i6',policesuv:'v8',monster:'v8b',sport:'v6t',roadster:'f6',ambulance:'tdi',firetruck:'hd',van:'tdi',truck:'hd',bus:'hd',bike1:'twin',bike2:'four',boat:'boat',heli:'heli'};
const FAMILY={compact:'i4s',sedan:'i4',v8:'v8',sport:'v6t',diesel:'tdi',chopper:'twin',bike:'four',boat:'boat',heli:'heli',electric:'ev',ev:'ev'};
export function classOf(v){const M=v&&v.M||v||{},id=v&&v.model||M.id;if(M.sound&&CLASSES[M.sound])return M.sound;if(OF[id])return OF[id];if(M.electric)return'ev';if(M.kind==='heli')return'heli';if(M.kind==='boat')return'boat';if(M.engine==='diesel'&&M.mass>4500)return'hd';if(/scooter|moped|roller/.test(id||''))return'single';return FAMILY[M.engine]||'i4'}
/** loop gains and rates for a crank speed (rpm) and load 0..1: equal-power fade between the two neighbouring layers */
export function engineMix(cls,rpm,load,out=[]){const C=CLASSES[cls],P=C.rpm;out.length=0;let i=0;while(i<P.length-2&&rpm>P[i+1])i++;const u=Math.max(0,Math.min(1,(rpm-P[i])/(P[i+1]-P[i]))),s=u*u*(3-2*u),a=Math.cos(s*Math.PI/2),b=Math.sin(s*Math.PI/2);
  const on=Math.sqrt(Math.max(0,Math.min(1,load))),off=Math.sqrt(1-Math.max(0,Math.min(1,load)));
  const put=(n,g,r)=>{if(g>.02)out.push([`eng_${cls}_${n}`,g,r])};put('l'+i,a*(i===0?1:on),rpm/P[i]);put('l'+(i+1),b*on,rpm/P[i+1]);
  if(C.cyl){const oi=rpm<(P[1]+P[2])/2?0:1,or=P[oi+1];put('o'+oi,(i===0?s:1)*off*.8,rpm/or)}return out}
