// Quality tiers + automatic adaptation (dynamic resolution first, tier second) from measured frame times.
// maxPx: most pixels a level may draw. A laptop window has 5-9 times the pixels of a phone, the pixel ratio alone does not limit that.
export const TIERS=[
 {tier:0,maxPx:1.0e6,pixelRatio:1,   shadow:false,shadowSize:0,   shadowRadius:0, shadowEvery:0,pcf:1,drawDist:230,post:false,msaa:0,fxaa:false,bloom:0,rain:350, minScale:.7},
 {tier:1,maxPx:1.6e6,pixelRatio:1.25,shadow:true, shadowSize:1024,shadowRadius:42,shadowEvery:2,pcf:1,drawDist:330,post:true, msaa:0,fxaa:true, bloom:3,rain:700, minScale:.65},
 {tier:2,maxPx:2.8e6,pixelRatio:1.6, shadow:true, shadowSize:1536,shadowRadius:55,shadowEvery:1,pcf:2,drawDist:480,post:true, msaa:4,fxaa:false,bloom:4,fx:1,rain:1200,minScale:.65},
 {tier:3,maxPx:5e6,pixelRatio:2,   shadow:true, shadowSize:2048,shadowRadius:75,shadowEvery:1,pcf:2,drawDist:720,post:true, msaa:4,fxaa:false,bloom:5,fx:2,rain:2000,minScale:.7}];
const D={tier:3,post:true,shadow:true,msaa:4,fxaa:false,bloom:5,fx:2,shadowEvery:1,pcf:2};
/** Named profiles. 0-3 are the levels the automatic mode moves between; 4-6 keep level 3 content and raise resolution, shadows and range. fixed = resolution never drops. */
export const PROFILES=[
 {id:'mobile',label:'Leistung',note:'Flüssig auf älteren Handys'},
 {id:'balanced',label:'Ausgewogen',note:'Schatten und Glanz, sparsam gerechnet'},
 {id:'high',label:'Hoch',note:'Kantenglättung, mehr Details, weitere Sicht'},
 {id:'ultra',label:'Ultra',note:'Alles, was ein starkes Handy schafft'},
 {id:'desktop',label:'Desktop Hoch',note:'Schärfere, weitere Schatten für Grafikkarten',desktop:true,...D,pixelRatio:2,shadowSize:3072,shadowRadius:95,drawDist:900,rain:2600,minScale:.7},
 {id:'desktop-ultra',label:'Desktop Ultra',note:'Volle Auflösung, größte Schatten',desktop:true,...D,pixelRatio:2.5,shadowSize:4096,shadowRadius:115,drawDist:1200,rain:3200,minScale:.8},
 {id:'cinema',label:'Kino',note:'Für Bilder und Videos, ohne Rücksicht auf die Bildrate',desktop:true,fixed:true,...D,pixelRatio:3,over:1.5,msaa:8,shadowSize:4096,shadowRadius:115,drawDist:1400,rain:4000,minScale:1}
].map((p,i)=>i<4?{...p,...TIERS[i]}:p);
export const isDesktop=()=>!matchMedia('(pointer:coarse)').matches;
export function gpuName(gl){try{const e=gl.getExtension('WEBGL_debug_renderer_info');return String(gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER))}catch{return''}}
const CARD=/nvidia.*(rtx|gtx (9[67-9]|1[06])|quadro rtx)|radeon.* rx |radeon pro|intel.*arc.* [ab]\d\d\d|apple m\d/i;
/** highest level the automatic mode may reach: chips that share the memory of the computer stop at 2 */
export const topTier=gl=>matchMedia('(pointer:coarse)').matches||CARD.test(gpuName(gl))?3:2;
export function guessTier(gl){
  const n=gpuName(gl);
  if(/swiftshader|llvmpipe|software/i.test(n))return 1;
  const touch=matchMedia('(pointer:coarse)').matches,mem=navigator.deviceMemory||4,cpu=navigator.hardwareConcurrency||4;
  if(!touch)return CARD.test(n)?2:1;   // start low and climb from measured frame times: a start that is too high can take the whole graphics process down
  if(/Mali-[4T]|Mali-G[35]\d\b|Adreno \(TM\) [3-5]\d\d|PowerVR/i.test(n)||mem<=2||cpu<=4&&mem<4)return 0;
  if(/Apple/i.test(n)||/Adreno \(TM\) (7[3-9]|8)\d/i.test(n)||/Mali-G7[1-9]\d|Immortalis/i.test(n))return 2;
  return 1}
