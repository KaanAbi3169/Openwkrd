// A save game as text: BORDSTEIN1z.<checksum>.<base64url>. z = deflated, p = plain. Text from outside is checked before it is used.
const MAX=4e6,te=new TextEncoder(),td=new TextDecoder();
const crc=b=>{let h=0x811c9dc5;for(let i=0;i<b.length;i++){h^=b[i];h=Math.imul(h,0x01000193)}return(h>>>0).toString(36)};
const b64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function pipe(bytes,stream){const r=new Blob([bytes]).stream().pipeThrough(stream).getReader(),out=[];let n=0;for(;;){const{done,value}=await r.read();if(done)break;n+=value.length;if(n>MAX){r.cancel();throw Error('size')}out.push(value)}const a=new Uint8Array(n);let o=0;for(const p of out){a.set(p,o);o+=p.length}return a}
export async function encode(d){let b=te.encode(JSON.stringify(d)),m='p';try{b=await pipe(b,new CompressionStream('deflate-raw'));m='z'}catch{}return`BORDSTEIN1${m}.${crc(b)}.${b64(b)}`}
/** only plain data: finite numbers, strings without markup, no keys that reach into prototypes */
function clean(v,depth=0){if(depth>14)throw Error('depth');if(v===null||typeof v==='boolean')return v;if(typeof v==='number'){if(!Number.isFinite(v))throw Error('number');return v}
  if(typeof v==='string')return v.slice(0,2e4).replace(/[<>"]/g,'');if(Array.isArray(v))return v.slice(0,5000).map(x=>clean(x,depth+1));
  if(typeof v==='object'){const o={};for(const k of Object.keys(v)){if(k==='__proto__'||k==='constructor'||k==='prototype'||/[<>"]/.test(k))continue;o[k]=clean(v[k],depth+1)}return o}throw Error('type')}
const NUM=['cash','bank','earned','time','day','health','armor'],LIST=['wardrobe','cars','properties'],MAP=['look','weapons','businesses','missions','heists','stats','flags','settings'];
const isMap=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
export function check(d,version){if(!isMap(d))throw Error('shape');d=clean(d);if(!(d.v>=1))throw Error('shape');if(d.v>version)throw Error('newer');
  for(const k of NUM)if(typeof d[k]!=='number'||d[k]<0)throw Error('shape');for(const k of LIST)if(!Array.isArray(d[k]))throw Error('shape');for(const k of MAP)if(!isMap(d[k]))throw Error('shape');if(!Array.isArray(d.missions.done))throw Error('shape');return d}
/** text -> save data; throws an Error whose message is 'format', 'checksum', 'newer', … */
export async function decode(text,version){const m=/BORDSTEIN1([zp])\.([a-z0-9]+)\.([\w-]+)/.exec(String(text).replace(/\s+/g,''));if(!m||m[3].length>MAX)throw Error('format');let b;try{b=un64(m[3])}catch{throw Error('checksum')}if(crc(b)!==m[2])throw Error('checksum');
  if(m[1]==='z')b=await pipe(b,new DecompressionStream('deflate-raw'));let d;try{d=JSON.parse(td.decode(b))}catch{throw Error('format')}return check(d,version)}
