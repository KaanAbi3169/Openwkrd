// Tiny DOM helpers. el('div.cls#id',{props},children…); T/S/H/K write to the DOM only when a value changed.
export function el(sel,p,...kids){const m=sel.match(/^[\w]+/),e=document.createElement(m?m[0]:'div');for(const x of sel.slice(m?m[0].length:0).match(/[.#][\w-]+/g)||[])x[0]==='.'?e.classList.add(x.slice(1)):e.id=x.slice(1);
  if(p)for(const k in p){const v=p[k];if(v==null)continue;if(k==='html')e.innerHTML=v;else if(k==='style')e.style.cssText=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k in e)e[k]=v;else e.setAttribute(k,v)}
  for(const c of kids.flat())if(c!=null&&c!==false)e.append(c);return e}
export const T=(e,v)=>{v=String(v);if(e._t!==v){e._t=v;e.textContent=v}};
export const H=(e,v)=>{v=!v;if(e._h!==v){e._h=v;e.hidden=v}};              // show when v
export const K=(e,c,v)=>{const k='_c'+c;v=!!v;if(e[k]!==v){e[k]=v;e.classList.toggle(c,v)}};
export const S=(e,k,v)=>{const q='_s'+k;if(e[q]!==v){e[q]=v;k[0]==='-'?e.style.setProperty(k,v):e.style[k]=v}};
export const X=(e,v)=>{v=Math.round(Math.max(0,Math.min(1,v||0))*200)/200;S(e,'transform','scaleX('+v+')')};
export const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
