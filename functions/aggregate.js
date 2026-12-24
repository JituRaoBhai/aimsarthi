'use strict';
/* SHARED LEARNING: turns the anonymous study-habit numbers in examSignals into one small model per exam (examModels/{exam}).
   Used by both the nightly Cloud Function (index.js) and the free GitHub job (learn-cli.js), so there is one set of rules. */
const MIN_LEARNERS=3;                       // no model is published for fewer people than this
const EXAM_ID=/^[a-z0-9_]{2,32}$/;          // anything else is ignored: a bad name must never stop the whole run
const srt=a=>a.slice().sort((x,y)=>x-y);
const trimMed=a=>{
 if(!a.length)return null;
 const s=srt(a),k=s.length>=5?Math.max(1,Math.floor(s.length*0.1)):0,t=s.slice(k,s.length-k),n=t.length;
 return Math.round((n%2?t[(n-1)/2]:(t[n/2-1]+t[n/2])/2)*100)/100;
};
const inR=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b;

function buildModels(docs){
 const byExam={};
 docs.forEach(d=>{
  if(!d||typeof d.exam!=='string'||!EXAM_ID.test(d.exam)||!(d.activeDays>=3)||!(d.tasksDone>=5))return;
  (byExam[d.exam]=byExam[d.exam]||[]).push(d);
 });
 const models={};
 for(const exam of Object.keys(byExam)){
  const rows=byExam[exam];
  if(rows.length<MIN_LEARNERS)continue;
  const L={hr:[],mockWk:[],revCycles:[],completionRate:[],paceFactor:[],avgTestAcc:[],load:[],block:[],spacing:[]},subW={},people={load:0,block:0,spacing:0};
  const range={hr:[1,16],mockWk:[0.1,3],revCycles:[0,6],completionRate:[0.3,1.2],paceFactor:[0.7,1.5],avgTestAcc:[0,1],load:[0.6,0.92],block:[30,90],spacing:[0.6,1.6]};
  rows.forEach(r=>{
   const mult=r.completionRate>=0.70&&r.activeDays>=10?2:1;   // steady learners count twice
   for(const k in people)if(inR(r[k],...range[k]))people[k]++;
   for(let i=0;i<mult;i++)for(const k in L)if(inR(r[k],...range[k]))L[k].push(r[k]);
   if(r.weights&&typeof r.weights==='object')Object.keys(r.weights).slice(0,25).forEach(s=>{const v=r.weights[s];if(s.length<=60&&inR(v,0.5,2.5))(subW[s]=subW[s]||[]).push(v)});
  });
  const weights={};
  for(const s of Object.keys(subW))if(subW[s].length>=MIN_LEARNERS)weights[s]=trimMed(subW[s]);
  const params={hr:trimMed(L.hr)||6,mockWk:trimMed(L.mockWk)||1,revCycles:trimMed(L.revCycles)||2,practice:25};
  for(const k in people)if(people[k]>=MIN_LEARNERS)params[k]=trimMed(L[k]);   // learned rules: only when enough people back them
  models[exam]={exam,n:rows.length,params,weights,
   benchmarks:{medianCompletion:trimMed(L.completionRate)||0.8,medianPace:trimMed(L.paceFactor)||1.0,medianTestAcc:L.avgTestAcc.length>=3?trimMed(L.avgTestAcc):null}};
 }
 return models;
}

async function runExamAggregation(admin){
 const db=admin.firestore();
 const cutoff=admin.firestore.Timestamp.fromMillis(Date.now()-90*86400*1000);
 const snap=await db.collection('examSignals').where('updatedAt','>',cutoff).get();
 const docs=[];snap.forEach(d=>docs.push(d.data()));
 const models=buildModels(docs),batch=db.batch(),out={};
 for(const exam of Object.keys(models)){
  batch.set(db.doc('examModels/'+exam),{...models[exam],updatedAt:admin.firestore.FieldValue.serverTimestamp()});
  out[exam]=models[exam].n;
 }
 if(Object.keys(out).length)await batch.commit();
 return out;
}
module.exports={buildModels,runExamAggregation,trimMed};
