// GPU memory asked for by textures, render buffers and vertex buffers. usage: node qa/gpu-mem.mjs tier [w h dpr]
import {createRequire} from 'module';import {serve,ROOT} from '../tools/serve.mjs';const {chromium}=createRequire(import.meta.url)('playwright');
const [t='1',w='1920',h='1080',dpr='1']=process.argv.slice(2);const s=await serve(0,ROOT),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await(await b.newContext({viewport:{width:+w,height:+h},deviceScaleFactor:+dpr})).newPage();
await p.addInitScript(()=>{const M=window.__M={tex:new Map(),rb:new Map(),buf:new Map(),draws:0,link:0};const P=WebGL2RenderingContext.prototype;const bp={0x8058:4,0x8C43:4,0x881A:8,0x8814:16,0x8C3A:4,0x8229:1,0x822B:2,0x81A6:4,0x81A5:2,0x8CAC:4,0x88F0:4,0x8D62:2,0x822D:2,0x822F:4,0x1908:4};let bt=null,br=null;const bb={};
 const w=(n,f)=>{const o=P[n];P[n]=function(...a){f.call(this,a);return o.apply(this,a)}};const T={};let unit=0;const cur=(g,t)=>g.getParameter(t===0x0DE1?0x8069:t===0x8C1A?0x8C1D:t===0x806F?0x806A:0x8514);
 const put=(k,n,why)=>{if(k)M.tex.set(k,{n,why})};
 w('texStorage2D',function([t,l,f,W,H]){let n=0;for(let i=0;i<l;i++)n+=Math.max(1,W>>i)*Math.max(1,H>>i);put(cur(this,t),n*(bp[f]||4)*(t===0x8513?6:1),`${W}x${H} l${l} ${f.toString(16)}`)});
 w('texStorage3D',function([t,l,f,W,H,D]){let n=0;for(let i=0;i<l;i++)n+=Math.max(1,W>>i)*Math.max(1,H>>i)*D;put(cur(this,t),n*(bp[f]||4),`${W}x${H}x${D} l${l} ${f.toString(16)}`)});
 w('texImage2D',function(a){if(a[1]!==0||a[0]!==0x0DE1)return;const c=a.length>6?a:null,W=c?a[3]:a[5]?.width,H=c?a[4]:a[5]?.height;if(W)put(cur(this,a[0]),W*H*(bp[a[2]]||4),`img ${W}x${H}`)});
 w('deleteTexture',([x])=>M.tex.delete(x));w('renderbufferStorageMultisample',function([,s,f,W,H]){M.rb.set(this.getParameter(0x8CA7),{n:W*H*Math.max(1,s)*(bp[f]||4),why:`${W}x${H} x${s} ${f.toString(16)}`})});w('renderbufferStorage',function([,f,W,H]){M.rb.set(this.getParameter(0x8CA7),{n:W*H*(bp[f]||4),why:`${W}x${H} ${f.toString(16)}`})});w('deleteRenderbuffer',([x])=>M.rb.delete(x));
 w('bufferData',function([t,d]){M.buf.set(this.getParameter(t===0x8893?0x8895:0x8894),{n:typeof d==='number'?d:d?.byteLength||0})});w('deleteBuffer',([x])=>M.buf.delete(x));w('linkProgram',()=>M.link++)});
await p.goto(`http://localhost:${s.port}/?auto=1&tier=${t}`);await p.waitForFunction(()=>window.__G?.ready,null,{timeout:60000});await p.evaluate(()=>{__G.manual=true;__G.sim(2,1/20);__G.step(1/60);__G.render.draw(1/60);__G.step(1/60);__G.render.draw(1/60)});
const r=await p.evaluate(()=>{const S=m=>Math.round([...m.values()].reduce((a,x)=>a+x.n,0)/1048576),top=m=>[...m.values()].sort((a,b)=>b.n-a.n).slice(0,14).map(x=>Math.round(x.n/1048576)+' '+x.why);return{tex:S(__M.tex),rb:S(__M.rb),buf:S(__M.buf),programs:__M.link,topTex:top(__M.tex),topRb:top(__M.rb).slice(0,6)}});
console.log('tier',t,JSON.stringify(r,null,1));await b.close();s.close();
