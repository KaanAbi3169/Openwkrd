// One shared flow field around the player so hunters find their way round blocks and into alleys. Built incrementally (a few cells per frame), no allocations.
// createField(G) -> {want() ask for upkeep this frame, update(), dir(x,z,out)->bool  out={x,z} next waypoint on the shortest way to the player}
const N=80,CELL=1.4,R=.36,NB=[[1,0,10],[-1,0,10],[0,1,10],[0,-1,10],[1,1,14],[1,-1,14],[-1,1,14],[-1,-1,14]];
export function createField(G){
  const make=()=>({x0:0,z0:0,d:new Uint16Array(N*N),ok:false});let cur=make(),nxt=make();const solid=new Uint8Array(N*N),queue=new Uint16Array(N*N*4),inQ=new Uint8Array(N*N);
  let head=0,tail=0,count=0,busy=false,wanted=0,px=1e9,pz=1e9,y=0,hit=false,tx=0,tz=0,doneT=-9;
  const probe=b=>{if(hit||b.y1<=y+.5||b.y0>=y+1.6)return;const dx=tx-b.x,dz=tz-b.z;if(Math.abs(dx*b.c-dz*b.s)<=b.hx+R&&Math.abs(dx*b.s+dz*b.c)<=b.hz+R)hit=true};
  const isSolid=(f,k)=>{let s=solid[k];if(!s){tx=f.x0+(k%N+.5)*CELL;tz=f.z0+((k/N|0)+.5)*CELL;hit=false;G.collision.query(tx,tz,R,probe);s=solid[k]=hit?2:1}return s===2};
  const push=k=>{if(inQ[k]||count>=queue.length)return;inQ[k]=1;queue[tail]=k;tail=(tail+1)%queue.length;count++};
  function start(p){const f=nxt;f.x0=p.pos.x-N*CELL/2;f.z0=p.pos.z-N*CELL/2;f.d.fill(65535);f.ok=false;solid.fill(0);inQ.fill(0);head=tail=count=0;px=p.pos.x;pz=p.pos.z;y=p.pos.y;busy=true;const c=(N/2|0)*N+(N/2|0);f.d[c]=0;push(c)}
  function run(n){const f=nxt,d=f.d;while(n-->0&&count){const k=queue[head];head=(head+1)%queue.length;count--;inQ[k]=0;const i=k%N,j=k/N|0,b=d[k];
      for(const [u,v,w] of NB){const a=i+u,c=j+v;if(a<0||c<0||a>=N||c>=N)continue;const m=c*N+a;if(b+w>=d[m]||isSolid(f,m))continue;if(u&&v&&(isSolid(f,j*N+a)||isSolid(f,c*N+i)))continue;d[m]=b+w;push(m)}}
    if(!count){f.ok=true;nxt=cur;cur=f;busy=false;doneT=G.time}}
  return{want(){wanted=G.time+.5},get ready(){return cur.ok},
    update(){if(G.time>wanted)return;const p=G.player;if(!busy){const m=(p.pos.x-px)**2+(p.pos.z-pz)**2;if(!cur.ok||m>9&&G.time-doneT>.5||G.time-doneT>6)start(p)}if(busy)run(220)},
    dir(x,z,out){const f=cur;if(!f.ok)return false;let i=Math.floor((x-f.x0)/CELL),j=Math.floor((z-f.z0)/CELL),any=false;
      for(let s=0;s<3;s++){if(i<0||j<0||i>=N||j>=N)break;let bi=i,bj=j,bd=f.d[j*N+i];for(const [u,v] of NB){const a=i+u,c=j+v;if(a<0||c<0||a>=N||c>=N)continue;if(u&&v&&(f.d[j*N+a]===65535||f.d[c*N+i]===65535)&&s>0)continue;const q=f.d[c*N+a];if(q<bd){bd=q;bi=a;bj=c}}if(bi===i&&bj===j)break;
        if(s===1&&(bi-i!==out.u||bj-j!==out.v))break;out.u=bi-i;out.v=bj-j;i=bi;j=bj;any=true;if(s===1)break}
      if(!any||f.d[j*N+i]===65535)return false;out.x=f.x0+(i+.5)*CELL;out.z=f.z0+(j+.5)*CELL;return true}}}