/** apply(tier,scale) is called when something changes. */
export class AutoQuality{
  constructor(tier,apply){this.tier=tier;this.scale=1;this.auto=true;this.apply=apply;this.target=1000/60;this.n=0;this.sum=0;this.good=0;this.bad=0;this.hold=4;this.block=[0,0,0,0];this.fails=[0,0,0,0];this.clock=0;this.flat=0;this.last=0;this.ms=16.7;this.max=3;this.jam=0}
  /** 30: the loop is capped, so quality may rise until a frame needs most of 33 ms */
  cap(fps){this.fps=fps;this.target=1000/fps;this.good=this.bad=this.flat=0;this.n=this.sum=0;this.hold=3}
  reset(tier,auto,prof=null){this.prof=prof;this.fixed=!!prof?.fixed;this.tier=tier;this.auto=auto;this.scale=1;this.good=this.bad=0;this.n=this.sum=0;this.hold=3}
  sample(dt){ // dt seconds, real time
    if(!(dt>0))return;
    // one long frame is a tab switch or a loading hitch; several in a row mean that the chip is swamped
    if(dt>.25){if(dt<4&&++this.jam>=3&&!this.fixed){this.jam=0;const T=this.prof||TIERS[this.tier];this.n=this.sum=this.good=this.bad=0;if(this.auto&&this.tier>0){this.fails[this.tier]++;this.block[this.tier]=this.clock+600;this.tier=Math.max(0,this.tier-2);this.scale=TIERS[this.tier].minScale;this.go(4)}else if(this.scale>T.minScale){this.scale=T.minScale;this.go(4)}}return}
    this.jam=Math.max(0,this.jam-.2);
    this.clock+=dt;this.sum+=dt;this.n++;if(this.sum<1)return;
    const ms=this.ms=this.sum/this.n*1000;this.n=this.sum=0;
    if(this.hold>0){this.hold--;return}
    if(this.fixed)return;
    if(!this.auto)return this.dyn(ms,false);
    this.dyn(ms,true)}
  dyn(ms,tiers){const T=this.prof||TIERS[this.tier],slow=ms>this.target*1.22,fast=ms<this.target*1.08;
    this.bad=slow?this.bad+1:0;this.good=fast?this.good+1:0;
    if(this.bad>=2){this.bad=0;
      // iOS low-power mode / 30 Hz panels: stays at 33 ms whatever we remove -> accept 30 fps and give the quality back
      if(Math.abs(ms-33.4)<1.2&&Math.abs(this.last-33.4)<1.2){if(++this.flat>=2&&this.target<20){this.target=1000/30;this.flat=0;this.scale=1;if(tiers)this.tier=Math.min(this.max,this.tier+1);this.go(5);return}}else this.flat=0;
      this.last=ms;const over=ms/this.target;
      if(this.scale>T.minScale+.01){this.scale=Math.max(T.minScale,this.scale-(over>1.7?.2:.1));this.go(2)}
      else if(tiers&&this.tier>0){this.fails[this.tier]++;this.block[this.tier]=this.clock+30*Math.pow(3,this.fails[this.tier]);this.tier--;this.scale=.85;this.go(4)}
    }else if(this.good>=(this.scale<1?5:12)){this.good=0;
      if(this.scale<1){this.scale=Math.min(1,this.scale+.1);this.go(1)}
      else if(tiers&&this.tier<this.max&&this.clock>this.block[this.tier+1]){this.tier++;this.scale=.8;this.go(4)}}}
  go(hold){this.hold=hold;this.scale=Math.round(this.scale*20)/20;this.apply(this.tier,this.scale)}
}
