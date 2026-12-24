// Voices. A formant synthesiser in the tradition of Klatt (1980/1990): glottal pulse with jitter, shimmer and breath -> nasal pair -> six resonances,
// a separate noise branch for consonants, German letter-to-sound rules, stress and melody. No recordings, no copied person: a speaker is a set of numbers.
// voiceKit is self-contained (see forge.js): runs in the worker, in time slices, and in Node for the tests.
export function voiceKit(dspKit){
  const SR=24000,D=dspKit(SR),TAU=Math.PI*2,FR=.004,HOP=Math.round(FR*SR),clamp=(x,a,b)=>x<a?a:x>b?b:x;
  /* ---------- German letters -> sounds. One character per sound:
     a A(long) e E i I o O u U q(oe short) Q y(ue short) Y @(schwa) 6(-er) 1(ei) 2(au) 3(eu); p t k b d g f v s z S(sch) Z C(ich) x(ach) h m n N(ng) l r j ?(glottal onset)  ' = stress ---------- */
  const DICT={ich:'iC',hoch:'hOx',cent:'tsent',euro:"'3rO",euros:"'3rOs",kaffee:"k'afe",buch:'bUx',tuch:'tUx',suchen:"z'Ux@n",suche:"z'Ux@",sucht:'zUxt',besuch:"b@z'Ux",sprache:"Spr'Ax@",nächste:"n'eCst@",höchste:"h'QCst@",hoffentlich:"h'of@ntliC",auto:"'2tO",autos:"'2tOs",los:'lOs',groß:'grOs',gut:'gUt',tot:'tOt',rot:'rOt',brot:'brOt',mal:'mAl',tag:'tAk',tage:"t'Ag@",weg:'vek',bringt:'briNkt',ist:'ist',nicht:'niCt',das:'das',was:'vas',es:'es',des:'des',hat:'hat',mit:'mit',man:'man',mann:'man',in:'in',im:'im',am:'am',an:'an',ab:'ap',ob:'op',bin:'bin',bis:'bis',um:'um',zum:'tsum',zur:'tsU6',von:'fon',vom:'fom',vor:'fO6',vorn:'foRn',viel:'fIl',viele:"f'Il@",vier:'fI6',weg:'vek',wer:'vE6',der:'dE6',er:'E6',den:'dEn',dem:'dEm',her:'hE6',mehr:'mE6',sehr:'zE6',wir:'vI6',mir:'mI6',dir:'dI6',ihr:'I6',hier:'hI6',die:'dI',sie:'zI',wie:'vI',nie:'nI',so:'zO',wo:'vO',da:'dA',ja:'jA',na:'nA',du:'dU',zu:'tsU',tu:'tU',ne:'nE',nee:'nE',ey:'1','ey,':'1',hey:'h1',okay:"ok'E",ok:"ok'E",chef:'Sef',handy:"h'endi",baby:"b'Ebi",job:'dSop',cool:'kUl',deal:'dIl',team:'tIm',boss:'bos',cash:'keS',gang:'geN',jungs:'juNs',jung:'juN',junge:"j'uN@",polizei:"polits'1",hallo:"hal'O",moin:'m3n',tach:'tax',tschüss:'tSys',tschüs:'tSys',ciao:'tS2',danke:"d'aNk@",bitte:"b'it@",hilfe:"h'ilf@",digga:"d'iga",alter:"'alt6",bruder:"br'Ud6",mensch:'menS',nein:'n1n',doch:'dox',noch:'nox',nach:'nAx',auch:'2x',dich:'diC',mich:'miC',sich:'ziC',und:'unt',sind:'zint',wird:'viRt',war:'vA',gar:'gA',klar:'klA',jahr:'jA',paar:'pA',geld:'gelt',herr:'heR',frau:'fr2',chaos:"k'Aos",chance:"S'aNs@",garage:"gar'AZ@",ingenieur:"inZenj'Q6",taxi:"t'aksi",hotel:"hot'el",minute:"min'Ut@",minuten:"min'Ut@n",sekunde:"zek'und@",sekunden:"zek'und@n",problem:"probl'Em",moment:"mom'ent",person:"pers'On",kontrolle:"kontr'ol@",papiere:"pap'Ir@",hände:"h'end@",waffe:"v'af@",sofort:"zof'oRt",zurück:"tsur'yk",vielleicht:"fil'1Ct",allein:"al'1n",egal:"eg'Al",kaputt:"kap'ut",idiot:"idj'Ot",genau:"gen'2",heute:"h'3t@",mika:"m'Ika",ede:"'Ed@",hilde:"h'ild@",jo:'jO',varro:"v'aro",bordstein:"b'oRtSt1n",falkenhorst:"f'alk@nhoRst",kralle:"kr'al@",bronko:"br'oNko",voltage:"v'olt@tS",brandl:"br'and@l",wow:'v2',shit:'Sit',sorry:"s'ori",stopp:'Stop',stop:'Stop',boah:'bO6',äh:'Q',ähm:'Qm',hm:'hm',hmm:'hm',pst:'pst',tss:'ts',ah:'A',aah:'A',oh:'O',au:'2',autsch:'2tS',aua:"'2a",hä:'he',puh:'pU',uff:'uf',ha:'ha',haha:"hah'a",ach:'ax'};
  const NUM=['null','eins','zwei','drei','vier','fünf','sechs','sieben','acht','neun','zehn','elf','zwölf'],TEN=['','zehn','zwanzig','dreißig','vierzig','fünfzig','sechzig','siebzig','achtzig','neunzig'];
  const num=n=>{n=Math.floor(n);if(n<=12)return NUM[n];if(n<20)return NUM[n-10].replace('sechs','sech').replace('sieben','sieb')+'zehn';if(n<100){const e=n%10,z=TEN[n/10|0];return e?(e===1?'ein':NUM[e])+'und'+z:z}if(n<1000)return(n<200?'ein':NUM[n/100|0])+'hundert'+(n%100?num(n%100):'');if(n<1e6)return(n<2000?'ein':num(n/1000))+'tausend'+(n%1000?num(n%1000):'');return num(n/1e6)+' millionen '+(n%1e6?num(n%1e6):'')};
  const VOW='aeiouäöüy',isV=c=>c&&VOW.includes(c);
  function word(w){const d=DICT[w];if(d)return d;let s='',i=0;const pre=/^(be|ge|ver|er|ent|zer|emp|miss)(?=[bcdfghjklmnpqrstvwxyzß][aeiouäöülrsch])/.exec(w),n=w.length;
    let syll=(w.match(/[aeiouäöüy]+/g)||[]).length,start=pre&&syll>1?pre[1].length:0,stress=false;const end=/(ieren|iert|tion|ei|ur|ent|ant|ität|ell|al|iv)$/.exec(w);const late=end&&syll>2&&!pre?end.index:-1;
    const put=(p,v)=>{if(v&&!stress&&i>=start&&(late<0||i>=late)&&p[0]!=='@'){s+="'";stress=true}s+=p};
    if(pre&&start){const q={be:'b@',ge:'g@',ver:'fe6',er:'e6',ent:'ent',zer:'tse6',emp:'emp',miss:'mis'}[pre[1]];s+=q;i=start}
    while(i<n){const c=w[i],a=w[i+1]||'',b=w[i+2]||'',r=w.slice(i),fin=i===n-1,pv=isV(w[i-1]);
      if(isV(c)){
        // schwa endings
        if(c==='e'&&stress){if(/^e(n|m|l|s|t|st|nd|ns|ln|rn)?$/.test(r)||/^e(l|n)(?=[bdfgklmnstvwz])/.test(r)&&s.length>2){if(r[1]==='r'){s+='6';i+=2;continue}s+='@';i++;continue}if(/^er($|s$|n$|e|t$|st$|[bdfgkmnpstvwz])/.test(r)&&!/^er[aeiouäöü]/.test(r)){s+='6';i+=2;continue}if(/^er[aeiouäöü]/.test(r)){s+='@';i++;continue}}
        if(/^(ei|ai|ey|ay)/.test(r)){put('1',1);i+=2;continue}if(/^au/.test(r)){put('2',1);i+=2;continue}if(/^(eu|äu)/.test(r)){put('3',1);i+=2;continue}if(/^ieh?/.test(r)){put('I',1);i+=r[2]==='h'&&!isV(r[3])?3:2;if(w[i]==='r'&&!isV(w[i+1])){s+='6';i++}continue}
        let l=1,long=false;if(a===c&&'aeo'.includes(c)){long=true;l=2}else if(a==='h'&&!isV(b)||a==='h'&&isV(b)&&c!=='e'){long=true;l=2}
        const nx=w[i+l]||'',n2=w[i+l+1]||'';if(!long){if(!nx)long=c!=='e';else if(isV(nx))long=true;else if(!isV(nx)&&isV(n2)&&nx!=='x')long=true;else if(nx==='ß')long=true;else if(!n2&&'bdglrmnst'.includes(nx)&&syll===1&&n>2)long=true;else if(/^(ch)[aeiou]/.test(w.slice(i+l))&&'uü'.includes(c))long=true}
        if(/^(sch|ch|ck|ng|nk|tz|ss|pf|x)/.test(w.slice(i+l))&&!(c==='u'&&/^ch/.test(w.slice(i+l))&&isV(w[i+l+2])))long=false;if(syll>2&&stress&&long&&i<n-2)long=c==='o'||c==='u'||c==='i'?false:long;
        const M=long?{a:'A',e:'E',i:'I',o:'O',u:'U','ä':'e','ö':'Q','ü':'Y',y:'Y'}:{a:'a',e:'e',i:'i',o:'o',u:'u','ä':'e','ö':'q','ü':'y',y:'y'};put(M[c],1);i+=l;
        if(w[i]==='r'&&!isV(w[i+1])&&w[i+1]!=='r'){s+=long?'6':'R';i++}continue}
      if(/^sch/.test(r)){s+='S';i+=3;continue}if(/^chs/.test(r)&&pv){s+='ks';i+=3;continue}
      if(/^ch/.test(r)){s+=pv?/[aou]/.test(w[i-1])&&!/(eu|äu)$/.test(w.slice(0,i))?'x':'C':/^ch[aou]|^chr/.test(r)?'k':'C';i+=2;continue}
      if(/^tsch/.test(r)){s+='tS';i+=4;continue}if(/^(sp|st)/.test(r)&&(i===0||i===start&&start)){s+='S'+a;i+=2;continue}if(/^ng/.test(r)){s+='N';i+=2;continue}if(/^nk/.test(r)){s+='Nk';i+=2;continue}
      if(/^ck/.test(r)){s+='k';i+=2;continue}if(/^ph/.test(r)){s+='f';i+=2;continue}if(/^qu/.test(r)){s+='kv';i+=2;continue}if(/^tz/.test(r)){s+='ts';i+=2;continue}if(/^th/.test(r)){s+='t';i+=2;continue}if(/^dt/.test(r)){s+='t';i+=2;continue}
      if(/^tion/.test(r)){s+="tsj'On";stress=true;i+=4;continue}if(/^ig($|s|k|t|st)/.test(w.slice(i-1))&&c==='g'){s+='C';i++;continue}
      let l=a===c?2:1;const last=i+l>=n||!isV(w[i+l])&&!'lrnmw'.includes(w[i+l]);
      const m={b:last?'p':'b',d:last?'t':'d',g:last?'k':'g',c:'k',f:'f',h:pv&&!isV(a)?'':pv&&a==='e'?'':'h',j:'j',k:'k',l:'l',m:'m',n:'n',p:'p',r:'r',s:isV(a)&&l===1&&(i===0||pv||'lmnr'.includes(w[i-1]))?'z':'s',t:'t',v:'f',w:'v',x:'ks',z:'ts','ß':'s'}[c];s+=m===undefined?'':m;i+=l}
    if(!stress){const k=s.search(/[aAeEiIoOuUqQyY123]/);if(k>=0)s=s.slice(0,k)+"'"+s.slice(k)}return s}
  const FUNC=new Set('der die das den dem des ein eine einen einem einer und oder aber ist bin bist sind war hat habe hab ich du er sie es wir ihr mich dich sich mir dir ihm ihn uns euch in im an am auf aus bei mit nach von vom zu zum zur für um so da dass wenn als wie mal ja doch noch nur auch schon denn man mein dein sein'.split(' '));
  /** text -> phrases [{words:[{p,acc}],end}] */
  function parse(text){const t=String(text).toLowerCase().replace(/[„“"»«()*_\[\]]/g,' ').replace(/(\d)[.](\d{3})/g,'$1$2').replace(/€/g,' euro ').replace(/%/g,' prozent ').replace(/&/g,' und ').replace(/\d+/g,m=>' '+num(+m)+' ').replace(/[’'`]/g,'').replace(/…|\.{2,}/g,' … ').replace(/\s[-–—]\s|[–—]/g,' , ').replace(/-/g,' ');
    const out=[];let cur=[];const end=e=>{if(cur.length){out.push({words:cur,end:e});cur=[]}else if(out.length&&(e==='!'||e==='?'))out[out.length-1].end=e};
    for(const m of t.matchAll(/[a-zäöüß]+|[.,!?;:…]/g)){const w=m[0];if(/[.,!?;:…]/.test(w)){end(w);continue}cur.push({w,p:word(w),acc:!FUNC.has(w)});if(cur.length>=11&&cur[cur.length-1].acc)end('')}end('.');return out}
  /* ---------- sounds: F1 F2 F3 (male tract), length ms, ... ---------- */
  const Vt={a:[730,1330,2480,88],A:[760,1230,2480,165],e:[560,1800,2520,85],E:[385,2180,2780,150],i:[400,1950,2560,72],I:[285,2230,2980,140],o:[570,1010,2450,85],O:[400,790,2430,155],u:[410,1040,2330,74],U:[305,820,2280,145],q:[520,1480,2320,86],Q:[385,1520,2230,150],y:[390,1620,2270,74],Y:[290,1680,2150,140],'@':[470,1500,2480,52],6:[600,1330,2430,72],R:[540,1240,2380,52]};
  const Di={1:['a',[420,1930,2560],175],2:['a',[430,950,2400],180],3:['o',[410,1800,2450],180]};
  // consonants: kind, locus F1 F2 F3, pull k (0 = own place, 1 = takes the vowel's), ms, noise [fc,bw,g, fc2,bw2,g2], noise level
  const Ct={p:['p',250,850,2300,.55,85,[900,1400,1,4200,5000,.4],.5],b:['b',250,850,2300,.55,68,[900,1400,1,4200,5000,.4],.28],t:['p',260,1750,2650,.35,78,[4300,2200,1,6400,3000,.8],.75],d:['b',260,1750,2650,.35,55,[4000,2200,1,6200,3000,.6],.35],k:['p',260,1700,2150,.75,84,[2000,900,1,4000,2500,.35],.75],g:['b',260,1700,2150,.75,60,[1900,900,1,3900,2500,.3],.36],
    f:['f',300,1050,2300,.6,92,[1500,2600,.35,6900,6000,1],.3],s:['f',300,1720,2650,.35,98,[5300,1500,1,7900,2400,.9],.72],S:['f',290,1650,2400,.35,102,[2650,700,1,4300,1800,.7],.85],C:['f',280,2050,2850,.45,78,[3250,750,1,5200,2200,.4],.55],x:['f',420,1150,2350,.75,82,[1250,500,1,3500,1500,.22],.5],h:['h',0,0,0,1,52,null,0],
    v:['v',290,1100,2250,.55,52,[1500,2600,.4,6500,6000,1],.09],z:['v',280,1720,2650,.35,64,[5300,1500,1,7900,2400,.9],.3],Z:['v',280,1650,2400,.35,66,[2650,700,1,4300,1800,.7],.35],j:['g',275,2180,2950,.2,55,null,0],l:['g',350,1580,2700,.35,56,null,0],r:['r',480,1180,2350,.5,56,[1150,600,1,2900,1600,.25],.12],
    m:['n',280,1000,2250,.45,64,null,0,900],n:['n',280,1650,2650,.35,58,null,0,1500],N:['n',280,1900,2300,.65,66,null,0,2700],'?':['?',0,0,0,1,26,null,0]};
  /** moods: semitones up, melody width, speed, tension -1..1, level, tremble */
  const MOODS={neutral:[0,1,1,0,1,0],calm:[-.6,.8,.95,-.15,.8,0],friendly:[1.2,1.25,1.02,0,1,0],happy:[2.2,1.5,1.06,.1,1.1,0],annoyed:[1.2,1.25,1.05,.35,1.25,0],angry:[3.4,1.5,1.1,.7,1.7,0],shout:[7,1.35,.98,1,2.4,.1],scared:[5.5,1.3,1.18,.35,1.4,.9],sad:[-1.4,.6,.86,-.45,.7,.25],whisper:[0,.7,.96,-1,.35,0],tired:[-1.6,.6,.84,-.35,.75,0],pain:[3,.8,.85,.5,1.2,.7],threat:[-1.6,.75,.88,.4,1.05,0],hurry:[1.8,1.15,1.22,.2,1.2,0]};
  /** default speaker; every field may be overridden */
  const BASE={f0:112,range:1,tract:1,oq:.6,tilt:6,breath:.05,rough:.25,creak:.1,rate:1,nasal:0,wob:.3,f1:1,f3:1,seed:1};
  /* ---------- frame tracks -> sound ---------- */
  const mk=(n,v=0)=>new Float32Array(n).fill(v);
  function tracks(n){return{n,f0:mk(n,110),av:mk(n),ah:mk(n),af:mk(n),f1:mk(n,500),f2:mk(n,1500),f3:mk(n,2500),nz:mk(n),b1:mk(n,1),oq:mk(n,.6),tl:mk(n,9),ro:mk(n),n1:mk(n,3000),w1:mk(n,1500),g1:mk(n,0),n2:mk(n,6000),w2:mk(n,3000),g2:mk(n,0),zz:mk(n,1500)}}
  function* synth(P,T,R){const n=T.n*HOP,o=new Float32Array(n),K=P.tract;const F4=3450*K,F5=4350*K,F6=5400*K,F7=6900*K;
    const y=new Float64Array(24),co=new Float64Array(36);let ph=R()*.9,jit=0,shim=1,alt=1,tl=0,lp1=0,fl=0,zx1=0,zx2=0,hp=0,hx=0,px=0;const nb=new Float64Array(8);let brown=0,per=0;
    const res=(k,f,b)=>{f=Math.min(f,SR*.47);const r=Math.exp(-Math.PI*b/SR),c=-r*r,q=2*r*Math.cos(TAU*f/SR);co[k*3]=1-q-c;co[k*3+1]=q;co[k*3+2]=c};
    for(let i=0;i<T.n;i++){const j=Math.min(T.n-1,i+1),f0=T.f0[i],f0b=T.f0[j],av0=T.av[i],av1=T.av[j],ah0=T.ah[i],ah1=T.ah[j],af0=T.af[i],af1=T.af[j],oq=T.oq[i],ro=P.rough+T.ro[i],b1=T.b1[i],nz=T.nz[i];
      const op=1+.35*(av1<.02?1:0);res(0,T.f1[i]*K*P.f1,(62+T.f1[i]*.045)*b1*op);res(1,T.f2[i]*K,(80+T.f2[i]*.018)*op*(1+nz*.6));res(2,T.f3[i]*K*P.f3,(115+T.f3[i]*.018)*op*(1+nz*.6));res(3,F4,260*op);res(4,F5,330*op);res(5,F6,480);res(6,F7,700);
      // nasal pole and zero: cancel each other unless the velum is open
      res(7,280*K,110);const zf=280+(T.zz[i]-280)*nz,zb=110+140*nz;res(8,zf*K,zb);const z0=1/co[24],z1=-co[25]/co[24],z2=-co[26]/co[24];
      const a=Math.exp(-TAU*Math.max(350,6200-T.tl[i]*370)/SR);
      const nf=(f,b,k)=>{f=Math.min(f,SR*.46);const r=Math.exp(-Math.PI*Math.min(b,SR*.3)/SR);nb[k]=2*r*Math.cos(TAU*f/SR);nb[k+1]=-r*r;nb[k+2]=(1-r)*Math.sqrt(1-2*r*Math.cos(2*TAU*f/SR)+r*r)};nf(T.n1[i],T.w1[i],0);const g1=T.g1[i],g2=T.g2[i];const c0=nb[0],c1=nb[1],c2=nb[2];nf(T.n2[i],T.w2[i],0);const d0=nb[0],d1=nb[1],d2=nb[2];
      for(let s=0;s<HOP;s++){const u=s/HOP,f=(f0+(f0b-f0)*u)*(1+jit),dt=f/SR;ph+=dt;if(ph>=1){ph-=1;per++;alt=-alt;jit=ro*.028*R.g()+P.creak*.05*alt*(f0<P.f0*.82?1:.15);shim=1+ro*.16*R.g()-(P.creak*(f0<P.f0*.82?.4:.05)*(alt>0?1:0))}
        // glottal flow derivative (open phase u^2-u^3), sharp closure smoothed by a band-limited step
        let g=0;if(ph<oq){const x=ph/oq;g=2*x-3*x*x}const e=ph-oq;if(e>=0&&e<dt){const q=e/dt;g+=-(1-q)*(1-q)*.5*1}else if(e<0&&e>-dt){const q=-e/dt;g+=(1-q)*(1-q)*.5}
        lp1=g+(lp1-g)*a;const wn=R()*2-1;brown+=(wn-brown)*.55;const nn=wn*.6+brown*.4;
        const av=av0+(av1-av0)*u,ah=ah0+(ah1-ah0)*u,af=af0+(af1-af0)*u;let x=lp1*av*shim+nn*(ah+P.breath*av*.6)*(ph<oq?1:.45)*.42;
        // nasal zero, nasal pole
        const zy=z0*x+z1*zx1+z2*zx2;zx2=zx1;zx1=x;x=zy;
        for(const k of [7,0,1,2,3,4,5,6]){const v=co[k*3]*x+co[k*3+1]*y[k*2]+co[k*3+2]*y[k*2+1];y[k*2+1]=y[k*2];y[k*2]=v;x=v}
        // consonant noise beside the tract, modulated by the voice when both sound
        let fr=0;if(af>.0005){const w=(R()*2-1)*af*(av>.05?(ph<oq?1.25:.45):1),p1=c2*w+c0*y[18]+c1*y[19];y[19]=y[18];y[18]=p1;const p2=d2*w+d0*y[20]+d1*y[21];y[21]=y[20];y[20]=p2;fr=(p1*g1+p2*g2)*(P.fric||1.25)}else{y[18]*=.9;y[19]*=.9;y[20]*=.9;y[21]*=.9}
        const v=x+fr;hp=.994*(hp+v-hx);hx=v;o[i*HOP+s]=hp}
      if((i&127)===127)yield}
    void fl;void tl;void px;return o}
  /** target approximation: two one-pole steps, time constant tau s (undershoot and co-articulation come for free) */
  const approach=(a,tau)=>{const k=1-Math.exp(-FR/(tau*.5));let x=a[0],y=a[0];for(let i=0;i<a.length;i++){x+=(a[i]-x)*k;y+=(x-y)*k;a[i]=y}return a};
  /** the phonetic plan of one phrase */
  function plan(ph,P,mood,R,last){const M=MOODS[mood]||MOODS.neutral,rate=P.rate*M[2]*1.04,seg=[];const W=ph.words;let nuc=-1;for(let i=W.length-1;i>=0;i--)if(W[i].acc){nuc=i;break}if(nuc<0)nuc=W.length-1;
    W.forEach((w,wi)=>{const p=w.p;let st=false,first=true;for(let i=0;i<p.length;i++){const c=p[i];if(c==="'"){st=true;continue}if(Vt[c]||Di[c]){if(first&&(wi===0||w.acc)&&(i===0||p[i-1]==="'"&&i===1))seg.push({c:'?',wi});seg.push({c,v:1,st:st||p.indexOf("'")<0&&w.acc,acc:w.acc&&(st||p.indexOf("'")<0),nuc:wi===nuc&&(st||p.indexOf("'")<0),wi});st=false;first=false}else if(Ct[c]){seg.push({c,wi,on:st||first});first=false}}if(seg.length)seg[seg.length-1].we=true});
    if(!seg.length)return null;
    // lengths
    const n=seg.length;let lv=-1;for(let i=n-1;i>=0;i--)if(seg[i].v){lv=i;break}
    seg.forEach((s,i)=>{const nx=seg[i+1],pr=seg[i-1];if(s.v){let d=Di[s.c]?Di[s.c][2]:Vt[s.c][3];d*=s.acc?1.12:s.st?.95:.72;if(s.nuc)d*=1.12;if(i>=lv)d*=ph.end===','?1.25:1.42;if(nx&&!nx.v&&'ptkfsSCx'.includes(nx.c))d*=.86;s.d=d}else{let d=Ct[s.c][5];const af=pr&&'tp'.includes(pr.c)&&'sSfC'.includes(s.c);if(pr&&!pr.v&&pr.c!=='?')d*=af?.95:.72;if(nx&&!nx.v)d*=af||'tp'.includes(s.c)&&'sSf'.includes(nx.c)?.9:.8;if(!s.on)d*=.86;if(i>lv)d*=1.2;s.d=d}s.d*=(1+.09*R.g())/rate;s.d=Math.max(s.v?34:20,s.d)});
    const lead=.05,tail=last?.16:.07;let t=lead;for(const s of seg){s.t0=t;t+=s.d/1000;s.t1=t}const N=Math.ceil((t+tail)/FR),T=tracks(N);
    // commands
    const nextV=i=>{for(let k=i+1;k<n;k++)if(seg[k].v)return seg[k];return null},prevV=i=>{for(let k=i-1;k>=0;k--)if(seg[k].v)return seg[k];return null};const Ft=s=>Di[s.c]?Vt[Di[s.c][0]]:Vt[s.c],Fe=s=>Di[s.c]?Di[s.c][1]:Vt[s.c];
    const set=(a,t0,t1,v)=>{const i0=Math.max(0,Math.round(t0/FR)),i1=Math.min(N,Math.round(t1/FR));for(let i=i0;i<i1;i++)a[i]=v};const ten=M[3],lev=M[4],ADV=.022,whisper=mood==='whisper';
    const oq=clamp(P.oq-.14*ten,.36,.85),tl=clamp(P.tilt-6.5*ten,0,14);T.oq.fill(oq);T.tl.fill(tl);const open=1+.1*Math.max(0,ten);
    let f0First=null;seg.forEach((s,i)=>{const e0=s.t0-ADV,e1=s.t1-ADV;let f;if(s.v){f=Ft(s);const A=(s.acc?1:s.st?.9:.74)*(s.c==='@'?.8:1)*(s.nuc?1.06:1);set(T.av,s.t0,s.t1,A);if(Di[s.c]){const m=s.t0+(s.t1-s.t0)*.46-ADV,g=Fe(s);set(T.f1,e0,m,f[0]*open);set(T.f2,e0,m,f[1]);set(T.f3,e0,m,f[2]);set(T.f1,m,e1,g[0]*open);set(T.f2,m,e1,g[1]);set(T.f3,m,e1,g[2])}else{set(T.f1,e0,e1,f[0]*open*(s.acc?1:.95));set(T.f2,e0,e1,f[1]);set(T.f3,e0,e1,f[2])}
        const nn=seg[i+1];if(nn&&Ct[nn.c]&&Ct[nn.c][0]==='n')set(T.nz,s.t1-.045,s.t1,.35)}
      else{const C=Ct[s.c],k=C[0],nv=nextV(i),pv=prevV(i),V=nv&&seg[i+1]===nv?Ft(nv):pv&&seg[i-1]===pv?Fe(pv):nv?Ft(nv):pv?Fe(pv):Vt['@'];const pull=C[4],F1=C[1]||V[0],F2=C[2]?C[2]+(V[1]-C[2])*pull:V[1],F3=C[3]?C[3]+(V[2]-C[3])*pull*.8:V[2];
        set(T.f1,e0,e1,F1);set(T.f2,e0,e1,F2);set(T.f3,e0,e1,F3);const N1=(t0,t1,g)=>{const q=C[6],z=P.tract;set(T.n1,t0,t1,(s.c==='k'||s.c==='g'?clamp(V[1]*1.08,1050,2700):q[0])*(.45+.55*z));set(T.w1,t0,t1,q[1]);set(T.g1,t0,t1,q[2]);set(T.n2,t0,t1,q[3]*(.45+.55*z));set(T.w2,t0,t1,q[4]);set(T.g2,t0,t1,q[5]);set(T.af,t0,t1,C[7]*g)};
        const pc=seg[i-1],nc=seg[i+1];
        if(k==='p'){const cl=s.t1-.012;N1(cl,s.t1,1);const asp=nc&&nc.v?(s.on?.042:.02)*(s.c==='k'?1.2:1):nc?.0:.05;if(asp&&!(pc&&pc.c==='S'||pc&&pc.c==='s')){set(T.ah,s.t1,s.t1+asp,.5);set(T.av,s.t1,s.t1+asp*.75,0);s.asp=asp}else if(!nc)N1(s.t1,s.t1+.03,.35)}
        else if(k==='b'){set(T.av,s.t0,s.t1-.008,pc&&(pc.v||'mnNlrvz'.includes(pc.c))?.16:.05);set(T.tl,s.t0,s.t1-.008,14);N1(s.t1-.009,s.t1+.003,.8)}
        else if(k==='f'){N1(s.t0+.004,s.t1-.002,1);set(T.ah,s.t0,s.t1,.05)}
        else if(k==='v'){set(T.av,s.t0,s.t1,.42);N1(s.t0,s.t1,1)}
        else if(k==='h'){set(T.ah,s.t0,s.t1,.62);set(T.av,s.t0,s.t1,pv&&seg[i-1]===pv?.25:0);set(T.b1,s.t0,s.t1,2.4)}
        else if(k==='g'){set(T.av,s.t0,s.t1,s.c==='l'?.62:.66)}
        else if(k==='r'){const vl=pc&&'ptkfsS'.includes(pc.c);set(T.av,s.t0,s.t1,vl?.3:.5);N1(s.t0,s.t1,vl?2.6:1.2);set(T.b1,s.t0,s.t1,1.7)}
        else if(k==='n'){set(T.av,s.t0,s.t1,.52);set(T.nz,s.t0-.01,s.t1+.012,1);set(T.zz,s.t0-.05,s.t1+.03,C[8]);set(T.b1,s.t0,s.t1,1.25)}
        else if(k==='?'){set(T.av,s.t0,s.t1,i?.12:0);set(T.ro,s.t0,s.t1+.015,1.2)}}});
    // aspiration overrides the vowel's start
    seg.forEach((s,i)=>{if(s.asp){set(T.av,s.t1,s.t1+s.asp*.8,0);set(T.ah,s.t1,s.t1+s.asp,.5*(s.c==='k'?1.1:1))}});
    // melody in semitones: declination, accents, boundary
    const st=mk(N),q=ph.end==='?'&&!/^(w|vO|vA)/.test(W[0].w.replace(/^(wer|was|wie|wo|wann|warum|wieso|welche|wohin)/,'w')),wq=ph.end==='?',ex=ph.end==='!',rg=P.range*M[1];const T0=lead,T1=t;for(let i=0;i<N;i++){const u=clamp((i*FR-T0)/Math.max(.4,T1-T0),0,1);st[i]=rg*(1.6-3.2*u)}
    seg.forEach(s=>{if(!s.acc)return;const h=rg*(s.nuc?(q?-1.5:ex?5.2:3.6):2.1+1.1*R.g()*.5);const c=s.t0+(s.t1-s.t0)*(s.nuc?.35:.55);for(let i=0;i<N;i++){const x=(i*FR-c)/(i*FR<c?.085:.12);st[i]+=h*Math.exp(-x*x)}});
    const ls=seg[lv]||seg[n-1];for(let i=0;i<N;i++){const x=clamp((i*FR-ls.t0)/Math.max(.08,ls.t1-ls.t0),0,1.4);if(q)st[i]+=rg*6.5*x*x*.75;else if(wq)st[i]+=rg*1.6*x-0;else if(ph.end===','||ph.end==='')st[i]+=rg*2*x;else if(ph.end==='…')st[i]+=0;else st[i]-=rg*(ex?2.4:3)*x}
    const wo=D.drift(R,.28),w2=D.drift(R,.07);for(let i=0;i<N;i++){const x=i*FR;T.f0[i]=P.f0*Math.pow(2,(M[0]+st[i]+P.wob*(wo(x)*.9+w2(x)*.35)+M[5]*.9*Math.sin(TAU*6.4*x+wo(x)*2))/12)}
    // micro melody: obstruents pull the voice down
    seg.forEach(s=>{if(!s.v&&Ct[s.c]&&'bvfp'.includes(Ct[s.c][0])){const i0=Math.round(s.t0/FR),i1=Math.round((s.t1+.02)/FR);for(let i=i0;i<i1&&i<N;i++)T.f0[i]*=.965}});
    approach(T.f0,.05);approach(T.f1,.026);approach(T.f2,.036);approach(T.f3,.036);approach(T.nz,.018);approach(T.b1,.02);approach(T.tl,.02);approach(T.ah,.01);approach(T.g1,.006);approach(T.g2,.006);
    // level: fast up, a little slower down; phrase arc
    let a=0;const up=1-Math.exp(-FR/.009),dn=1-Math.exp(-FR/.012);for(let i=0;i<N;i++){const v=T.av[i];a+=(v-a)*(v>a?up:dn);const u=clamp((i*FR-T0)/Math.max(.3,T1-T0),0,1);T.av[i]=a*lev*(1-.22*u)*(1+.05*w2(i*FR+9));T.ah[i]*=.8+.3*lev;T.tl[i]+=2.2*u*u;if(whisper){T.ah[i]=Math.max(T.ah[i],a*.55);T.av[i]=0}}
    approach(T.af,.0055);for(let i=0;i<N;i++)T.af[i]*=.62+.38*lev;
    if(last&&!q)for(let i=Math.round((ls.t0+(ls.t1-ls.t0)*.5)/FR);i<N;i++)T.ro[i]+=.5+P.creak*1.6;return{T,dur:N*FR,seg,lead}}
  const finish=(b,P,lev)=>{D.eq(b,'pk',2600,1.5,.8);D.filt(b,'hp',P.f0>150?120:75,.7);let r=0,c=0;for(const v of b)if(Math.abs(v)>1e-4){r+=v*v;c++}const k=.13/Math.sqrt(r/Math.max(1,c)+1e-12);for(let i=0;i<b.length;i++)b[i]=Math.tanh(b[i]*k*1.15);void lev;return D.fade(b,.003,.02)};
  /** spec {text,prof,mood,seed,max} -> {parts:[{data,at,dur}],sr,dur}; phrases are separate so the first can sound while the rest is built */
  function* say(spec){if(spec.vocal)return yield* vocal(spec);if(spec.crowd)return yield* crowd(spec);const P={...BASE,...spec.prof},R=D.rng((spec.seed||1)*7919+P.seed*131),ph=parse(spec.text),parts=[];let at=0,mood=spec.mood||'neutral';
    for(let i=0;i<ph.length;i++){if(spec.max&&at>spec.max)break;const p=plan(ph[i],P,mood,R,i===ph.length-1||'.!?'.includes(ph[i].end));if(!p)continue;const b=yield* synth(P,p.T,R);finish(b,P,1);parts.push({data:b,at,dur:p.dur});at+=p.dur+({',':.05,'':.03,';':.16,':':.12,'.':.22,'!':.2,'?':.24,'…':.4}[ph[i].end]??.1)*(.8+.4*R())/P.rate;yield}
    return{parts,sr:SR,dur:at}}
  /* ---------- sounds without words ---------- */
  /** curves: [[t,v],...] linear; keys f0(st above speaker) av ah f1 f2 f3 ro oq tl nz */
  function* shape(P,R,len,c,{af=null}={}){const N=Math.ceil(len/FR),T=tracks(N),cv=k=>c[k]?D.curve(c[k]):null,w=D.drift(R,.03),w2=D.drift(R,.011),w3=D.drift(R,.2);const F=['av','ah','f1','f2','f3','ro','oq','tl','nz'].map(k=>[k,cv(k)]),f0=cv('f0'),rm=c.rm||0,rf=c.rf||70;T.oq.fill(P.oq);T.tl.fill(P.tilt);T.zz.fill(1000);
    for(let i=0;i<N;i++){const t=i*FR;for(const [k,f] of F)if(f)T[k][i]=f(t);T.f0[i]=P.f0*Math.pow(2,((f0?f0(t):0)+.35*w(t)+.2*w3(t))/12)*(1+rm*.5*w2(t));T.av[i]*=1+.12*w(t+3)}if(af)for(let i=0;i<N;i++){const t=i*FR;T.af[i]=af.a(t);T.n1[i]=af.f;T.w1[i]=af.w;T.g1[i]=1}approach(T.f0,.02);approach(T.f1,.02);approach(T.f2,.02);const b=yield* synth(P,T,R);
    // rough voices beat: sub-harmonics / chaotic amplitude at 40-120 Hz
    if(rm){let p=0;const j=D.drift(R,.013);for(let i=0;i<b.length;i++){const t=i/SR;p+=rf*(1+.5*j(t))/SR;b[i]*=1-rm*(.5+.5*Math.sin(TAU*p))*(.75+.4*j(t*2))}}return b}
  const V=(a,b=a)=>({f1:[[0,a[0]],[.2,b[0]]],f2:[[0,a[1]],[.2,b[1]]],f3:[[0,a[2]],[.2,b[2]]]});
  const breathe=(D2,R,len,inn,g,P)=>{const b=D2.noise(len,R),w=D2.drift(R,.02),k=P.tract;const a=b.slice(),c=b.slice();D2.filt(a,'bp',(inn?1350:950)*k,1.6);D2.filt(c,'bp',(inn?2900:2300)*k,1.6);for(let i=0;i<b.length;i++){const u=i/b.length,e=inn?Math.pow(Math.sin(Math.PI*Math.pow(u,1.25)),1.2):Math.pow(Math.sin(Math.PI*Math.pow(u,.6)),1.3);b[i]=(a[i]+c[i]*.55+b[i]*.05)*e*g*(1+.25*w(i/D2.SR))}return b};
  const LIB={
    // light hit: clipped "ah / uh / ngh"
    pain:{n:6,lufs:-19,*make(P,R,v){const s=(P.f0>150?.27:.21)+.12*R(),vs=[[720,1350,2500],[560,1250,2450],[640,1550,2550],[470,1150,2400],[600,1700,2500],[380,1300,2400]][v%6];return yield* shape(P,R,s+.12,{...V(vs,[vs[0]*.72,vs[1]*.95,vs[2]]),f0:[[0,4+2*R()],[.05,8+3*R()],[s,1]],av:[[0,0],[.012,1.3],[s*.55,1],[s,0]],ah:[[0,.5],[.03,.15],[s*.6,.3],[s+.1,0]],tl:[[0,3],[s,8]],oq:[[0,.42],[s,.6]],ro:[[0,1],[s,2]],nz:[[0,v%6===5?.8:0]],rm:P.f0>150?.1:.14,rf:62})}},
    // heavy hit / shot
    pain_big:{n:6,lufs:-16,*make(P,R,v){const s=.45+.4*R();return yield* shape(P,R,s+.18,{...V([800,1400,2550],[560,1250,2450]),f1:[[0,520],[.06,860],[s*.6,780],[s,480]],f0:P.f0>150?[[0,8],[.07,15+3*R()],[s*.45,13],[s,2]]:[[0,5],[.07,11+3*R()],[s*.45,9],[s,-1]],av:[[0,0],[.015,1.5],[s*.6,1.25],[s,0]],ah:[[0,.4],[.04,.25],[s,.4],[s+.16,0]],tl:[[0,1],[s*.6,3],[s,9]],oq:[[0,.38],[s,.58]],ro:[[0,1.5],[s,3]],rm:P.f0>150?.06:.34,rf:[58,74,92,66,81,49][v%6]})}},
    // fading away
    die:{n:4,lufs:-20,*make(P,R,v){const s=.9+.5*R();return yield* shape(P,R,s+.3,{f1:[[0,650],[.2,600],[s,420]],f2:[[0,1300],[s,1150]],f3:[[0,2450]],f0:[[0,4],[.1,5],[s*.5,-1],[s,-7]],av:[[0,0],[.03,1],[s*.35,.8],[s*.7,.35],[s,0]],ah:[[0,.4],[.2,.25],[s*.6,.55],[s+.3,0]],tl:[[0,4],[s,13]],oq:[[0,.5],[s,.75]],ro:[[0,2],[s,6]],rm:.45,rf:34+v*5})}},
    // lifting, throwing, climbing
    effort:{n:6,lufs:-24,*make(P,R,v){const s=.15+.12*R(),ng=v%3===0;return yield* shape(P,R,s+.12,{f1:[[0,ng?330:560],[s,ng?320:480]],f2:[[0,1250],[s,1150]],f3:[[0,2400]],f0:[[0,1],[.05,4],[s,0]],av:[[0,0],[.02,.9],[s*.6,.7],[s,0]],ah:[[0,.7],[.05,.2],[s,.7],[s+.1,0]],tl:[[0,7]],oq:[[0,.45]],ro:[[0,2]],nz:[[0,ng?.9:0]],rm:.25,rf:55})}},
    hit:{n:5,lufs:-22,*make(P,R){const s=.1+.05*R();return yield* shape(P,R,s+.1,{f1:[[0,620],[s,520]],f2:[[0,1350]],f3:[[0,2450]],f0:[[0,4],[s,2]],av:[[0,0],[.01,1.1],[s*.5,.8],[s,0]],ah:[[0,.9],[.04,.35],[s,.8],[s+.09,0]],tl:[[0,5]],oq:[[0,.42]],ro:[[0,2]],rm:.2,rf:70})}},
    gasp:{n:4,lufs:-23,*make(P,R){const b=breathe(D,R,.34+.1*R(),true,1.3,P),v=yield* shape(P,R,.3,{...V([520,1800,2700]),f0:[[0,9],[.12,14],[.25,12]],av:[[0,0],[.03,.25],[.16,.2],[.24,0]],ah:[[0,.4],[.2,.2],[.28,0]],tl:[[0,8]],ro:[[0,2]]});D.norm(v,.35);return D.add(b,v,.02,.5)}},
    startled:{n:5,lufs:-18,*make(P,R,v){const s=.2+.12*R();return yield* shape(P,R,s+.1,{...V(v%2?[640,1750,2650]:[430,900,2400],v%2?[520,1900,2650]:[380,850,2400]),f0:[[0,7],[.05,13],[s,8]],av:[[0,0],[.012,1.4],[s*.6,1],[s,0]],ah:[[0,.5],[.04,.2],[s,.4],[s+.08,0]],tl:[[0,2]],oq:[[0,.45]],ro:[[0,1.2]],rm:.03,rf:80})}},
    // terror: high, pressed, rough (30-150 Hz amplitude roughness is what makes a scream a scream)
    scream:{n:6,lufs:-14,*make(P,R,v){const s=.8+.8*R(),h=(P.f0>150?19:21)+4*R();return yield* shape(P,R,s+.12,{f1:[[0,700],[.08,1050],[s*.8,1000],[s,750]],f2:[[0,1500],[.1,1650],[s,1500]],f3:[[0,2800]],f0:[[0,h-7],[.09,h],[s*.3,h+1.5],[s*.8,h-1-v%3],[s,h-9]],av:[[0,0],[.03,1.6],[s*.8,1.5],[s,0]],ah:[[0,.3],[.1,.25],[s,.4]],tl:[[0,0]],oq:[[0,.45]],ro:[[0,.9],[s*.4,1.7],[s,2]],rm:v%3===2?.06:0,rf:68+v*13})}},
    // falling from a roof
    fall:{n:3,lufs:-15,*make(P,R){const s=1.9,h=P.f0>150?18:20;return yield* shape(P,R,s+.15,{f1:[[0,640],[.15,980],[s,900]],f2:[[0,1400],[s,1450]],f3:[[0,2700]],f0:[[0,h-9],[.25,h],[s*.5,h-1],[s,h-8]],av:[[0,0],[.05,1.5],[s*.85,1.3],[s,0]],ah:[[0,.4],[s,.4]],tl:[[0,0]],oq:[[0,.45]],ro:[[0,1.2],[s,2]]})}},
    // three or four pants after a sprint
    breath:{n:4,lufs:-30,*make(P,R){const b=D.buf(2.5);let t=.02;for(let k=0;k<3;k++){const i=.3+.06*R(),o=.36+.08*R();D.add(b,breathe(D,R,i,true,.8,P),t);t+=i+.02;D.add(b,breathe(D,R,o,false,1.1,P),t);t+=o+.05;yield}return b}},
    sigh:{n:3,lufs:-28,*make(P,R){const b=breathe(D,R,.95,false,1,P),v=yield* shape(P,R,.8,{...V([520,1350,2450],[450,1300,2400]),f0:[[0,2],[.7,-5]],av:[[0,0],[.08,.3],[.4,.15],[.7,0]],ah:[[0,.3],[.7,.1]],tl:[[0,12]],ro:[[0,1]]});return D.add(b,v,.04,.7)}},
    cough:{n:5,lufs:-20,*make(P,R,v){const m=1+v%3,b=D.buf(.28*m+.2);for(let k=0;k<m;k++){const x=yield* shape(P,R,.24,{f1:[[0,620],[.2,520]],f2:[[0,1450],[.2,1250]],f3:[[0,2450]],f0:[[0,2],[.03,5],[.18,-2]],av:[[0,0],[.004,.25],[.03,.5],[.1,.2],[.18,0]],ah:[[0,2.6],[.02,2],[.09,1],[.21,0]],tl:[[0,6]],oq:[[0,.6]],ro:[[0,5]],rm:.2,rf:48});D.norm(x,1);D.add(x,D.burst(R,{dur:.06,att:.0004,dec:.012,type:'bp',f0:1300*P.tract,q:.6}),0,.9);D.add(b,x,k*(.27+.04*R()),1-.18*k)}return b}},
    // voiced laugh: 4-6 calls per second, falling
    laugh:{n:5,lufs:-21,*make(P,R,v){const m=5+v%3,per=.165+.012*R(),b=D.buf(m*per*1.15+.5),f=[[760,1300,2500],[740,1420,2550],[560,1650,2550],[770,1250,2500],[600,1500,2500]][v%5];let t=.01;for(let k=0;k<m;k++){const q=per*(.5+.12*R()),x=yield* shape(P,R,q+per*.4,{f1:[[0,f[0]*(1+.05*R.g())]],f2:[[0,f[1]*(1+.04*R.g())]],f3:[[0,f[2]]],f0:[[0,7-.7*k+2*R()],[q*.4,8.5-.8*k+2*R()],[q,4-.9*k]],av:[[0,0],[.025,.9],[q*.7,.7],[q,0]],ah:[[0,.08],[.02,.14],[q*.6,.12],[q,.4],[q+per*.35,0]],tl:[[0,6]],oq:[[0,.62]],ro:[[0,.3]]});D.add(b,x,t,(1-.08*k)*(.8+.4*R()));t+=per*(1+.05*R.g()+.012*k)}return D.add(b,breathe(D,R,.35,true,.25,P),t+.03)}},
    cry:{n:3,lufs:-24,*make(P,R){const b=D.buf(2);let t=.02;for(let k=0;k<3;k++){const s=.3+.15*R(),x=yield* shape(P,R,s+.1,{...V([560,1350,2500],[460,1300,2450]),f0:[[0,6],[.08,9],[s*.6,7.5],[s,3]],av:[[0,0],[.04,.8],[s*.7,.5],[s,0]],ah:[[0,.5],[s,.5],[s+.08,0]],tl:[[0,8]],ro:[[0,2]],nz:[[0,.45]],rm:.12,rf:9});D.add(b,x,t);D.add(b,breathe(D,R,.22,true,.5,P),t+s+.08);t+=s+.32}return b}},
    hum:{n:3,lufs:-28,*make(P,R,v){const s=.32+.14*R();return yield* shape(P,R,s+.06,{f1:[[0,290]],f2:[[0,1050]],f3:[[0,2250]],f0:v===1?[[0,0],[s,5]]:[[0,2],[s*.5,1],[s,-3]],av:[[0,0],[.03,.7],[s*.8,.55],[s,0]],tl:[[0,7]],nz:[[0,1]],ro:[[0,.2]]})}},
    // whistle through the teeth, tongue click
    whistle:{n:2,lufs:-20,*make(P,R,v){const b=D.buf(1),z=D.noise(1,R);let p=0;D.filt(z,'bp',1900,4);for(let i=0;i<b.length;i++){const t=i/SR,f=v?(t<.3?1500+900*t/.3:t<.42?0:t<.8?2400-1200*Math.pow((t-.42)/.38,1.6):0):(t<.34?1700+600*Math.sin(Math.PI*t/.34):t<.44?0:t<.8?2350-300*(t-.44):0);p+=f/SR;b[i]=f?(Math.sin(TAU*p)+z[i]*.35)*Math.min(1,t/.02):0}D.filt(b,'lp',5000,.7);const e=D.drift(R,.04);let g=0;for(let i=0;i<b.length;i++){const a=Math.abs(b[i]);g+=((a>.02?1:0)-g)*.004;b[i]*=g*(1+.1*e(i/SR))}return b}}};
  LIB.cough.n=5;
  function* vocal(spec){const P={...BASE,...spec.prof},L=LIB[spec.vocal],R=D.rng((spec.v||0)*911+P.seed*7717+spec.vocal.length*31+spec.vocal.charCodeAt(0));const b=yield* L.make(P,R,spec.v||0);yield;D.filt(b,'hp',80,.7);D.eq(b,'pk',2700,2,.8);D.norm(b,1);D.sat(b,1.3);D.norm(b,.93);D.fade(b,.002,.02);return{data:b,sr:SR,gain:Math.min(6,Math.pow(10,(L.lufs-D.loud(b,.1))/20)),ls:0,le:0}}
  /** many people talking at once, nobody understandable: real sentences of many speakers, overlaid and blurred by the room */
  function* crowd(spec){const T=spec.len||9,n=Math.round(T*SR),o=new Float32Array(n),R=D.rng(spec.seed||5),L=spec.lines,m=spec.voices||9;for(let k=0;k<m;k++){const P={...BASE,...spec.profs[k%spec.profs.length]};P.f0*=1+.08*R.g()*.5;let t=R()*1.5;const g=.35+.65*Math.pow(R(),1.3),far=1500+3500*g;while(t<T){const ph=parse(L[Math.floor(R()*L.length)]);for(const q of ph){const p=plan(q,P,R.pick(['neutral','friendly','happy','calm','neutral']),R,true);if(!p)continue;const b=yield* synth(P,p.T,R);finish(b,P,1);D.filt(b,'lp',far,.6);D.add(o,b,t%T,g,true);t+=p.dur+R.r(.05,.3)}t+=R.r(.4,1.8)}yield}
    if(spec.laughs)for(let k=0;k<spec.laughs;k++){const r=yield* vocal({vocal:'laugh',v:k,prof:spec.profs[(k*3)%spec.profs.length]});D.filt(r.data,'lp',2600,.6);D.add(o,r.data,R()*T,.5,true)}
    const w=o.slice();for(const [d,g] of [[.017,.5],[.031,.45],[.053,.4],[.089,.3],[.137,.22],[.211,.13]]){const s=Math.round(d*SR);for(let i=0;i<n;i++)o[i]+=w[(i-s+n)%n]*g}const f=D.wrapFilt(o,'lp',3600,.6);D.norm(f,.93);return{data:f,sr:SR,gain:Math.pow(10,((spec.lufs||-33)-D.loud(f,0))/20),ls:0,le:0}}
  return{SR,say,parse,word,LIB,MOODS,BASE,plan}}
