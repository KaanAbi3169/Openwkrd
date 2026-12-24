// Finds exports nobody imports, imports nobody uses, files nobody loads and functions that exist twice. node tools/deadcode.mjs
import fs from 'fs';import path from 'path';import {transformSync} from 'esbuild';
const files=[];(function walk(d){for(const f of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,f.name);f.isDirectory()?walk(p):/\.js$/.test(f.name)&&files.push(p)}})('src');
// esbuild only takes the comments out here (a regular expression trips over '/*' in comments and strings)
const code=new Map(files.map(f=>[f,transformSync(fs.readFileSync(f,'utf8'),{loader:'js',format:'esm',legalComments:'none',treeShaking:false}).code]));const extra=['qa','tools'].flatMap(d=>fs.readdirSync(d).filter(f=>/\.m?js$/.test(f)).map(f=>fs.readFileSync(d+'/'+f,'utf8'))).join('\n')+fs.readFileSync('index.html','utf8');
const W=n=>new RegExp('(?<![\\w$])'+n.replace(/\$/g,'\\$')+'(?![\\w$])','g'),count=(s,n)=>(s.match(W(n))||[]).length;
const used=new Map(),loaded=new Set();const ref=(f,n)=>{if(!used.has(f))used.set(f,new Set());used.get(f).add(n)};
for(const[f,s]of code){const at=m=>path.normalize(path.join(path.dirname(f),m));
  for(const m of s.matchAll(/(?:import|export)\s*(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\}|\*\s*as\s+([\w$]+)|\*)?\s*(?:from\s*)?['"](\.[^'"]+)['"]/g)){const t=at(m[4]);loaded.add(t);if(m[1])ref(t,'default');if(m[3]){for(const q of s.matchAll(new RegExp('(?<![\\w$])'+m[3]+'\\.([\\w$]+)','g')))ref(t,q[1])}else if(!m[1]&&!m[2])ref(t,'*');for(const q of(m[2]||'').split(',')){const n=q.trim().split(/\s+as\s+/)[0];if(n)ref(t,n)}}
  for(const m of s.matchAll(/import\(\s*['"](\.[^'"]+)['"]/g)){loaded.add(at(m[1]));ref(at(m[1]),'*')}}
console.log('== files nobody loads');for(const f of files)if(!loaded.has(f)&&!extra.includes(f)&&!extra.includes(path.basename(f)))console.log('  ',f);
console.log('== exports used nowhere else');for(const[f,s]of code){const u=used.get(f)||new Set();if(u.has('*'))continue;const names=[...s.matchAll(/export\s+(?:async\s+)?(?:const|let|function\*?|class)\s*([\w$]+)/g)].map(m=>m[1]);for(const m of s.matchAll(/export\s*\{([^}]*)\}(?!\s*from)/g))for(const q of m[1].split(','))if(q.trim())names.push(q.trim().split(/\s+as\s+/).pop());
  for(const n of names)if(!u.has(n)&&!count(extra,n))console.log('  ',f,n,count(s,n)>2?'(only inside the file)':'DEAD')}
console.log('== imports not used');for(const[f,s]of code)for(const m of s.matchAll(/import\s*(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\}|\*\s*as\s+([\w$]+))?\s*from\s*['"][^'"]+['"]/g)){const ns=[m[1],m[3],...(m[2]||'').split(',').map(q=>q.trim().split(/\s+as\s+/).pop())].filter(Boolean);for(const n of ns)if(count(s,n)<2)console.log('  ',f,n)}
console.log('== top level names never used');for(const[f,s]of code)for(const m of s.matchAll(/^(?:const|let|function\*?)\s+([\w$]+)/gm))if(count(s,m[1])<2)console.log('  ',f,m[1]);
console.log('== same function text in several places');const seen=new Map();for(const[f,s]of code)for(const m of s.matchAll(/(?:const|,|let)\s*([\w$]+)\s*=\s*(\([^()]*\)|[\w$]+)\s*=>\s*([^\n;]{28,}?)(?=;|\n)/g)){const k=(m[2]+'=>'+m[3]).replace(/\s+/g,'');if(!seen.has(k))seen.set(k,[]);seen.get(k).push(f+':'+m[1])}
for(const[k,l]of seen)if(l.length>1)console.log('  ',l.length+'x',k.slice(0,90),'|',l.join(' '));
