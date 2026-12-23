// Device-independent input. UI (touch), keyboard and gamepad all write here; gameplay only reads.
// Analog: move.x/.y (-1..1, y+ = forward), look.dx/.dy (radians accumulated this frame), steer/gas/brake (vehicles).
// Buttons: jump sprint crouch enter fire aim reload next prev interact handbrake horn gas brake radio lookback view cover phone map pause siren
export class Input{
  constructor(){this.move={x:0,y:0};this.look={dx:0,dy:0};this.steer=0;this.held=new Set();this._p=new Set();this._r=new Set();this.keys=new Set();this.touchMove=null;this.touchSteer=null;this.lastDevice='touch';this.locked=0;this._kb()}
  down(b){if(!this.held.has(b)){this.held.add(b);this._p.add(b)}}
  up(b){if(this.held.delete(b))this._r.add(b)}
  tap(b){this._p.add(b)}                       // one-frame press
  is(b){return !this.locked&&this.held.has(b)}
  pressed(b){return !this.locked&&this._p.has(b)}
  released(b){return this._r.has(b)}
  /** nitro has no key of its own: Shift sprints on foot and boosts in a car */
  nitro(){return this.is('nitro')||this.lastDevice==='kb'&&this.is('sprint')}
  addLook(dx,dy){if(!this.locked){this.look.dx+=dx;this.look.dy+=dy}}
  lock(){this.locked++;this.held.clear()} unlock(){this.locked=Math.max(0,this.locked-1)}   // cutscenes, menus
  _kb(){const M={Space:'jump',ShiftLeft:'sprint',ShiftRight:'sprint',KeyC:'crouch',KeyF:'enter',KeyR:'reload',KeyE:'interact',KeyQ:'next',KeyH:'horn',Tab:'phone',KeyM:'map',Escape:'pause',KeyG:'siren',KeyX:'radio',KeyV:'lookback',KeyB:'view'};
    addEventListener('keydown',e=>{if(e.repeat||/INPUT|TEXTAREA/.test(e.target.tagName||''))return;this.lastDevice='kb';this.keys.add(e.code);if(M[e.code]){this.down(M[e.code]);if(e.code==='Tab'||e.code==='Space')e.preventDefault()}});
    addEventListener('keyup',e=>{this.keys.delete(e.code);if(M[e.code])this.up(M[e.code])});
    addEventListener('blur',()=>{this.keys.clear();this.held.clear()})}
  begin(){ // called at frame start: merge sources
    const k=this.keys,ax=(a,b)=>(k.has(a)?1:0)-(k.has(b)?1:0);let x=ax('KeyD','KeyA')||ax('ArrowRight','ArrowLeft'),y=ax('KeyW','KeyS')||ax('ArrowUp','ArrowDown');
    const l=Math.hypot(x,y)||1;x/=Math.max(1,l);y/=Math.max(1,l);
    if(this.touchMove&&(this.touchMove.x||this.touchMove.y)){x=this.touchMove.x;y=this.touchMove.y}
    if(this.locked){x=y=0}this.move.x=x;this.move.y=y;
    this.steer=this.locked?0:(this.touchSteer!=null&&this.touchSteer!==0?this.touchSteer:x);
    this.gas=this.is('gas')?1:Math.max(0,this.lastDevice==='kb'?y:0);this.brake=this.is('brake')?1:Math.max(0,this.lastDevice==='kb'?-y:0)}
  end(){this._p.clear();this._r.clear();this.look.dx=this.look.dy=0}
}
