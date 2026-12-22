// Icon set, 24x24. 'f' = filled (even-odd) path, 's' = stroked path. Used as inline SVG and (Path2D) on the map canvases.
const gear=(()=>{let d='';for(let i=0;i<16;i++){const a=(i-.5)*Math.PI/8,b=(i+.5)*Math.PI/8,r=i%2?7.4:10.6;d+=(i?'L':'M')+[a+.05,b-.05].map(t=>(12+Math.sin(t)*r).toFixed(1)+' '+(12-Math.cos(t)*r).toFixed(1)).join('L')}return d+'zM12 8.300a3.700 3.700 0 1 0 0 7.400 3.700 3.700 0 0 0 0-7.400z'})();
const C=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0z`;
const CAR='M5.5 5h13l2.500 6 1 1.500V19h-3.500v-2h-13v2H2v-6.500L3 11zM7 7l-1.600 4h13.200L17 7zM5 13v2h3v-2zM16 13v2h3v-2z';
const SHIELD='M12 2l8.500 3v6.500c0 5-3.400 8.500-8.500 10.500-5.100-2-8.500-5.500-8.500-10.500V5z';
export const ICONS={
 play:{f:'M7 4l13 8-13 8z'},pause:{f:'M6 4h4.500v16H6zM13.500 4H18v16h-4.500z'},x:{s:'M5 5l14 14M19 5L5 19'},check:{s:'M4 12.500l5.500 5.500L20 6.500'},back:{s:'M14.500 4.500L7 12l7.500 7.500'},fwd:{s:'M9.500 4.500L17 12l-7.500 7.500'},plus:{s:'M12 4v16M4 12h16'},minus:{s:'M4 12h16'},
 left:{f:'M16 3.500v17L4.500 12z'},right:{f:'M8 3.500v17L19.500 12z'},up:{f:'M3.500 16h17L12 4.500z'},down:{f:'M3.500 8h17L12 19.500z'},
 star:{f:'M12 2.200l2.900 6.500 7.100.7-5.300 4.700 1.500 7L12 17.400l-6.200 3.700 1.500-7L2 9.400l7.100-.7z'},
 heart:{f:'M12 21C5 15.500 2.500 12 2.500 8.300c0-2.900 2.200-4.800 4.700-4.800 2 0 3.700 1 4.800 2.900 1.100-1.900 2.800-2.900 4.800-2.900 2.500 0 4.700 1.900 4.700 4.800 0 3.700-2.500 7.200-9.500 12.700z'},
 shield:{f:SHIELD},bolt:{f:'M13.500 2L5 13.500h5.500L9 22l9.500-12.500h-6z'},
 cash:{f:'M2 6h20v12H2zM4.500 8.500v7h15v-7z'+C(12,12,2.4)},bank:{f:'M12 2.500L22 8v2H2V8zM4 11.500h3V18H4zM10.500 11.500h3V18h-3zM17 11.500h3V18h-3zM2.500 19.500h19V22h-19z'},
 shirt:{f:'M8.500 3c.8 1.600 2 2.300 3.500 2.300S14.700 4.600 15.500 3L22 6.500l-2.200 5-2.800-1V21H7V10.500l-2.800 1L2 6.500z'},
 gun:{f:'M2 6.500h19.500v4H13l-.8 2.500c-.2.700-.6 1-1.400 1H8.300L7 20H2.500L4.500 11H2z'},
 burger:{f:'M3 10.500C3 6.500 7 4 12 4s9 2.500 9 6.500zM2.500 12h19v2.500h-19zM3 16h18c0 2.500-1.500 4-4 4H7c-2.500 0-4-1.500-4-4z'},
 wrench:{f:'M21.500 6.200l-3.600 3.600-3.200-.5-.5-3.200 3.600-3.600A6 6 0 0 0 10 9.900L2.600 17.300a2.900 2.900 0 0 0 4.100 4.100L14.100 14a6 6 0 0 0 7.400-7.800z'},
 scissors:{s:C(5.5,7,2.5)+C(5.5,17,2.5)+'M7.700 8.300L21 18M7.700 15.700L21 6'},dumbbell:{f:'M1.500 9.500h2V6.500h3.500v4h10v-4h3.500v3h2v5h-2v3h-3.500v-4H7v4H3.500v-3h-2z'},
 gem:{f:'M7 4h10l4.500 5.500L12 21 2.500 9.500zM8.700 10h6.600L12 17z'},badge:{f:SHIELD+'M12 6.500l1.500 3.100 3.400.4-2.500 2.300.7 3.400L12 14l-3.100 1.700.7-3.400L7.100 10l3.400-.4z'},
 cross:{f:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'},dice:{f:'M4 3h16l1 1v16l-1 1H4l-1-1V4z'+C(8,8,1.7)+C(16,8,1.7)+C(12,12,1.7)+C(8,16,1.7)+C(16,16,1.7)},
 note:{f:'M9 4l11-2v13.500a3 3 0 1 1-2.500-3V6.500l-6 1.100v10a3 3 0 1 1-2.500-3z'},home:{f:'M12 2.500L22 11h-2.500v10H14v-6h-4v6H4.500V11H2z'},
 flag:{f:'M4.500 2H7v1.500h13L17.500 8l2.500 4.500H7V22H4.500z'},mask:{f:'M2 8c3-2 6.500-2.500 10-1 3.500-1.500 7-1 10 1 0 5-2 9-5.500 9-2.500 0-3.500-2-4.500-2s-2 2-4.500 2C4 17 2 13 2 8zM5.500 10.500c1 2 3 2.500 5 1.500-1-1.800-3-2.500-5-1.500zM18.500 10.500c-2-1-4-.3-5 1.500 2 1 4 .5 5-1.500z'},
 car:{f:CAR},taxi:{f:CAR+'M8.500 1.500h7V4h-7z'},exit:{s:'M13 4H4.500v16H13M9.500 12H21M16.500 7.500L21 12l-4.500 4.500'},door:{f:'M5 2h14v20H5zM14 11v2.500h2.200V11z'},
 camera:{f:'M8 5l1.500-2h5L16 5h5.500v15h-19V5z'+C(12,12.5,4)},gear:{f:gear},save:{f:'M3 3h14l4 4v14H3zM7 5v5h9V5zM6.500 13v6h11v-6z'},
 chat:{f:'M2.500 3.500h19V17H11l-5 4.500V17H2.500zM6 7.300h12v1.900H6zM6 11.200h8v1.900H6z'},person:{f:C(12,7,4.5)+'M3 21.500c0-5 3.500-8 9-8s9 3 9 8z'},
 crown:{f:'M2 6l5.500 4.500L12 3l4.500 7.500L22 6l-2 11.500H4zM4 19h16v2.500H4z'},lock:{f:'M6.500 10V8a5.500 5.500 0 0 1 11 0v2H20v12H4V10zM9 10h6V8a3 3 0 0 0-6 0z'},
 pin:{f:'M12 2a7.500 7.500 0 0 0-7.500 7.500C4.500 15 12 22 12 22s7.500-7 7.500-12.500A7.500 7.500 0 0 0 12 2z'+C(12,9.5,3)},
 full:{s:'M9 3.500H3.500V9M15 3.500h5.500V9M9 20.500H3.500V15M15 20.500h5.500V15'},rotate:{s:'M4 3h8v13H4zM16 5.500a8.500 8.500 0 0 1 0 14.500M19.500 20.500h-4v-4'},
 phone:{f:'M6.500 1.500h11v21h-11zM8.500 4.500v13h7v-13zM10.700 19h2.600v1.700h-2.600z'},map:{f:'M2 5l6.500-2.500 7 2.500L22 2.500V19l-6.500 2.500-7-2.500L2 21.500zM9.200 5v12l5.600 2V7z'},
 radio:{f:'M5 8l12-5.500.8 1.900L10 8h12v13H2V8zM14 11h5.500v2H14zM14 15.500h5.500v2H14z'+C(7.700,14.500,3.300)},horn:{f:'M2.500 9H7l9-5.500v17L7 15H2.500z',s:'M19 8.500c1.700 2 1.700 5 0 7'},
 siren:{f:'M6 17v-5a6 6 0 0 1 12 0v5zM3.500 18.500h17v3h-17z',s:'M12 .8v3M3.200 4.500l2.200 2M20.800 4.500l-2.200 2'},
 nitro:{f:'M12.500 1.500c.5 4-4.500 6-5.500 10.500-.3 1.200 0 2 .4 2.800-1.200-.5-1.900-1.400-2.200-2.500C4.400 14 4 15.200 4 16.500c0 3.500 3.500 6 8 6s8-2.500 8-6.300c0-5.200-5.500-7.200-7.500-14.700z'},
 park:{s:C(12,12,7.3)+'M3.200 6a10.500 10.500 0 0 0 0 12M20.800 6a10.500 10.500 0 0 1 0 12',f:'M9.600 7.800h3.300a2.900 2.900 0 0 1 0 5.800h-1.300v2.900h-2zM11.600 9.500v2.400h1.200a1.200 1.200 0 0 0 0-2.400z'},
 gas:{f:'M8 1.500h8L17.500 20h-11zM9.600 5.500l-.1 1.800h5l-.1-1.800zM9.300 9.500l-.1 1.800h5.600l-.1-1.800zM9 13.500l-.1 1.800h6.200l-.1-1.800z',s:'M4 22h16'},
 brake:{f:'M3 5h18v10h-7.500v6h-3v-6H3zM6.500 7.500v5h2v-5zM11 7.500v5h2v-5zM15.500 7.500v5h2v-5z'},
 reload:{s:'M19.500 13a7.500 7.500 0 1 1-2.600-6.200',f:'M21 2.500V10h-7.500z'},aim:{s:C(12,12,7)+'M12 1.500V8M12 16v6.500M1.500 12H8M16 12h6.500'},
 fire:{f:'M3 10.500C3 7 4 4.500 5.300 3 6.500 4.500 7.500 7 7.500 10.500zM3 12h4.500v9H3zM9.700 10.500C9.700 7 10.700 4.500 12 3c1.300 1.500 2.300 4 2.300 7.500zM9.700 12h4.600v9H9.700zM16.500 10.500c0-3.500 1-6 2.200-7.500C20 4.500 21 7 21 10.500zM16.500 12H21v9h-4.500z'},
 fist:{f:'M3.500 9c0-1.600 1-2.500 2.500-2.500C6 4.500 8.700 4 9.500 5.300 10.300 3.800 12.800 4 13.300 5.600c1.200-1 3.300-.4 3.300 1.300 2.100-.4 4.100.6 4.100 3v4c0 3-1.700 5-3.700 6v2.600H8V20c-2.700-1.500-4.500-3.600-4.500-6.500zM6.300 8.500v3.200h1.200V8.500zM9.800 8v3.700H11V8zM13.300 8.200v3.500h1.200V8.200zM7 14v1.400h8.500V14z'},
 jump:{f:C(12,4,2.3),s:'M12 8.500V14M12 9.500L6 6.500M12 9.500l6-3M12 14l-5 2 1 4.500M12 14l5 1.500-1.500 4.500'},run:{f:C(15.500,4.5,2.3),s:'M4.500 10.500L8.500 7.500l5 1.500-2.700 5.500 4 2.800V22M10.500 15l-2 3.500H4M13.500 9l2.300 3H20'},
 crouch:{f:C(14.500,7.5,2.3),s:'M12 11.500L7.500 13l-3 7.500M12 11.500l2 5H9.500V21M13 13h6'},
 hand:{f:'M8.500 3.200a1.800 1.800 0 0 1 3.600 0V10l6.300 1.200c1.300.3 2 1.200 1.900 2.500L19.500 22h-9L4.400 14.800c-1-1.400.8-3.100 2.200-2l1.900 1.600z'},
 info:{f:'M10.300 3h3.400v3.300h-3.400zM10.300 8.500h3.400V21h-3.400z'},warn:{f:'M12 2.500L23 21.500H1zM10.800 9v6h2.400V9zM10.800 16.700V19h2.400v-2.300z'},
 heli:{f:'M3 3h15v2h-6.500v2.500c4.500 0 7 2.500 7.500 7H9.500c-2.500 0-4-2-4-4V9.500H1.500v-2h8V5H3z',s:'M7 18.500h12M11 14.500v4M15.500 14.500v4'},
 anchor:{s:C(12,5,2.3)+'M12 7.500V21M7.500 11h9M4 14c0 4.500 3.500 7 8 7s8-2.500 8-7'},warehouse:{f:'M12 2.500l10 5.500v13.500h-4V11H6v10.500H2V8zM8 13h8v2.500H8zM8 17.500h8v4H8z'},
 box:{f:'M2.500 5h19v4.500h-19zM3.500 11h17v9.500h-17zM9.500 13v2.200h5V13z'},race:{f:'M4 2h2.500v20H4zM8 3h4v4H8zM16 3h4v4h-4zM12 7h4v4h-4zM8 11h4v4H8zM16 11h4v4h-4z'},
 skull:{f:'M12 2c-5.500 0-9 3.500-9 8.200 0 3 1.300 5 3.500 6.300V21h11v-4.500c2.200-1.300 3.500-3.300 3.500-6.300C21 5.500 17.500 2 12 2z'+C(8.200,10.5,2.2)+C(15.800,10.5,2.2)+'M11 15.500h2V18h-2z'},
 clock:{s:C(12,12,9)+'M12 6.500v6l4 2'},trash:{f:'M8.500 2h7v2H21v2.500H3V4h5.500zM5 8h14l-1 14H6z'},eye:{f:'M1.500 12C4 7.500 7.500 5 12 5s8 2.500 10.500 7C20 16.500 16.500 19 12 19s-8-2.500-10.500-7z'+C(12,12,3.6)},
 target:{s:C(12,12,9),f:C(12,12,4)},key:{f:'M7 7a5 5 0 1 0 4.700 6.700H15v3h3v-3h4v-3.500H11.700A5 5 0 0 0 7 7z'+C(7,12,1.7)},credits:{f:'M4 2h12l4 4v16H4zM7.500 9v2h9V9zM7.500 13v2h9v-2zM7.500 17v2h6v-2z'},dot:{f:C(12,12,5)},
 bribe:{f:'M6 1.500h12v7.300l-6 4.400-6-4.400zM2 8.300l10 7.500 10-7.500V21.500H2z'+C(12,6.3,2.2)}};
const ALIAS={sale:'key',business:'cash',vault:'lock',witness:'eye',fists:'fist',money:'cash',health:'heart',armor:'shield',clothing:'shirt',clothes:'shirt',gunshop:'gun',weapon:'gun',weapons:'gun',pistol:'gun',food:'burger',kiosk:'burger',restaurant:'burger',cafe:'burger',garage:'wrench',tune:'wrench',tuning:'wrench',barber:'scissors',gym:'dumbbell',jewelry:'gem',jewel:'gem',police:'badge',hospital:'cross',medic:'cross',casino:'dice',club:'note',music:'note',bar:'note',home_start:'home',house:'home',villa:'home',penthouse:'home',property:'home',safehouse:'home',estate:'key',mission:'flag',heist:'mask',robbery:'mask',cardealer:'car',vehicle:'car',boat:'anchor',pier:'anchor',delivery:'box',package:'box',crate:'box',bounty:'skull',kill:'skull',danger:'skull',pawnshop:'cash',gang_hq:'skull',gang:'skull',office:'person',contact:'person',empire:'crown',rank:'crown',warning:'warn',error:'warn',ok:'check',success:'check',waypoint:'pin',settings:'gear',message:'chat',sms:'chat',stunt:'bolt',collectible:'star',time:'clock',lookback:'eye',close:'x',helicopter:'heli'};
export const iconId=n=>ICONS[n]?n:ALIAS[n]||null;
export function icon(n,cls=''){const i=ICONS[iconId(n)];if(!i)return'';return`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${i.f?`<path d="${i.f}" fill="currentColor" fill-rule="evenodd"/>`:''}${i.s?`<path d="${i.s}" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="square" stroke-linejoin="miter"/>`:''}</svg>`}
const P=new Map();
export function drawIcon(c,n,x,y,s,col){const i=ICONS[iconId(n)||'dot'];let p=P.get(n);if(!p)P.set(n,p={f:i.f&&new Path2D(i.f),s:i.s&&new Path2D(i.s)});c.save();c.translate(x-s/2,y-s/2);c.scale(s/24,s/24);if(p.f){c.fillStyle=col;c.fill(p.f,'evenodd')}if(p.s){c.strokeStyle=col;c.lineWidth=2.4;c.stroke(p.s)}c.restore()}
// weapon silhouettes 48x24
const W={knife:'M2 14.500L28 8.500h3v6zM32 8h2v7.500h-2zM35 9.500h11v4.500H35z',bat:'M2 14.500l2-.3 27-5.700c6-1.200 14.500-1.700 14.500 2.500S37 15 31 14L4.500 17l-2 .3z',
 pistol:'M9 5.500h29v6H24.500l-1 3.500h-5l-2.500 7H8.500l3-10.500H9z',pistol2:'M6 5h35v5.500H26l-1 3.500h-5l-3 8H9l3.500-11.500H6z',revolver:'M11 6h6l1-1.500h9L28 6h15v3.500H29l-1 4.500h-6l-1.500 1-3.500 7.500H9.500l4-9z',
 smg:'M5 7.500h25V5h3v2.500h10V11H32v1.500h-3l1.500 9.500H25l-1-9.500h-4l-2 6.500h-5l1.500-6.500H8.500l-.5 4H4.500z',smg2:'M2 9l6-2h24v1.500h12V11H32v2h-4l2 8h-5l-2-8h-3l-2 6h-5l1.500-6H9l-7 2.500z',
 rifle:'M1 9.500l9-1.500h21V5.500h3V8h13v2.300H35v2.200h-5.500c.5 3 1.500 5.500 3 8h-5.500c-1.500-2.500-2.300-5-2.500-8H21L19 18h-4.500l1.500-5.500H10.500L1 16z',rifle2:'M1 8h9l1-1.500h9V4h9v2.500h4V8h14v2.300H33V13h-3l1 8h-5l-1-8h-4l-1.500 5.500H15L16.500 13H11L8 16H1z',
 shotgun:'M1 12.500L12 7.500h35V10h-6v2.300H25V11h-6.500l-2.500 3.500h-4L1 18.500z',sawed:'M6 18l5.500-8.500L16 7h26v2.300h-3V12H25l-1-1h-4l-2 3-6.500 7z',
 sniper:'M1 10.500L10 9h9V7.500h-2V4h14v3.500h-2V9h18v2H30l1 2.500h-6L23 19h-4.500l1.500-5.500h-6L1 17z',grenade:'M20 9h8c3 1.500 4.300 4 4.300 6.500 0 4-3.600 7-8.300 7s-8.300-3-8.300-7C15.700 13 17 10.500 20 9zM21 3.500h5l8 3.500-1 6-2.200-.6.700-3.600-5.500-2.300V7.700H21z',rocket:'M1 7.500h33L36.500 5H41l6 4.500-6 4.500h-4.500L34 11.500H25l1.500 8H22l-2-8h-5l1.500 6H12l-2-6H1z'};
export function gunIcon(id){if(!W[id]){const k=/pist/.test(id)?'pistol':/shot/.test(id)?'shotgun':/smg|uzi/.test(id)?'smg':/rif/.test(id)?'rifle':null;if(!k)return icon(iconId(id)||'fist','gun1');id=k}return`<svg class="ic gun" viewBox="0 0 48 24" aria-hidden="true"><path d="${W[id]}" fill="currentColor" fill-rule="evenodd"/></svg>`}
