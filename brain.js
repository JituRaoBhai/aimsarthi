/* LEARNING BRAIN (v39): the planning rules are not fixed numbers any more. They are worked out from what this person really does.
   - Recent weeks count most (a day's weight halves every 21 days), so the rules change as habits change.
   - With little history, a rule stays near its starting value: the community average if there is one, otherwise a sensible default.
   - Nothing is stored that cannot be worked out again from tasks, sessions and tests, so two phones never disagree for long.
   Pure functions only (no screen, no network). Loaded after app.js helpers are declared and used by engine.js and app.js. */
const Brain=(()=>{
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const r2=v=>Math.round(v*100)/100;
 const r15=v=>Math.round(v/15)*15;
 const DEF={load:0.85,block:75,spacing:1};
 const LIM={load:[0.6,0.92],block:[30,90],spacing:[0.6,1.6],pace:[0.75,1.45],dow:[0.6,1.15]};
 const WINDOW=120,HALF=21,TESTHALF=45;
 const LADDER=[2,7,18,35,70];   // days until the next revision, after 0,1,2,3,4 good recalls
 const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 const shrink=(own,n,prior,k)=>(n*own+k*prior)/(n+k);   // n = how much own evidence, k = how strongly to hold the starting value
 const weight=(d,t0,half)=>Math.pow(0.5,Math.max(0,diff(d,t0))/(half||HALF));
 const median=a=>{const s=a.slice().sort((x,y)=>x-y),n=s.length;return n?(n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2):0};
 const localDay=iso=>{const d=new Date(iso);return isNaN(d)?'':d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 const qkey=t=>t.tk||(t.subject+'|'+String(t.topic).replace(/^(Revise: |Practice questions: )/,'').replace(/ \(part \d+\)$/,''));
 const ran=t=>t.status==='done'||t.status==='partial';

 /* One record per past day: minutes planned, minutes of planned work done, minutes actually studied, and the day's limit. */
 function dayRecords(st,t0,from){
  const R={},tasks=st.tasks||[],rec=d=>R[d]||(R[d]={d,planned:0,done:0,effort:0,sess:0});
  const inW=d=>d&&d<t0&&d>=from;
  tasks.forEach(t=>{
   if(inW(t.date)){const r=rec(t.date);r.planned+=t.mins||0;r.done+=doneMin(t)}
   // ticked a day or two late still counts for the day it was planned; done early counts for the day it was done
   const on=t.doneDate&&t.doneDate<t.date?t.doneDate:t.date;
   if(t.doneDate&&ran(t)&&inW(on))rec(on).effort+=doneMin(t);
   // a task moved AFTER its day had passed was still missed on that day
   (t.history||[]).forEach(h=>{if(!inW(h.from)||!(h.from<localDay(h.at)))return;
    const copy=t.gen===false&&t.history.length===1&&tasks.some(x=>x!==t&&x.resolved&&x.status==='partial'&&x.date===h.from&&x.subject===t.subject&&x.topic===t.topic);
    if(!copy)rec(h.from).planned+=t.mins||0});
  });
  (st.sessions||[]).forEach(s=>{if(s&&s.mins>0&&inW(s.day))rec(s.day).sess+=s.mins});
  const h=(+st.hours||4)*60;
  return Object.values(R).map(r=>{r.effort=Math.max(r.effort,r.sess);r.cap=Math.max(30,h*((st.dayCap||{})[r.d]||1));return r});
 }

 /* prior = community values {load, block, spacing} (optional). st = {tasks,sessions,tests,hours,dayCap,exam,off,from} */
 function model(st,t0,prior){
  const P0=Object.assign({},DEF);
  for(const k in DEF){const v=prior&&prior[k];if(typeof v==='number'&&v>=LIM[k][0]&&v<=LIM[k][1])P0[k]=v}
  let from=addD(t0,-WINDOW);if(st.from&&st.from>from)from=st.from;
  const tasks=(st.tasks||[]),past=tasks.filter(t=>t.date<t0&&t.date>=from);
  const sess=(st.sessions||[]).filter(s=>s&&s.day>=from&&s.day<=t0&&s.mins>0);
  const recs=dayRecords(st,t0,from),planned=recs.filter(r=>r.planned>0);
  const own={},why=[];

  /* 1. How full a day should be */
  let pw=0,dw=0;planned.forEach(r=>{const w=weight(r.d,t0);pw+=w*r.planned;dw+=w*Math.min(r.done,r.planned)});
  const completion=pw>0?dw/pw:null;
  let load=P0.load;
  if(planned.length>=3&&completion!==null){const raw=clamp(0.72+(completion-0.55)*0.42,0.65,0.92);load=shrink(raw,planned.length,P0.load,4);if(planned.length>=7)own.load=r2(raw)}
  const last7=planned.filter(r=>diff(r.d,t0)<=7),p7=last7.reduce((a,r)=>a+r.planned,0),d7=last7.reduce((a,r)=>a+Math.min(r.done,r.planned),0);
  const recovery=last7.length>=3&&p7>0&&d7/p7<0.45;
  if(recovery)load=Math.min(load,0.65);

  /* 2. Which weekdays are heavier or lighter for this person */
  const dow=[1,1,1,1,1,1,1],week=[];
  if(planned.length>=10)for(let wd=0;wd<7;wd++){
   const L=planned.filter(r=>pd(r.d).getDay()===wd);if(L.length<2)continue;
   let w0=0,e=0,p=0,d=0;L.forEach(r=>{const w=weight(r.d,t0,42);w0+=w;e+=w*r.effort/r.cap;p+=w*r.planned;d+=w*Math.min(r.done,r.planned)});
   week.push({wd,n:L.length,rel:e/w0,comp:p>0?d/p:0});
  }
  // compared with a TYPICAL weekday (the median), so one weak day never pushes extra work onto all the others
  const typical=week.length?median(week.map(x=>x.rel)):0;
  if(typical>0.05)week.forEach(x=>{
   // if almost everything planned on that weekday gets done, try a little more next time
   const ratio=x.rel/typical*(1+0.25*Math.max(0,x.comp-0.85));
   const f=clamp(shrink(ratio,x.n,1,3),LIM.dow[0],LIM.dow[1]);
   if(Math.abs(f-1)>=0.08)dow[x.wd]=r2(f);
  });

  /* 3. Block length that fits this person's focus */
  const lens=sess.filter(s=>s.mins>=15).map(s=>Math.min(s.mins,180));
  let block=P0.block;
  if(lens.length>=8){const raw=clamp(r15(median(lens)),30,90);own.block=raw;block=shrink(raw,lens.length,P0.block,10)}
  const st2=past.filter(t=>t.type==='study'),rate=L=>L.reduce((a,t)=>a+doneMin(t),0)/Math.max(1,L.reduce((a,t)=>a+t.mins,0));
  const long=st2.filter(t=>t.mins>=75),short=st2.filter(t=>t.mins<=60);
  const longHurts=long.length>=6&&short.length>=6&&rate(short)-rate(long)>=0.15;
  if(longHurts)block=Math.min(block,60);
  block=clamp(r15(block),30,90);

  /* 4. How quickly memory fades: test scores on topics studied some days earlier */
  let tw=0,tc=0,tn=0;
  (st.tests||[]).forEach(h=>{
   if(!h||h.m||!(h.n>=3)||(st.exam&&h.exam&&h.exam!==st.exam))return;
   const at=localDay(h.at);if(!at||at<from)return;
   let last='';tasks.forEach(t=>{if(ran(t)&&qkey(t)===h.key){const d=t.doneDate||t.date;if(d<at&&d>last)last=d}});
   if(!last||diff(last,at)<2)return;
   const w=weight(at,t0,TESTHALF)*h.n;tw+=w;tc+=w*(h.c||0)/h.n;tn++});
  let spacing=P0.spacing;
  if(tn>=1&&tw>0){const raw=clamp(1+(tc/tw-0.75)*1.8,0.6,1.6);spacing=shrink(raw,tn,P0.spacing,4);if(tn>=3)own.spacing=r2(raw)}
  const rev=past.filter(t=>t.type==='revision');
  const revPiling=rev.length>=6&&rate(rev)<0.4;
  if(revPiling)spacing*=1.15;
  spacing=r2(clamp(spacing,LIM.spacing[0],LIM.spacing[1]));

  /* 5. Which subjects really take longer (timed minutes against planned minutes) */
  const logged={};sess.forEach(s=>{if(s.taskId)logged[s.taskId]=(logged[s.taskId]||0)+s.mins});
  const by={},every=[];
  tasks.forEach(t=>{if(t.status!=='done'||!(t.mins>=30)||!(logged[t.id]>=10))return;const r=logged[t.id]/t.mins;if(r<0.4||r>2.2)return;every.push(r);(by[t.subject]=by[t.subject]||[]).push(r)});
  const paceAll=every.length>=4?clamp(median(every),LIM.pace[0],LIM.pace[1]):1;
  const pace={};for(const s in by)if(by[s].length>=3){const v=r2(clamp(shrink(median(by[s]),by[s].length,paceAll,4),LIM.pace[0],LIM.pace[1]));if(Math.abs(v-1)>=0.08)pace[s]=v}

  if(completion!==null&&planned.length>=3)why.push('You finish about '+Math.round(completion*100)+'% of what is planned.');
  if(recovery)why.push('The last week was hard, so the plan is lighter until you are back on track.');
  if(longHurts)why.push('Long blocks get left unfinished more often than short ones.');
  if(revPiling)why.push('Revisions were piling up, so they are spread a little wider.');

  return{rules:{load:r2(clamp(load,LIM.load[0],LIM.load[1])),block,spacing,dow,pace,paceAll:r2(paceAll),recovery},
   own,why,completion,evidence:{days:planned.length,sessions:lens.length,tests:tn}};
 }

 /* What the person has learned so far about each topic: when it was last seen and how many good recalls it has had. */
 function memory(st,t0){
  const E={},add=(k,e)=>(E[k]=E[k]||[]).push(e);
  (st.tasks||[]).forEach(t=>{if(!ran(t)||t.type==='mock'||!t.subject)return;const d=t.doneDate||t.date;if(d<=t0)add(qkey(t),{d,o:0,rev:t.type==='revision'})});
  (st.tests||[]).forEach(h=>{if(!h||!(h.n>0)||(st.exam&&h.exam&&h.exam!==st.exam))return;const d=localDay(h.at);if(d&&d<=t0)add(h.key,{d,o:1,acc:(h.c||0)/h.n,m:h.m})});
  const M={};
  for(const k in E){
   let reps=0,last='',weak=false,studied=false,seen='';
   E[k].sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.o-b.o).forEach(e=>{
    if(e.o){if(!studied)return;   // a test before any study is not a recall
     if(!e.m){if(e.acc<0.6){reps=0;weak=true}else{weak=false;if(e.acc>=0.85&&e.d>seen)reps++}}}
    else{studied=true;if(e.rev&&e.d>seen)reps++}
    last=e.d;seen=e.d});
   if(studied)M[k]={reps,last,weak};
  }
  return M;
 }

 /* Days to wait before the next revision */
 function gap(reps,weak,spacing){return Math.max(1,Math.round(LADDER[Math.min(reps,LADDER.length-1)]*(weak?0.5:1)*(spacing||1)))}

 /* Plain-language list of the current rules */
 function describe(R){
  const out=[];
  out.push('About '+Math.round(R.load*100)+'% of your daily hours is planned'+(R.recovery?' (recovery week).':'.'));
  out.push('Study blocks of about '+R.block+' minutes.');
  const lo=[],hi=[];R.dow.forEach((f,i)=>{if(f<1)lo.push(DAYS[i]+'s');else if(f>1)hi.push(DAYS[i]+'s')});
  if(lo.length)out.push('Lighter on '+lo.join(', ')+'.');
  if(hi.length)out.push('A bit more on '+hi.join(', ')+'.');
  out.push(R.spacing>1.08?'You remember well, so revisions are spaced wider.':R.spacing<0.92?'Revisions come back sooner to stop forgetting.':'Revisions follow the normal rhythm.');
  const slow=Object.keys(R.pace).filter(s=>R.pace[s]>1),fast=Object.keys(R.pace).filter(s=>R.pace[s]<1);
  if(slow.length)out.push('Extra time for: '+slow.join(', ')+'.');
  if(fast.length)out.push('Less time needed for: '+fast.join(', ')+'.');
  return out;
 }

 /* What changed enough to be worth telling the person (and worth rebuilding the plan for) */
 function changes(a,b){
  if(!a||!b||!a.dow||!b.dow)return[];
  const out=[];
  if(!!a.recovery!==!!b.recovery)out.push(b.recovery?'Switched to a lighter recovery week.':'Recovery week is over.');
  else if(Math.abs(a.load-b.load)>=0.06)out.push('Daily load '+(b.load>a.load?'raised':'lowered')+' to '+Math.round(b.load*100)+'% of your hours.');
  if(a.block!==b.block)out.push('Study blocks are now about '+b.block+' minutes.');
  b.dow.forEach((f,i)=>{if(Math.abs(f-a.dow[i])>=0.15)out.push(DAYS[i]+'s are now planned '+(f>a.dow[i]?'fuller':'lighter')+'.')});
  if(Math.abs(a.spacing-b.spacing)>=0.15)out.push('Revisions now come '+(b.spacing>a.spacing?'less often.':'more often.'));
  return out;
 }

 return{DEF,LIM,model,memory,gap,describe,changes,qkey};
})();
