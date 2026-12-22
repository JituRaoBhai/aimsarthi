/* LIVING SKY, CLOCK and STUDY GARDEN (v37). Loaded after guide.js.
   - Greeting block: a little landscape whose sky follows your local time (dawn, day, dusk, night), with drifting clouds,
     twinkling stars, a shooting star and a house whose lamp is lit after dark.
   - The sun or moon travels once around the progress ring every 24 hours: noon at the top, 6 pm on the right,
     midnight at the bottom, 6 am on the left. It pulses and its rays turn.
   - Whole app: soft rays from the sun or moon, clouds, and at night twinkling stars and small starships.
     None of it can be tapped or blocks a tap. It stays still if the phone asks for reduced motion.
   - Clock: hours and minutes only.
   - Garden: Progress shows a plant that grows with the tasks you finish. */
(function(){
 const h24=()=>{const d=new Date();return d.getHours()+d.getMinutes()/60};
 const isDay=h=>h>=6&&h<18;
 const phase=h=>h<5||h>=19.5?'night':h<8?'dawn':h<16?'day':'dusk';
 const still=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const ph=d=>'-'+((Date.now()/1e3)%d).toFixed(2)+'s';          // keeps motion in the same place when the screen redraws
 const anim=(a,v,d,x)=>still()?'':`<animate attributeName="${a}" values="${v}" dur="${d}s" begin="${x||ph(d)}" repeatCount="indefinite"/>`;
 const move=(type,v,d,x)=>still()?'':`<animateTransform attributeName="transform" type="${type}" values="${v}" dur="${d}s" begin="${x||ph(d)}" repeatCount="indefinite"/>`;

 /* ---------- clock (no seconds) ---------- */
 const clockParts=()=>{const d=new Date();return{h:d.getHours()%12||12,m:String(d.getMinutes()).padStart(2,'0'),a:d.getHours()<12?'AM':'PM'}};
 const clockInner=()=>{const c=clockParts();return`<b>${c.h}</b><i>:</i><b>${c.m}</b><small>${c.a}</small>`};
 const clockLabel=()=>{const c=clockParts();return`Time ${c.h}:${c.m} ${c.a}`};
 window.clockHtml=cls=>`<div class="clk ${cls||''}" data-clock role="timer" aria-live="off" aria-label="${clockLabel()}">${clockInner()}</div>`;

 /* ---------- the landscape inside the greeting block ---------- */
 const cloud=(y,s,o,d)=>`<g opacity="${o}"><g>${move('translate',`-90 0;450 0`,d)}<g transform="translate(0 ${y}) scale(${s})" fill="#fff"><ellipse cx="30" cy="16" rx="30" ry="9"/><circle cx="22" cy="12" r="10"/><circle cx="37" cy="9" r="13"/><circle cx="49" cy="14" r="8"/></g></g></g>`;
 const pine=(x,y,s)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 -24L8 -10H4L11 2H-11L-4 -10H-8Z"/>`;
 window.skyHtml=()=>{const h=h24(),p=phase(h),dim=p==='night'||p==='dusk';
  let o=`<svg class="sky hsky" aria-hidden="true" focusable="false" viewBox="0 0 360 250" preserveAspectRatio="xMidYMax slice">`;
  if(p!=='day'){const n=p==='night'?30:12;for(let i=0;i<n;i++){const x=(i*97+23)%356,y=(i*53+9)%160,r=1+(i%3)*.45,d=1.6+(i%5)*.45;
    o+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${i%7?'#fff':'#FFE79A'}">${anim('opacity','.15;1;.15',d)}</circle>`}
   o+=`<g opacity="0">${anim('opacity','0;0;1;0',9)}${move('translate','300 14;300 14;210 62;180 78',9)}<path d="M0 0L30 -16" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><circle r="1.8" fill="#fff"/></g>`}
  o+=cloud(34,1,dim?.16:.34,46)+cloud(96,.7,dim?.12:.24,64)+cloud(12,.55,dim?.1:.22,80);
  o+=`<path d="M0 214Q60 178 128 208T260 200T360 204V250H0Z" fill="#0B1550" opacity=".26"/><path d="M0 232Q90 204 176 232T360 222V250H0Z" fill="#070D38" opacity=".42"/>`;
  o+=`<g fill="#06102F" opacity=".55">${pine(20,228,.9)}${pine(38,232,.6)}${pine(318,224,.8)}${pine(336,228,1.05)}${pine(352,230,.7)}</g>`;
  o+=`<g transform="translate(166 232)"><rect x="-10" y="-9" width="20" height="14" fill="#0A1238"/><path d="M-13 -8L0 -19L13 -8Z" fill="#141F52"/><rect x="-4" y="-5" width="8" height="7" rx="1" fill="${p==='day'?'#9CC7FF':'#FFD45A'}">${p==='day'?'':anim('opacity','.75;1;.75',3)}</rect></g>`;
  return o+'</svg>'};

 /* ---------- sun or moon travelling around the ring ---------- */
 const orbitPos=()=>{const a=(180+(h24()-6)*15)*Math.PI/180;return{x:(66+52*Math.cos(a)).toFixed(1),y:(66+52*Math.sin(a)).toFixed(1)}};
 const sunSvg=()=>{let rays='';for(let i=0;i<12;i++)rays+=`<line x1="0" y1="-12.5" x2="0" y2="${i%2?-17:-22}" transform="rotate(${i*30})"/>`;
  return`<svg viewBox="-24 -24 48 48"><defs><radialGradient id="sunG"><stop offset=".25" stop-color="#FFE680" stop-opacity=".95"/><stop offset="1" stop-color="#FFB02E" stop-opacity="0"/></radialGradient></defs>
   <circle r="23" fill="url(#sunG)">${anim('opacity','.45;1;.45',2)}${anim('r','18;24;18',2)}</circle>
   <g stroke="#FFE066" stroke-width="2.3" stroke-linecap="round">${move('rotate','0;360',12)}${rays}</g>
   <circle r="9.5" fill="#FFD43B" stroke="#FFF6BF" stroke-width="1.6">${anim('r','9;10.6;9',2)}</circle></svg>`};
 const moonSvg=()=>{let rays='';for(let i=0;i<8;i++)rays+=`<line x1="0" y1="-14" x2="0" y2="${i%2?-17:-21}" transform="rotate(${i*45})"/>`;
  return`<svg viewBox="-24 -24 48 48"><defs><radialGradient id="monG"><stop offset=".3" stop-color="#EAF0FF" stop-opacity=".8"/><stop offset="1" stop-color="#8FA8FF" stop-opacity="0"/></radialGradient></defs>
   <circle r="22" fill="url(#monG)">${anim('opacity','.35;1;.35',2.6)}</circle>
   <g stroke="#E6ECFF" stroke-width="1.4" stroke-linecap="round" opacity=".75">${move('rotate','0;360',26)}${rays}${anim('opacity','.25;.85;.25',2.6)}</g>
   <path d="M4 -11.5A12 12 0 1 0 11.5 4A9.5 9.5 0 0 1 4 -11.5Z" fill="#FFF8DC"/></svg>`};
 window.orbitHtml=ringSvg=>{const h=h24(),q=orbitPos();
  return`<div class="orb"><svg class="otr" viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="52"/></svg>${ringSvg}<span class="sunb ${isDay(h)?'isday':'isnight'}" aria-hidden="true" style="left:${q.x}px;top:${q.y}px">${isDay(h)?sunSvg():moonSvg()}</span></div>`};
 window.skyPhase=()=>'ph-'+phase(h24());

 /* the time also sits in the top bar of the other tabs (the Today tab shows it large) */
 if(window.topBar){const tb=window.topBar;window.topBar=()=>tb().replace('<span id="lvs">',window.clockHtml('tclk')+'<span id="lvs">')}

 /* keep the clock, the sun and the sky colour right while the screen stays open */
 let lastMin=-1,lastDay=isDay(h24());
 function tick(){const d=new Date(),m=d.getHours()*60+d.getMinutes();if(m===lastMin)return;lastMin=m;
  document.querySelectorAll('[data-clock]').forEach(e=>{e.innerHTML=clockInner();e.setAttribute('aria-label',clockLabel())});
  const q=orbitPos(),day=isDay(h24());
  document.querySelectorAll('.sunb').forEach(e=>{e.style.left=q.x+'px';e.style.top=q.y+'px';if(day!==lastDay){e.className='sunb '+(day?'isday':'isnight');e.innerHTML=day?sunSvg():moonSvg()}});
  lastDay=day;
  document.querySelectorAll('.hero.home').forEach(e=>{const p='ph-'+phase(h24());if(!e.classList.contains(p)){e.classList.remove('ph-night','ph-dawn','ph-day','ph-dusk');e.classList.add(p);const s=e.querySelector('.hsky');if(s)s.outerHTML=window.skyHtml()}})}
 setInterval(tick,3000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastMin=-1;tick()}});

 /* ---------- the sky over the whole app ---------- */
 const rnd=(i,k)=>{const v=Math.sin(i*91.7+k*47.3)*43758.5453;return v-Math.floor(v)};
 function whole(){
  if(document.getElementById('ambb'))return;
  const mk=(id,dpr)=>{const c=document.createElement('canvas');c.id=id;c.setAttribute('aria-hidden','true');document.body.appendChild(c);return{c,x:c.getContext('2d'),dpr}};
  const B=mk('ambb',1),F=mk('ambf',Math.min(1.5,window.devicePixelRatio||1));let W=0,H=0,last=0,cloudImg=null,cloudDark=null;
  const size=()=>{W=innerWidth;H=innerHeight;[B,F].forEach(L=>{L.c.width=Math.round(W*L.dpr);L.c.height=Math.round(H*L.dpr);L.x.setTransform(L.dpr,0,0,L.dpr,0,0)})};
  const dark=()=>{const t=document.documentElement.getAttribute('data-theme');return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches};
  const sprite=dk=>{const c=document.createElement('canvas');c.width=180;c.height=90;const x=c.getContext('2d');
   [[50,55,30],[85,42,38],[122,52,32],[150,60,22],[30,62,20]].forEach(([a,b,r])=>{const g=x.createRadialGradient(a,b,r*.2,a,b,r);g.addColorStop(0,dk?'rgba(190,205,255,.16)':'rgba(120,165,255,.34)');g.addColorStop(1,'rgba(120,165,255,0)');x.fillStyle=g;x.beginPath();x.arc(a,b,r,0,6.283);x.fill()});return c};
  const source=()=>{const e=document.querySelector('.sunb');if(e){const r=e.getBoundingClientRect();if(r.width&&r.bottom>-40&&r.top<H)return[r.left+r.width/2,r.top+r.height/2]}return[W*.86,54]};
  function rays(x,[ox,oy],t,rgb,a,n){const len=Math.hypot(W,H),g=x.createRadialGradient(ox,oy,14,ox,oy,len*.8),pulse=.7+.3*Math.sin(t*2.6);
   g.addColorStop(0,`rgba(${rgb},${(a*pulse).toFixed(3)})`);g.addColorStop(1,`rgba(${rgb},0)`);x.fillStyle=g;x.beginPath();
   for(let i=0;i<n;i++){const s=t*.06+i*6.283/n,w=(6.283/n)*(.22+.12*Math.sin(t*.9+i*2));x.moveTo(ox,oy);x.lineTo(ox+Math.cos(s)*len,oy+Math.sin(s)*len);x.lineTo(ox+Math.cos(s+w)*len,oy+Math.sin(s+w)*len);x.closePath()}x.fill()}
  function star(x,px,py,r,col,a){x.globalAlpha=a;x.fillStyle=col;x.beginPath();x.moveTo(px,py-r*2.6);x.quadraticCurveTo(px,py,px+r*2.6,py);x.quadraticCurveTo(px,py,px,py+r*2.6);x.quadraticCurveTo(px,py,px-r*2.6,py);x.quadraticCurveTo(px,py,px,py-r*2.6);x.fill();x.globalAlpha=1}
  /* three starships: one crosses left to right, one right to left, one flies in from far away, loops and leaves */
  function shipAt(i,t){
   if(i===0){const u=((t/17)%1)*1.7;return{x:-60+u*(W+120),y:H*.2+Math.sin(u*7)*34,s:.95,on:u<1}}
   if(i===1){const u=(((t+9)/23)%1)*1.8;return{x:W+60-u*(W+120),y:H*.68+Math.sin(u*5+2)*46-u*50,s:.8,on:u<1}}
   const u=((t+4)/19)%1,a=u*Math.PI*4,grow=Math.sin(u*Math.PI);return{x:W*.5+Math.cos(a)*W*.34*grow,y:H*.42+Math.sin(a)*H*.13*grow,s:.15+1.05*grow,on:true}}
  function ship(x,i,t){const p=shipAt(i,t);if(!p.on)return;const q=shipAt(i,t+.06),ang=Math.atan2(q.y-p.y,q.x-p.x);if(Math.hypot(q.x-p.x,q.y-p.y)>W/2)return;
   let prev=p;for(let k=1;k<=9;k++){const o=shipAt(i,t-k*.07);if(!o.on||Math.hypot(o.x-prev.x,o.y-prev.y)>W/3)break;x.strokeStyle=`rgba(${dark()?'170,200,255':'99,102,241'},${(.55*(1-k/10)).toFixed(2)})`;x.lineWidth=Math.max(.5,3.2*p.s*(1-k/10));x.lineCap='round';x.beginPath();x.moveTo(prev.x,prev.y);x.lineTo(o.x,o.y);x.stroke();prev=o}
   x.save();x.translate(p.x,p.y);x.rotate(ang);x.scale(p.s,p.s);
   const fl=7+Math.sin(t*38+i)*3;x.fillStyle='#FF9F1C';x.beginPath();x.moveTo(-10,-4);x.lineTo(-10-fl,0);x.lineTo(-10,4);x.fill();
   x.fillStyle='#E5484D';x.beginPath();x.moveTo(-9,-5);x.lineTo(-13,-11);x.lineTo(-1,-6);x.moveTo(-9,5);x.lineTo(-13,11);x.lineTo(-1,6);x.fill();
   x.fillStyle='#F4F6FF';x.strokeStyle='#4658D0';x.lineWidth=1.2;x.beginPath();x.moveTo(15,0);x.quadraticCurveTo(7,-9,-10,-6);x.lineTo(-10,6);x.quadraticCurveTo(7,9,15,0);x.fill();x.stroke();
   x.fillStyle='#38BDF8';x.beginPath();x.arc(3,0,3,0,6.283);x.fill();x.restore()}
  function draw(t){const h=h24(),day=isDay(h),dk=dark(),b=B.x,f=F.x,src=source();b.clearRect(0,0,W,H);f.clearRect(0,0,W,H);
   rays(b,src,t,day?'255,176,32':'130,150,255',day?(dk?.2:.3):(dk?.15:.17),12);
   rays(f,src,t,day?'255,196,60':'170,190,255',day?.075:.045,9);
   if(!cloudImg||cloudDark!==dk){cloudImg=sprite(dk);cloudDark=dk}
   for(let i=0;i<5;i++){const s=.8+rnd(i,1)*.9,w=180*s,x=((rnd(i,2)*(W+w)+t*(6+rnd(i,3)*9))%(W+w))-w,y=H*(.06+.19*i)+Math.sin(t*.2+i)*6;b.globalAlpha=day?1:.6;b.drawImage(cloudImg,x,y,w,90*s);b.globalAlpha=1}
   if(!day){const c=dk?['#FFFFFF','#FFE79A','#B9C8FF']:['#6D5BE0','#E8A200','#3B82F6'];
    for(let i=0;i<60;i++){const a=Math.pow(.5+.5*Math.sin(t*(1.2+rnd(i,6)*2.4)+rnd(i,7)*7),2);star(b,rnd(i,4)*W,rnd(i,5)*H,.6+rnd(i,8)*1.1,c[i%3],.12+.88*a)}
    for(let i=0;i<16;i++){const a=Math.pow(Math.max(0,Math.sin(t*(.8+rnd(i,9))+rnd(i,10)*7)),3);if(a>.03)star(f,rnd(i,11)*W,rnd(i,12)*(H-90),1+rnd(i,13)*1.2,c[i%3],a*.9)}
    if(!still())for(let i=0;i<3;i++)ship(f,i,t)}
   else for(let i=0;i<9;i++){const u=(t*.12+rnd(i,14))%1,a=Math.sin(u*Math.PI);star(f,(rnd(i,15)*W+u*30)%W,(rnd(i,16)*H+u*44)%H,.8+rnd(i,17),'#FFB703',a*.55)}}
  const loop=now=>{requestAnimationFrame(loop);const gap=document.documentElement.classList.contains('lite')?50:33;if(now-last<gap)return;last=now;draw(now/1000)};
  size();addEventListener('resize',()=>{size();draw(performance.now()/1000)});
  if(still()){draw(8);setInterval(()=>draw(8),15e3);addEventListener('scroll',()=>draw(8),{passive:true})}else requestAnimationFrame(loop)}
 if(document.body)whole();else document.addEventListener('DOMContentLoaded',whole);

 /* ---------- garden ---------- */
 const STG=[['Seed',0],['Sprout',1],['Young plant',5],['Sapling',15],['Tree',35],['Blossom tree',70]];
 const FR=[[104,70],[138,64],[120,48],[92,84],[148,84],[112,86],[130,80],[120,66]];
 window.gardenCard=()=>{const done=S.tasks.filter(t=>t.status==='done').length;let s=0;STG.forEach((g,i)=>{if(done>=g[1])s=i});
  const a=typeof act==='function'?act():new Set();let st=0,c=today();if(!a.has(c))c=addD(c,-1);while(a.has(c)){st++;c=addD(c,-1)}
  const nx=STG[s+1],pc=nx?Math.round((done-STG[s][1])/(nx[1]-STG[s][1])*100):100,fruit=Math.min(st,8);
  let g='<ellipse class="gs" cx="120" cy="141" rx="104" ry="9"/>';
  if(s===0)g+='<ellipse cx="120" cy="134" rx="6" ry="4" fill="#8B5A2B"/><path class="gl" d="M114 130q6-6 12 0" stroke="#6BCB77" stroke-width="2" fill="none" stroke-linecap="round"/>';
  else if(s<3){const hh=s===1?26:50;g+=`<g class="gw"><path d="M120 138V${138-hh}" stroke="#3E9B52" stroke-width="4" stroke-linecap="round" fill="none"/>`;
   for(let i=0;i<(s===1?2:5);i++){const yy=136-hh*(.25+.7*i/(s===1?1:4)),sd=i%2?1:-1;g+=`<ellipse cx="${120+sd*10}" cy="${yy.toFixed(0)}" rx="10" ry="4.5" fill="#58C46E" transform="rotate(${sd*-28} ${120+sd*10} ${yy.toFixed(0)})"/>`}
   g+=`<circle cx="120" cy="${138-hh-3}" r="5" fill="#7EE08F"/></g>`}
  else{const big=s>=4,tw=big?10:7,ty=big?76:92,cir=big?[[120,60,28],[94,76,20],[146,76,20],[106,46,17],[136,44,17]]:[[120,76,22],[102,88,16],[138,88,16]];
   g+=`<g class="gw"><path d="M120 138V${ty}" stroke="#7A4B22" stroke-width="${tw}" stroke-linecap="round" fill="none"/>${big?'<path d="M120 112l-16-14M120 104l16-12" stroke="#7A4B22" stroke-width="4" stroke-linecap="round" fill="none"/>':''}`
    +cir.map((q,i)=>`<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}" fill="${i%2?'#4CB866':'#3FA95A'}"/>`).join('')
    +(s===5?[[100,64],[140,58],[120,40],[88,80],[152,80],[112,70],[128,86]].map((q,i)=>`<circle cx="${q[0]}" cy="${q[1]}" r="3" fill="${i%2?'#FFB7D5':'#FFFFFF'}"/>`).join(''):'')
    +FR.slice(0,fruit).map((q,i)=>`<circle class="gf" style="animation-delay:${i*.35}s" cx="${q[0]}" cy="${q[1]}" r="4" fill="${i%2?'#FF6B6B':'#FFB03A'}"/>`).join('')+'</g>'}
  if(s<3)for(let i=0;i<Math.min(st,6);i++){const x=40+i*28+(i>2?44:0);g+=`<path d="M${x} 139v-9" stroke="#3E9B52" stroke-width="2"/><circle class="gf" style="animation-delay:${i*.3}s" cx="${x}" cy="128" r="4" fill="${['#FF8FA3','#FFD45A','#FFFFFF','#B39DFF','#FF9A6B','#6CF5D6'][i]}"/>`}
  return`<section class="card garden" style="margin-top:12px"><div class="row sp" style="align-items:flex-start"><div><h2 style="margin:0 0 2px">Your study garden</h2><p class="sm mu" style="margin:0">${STG[s][0]}${s?' &middot; '+done+' tasks done':''}</p></div>${st?`<span class="pill gp">${st}-day streak</span>`:''}</div>`
   +`<svg viewBox="0 0 240 150" class="gsvg" role="img" aria-label="${STG[s][0]}: a plant that grows as you finish tasks">${g}</svg>`
   +`<div class="gbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}"><i style="width:${pc}%"></i></div><p class="sm mu" style="margin:6px 0 0">${nx?(nx[1]-done)+' more finished task'+(nx[1]-done>1?'s':'')+' to grow into a '+nx[0].toLowerCase()+'.':'Fully grown. Keep your streak to fill it with fruit.'}${s>=3?' Each streak day adds a fruit.':st&&s<3?' Each streak day adds a flower.':''}</p></section>`};
})();
