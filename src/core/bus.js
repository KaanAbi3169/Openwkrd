// Tiny event bus. on() returns an unsubscribe function. A throwing listener never breaks the frame.
export class Bus{constructor(){this.m=new Map()}
  on(e,f){(this.m.get(e)||this.m.set(e,new Set()).get(e)).add(f);return()=>this.m.get(e).delete(f)}
  once(e,f){const off=this.on(e,d=>{off();f(d)});return off}
  emit(e,d){const s=this.m.get(e);if(s)for(const f of [...s])try{f(d)}catch(x){console.error('[bus '+e+']',x)}}}
