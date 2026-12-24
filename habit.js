/* HABIT LAYER (v34). Loaded after sky.js.
   1. Sankalp: every time the app is opened, the person traces a word they chose (ॐ, श्री राम, Waheguru, Allah, Christ, Focus, their own words...) with a finger.
      Everyone sees it, including first-time visitors. The day count goes up once a day; Skip is offered so it never blocks the app.
   2. Streak shields: up to 2 missed days a week are covered automatically so one bad day does not erase a streak.
   3. Weekly report: this week at a glance, a "week in review" on Mondays, and a share picture.
   4. Memories: an evening one-line journal, letters to your future self that open on a date you choose, and milestone celebrations.
   Everything is stored in S.p.hb, so it syncs with the account like the rest of the data. Nothing here needs a server. */
(function(){
 'use strict';
 const HB=()=>S.p.hb||(S.p.hb={});
 const wkOf=k=>{const d=pd(k);return addD(k,-((d.getDay()+6)%7))};
 const streak=()=>{const a=act();let n=0,c=today();if(!a.has(c))c=addD(c,-1);while(a.has(c)){n++;c=addD(c,-1)}return n};
 const SHIELDS=2;
 const WORDS=[['om','ॐ','ॐ'],['ram','श्री राम','श्री राम'],['rame','Shri Ram','Shri Ram'],['hare','हरे कृष्ण','हरे कृष्ण'],['harre','Hare Krishna','Hare Krishna'],['shiv','शिव','शिव'],['gan','गणेश','गणेश'],['gane','Ganesha','Ganesha'],['allah','الله','अल्लाह · Allah'],['christ','Christ','Christ'],['wah','ਵਾਹਿਗੁਰੂ','Waheguru'],['focus','Focus','Focus'],['mine','','Write my own']];
 const PAL=[{n:'Gold',a:'#FFE08A',b:'#FF9F43',g:'255,184,77'},{n:'Neon',a:'#7CF7FF',b:'#B388FF',g:'140,170,255'},{n:'Lotus',a:'#FFC2DD',b:'#FF6FB1',g:'255,120,180'}];
 const LINES=['Small steps every day add up to a big result.','You only need to beat yesterday.','A calm mind remembers more.','Show up first. Motivation follows.','One page now is worth ten later.','Be patient with the process.','Consistency beats intensity.','Rest is part of the plan too.','The person you want to become is counting on you.','Done is better than perfect.','Start with the hardest topic while your mind is fresh.','Slow progress is still progress.','Today is a good day to learn something new.','Trust the work you have already done.'];
 const wordText=()=>{const s=HB().sk||{};if(s.word==='mine')return(s.custom||'').trim()||'Tasky';const w=WORDS.find(x=>x[0]===s.word);return w?w[1]:'ॐ'};
 const FONT='"Noto Serif Devanagari","Noto Sans Devanagari","Noto Sans Gurmukhi","Noto Naskh Arabic","Mangal","Nirmala UI",Georgia,serif';
 const doy=()=>{const d=new Date();return Math.floor((d-new Date(d.getFullYear(),0,0))/864e5)};

 /* ---------- streak shields ---------- */
 const used=w=>(HB().fz||[]).filter(d=>wkOf(d)===w).length;
 window.shieldsLeft=()=>Math.max(0,SHIELDS-used(wkOf(today())));
 function applyShields(){const hb=HB(),fz=hb.fz=hb.fz||[],a=act(),done=[];
  for(let i=7;i>=1;i--){const d=addD(today(),-i);
   if(a.has(d)||!a.has(addD(d,-1))||!a.has(addD(d,-2)))continue;      // only protects a streak of 2 days or more
   if(used(wkOf(d))>=SHIELDS)continue;
   fz.push(d);a.add(d);done.push(d)}
  hb.fz=fz.filter(d=>diff(d,today())<=60);       // old entries are not needed
  if(done.length){hb.shNote=done;save()}return done}

 /* ---------- weekly report ---------- */
 function dayMins(k){let m=0;(S.sessions||[]).forEach(x=>{if(x.day===k)m+=x.mins||0});if(!m)S.tasks.forEach(t=>{if(t.doneDate===k&&(t.status==='done'||t.status==='partial'))m+=(t.mins||0)*(t.status==='partial'?.5:1)});return Math.round(m)}
 function weekStats(ws){const days=[0,1,2,3,4,5,6].map(i=>addD(ws,i)),mins=days.map(dayMins),T=S.tasks.filter(t=>t.date>=ws&&t.date<=addD(ws,6)),
   done=T.filter(t=>t.status==='done').length,part=T.filter(t=>t.status==='partial').length,miss=T.filter(t=>t.date<today()&&t.status!=='done'&&t.status!=='partial'),
   sub={};T.forEach(t=>{const o=sub[t.subject]||(sub[t.subject]={m:0,x:0});if(t.status==='done'||t.status==='partial')o.m+=t.mins||0;else if(t.date<today())o.x++});
   const subs=Object.entries(sub),top=subs.sort((a,b)=>b[1].m-a[1].m)[0],weak=Object.entries(sub).sort((a,b)=>b[1].x-a[1].x)[0],bi=mins.indexOf(Math.max(...mins));
   return{ws,days,mins,total:mins.reduce((a,b)=>a+b,0),planned:T.length,done,part,miss:miss.length,active:mins.filter(m=>m>0).length,
    best:mins[bi]>0?days[bi]:'',topSub:top&&top[1].m>0?top[0]:'',weakSub:weak&&weak[1].x>=2?weak[0]:'',pct:T.length?Math.round((done+part/2)/T.length*100):0}}
 const bars=w=>{const mx=Math.max(30,...w.mins);return`<div class="wbars" role="img" aria-label="Minutes studied each day this week">${w.days.map((d,i)=>`<div class="wb${d===today()?' now':''}"><i style="height:${Math.max(4,Math.round(w.mins[i]/mx*100))}%"></i><span>${'MTWTFSS'[i]}</span></div>`).join('')}</div>`};
 window.reportCard=()=>{const w=weekStats(wkOf(today())),p=weekStats(addD(wkOf(today()),-7)),ch=p.total>0?Math.round((w.total-p.total)/p.total*100):null,sh=shieldsLeft();
  return`<section class="card" style="margin-top:12px"><div class="row sp" style="align-items:flex-start"><div><h2 style="margin:0 0 2px">This week</h2><p class="sm mu" style="margin:0">${hm(w.total)} studied &middot; ${w.done} task${w.done===1?'':'s'} done${ch==null?'':' &middot; '+(ch>=0?'+':'')+ch+'% vs last week'}</p></div><button type="button" class="btn o s" data-a="wrep">Last week</button></div>${bars(w)}`
   +`<div class="row sp" style="margin-top:10px"><span class="sm mu">Streak shields this week</span><span class="shd" aria-label="${sh} of ${SHIELDS} left">${'<b>&#128737;</b>'.repeat(sh)}${'<b class="off">&#128737;</b>'.repeat(SHIELDS-sh)}</span></div></section>`};
 function weekHtml(w,prev){const ch=prev&&prev.total>0?Math.round((w.total-prev.total)/prev.total*100):null;
  return`<h2 style="margin-top:0">${w.ws===wkOf(today())?'This week so far':'Your week in review'}</h2><p class="sm mu" style="margin:0 0 6px">${fD(w.ws)} to ${fD(addD(w.ws,6))}</p>${bars(w)}`
   +`<div class="stats" style="margin-top:12px"><div><b>${hm(w.total)}</b><span>studied</span></div><div><b>${w.done}/${w.planned}</b><span>tasks done</span></div><div><b>${w.active}/7</b><span>active days</span></div></div>`
   +`<ul class="wl">${w.best?`<li>Best day: <b>${fD(w.best)}</b> (${hm(Math.max(...w.mins))})</li>`:''}${w.topSub?`<li>Most time on <b>${esc(w.topSub)}</b></li>`:''}${w.weakSub?`<li>Slipped most on <b>${esc(w.weakSub)}</b>. Give it a slot early this week.</li>`:''}${ch==null?'':`<li>${ch>=0?'Up':'Down'} <b>${Math.abs(ch)}%</b> on the week before</li>`}${w.total?'':'<li>No study logged this week.</li>'}</ul>`}
 function shareImg(w){const c=document.createElement('canvas');c.width=1080;c.height=1350;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,1350);g.addColorStop(0,'#2B2F8F');g.addColorStop(1,'#0F1226');x.fillStyle=g;x.fillRect(0,0,1080,1350);
  x.fillStyle='#fff';x.textAlign='center';x.font='bold 64px system-ui,sans-serif';x.fillText('My week on Tasky',540,150);x.font='34px system-ui,sans-serif';x.fillStyle='rgba(255,255,255,.7)';x.fillText(fD(w.ws)+' to '+fD(addD(w.ws,6)),540,205);
  x.fillStyle='#FFD45A';x.font='bold 190px system-ui,sans-serif';x.fillText(hm(w.total),540,470);x.fillStyle='#fff';x.font='40px system-ui,sans-serif';x.fillText('studied  \u00B7  '+w.done+' tasks done  \u00B7  '+w.active+'/7 days',540,540);
  const mx=Math.max(30,...w.mins);w.mins.forEach((m,i)=>{const h=Math.max(10,m/mx*380),X=130+i*135;x.fillStyle=w.days[i]===today()?'#FFD45A':'#7C8CFF';x.beginPath();x.roundRect?x.roundRect(X,1000-h,90,h,16):x.rect(X,1000-h,90,h);x.fill();x.fillStyle='rgba(255,255,255,.75)';x.font='34px system-ui,sans-serif';x.fillText('MTWTFSS'[i],X+45,1052)});
  x.fillStyle='rgba(255,255,255,.9)';x.font='italic 38px system-ui,sans-serif';x.fillText(LINES[doy()%LINES.length],540,1160);x.font='bold 44px system-ui,sans-serif';x.fillStyle='#FFD45A';x.fillText('Tasky',540,1270);return c}
 /* ---------- milestones ---------- */
 const MS=[3,7,14,30,50,100,200,365];
 const MSG={3:'Three days in a row. The habit is forming.',7:'A full week. This is where most people stop, and you did not.',14:'Two weeks of showing up.',30:'30 days. You are a different student now.',50:'50 days of consistency.',100:'100 days. Very few people ever get here.',200:'200 days. Unstoppable.',365:'A whole year. Proud of you.'};
 function newMile(){const hb=HB(),s=streak(),ms=hb.ms||(hb.ms=[]);const m=MS.filter(x=>s>=x&&!ms.includes(x)).pop();return m||0}
 /* ---------- memories ---------- */
 const JR=()=>HB().jr||(HB().jr={});
 const dueLetter=()=>(HB().lt||[]).find(l=>!l.read&&l.open<=today());
 function pastMemory(){const jr=JR(),ks=Object.keys(jr).filter(k=>diff(k,today())>=7&&jr[k].t).sort();if(!ks.length)return null;const k=ks[(doy()+ks.length)%ks.length];return{k,t:jr[k].t,n:diff(k,today())}}

 /* ---------- the daily overlay ---------- */
 let ov=null,V0={view:'',sel:'',pal:0,custom:'',skip:true},tr=null;
 const AWAY=30e3;                 // coming back after this long in the background counts as opening the app again
 const setUp=()=>S.p.onboarded&&!(authOn()&&!CL().user);
 const tracedToday=()=>HB().skDone===today();
 function extras(){const hb=HB(),o=[];const m=newMile();if(m)o.push(`<div class="skx"><b>&#127881; ${m}-day streak!</b><p>${MSG[m]}</p></div>`);
  const L=dueLetter();if(L)o.push(`<div class="skx"><b>&#9993; A letter from you</b><p class="skl">${esc(L.t).replace(/\n/g,'<br>')}</p><small>Written ${diff(L.made,today())} days ago</small></div>`);
  if(hb.shNote&&hb.shNote.length){o.push(`<div class="skx"><b>&#128737; Streak shield used</b><p>It covered ${hb.shNote.map(fD).join(', ')}. ${shieldsLeft()} left this week.</p></div>`)}
  const pm=pastMemory();if(pm&&(doy()%3===0))o.push(`<div class="skx"><b>&#10024; ${pm.n} days ago you wrote</b><p>&ldquo;${esc(pm.t)}&rdquo;</p></div>`);
  if(new Date().getDay()===1&&hb.rep!==addD(wkOf(today()),-7)&&weekStats(addD(wkOf(today()),-7)).total>0)o.push(`<div class="skx"><b>&#128202; Your week in review is ready</b><button type="button" class="btn o s" data-a="wrep" style="margin-top:6px">See it</button></div>`);
  const q=window.dayExtra&&window.dayExtra();if(q)o.push(q);return o}
 function mount(){if(ov)return;ov=document.createElement('div');ov.id='sk';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','Daily Sankalp');
  const h=new Date().getHours(),bg=h<6||h>=19?'#0F1226':h<11?'#3A2A6E':h<17?'#1F3A8A':'#5B2A6E';
  ov.style.setProperty('--skb',bg);ov.innerHTML='<div class="skbg" aria-hidden="true"><i></i><i></i><i></i></div><div class="skin"></div>';
  ['touchstart','touchmove','touchend'].forEach(t=>ov.addEventListener(t,e=>e.stopPropagation(),{passive:true}));
  document.body.appendChild(ov);document.body.classList.add('skon')}
 function unmount(){if(tr){tr.stop();tr=null}if(ov){ov.remove();ov=null}document.body.classList.remove('skon')}
 const inn=()=>ov.querySelector('.skin');
 function viewPick(){const s=HB().sk||{};V0.view='pick';if(!V0.sel)V0.sel=s.word||'om';
  inn().innerHTML=`<h1 class="skh">Your Sankalp</h1><p class="skp">Choose a word. Each time you open Tasky you will trace it with your finger, take a breath, and begin. Only you see it, and you can change it any time.</p>`
   +`<div class="skc">${WORDS.map(w=>`<button type="button" class="chip" data-a="skw" data-v="${w[0]}" aria-pressed="${V0.sel===w[0]}">${esc(w[2])}</button>`).join('')}</div>`
   +(V0.sel==='mine'?`<input id="sk_c" class="skt" maxlength="14" placeholder="Your word or short phrase" value="${esc(V0.custom||s.custom||'')}" autocomplete="off">`:'')
   +`<p class="skp" style="margin:14px 0 6px">Colour</p><div class="skc">${PAL.map((p,i)=>`<button type="button" class="chip" data-a="skp" data-v="${i}" aria-pressed="${V0.pal===i}" style="--c:${p.b}">${p.n}</button>`).join('')}</div>`
   +`<div class="skc" style="margin-top:12px">${`<button type="button" class="chip" data-a="sksk" aria-pressed="${V0.skip}">Allow me to skip</button>`}</div>`
   +`<div class="skb"><button type="button" class="btn w" data-a="skgo">Begin</button><button type="button" class="skl2" data-a="skoff">Use a simple word</button></div>`}
 function startTrace(guest){const sk=guest?{}:HB().sk,word=guest?'Focus':wordText(),pal=PAL[sk.pal||0];V0.view='trace';V0.guest=!!guest;
  const n=(sk.cnt||0)+(!guest&&tracedToday()?0:1);
  inn().innerHTML=`<p class="skd">${guest?'Welcome to Tasky':'Day '+n+' of your Sankalp'}</p><h1 class="skh sm2">Trace the word</h1><p class="skp" id="skhint">Slide your finger over the glowing letters. Take one slow breath.</p><div class="skcv"><canvas id="skcv" aria-label="Trace ${esc(word)} with your finger"></canvas></div><div class="skpg" aria-hidden="true"><i id="skpg"></i></div><div class="skb"><button type="button" class="skl2" id="sksp" data-a="skskip" hidden>Skip</button></div>`;
  tr=tracer($('#skcv'),word,pal,()=>{vib([30,40,60]);setTimeout(viewDone,900)});if(guest||sk.skip!==false)setTimeout(()=>{const b=$('#sksp');if(b)b.hidden=false},guest?600:1200)}
 /* the tracing canvas: letters are a mask; the finger lights up the letters it passes over */
 function tracer(cv,word,pal,done){const W=Math.min(innerWidth-32,460),H=Math.round(Math.min(300,innerHeight*.36)),dpr=Math.min(2,devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr;cv.style.width=W+'px';cv.style.height=H+'px';
  const x=cv.getContext('2d');x.scale(dpr,dpr);const mk=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c};
  const mask=mk(),lit=mk(),comp=mk(),mx=mask.getContext('2d'),lx=lit.getContext('2d'),cx=comp.getContext('2d');
  let fs=Math.min(H*.8,260);mx.textAlign='center';mx.textBaseline='middle';const lines=word.length>9&&word.includes(' ')?word.split(' ').reduce((a,w)=>{const l=a[a.length-1];if(l&&(l+' '+w).length<=9)a[a.length-1]=l+' '+w;else a.push(w);return a},['']).filter(Boolean).slice(0,2):[word];
  const fit=()=>{for(;fs>22;fs-=4){mx.font='bold '+fs+'px '+FONT;if(Math.max(...lines.map(l=>mx.measureText(l).width))<=W*.88&&fs*lines.length*1.05<=H*.92)break}};fit();
  mx.fillStyle='#000';lines.forEach((l,i)=>mx.fillText(l,W/2,H/2+(i-(lines.length-1)/2)*fs*1.05));
  const id=mx.getImageData(0,0,W,H).data,pts=[];for(let yy=2;yy<H;yy+=5)for(let xx=2;xx<W;xx+=5)if(id[(yy*W+xx)*4+3]>128)pts.push([xx,yy,0]);
  let cov=0,fin=false,raf=0,down=false,sp=[],t0=performance.now(),last=0,fx=0;const R=17,need=.75;
  const prog=$('#skpg');
  function brush(px,py){lx.save();const g=lx.createRadialGradient(px,py,2,px,py,R);g.addColorStop(0,pal.a);g.addColorStop(1,pal.b);lx.fillStyle=g;lx.beginPath();lx.arc(px,py,R,0,6.283);lx.fill();lx.restore();
   let n=0;for(const p of pts){if(!p[2]&&(p[0]-px)*(p[0]-px)+(p[1]-py)*(p[1]-py)<R*R){p[2]=1;cov++;n++}}
   if(n&&cov%9===0)vib(4);for(let k=0;k<2;k++)sp.push({x:px+(Math.random()-.5)*14,y:py+(Math.random()-.5)*14,vx:(Math.random()-.5)*50,vy:-20-Math.random()*40,l:0});
   if(prog)prog.style.width=Math.min(100,Math.round(cov/pts.length/need*100))+'%';
   if(!fin&&pts.length&&cov/pts.length>=need){fin=true;fx=performance.now();done()}}
  function pos(e){const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*(W/r.width),(e.clientY-r.top)*(H/r.height)]}
  const dn=e=>{down=true;const[p,q]=pos(e);brush(p,q);try{cv.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()},mv=e=>{if(!down)return;const[p,q]=pos(e);brush(p,q);e.preventDefault()},up=()=>{down=false};
  cv.addEventListener('pointerdown',dn);cv.addEventListener('pointermove',mv);cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  function draw(now){raf=requestAnimationFrame(draw);if(now-last<30)return;const dt=Math.min(.08,(now-last)/1e3);last=now;x.clearRect(0,0,W,H);
   x.save();x.globalAlpha=.9;const bw=.5+.5*Math.sin((now-t0)/700);   // the letters breathe softly
   x.drawImage(mask,0,0);x.globalCompositeOperation='source-in';x.fillStyle=`rgba(255,255,255,${.12+.08*bw})`;x.fillRect(0,0,W,H);x.restore();
   x.save();x.shadowColor='rgba(255,255,255,.55)';x.shadowBlur=10;x.strokeStyle='rgba(255,255,255,.5)';x.lineWidth=1.4;x.setLineDash([5,6]);x.font='bold '+fs+'px '+FONT;x.textAlign='center';x.textBaseline='middle';lines.forEach((l,i)=>x.strokeText(l,W/2,H/2+(i-(lines.length-1)/2)*fs*1.05));x.restore();
   cx.globalCompositeOperation='source-over';cx.clearRect(0,0,W,H);cx.drawImage(lit,0,0);cx.globalCompositeOperation='destination-in';cx.drawImage(mask,0,0);
   if(fin){const f=Math.min(1,(now-fx)/500);x.save();x.shadowColor=`rgba(${pal.g},${.9*f})`;x.shadowBlur=30*f;x.drawImage(comp,0,0);x.restore()}
   x.save();x.shadowColor=`rgba(${pal.g},.9)`;x.shadowBlur=18;x.drawImage(comp,0,0);x.restore();
   for(let i=sp.length-1;i>=0;i--){const s=sp[i];s.l+=dt;if(s.l>.7){sp.splice(i,1);continue}s.x+=s.vx*dt;s.y+=s.vy*dt;x.fillStyle=`rgba(255,240,200,${1-s.l/.7})`;x.beginPath();x.arc(s.x,s.y,2.2,0,6.283);x.fill()}}
  raf=requestAnimationFrame(draw);
  return{stop(){cancelAnimationFrame(raf)},pts:()=>pts.map(p=>[p[0],p[1]]),box:()=>cv.getBoundingClientRect(),cov:()=>cov/Math.max(1,pts.length),need}}
 // the summary (letters, milestones, shields) is shown after the first trace of the day; later openings go straight back to the app
 function viewDone(){if(!ov||V0.view!=='trace')return;if(tr){tr.stop();tr=null}if(V0.guest){unmount();return}
  const hb=HB();hb.sk=hb.sk||{};const first=!tracedToday();
  if(first){hb.sk.cnt=(hb.sk.cnt||0)+1;hb.skDone=today();save()}
  if(first||newMile()||dueLetter())viewSummary(true);else finish()}
 function viewSummary(blessed){const hb=HB(),ex=extras(),sh=shieldsLeft(),s=streak(),pal=PAL[(hb.sk&&hb.sk.pal)||0];V0.view='sum';
  inn().innerHTML=`<div class="skok" style="--c:${pal.b}" aria-hidden="true">&#10003;</div><h1 class="skh sm2">${blessed?'Day '+(hb.sk.cnt||1)+' of your Sankalp':greetWord()}</h1><p class="skq">${esc(LINES[doy()%LINES.length])}</p>`
   +`<div class="sks"><span><b>${s}</b> day streak</span><span><b>${sh}</b> shield${sh===1?'':'s'} left</span></div>`+ex.join('')+`<div class="skb"><button type="button" class="btn w" data-a="skend">Start my day</button></div>`;
  const L=dueLetter();if(L){L.read=1;save()}const m=newMile();if(m){(hb.ms=hb.ms||[]).push(m);save();confetti()}}
 const greetWord=()=>{const h=new Date().getHours();return h<12?'Good morning':h<17?'Good afternoon':'Good evening'};
 function confetti(){const c=document.createElement('canvas');c.className='skcf';c.width=innerWidth;c.height=innerHeight;ov.appendChild(c);const x=c.getContext('2d'),P=[];for(let i=0;i<90;i++)P.push({x:Math.random()*c.width,y:-20-Math.random()*200,vx:(Math.random()-.5)*60,vy:120+Math.random()*180,r:3+Math.random()*4,c:['#FFD45A','#FF8FA3','#7CF7FF','#B388FF','#6CF5D6'][i%5]});let t=0,l=performance.now();
  (function f(n){const dt=Math.min(.05,(n-l)/1e3);l=n;t+=dt;x.clearRect(0,0,c.width,c.height);P.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;x.fillStyle=p.c;x.fillRect(p.x,p.y,p.r,p.r*1.6)});if(t<3.2&&c.isConnected)requestAnimationFrame(f);else c.remove()})(l)}
 // save only when something changes, so reopening offline never looks newer than changes made on another phone
 function finish(){if(HB().last!==today()){HB().last=today();save()}unmount()}
 function open(){mount();if(!setUp()){startTrace(true);return}
  applyShields();const hb=HB();if(hb.sk&&hb.sk.off){hb.sk={word:'focus',pal:0,cnt:hb.sk.cnt||0};save()}
  if(!hb.sk||!hb.sk.word){V0.sel='';viewPick()}else startTrace()}
 /* when to show it: on every opening of the app, but never on top of a running timer, a test or a plan being built */
 let due=true,hidAt=0;
 function tick(){try{if(!due||ov||!S||!ready)return;
   const sp=document.getElementById('spl');if(sp&&!sp.classList.contains('out'))return;   // let the opening splash finish first
   if(S.timer||document.getElementById('qx')||V.build){due=false;return}                   // never interrupt study: skip this opening
   if(sheetOpen())return;
   due=false;open()}catch(e){console.error(e)}}
 Object.assign(A,{
  skw:d=>{const c=$('#sk_c');if(c)V0.custom=c.value;V0.sel=d.v;viewPick()},skp:d=>{const c=$('#sk_c');if(c)V0.custom=c.value;V0.pal=+d.v;viewPick()},sksk:()=>{const c=$('#sk_c');if(c)V0.custom=c.value;V0.skip=!V0.skip;viewPick()},
  skgo:()=>{const c=$('#sk_c');if(c)V0.custom=c.value;if(V0.sel==='mine'&&!(V0.custom||'').trim()){toast('Type your word first.');return}const hb=HB();hb.sk=Object.assign(hb.sk||{},{word:V0.sel,custom:V0.sel==='mine'?V0.custom.trim():'',pal:V0.pal,skip:V0.skip});save();if(ov&&ov.dataset.set){unmount();render();toast('Sankalp saved');return}startTrace()},
  skoff:()=>{const hb=HB();hb.sk=Object.assign(hb.sk||{},{off:false,word:'focus',pal:V0.pal,skip:true});save();if(ov&&ov.dataset.set){unmount();render();toast('Sankalp saved');return}startTrace()},
  skskip:()=>{if(V0.guest){unmount();return}if(HB().last!==today()&&extras().length){HB().last=today();save();viewSummary(false)}else finish()},
  skend:()=>finish(),
  sket:()=>{V0.sel='';V0.view='';mount();ov.dataset.set='1';viewPick()},sk_x:()=>{unmount()},
  skon:()=>{const hb=HB();hb.sk=Object.assign(hb.sk&&!hb.sk.off?hb.sk:{},{});if(!hb.sk.word)hb.sk={};save();A.sket()},
  wrep:()=>{const w=weekStats(addD(wkOf(today()),-7)),hb=HB();hb.rep=w.ws;save();const t=weekStats(wkOf(today()));sheet(weekHtml(w,weekStats(addD(w.ws,-7)))+`<div class="row" style="margin-top:12px"><button type="button" class="btn o" style="flex:1" data-a="wshare">Share picture</button><button type="button" class="btn" style="flex:1" data-a="x">Close</button></div>`)},
  wshare:async()=>{const w=weekStats(addD(wkOf(today()),-7));try{const c=shareImg(w),b=await new Promise(r=>c.toBlob(r,'image/png')),f=new File([b],'my-week-on-tasky.png',{type:'image/png'});
    if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'My week on Tasky'});return}
    const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='my-week-on-tasky.png';document.body.appendChild(a);a.click();a.remove();toast('Picture saved')}catch(e){}},
  /* journal */
  jr:()=>{const t=(JR()[today()]||{}),m=t.m||'';sheet(`<h2 style="margin-top:0">One good thing today</h2><p class="sm mu">Write one line. Months from now you will be glad you did.</p><div class="skc" id="jm">${['&#128512;','&#128578;','&#128528;','&#128531;'].map((e,i)=>`<button type="button" class="chip" data-a="jrm" data-v="${i}" aria-pressed="${m==String(i)}">${e}</button>`).join('')}</div><textarea id="jt" class="skt" rows="3" maxlength="240" placeholder="Today I...">${esc(t.t||'')}</textarea><div class="row" style="margin-top:10px"><button type="button" class="btn o" style="flex:1" data-a="x">Not now</button><button type="button" class="btn" style="flex:1" data-a="jrs">Save</button></div>`);setTimeout(()=>{const e=$('#jt');if(e)e.focus()},50)},
  jrm:d=>{$$('#jm .chip').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===d.v));window.__jm=d.v},
  jrs:()=>{const v=($('#jt').value||'').trim();const jr=JR();if(!v){delete jr[today()]}else jr[today()]={t:v,m:window.__jm!=null?window.__jm:(jr[today()]||{}).m||''};window.__jm=null;save();closeSheet();render();toast(v?'Saved to your memories':'Cleared')},
  lane:()=>{const jr=JR(),ks=Object.keys(jr).sort().reverse();sheet(`<h2 style="margin-top:0">Memory lane</h2>`+(ks.length?`<div class="mlane">${ks.slice(0,60).map(k=>`<div class="mi"><span class="sm mu">${fD(k)} ${['&#128512;','&#128578;','&#128528;','&#128531;'][jr[k].m]||''}</span><p>${esc(jr[k].t)}</p></div>`).join('')}</div>`:'<p class="mu">Nothing yet. Write your first line tonight.</p>')+`<div class="row" style="margin-top:10px"><button type="button" class="btn o" style="flex:1" data-a="jr">Write today</button><button type="button" class="btn" style="flex:1" data-a="x">Close</button></div>`)},
  /* letters to the future */
  lt:()=>{const ex=S.p.examDate&&S.p.examDate>today()?S.p.examDate:'',o=[[addD(today(),30),'In 30 days'],[addD(today(),90),'In 90 days'],[addD(today(),180),'In 6 months']];if(ex)o.unshift([ex,'On exam day']);
   sheet(`<h2 style="margin-top:0">A letter to future you</h2><p class="sm mu">Write to yourself. It stays sealed and opens on the day you choose.</p><textarea id="lt_t" class="skt" rows="5" maxlength="800" placeholder="Dear me, ..."></textarea><div class="skc" id="lt_o">${o.map((x,i)=>`<button type="button" class="chip" data-a="lto" data-v="${x[0]}" aria-pressed="${i===0}">${x[1]}</button>`).join('')}</div><div class="row" style="margin-top:10px"><button type="button" class="btn o" style="flex:1" data-a="x">Cancel</button><button type="button" class="btn" style="flex:1" data-a="lts">Seal it</button></div>`);window.__lo=o[0][0]},
  lto:d=>{window.__lo=d.v;$$('#lt_o .chip').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===d.v))},
  lts:()=>{const t=($('#lt_t').value||'').trim();if(t.length<5){toast('Write a few words first.');return}const hb=HB();(hb.lt=hb.lt||[]).push({id:uid(),t,open:window.__lo,made:today()});save();closeSheet();render();toast('Sealed. It opens on '+fD(window.__lo))}});


 /* ---------- the archer: a small illustration for any feature that cannot work right now ----------
    window.aimArcher('Live is resting','Try again in a moment') returns a card; drop it in place of a broken section. */
 window.aimArcher=(title,msg,btn)=>`<div class="aimc" role="img" aria-label="${esc(title||'Taking aim')}. An archer draws a bow and shoots an arrow at a target."><svg viewBox="0 0 240 140" aria-hidden="true" focusable="false">
  <ellipse cx="70" cy="128" rx="34" ry="5" fill="currentColor" opacity=".12"/>
  <g class="at"><circle cx="205" cy="70" r="34" fill="#fff" stroke="#27348B" stroke-width="3"/><circle cx="205" cy="70" r="24" fill="#E8A200"/><circle cx="205" cy="70" r="15" fill="#fff"/><circle cx="205" cy="70" r="7" fill="#B83227"/><rect x="203" y="104" width="4" height="26" rx="2" fill="#7a5a3a"/></g>
  <g class="ab"><circle cx="58" cy="82" r="30" fill="#4658D0" stroke="#27348B" stroke-width="3"/>
   <path d="M34 62 Q58 40 82 62 Q58 52 34 62Z" fill="#E8A200"/>
   <circle cx="68" cy="78" r="5.5" fill="#fff"/><circle cx="70" cy="78" r="2.6" fill="#1B2040"/><circle cx="50" cy="80" r="3.2" fill="#fff"/><circle cx="51" cy="80" r="1.6" fill="#1B2040"/>
   <path d="M60 94 Q66 98 71 93" stroke="#1B2040" stroke-width="2.4" fill="none" stroke-linecap="round"/>
   <rect x="46" y="108" width="9" height="16" rx="4" fill="#27348B"/><rect x="62" y="108" width="9" height="16" rx="4" fill="#27348B"/></g>
  <path d="M96 34 Q124 70 96 106" stroke="#7a5a3a" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M96 34 L96 106" stroke="#555" stroke-width="1.4" fill="none"/>
  <g transform="translate(80,70)"><g class="ar"><line x1="0" y1="0" x2="58" y2="0" stroke="#7a5a3a" stroke-width="3" stroke-linecap="round"/><path d="M58 -5 L68 0 L58 5Z" fill="#555"/><path d="M0 0 L-6 -5 M0 0 L-6 5" stroke="#B83227" stroke-width="2.4" stroke-linecap="round"/></g></g>
 </svg><h3>${esc(title||'')}</h3>${msg?`<p class="sm mu">${esc(msg)}</p>`:''}${btn||''}</div>`;
 /* cards for other screens */
 window.habitHome=()=>{if(!S||!S.p.onboarded||new Date().getHours()<18||JR()[today()])return'';return`<section class="card jrc"><div class="row sp"><span><b>How was today?</b><br><span class="sm mu">One line for your memory lane</span></span><button type="button" class="btn o s" data-a="jr">Write</button></div></section>`};
 window.habitCard=()=>{const hb=HB(),sk=hb.sk,n=Object.keys(JR()).length,L=(hb.lt||[]).filter(l=>!l.read),nx=L.map(l=>l.open).sort()[0];
  return`<section class="card"><h2>Sankalp and memories</h2>`
   +`<div class="row sp"><span><b>Sankalp</b><br><span class="sm mu">${sk&&!sk.off&&sk.word?'Tracing "'+esc(wordText())+'" each time you open &middot; '+(sk.cnt||0)+' days':'Off'}</span></span><button type="button" class="btn o s" data-a="${sk&&!sk.off&&sk.word?'sket':'skon'}">${sk&&!sk.off&&sk.word?'Change':'Turn on'}</button></div>`
   +`<div class="row sp" style="margin-top:12px"><span><b>Memory lane</b><br><span class="sm mu">${n} line${n===1?'':'s'} written</span></span><button type="button" class="btn o s" data-a="lane">Open</button></div>`
   +`<div class="row sp" style="margin-top:12px"><span><b>Letters to future me</b><br><span class="sm mu">${L.length?L.length+' sealed, next opens '+fD(nx):'None sealed'}</span></span><button type="button" class="btn o s" data-a="lt">Write</button></div></section>`};
 setInterval(tick,300);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){hidAt=Date.now();return}if(hidAt&&Date.now()-hidAt>=AWAY)due=true;hidAt=0;setTimeout(tick,100)});
 window.Habit={archer:window.aimArcher,weekStats,applyShields,wkOf,streak,debug:{open,tick,viewSummary:()=>{mount();viewSummary(true)},tr:()=>tr}};
})();
