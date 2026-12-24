// Triangles and draw calls all over the map, four directions each. node qa/budget.mjs [tier] [part/parts, e.g. 1/2]
import {launch} from './lib.mjs';const [tier='1',part='1/1']=process.argv.slice(2),[a,b]=part.split('/').map(Number);
const S={Downtown:null,Neon:null,Altstadt:null,Gosse:null,Hafen:null,Sonnenberg:null,Birkenfeld:[-1290,-62],Kaistrasse:[-905,330],Serpentine:[300,-1350],Sternwarte:[440,-1830],Staudamm:[-600,-1463],Brackenau:[-1700,-1345],Hinterland:[-2230,-430],Suedfelder:[-1820,1040],Rummel:[-330,1000],Fischerdorf:[118,1640],Leuchtturm:[640,1885],Salzmarsch:[1330,1610],Terminal:[1310,-62],Steinbruch:[-1390,-1960],Gefaengnis:[-2010,-1880]};
const g=await launch({q:'tier='+tier+'&nostory=1&off=police,missions',w:844,h:390,seed:3});await g.ev(()=>{__G.state.d.time=15;__G.sky.setWeather('clear',.1,50)});
const L=Object.entries(S).filter((_,i)=>i%b===a-1);let over=0;
for(const [n,p] of L){const r=await g.ev(async([n,p])=>{const G=__G,C=G.city;if(!p){const k=n.toLowerCase();let best=null,bd=1e9;let sx=0,sz=0,c=0;for(const b of C.core.buildings)if(C.districtAt(b.x,b.z)===k){sx+=b.x;sz+=b.z;c++}if(!c)return null;sx/=c;sz/=c;for(const q of C.nodes){const d=(q.x-sx)**2+(q.z-sz)**2;if(d<bd){bd=d;best=q}}p=[best.x+3,best.z+3]}
  G.player.teleport(p[0],p[1],0);for(let k=0;k<90;k++){G.sim(.1,1/30);await new Promise(r=>setTimeout(r,10))}const y=C.height(p[0],p[1]),R=G.render.r,out=[];
  for(let i=0;i<4;i++){const yaw=i*Math.PI/2+.1;G.camera.cut({pos:{x:p[0],y:y+2.2,z:p[1]},look:{x:p[0]+Math.sin(yaw)*30,y:y+3,z:p[1]+Math.cos(yaw)*30},fov:62});G.step(1/60);G.step(1/60);
    const T={},o=R.renderBufferDirect.bind(R);let sum=0,calls=0;G.render.draw(1/60);R.renderBufferDirect=function(cam,sc,geo,mat,ob,grp){const a=R.info.render.triangles,c=R.info.render.calls;o(cam,sc,geo,mat,ob,grp);const d=R.info.render.triangles-a,k=(ob.name||ob.parent?.name||mat.name||ob.type)+(cam===G.camera3?'':'*');T[k]=(T[k]||0)+d;sum+=d;calls+=R.info.render.calls-c};G.render.draw(1/60);R.renderBufferDirect=o;
    out.push([Math.round(sum/1000),calls,Object.entries(T).sort((a,b)=>b[1]-a[1]).slice(0,7).map(e=>e[0]+' '+Math.round(e[1]/1000)).join(', ')])}
  G.camera.release?.(0);return out},[n,p]);if(!r){console.log(n,'-');continue}
  const m=r.reduce((a,b)=>b[0]>a[0]?b:a);if(m[0]>350||m[1]>180)over++;console.log((m[0]>350||m[1]>180?'OVER ':'ok   ')+n.padEnd(12),r.map(q=>q[0]+'k/'+q[1]).join(' '),'|',m[2])}
console.log('over budget:',over);await g.close();
