'use strict';
/* Runs the shared learning from GitHub Actions (free), for projects without the paid Blaze plan.
   Needs the FIREBASE_SERVICE_ACCOUNT secret, and that account needs the role "Cloud Datastore User". */
const admin=require('firebase-admin');
const {runExamAggregation}=require('./aggregate');
(async()=>{
 const raw=process.env.FIREBASE_SERVICE_ACCOUNT;
 if(!raw)throw new Error('The FIREBASE_SERVICE_ACCOUNT secret is missing.');
 const key=JSON.parse(raw);
 admin.initializeApp({credential:admin.credential.cert(key),projectId:key.project_id});
 const out=await runExamAggregation(admin);
 console.log(Object.keys(out).length?'Updated exam models: '+JSON.stringify(out):'Nothing to publish yet: an exam needs at least 3 active learners.');
})().catch(e=>{console.error(e.message);process.exit(1)});
