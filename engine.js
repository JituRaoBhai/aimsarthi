/* SELF-LEARNING ROADMAP ENGINE (v3 — learned rules + Indian exam crowd intelligence). The learned rules live in brain.js.
   Layer 1 (Individual Self-Learning):
     - Calibrates personal study velocity (actual logged session mins vs planned mins)
     - Learns daily load, weekday capacity, block length, revision spacing and per-subject pace (brain.js)
     - Auto-detects weak subjects & topics from topic test scores (S.tests) and missed/partial tasks
     - Spaced revision that survives a rebuild: every studied topic keeps its own revision history
     - Cognitive interleaving: prevents >2 consecutive blocks of the same heavy subject
     - 3-Phase exam pacing: Foundation -> Consolidation/PYQ+Mock Ramp -> Final High-Yield Sprint
   Layer 2 (Crowd Self-Learning Across All Indian Exams):
     - Blends verified topper strategies + anonymized real-user exam models (examModels/{exam})
     - Uses Bayesian shrinkage (K=15) + 10% trimmed medians so small/niche Indian exams learn safely
       and outliers/trolls can never corrupt the model.
   Backwards-compatible with app.js helpers: today, addD, diff, pd, uid, P, doneMin. */
const Engine = (() => {
 const MIN_N = 20;
 const BAYES_K = 15; // Bayesian shrinkage prior strength for safe crowd blending
 const sum0 = (a, f) => a.reduce((x, v) => x + f(v), 0);
 const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
 const srt = a => a.slice().sort((x, y) => x - y);
 const median = a => { const s = srt(a), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0 };
 const trim = a => { const s = srt(a), k = Math.floor(s.length * 0.1); return s.length >= 5 ? s.slice(k, s.length - k) : s };
 const inR = (v, r) => typeof v === 'number' && isFinite(v) && v >= r[0] && v <= r[1];
 const FIELDS = { hr: [1, 16], mockWk: [0, 3], revCycles: [0, 6], practice: [0, 80], load: [0.6, 0.92], block: [30, 90], spacing: [0.6, 1.6] };

 /* Bayesian blend between prior and crowd value: smooth transition from 0 -> N users */
 function blendCrowd(prior, crowdVal, n, k) {
  if (typeof crowdVal !== 'number' || !isFinite(crowdVal) || !(n > 0)) return prior;
  const kk = k || BAYES_K;
  return (n * crowdVal + kk * prior) / (n + kk);
 }

 /* Layer 2: learn() combines verified topper strategies AND live crowd exam model */
 function learn(exam, entries, crowdModel) {
  const seen = new Set();
  const V = (entries || []).filter(e => {
   if (!e || e.exam !== exam || !(e.verified || e.checked)) return false;
   const k = (e.src || '').trim().toLowerCase() + '|' + (e.name || '').trim().toLowerCase();
   if (seen.has(k)) return false;
   seen.add(k);
   return true;
  });

  const cm = crowdModel && crowdModel.exam === exam && crowdModel.n >= 3 ? crowdModel : null;
  const crowdN = cm ? cm.n : 0;
  const out = {
   n: V.length,
   crowdN,
   need: MIN_N,
   enough: V.length >= MIN_N || crowdN >= 5,
   params: {},
   weights: {},
   benchmarks: cm && cm.benchmarks ? cm.benchmarks : null,
   note: ''
  };

  // 1) Verified topper strategies (when >= MIN_N)
  if (V.length >= MIN_N) {
   for (const f in FIELDS) {
    const v = V.map(e => e[f]).filter(x => inR(x, FIELDS[f]));
    if (v.length >= MIN_N) out.params[f] = median(trim(v));
   }
   const W = {};
   V.forEach(e => {
    for (const s in e.weights || {}) {
     if (inR(e.weights[s], [0.25, 4])) (W[s] = W[s] || []).push(e.weights[s]);
    }
   });
   for (const s in W) if (W[s].length >= MIN_N) out.weights[s] = median(trim(W[s]));
  }

  // 2) Live crowd self-learning model from real Indian exam users (Bayesian shrinkage)
  if (cm) {
   const cp = cm.params || {};
   const defaults = { hr: 6, mockWk: 1, revCycles: 2, practice: 25, load: 0.85, block: 75, spacing: 1 };
   for (const f in FIELDS) {
    if (inR(cp[f], FIELDS[f])) {
     const prior = out.params[f] !== undefined ? out.params[f] : defaults[f];
     out.params[f] = Math.round(blendCrowd(prior, cp[f], crowdN, BAYES_K) * 100) / 100;
    }
   }
   const cw = cm.weights || {};
   for (const s in cw) {
    if (inR(cw[s], [0.5, 2.5])) {
     const priorW = out.weights[s] !== undefined ? out.weights[s] : 1;
     out.weights[s] = Math.round(blendCrowd(priorW, cw[s], crowdN, BAYES_K) * 100) / 100;
    }
   }
  }

  // 3) Human-readable basis note
  if (crowdN >= 5 && V.length >= MIN_N) {
   out.note = 'Self-learning model tuned from ' + crowdN + ' active learners and ' + V.length + ' verified strategies for this exam.';
  } else if (crowdN >= 5) {
   out.note = 'Self-learning model tuned from ' + crowdN + ' active learners preparing for this exam (outliers trimmed, Bayesian smoothed).';
  } else if (V.length >= MIN_N) {
   out.note = 'Calibrated from ' + V.length + ' verified entries (medians, outliers trimmed). Your own hours and answers still decide what fits each day.';
  } else {
   out.note = 'Adapts to your own pace, test scores and syllabus weights. Community model activates automatically as more learners study this exam.';
  }
  return out;
 }

 /* Layer 1: Individual self-learning analyzer (100% on-device, works offline) */
 function analyzeUser(p, ex, existing, sessions, tests) {
  const tasks = Array.isArray(existing) ? existing : [];
  const sess = Array.isArray(sessions) ? sessions : [];
  const tsts = Array.isArray(tests) ? tests.filter(x => x && (!x.exam || x.exam === p.exam)) : [];
  const t0 = typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10);
  const cutoff14 = typeof addD === 'function' ? addD(t0, -14) : t0;

  // 1) 14-day completion rate -> adaptive daily load utilization (0.72 to 0.90)
  const recent = tasks.filter(t => t.date < t0 && t.date >= cutoff14);
  let planned14 = 0, done14 = 0;
  recent.forEach(t => {
   planned14 += t.mins || 0;
   done14 += typeof doneMin === 'function' ? doneMin(t) : (t.status === 'done' ? t.mins : t.status === 'partial' ? t.mins * 0.5 : 0);
  });
  const hasHistory = recent.length >= 4 && planned14 >= 120;
  const completionRate = hasHistory ? clamp(done14 / planned14, 0.3, 1.15) : 0.85;
  // If student completes <70%, lower daily utilization to 0.72–0.80 so backlog stops snowballing; if >92%, allow up to 0.90
  const utilFactor = hasHistory ? clamp(0.72 + (completionRate - 0.55) * 0.42, 0.72, 0.90) : 0.85;

  // 2) Personal study velocity (actual logged session mins vs planned mins on completed tasks)
  const loggedByTask = {};
  sess.forEach(s => { if (s && s.taskId && s.mins > 0) loggedByTask[s.taskId] = (loggedByTask[s.taskId] || 0) + s.mins });
  const ratios = [];
  tasks.forEach(t => {
   if (t.status === 'done' && t.mins >= 30 && loggedByTask[t.id] >= 10) {
    const r = loggedByTask[t.id] / t.mins;
    if (r >= 0.4 && r <= 2.2) ratios.push(r);
   }
  });
  const paceFactor = ratios.length >= 4 ? clamp(median(trim(ratios)), 0.75, 1.45) : 1.0;

  // 3) Subject & Topic mastery from Tests + Task miss/partial patterns
  const subStats = {}, topicStats = {};
  const bump = (map, k, key, val) => { const o = map[k] || (map[k] = { tot: 0, miss: 0, rev: 0, qN: 0, qC: 0, wN: 0 }); o[key] += val };
  // a test from 30 days ago counts half as much as one from today, so a subject stops being 'weak' once scores improve
  const fresh = at => { const d = String(at || '').slice(0, 10); return d && typeof diff === 'function' ? Math.pow(0.5, Math.max(0, diff(d, t0)) / 30) : 1 };

  tasks.forEach(t => {
   if (!t.subject || t.subject === 'Mock test') return;
   if (t.type === 'revision' && t.status === 'done') {
    const tk = t.tk || (t.subject + '|' + String(t.topic || '').replace(/^Revise:\s*/i, ''));
    bump(topicStats, tk, 'rev', 1);
    return;
   }
   if (t.date < t0) {
    bump(subStats, t.subject, 'tot', 1);
    if (t.status !== 'done') bump(subStats, t.subject, 'miss', t.status === 'partial' ? 0.5 : 1);
    if (t.tk) {
     bump(topicStats, t.tk, 'tot', 1);
     if (t.status !== 'done') bump(topicStats, t.tk, 'miss', t.status === 'partial' ? 0.5 : 1);
    }
   }
  });

  tsts.forEach(h => {
   if (!h || !(h.n > 0)) return;
   const w = fresh(h.at);
   const parts = String(h.key || '').split('|');
   const s = parts[0] || '';
   if (s && (!ex || !ex.sub || ex.sub.includes(s))) {
    bump(subStats, s, 'qN', h.n);
    bump(subStats, s, 'wN', h.n * w);
    bump(subStats, s, 'qC', (h.c || 0) * w);
   }
   if (parts.length >= 2) {
    const tk = parts[0] + '|' + parts.slice(1).join('|');
    bump(topicStats, tk, 'qN', h.n);
    bump(topicStats, tk, 'wN', h.n * w);
    bump(topicStats, tk, 'qC', (h.c || 0) * w);
   }
  });

  const autoWeakSub = new Set(), autoWeakTopic = new Set(), topicMastery = {}, subDifficulty = {};
  for (const s in subStats) {
   const o = subStats[s];
   const acc = o.qN >= 5 ? o.qC / o.wN : null;
   const missR = o.tot >= 3 ? o.miss / o.tot : null;
   let diffMult = 1.0;
   if (acc !== null) {
    if (acc < 0.60) { autoWeakSub.add(s); diffMult += (0.65 - acc) * 1.1; }
    else if (acc > 0.85) diffMult -= 0.15;
   }
   if (missR !== null) {
    if (missR >= 0.42) { autoWeakSub.add(s); diffMult += (missR - 0.35) * 0.7; }
    else if (missR <= 0.10 && o.tot >= 5) diffMult -= 0.08;
   }
   subDifficulty[s] = Math.round(clamp(diffMult, 0.75, 1.65) * 100) / 100;
  }

  for (const tk in topicStats) {
   const o = topicStats[tk];
   let m = 0.6; // default neutral mastery
   if (o.qN >= 3) m = clamp(o.qC / o.wN, 0.05, 0.98);
   if (o.tot >= 1 && o.miss > 0) m = Math.min(m, clamp(1 - (o.miss / o.tot) * 0.7, 0.15, 0.75));
   if (o.rev > 0) m = clamp(m + o.rev * 0.08, 0.1, 0.98);
   topicMastery[tk] = Math.round(m * 100) / 100;
   if (m < 0.52) autoWeakTopic.add(tk);
  }

  const totQN = sum0(tsts, h => h.n || 0), totQC = sum0(tsts, h => h.c || 0);
  const avgTestAcc = totQN >= 5 ? Math.round((totQC / totQN) * 100) / 100 : null;

  return {
   hasHistory,
   completionRate: Math.round(completionRate * 100) / 100,
   utilFactor: Math.round(utilFactor * 100) / 100,
   paceFactor: Math.round(paceFactor * 100) / 100,
   autoWeakSub,
   autoWeakTopic,
   topicMastery,
   subDifficulty,
   avgTestAcc
  };
 }

 /* Build privacy-safe, anonymized telemetry pulse for crowd self-learning across all Indian exams */
 function buildSignal(p, ex, existing, sessions, tests, days) {
  if (!p || !p.exam || p.manual || !ex || p.learn === false) return null;
  const activeDays = Array.isArray(days) ? days.length : 0;
  const tasks = Array.isArray(existing) ? existing : [];
  const tasksDone = tasks.filter(t => t.status === 'done').length;
  if (activeDays < 3 || tasksDone < 5) return null; // only learn from genuine active study

  const U = analyzeUser(p, ex, tasks, sessions, tests);
  const sess = Array.isArray(sessions) ? sessions : [];
  const byDay = {};
  sess.forEach(s => { if (s && s.day && s.mins > 0) byDay[s.day] = (byDay[s.day] || 0) + s.mins });
  const dayHrs = Object.values(byDay).map(m => m / 60).filter(h => h >= 0.3 && h <= 16);
  const effectiveHours = dayHrs.length >= 3 ? Math.round(median(trim(dayHrs)) * 10) / 10 : clamp(+p.hours || 4, 1, 16);

  // Empirical mock frequency per active week
  const mocksDone = tasks.filter(t => t.type === 'mock' && t.status === 'done').length;
  const wks = Math.max(1, activeDays / 7);
  const mockWk = Math.round(clamp(mocksDone / wks, 0, 3) * 10) / 10;

  // Empirical revision share
  const revDone = tasks.filter(t => t.type === 'revision' && t.status === 'done').length;
  const revCycles = clamp(Math.round((revDone / Math.max(1, tasksDone)) * 6), 0, 6);

  // Subject empirical difficulty weights (capped to 25 subjects to keep doc tiny)
  const weights = {};
  Object.keys(U.subDifficulty).slice(0, 25).forEach(s => {
   if (Math.abs(U.subDifficulty[s] - 1) >= 0.05) weights[s] = U.subDifficulty[s];
  });

  const H = p.examDate && typeof diff === 'function' && typeof today === 'function' ? Math.max(1, diff(today(), p.examDate)) : 90;
  const own = typeof Brain === 'undefined' ? {} : Brain.model(brainState(p, tasks, sessions, tests), today()).own;
  return Object.assign({
   exam: String(p.exam).slice(0, 32),
   level: p.level || 'Intermediate',
   mode: modeFor(H),
   hr: clamp(effectiveHours, 1, 16),
   mockWk,
   revCycles,
   completionRate: U.completionRate,
   paceFactor: U.paceFactor,
   avgTestAcc: U.avgTestAcc !== null ? U.avgTestAcc : -1,
   activeDays: Math.min(1000, activeDays),
   tasksDone: Math.min(50000, tasksDone),
   weights
  }, own);
 }

 const brainState = (p, tasks, sessions, tests) => ({ tasks: tasks || [], sessions: sessions || [], tests: tests || [], hours: p.hours, dayCap: p.dayCap, exam: p.exam, from: p.learnFrom });

 const LV = { Beginner: 'b', Intermediate: 'i', Advanced: 'a' };
 const DEF = { t: { b: 240, i: 180, a: 120 }, m1: 75, m2: 120 };
 const cfg = () => Object.assign({ m1Days: 30, m2Days: 60, emit: 120 }, window.PLAN_CONFIG || {});
 const modeFor = H => { const c = cfg(); return H <= c.m1Days ? 'm1' : H <= c.m2Days ? 'm2' : 'std' };
 const modeName = (m, lv) => m === 'm1' ? '1-month crunch plan' : m === 'm2' ? '2-month accelerated plan' : 'Adaptive plan for ' + String(lv || 'your level').toLowerCase();
 const pct = (v, d) => typeof v === 'number' && isFinite(v) ? clamp(v, 0, 100) : d;

 function meta(exam, ex, s) {
  const X = (window.PLAN && window.PLAN[exam]) || {};
  const d = Object.assign({}, DEF, X.def || {}, ex.defMins ? { t: ex.defMins } : {});
  const subData = (ex.t || {})[s];
  let subPri = pct((X.pri || {})[s], 50);
  let order = (X.order || {})[s] || (ex.tier || {})[s] || (Array.isArray(ex.found) && ex.found.includes(s) ? 1 : 2);
  let topicsMeta = [];

  if (Array.isArray(subData)) {
   const names = subData.length ? subData : ['Core concepts and MCQs'];
   topicsMeta = names.map((n, i) => {
    const o = ((X.topics || {})[s] || {})[n] || {};
    return {
     n, i, p: pct(o.p, 50),
     t: Object.assign({}, d.t, o.t),
     m1: o.m1 != null ? o.m1 : (ex.crunchMins || d.m1),
     m2: o.m2 != null ? o.m2 : (ex.crunchMins || d.m2),
     own: { std: !!o.t, m1: o.m1 != null, m2: o.m2 != null }
    };
   });
  } else if (subData && typeof subData === 'object') {
   subPri = subData.pri !== undefined ? pct(subData.pri, 50) : subPri;
   const tpArr = subData.topics || [];
   topicsMeta = tpArr.length ? tpArr.map((tItem, i) => {
    const n = tItem[0];
    const tPri = tItem[1] !== undefined ? pct(tItem[1], 50) : 50;
    const customTimes = tItem.length >= 5 ? { b: tItem[2], i: tItem[3], a: tItem[4] } : null;
    const o = ((X.topics || {})[s] || {})[n] || {};
    return {
     n, i,
     p: pct(o.p !== undefined ? o.p : tPri, 50),
     t: Object.assign({}, d.t, customTimes || o.t),
     m1: o.m1 != null ? o.m1 : (ex.crunchMins || d.m1),
     m2: o.m2 != null ? o.m2 : (ex.crunchMins || d.m2),
     own: { std: !!customTimes || !!o.t, m1: o.m1 != null || !!ex.crunchMins, m2: o.m2 != null || !!ex.crunchMins }
    };
   }) : [{ n: 'Core concepts and MCQs', i: 0, p: 50, t: Object.assign({}, d.t), m1: ex.crunchMins || d.m1, m2: ex.crunchMins || d.m2, own: { std: false, m1: false, m2: false } }];
  } else {
   topicsMeta = [{ n: 'Core concepts and MCQs', i: 0, p: 50, t: Object.assign({}, d.t), m1: ex.crunchMins || d.m1, m2: ex.crunchMins || d.m2, own: { std: false, m1: false, m2: false } }];
  }
  return { s, p: subPri, order, topics: topicsMeta };
 }

 const mins = (t, mode, lv) => {
  const v = mode === 'm1' ? t.m1 : mode === 'm2' ? (t.m2 && typeof t.m2 === 'object' ? t.m2[lv] : t.m2) : t.t[lv];
  return Math.max(30, Math.round((+v || DEF.m1) / 15) * 15);
 };

 /* Revision days after a topic is first finished: the number of rounds comes from the exam community, the gaps from this person */
 function spacingSteps(mastery, isWeak, revCycles, spacing) {
  const maxSteps = clamp(Math.round(revCycles) + 1, 2, 4);
  const base = isWeak || mastery < 0.48 ? [1, 4, 10, 21].slice(0, maxSteps) : mastery >= 0.80 ? [4, 14, 30, 50].slice(0, Math.max(2, maxSteps - 1)) : [2, 7, 18, 35].slice(0, maxSteps);
  return base.map(g => Math.max(1, Math.round(g * (spacing || 1))));
 }

 /* Mock tests go on the weekdays this person studies most, never on the weekly day off */
 function mockWeekdays(off, dow, n) {
  const pref = [0, 6, 5, 4, 3, 2, 1].filter(d => String(d) !== off).sort((a, b) => dow[b] - dow[a]);
  const out = [], far = (a, b) => Math.min(Math.abs(a - b), 7 - Math.abs(a - b)) >= 2;
  pref.forEach(d => { if (out.length < n && out.every(x => far(x, d))) out.push(d) });
  pref.forEach(d => { if (out.length < n && !out.includes(d)) out.push(d) });
  return out;
 }

 /* plan(p, ex, entries, existing, ctx)
    ctx (optional): { sessions, tests, crowdModel } */
 function plan(p, ex, entries, existing, ctx) {
  const cx = ctx || {};
  const L = learn(p.exam, entries, cx.crowdModel || window._crowdModel);
  const U = analyzeUser(p, ex, existing, cx.sessions, cx.tests);
  const prm = Object.assign({ mockWk: 1, revCycles: 2, practice: 25 }, L.params);
  // Rules learned from this person's own history (community values are only the starting point)
  const learnOn = p.learn !== false;
  const BM = Brain.model(learnOn ? brainState(p, existing, cx.sessions, cx.tests) : { hours: p.hours }, today(), { load: prm.load, block: prm.block, spacing: prm.spacing });
  const R = BM.rules;
  const c = cfg();
  const t0 = today(), end = addD(p.examDate, -1), H = Math.max(1, diff(t0, end) + 1), E = Math.min(H, c.emit), mode = modeFor(H), lv = LV[p.level] || 'i';

  const util = R.load;
  const cap = Math.round(+p.hours * 60);
  const pl = Math.min(cap, Math.max(30, Math.floor(cap * util / 15) * 15));
  const nb = Math.max(1, Math.round(pl / R.block));
  const bl = clamp(Math.round(pl / nb / 15) * 15, 30, 90);
  const DC = p.dayCap || {};
  const cof = d => Math.min(1080, Math.round(cap * (DC[d] >= 0.1 && DC[d] <= 2 ? DC[d] : 1)));
  // a capacity chosen by hand for a date wins over the learned weekday pattern
  const plOf = d => { const cc = cof(d), f = DC[d] ? 1 : R.dow[pd(d).getDay()]; return Math.min(cc, Math.max(30, Math.floor(Math.min(cc, cc * util * f) / 15) * 15)) };
  // tasks that will stay after the new plan is accepted (your own, edited or moved ones) already use part of their day
  const busy = {}, pinned = {};
  (existing || []).forEach(t => {
   if (t.date < today() || (t.gen && t.status === 'todo' && !t.history && !t.edit)) return;
   busy[t.date] = (busy[t.date] || 0) + (t.mins || 0);
   if (t.type === 'revision' && t.tk && t.status === 'todo' && !(pinned[t.tk] > t.date)) pinned[t.tk] = t.date;
  });
  const freeOf = d => Math.max(0, plOf(d) - (busy[d] || 0));

  const weak = p.weak || [], done = p.done || [], tdone = new Set(p.tdone || []), tweak = new Set(p.tweak || []);
  const rb = clamp(Math.round(bl * 0.5 / 15) * 15, 30, 45);
  const mlenOf = d => Math.floor(plOf(d) * 0.72 / 15) * 15;
  const fm = Math.ceil((ex.mock || 180) / 15) * 15;

  // 3-Phase exam calendar: Phase 1 (Coverage), Phase 2 (PYQ & Mock Ramp), Phase 3 (Final High-Yield Sprint)
  const sprintDays = H >= 21 ? Math.min(7, Math.max(3, Math.round(H * 0.10))) : (H >= 14 ? 2 : 0);
  const phaseOf = i => (H >= 21 && i >= H - sprintDays) ? 3 : (H >= 30 && i >= Math.floor(H * 0.65)) ? 2 : 1;
  // at least one mock a week: most new users have not sat one yet, so the community count alone would drift to zero
  const baseMockWk = clamp(Math.round(prm.mockWk), 1, 3);

  const cal = []; let supply = 0;
  for (let i = 0; i < H; i++) {
   const d = addD(t0, i), ph = phaseOf(i);
   const mWk = ph === 2 ? Math.min(3, Math.max(1, baseMockWk + (H <= 60 ? 1 : 0))) : baseMockWk;
   const mockDays = mockWeekdays(p.off, R.dow, mWk);
   const revShare = ph === 3 ? 0.65 : ph === 2 ? clamp(0.18 + 0.05 * prm.revCycles, 0.20, 0.45) : clamp(0.12 + 0.04 * prm.revCycles, 0.15, 0.35);
   const revMin = Math.round(plOf(d) * revShare / 15) * 15;
   let k = 'study';
   if (p.off !== '' && String(pd(d).getDay()) === p.off) k = 'off';
   else if (mockDays.includes(pd(d).getDay()) && i >= 3 && mlenOf(d) >= 30 && H - i > 1) k = 'mock';
   else if (H >= 14 && i >= H - 2) k = 'final';
   cal.push({ i, d, k, ph, revMin });
   if (k === 'study') supply += Math.max(0, freeOf(d) - revMin);
  }

  // Account for already completed minutes
  const done0 = {};
  (existing || []).forEach(t => {
   if (t.tk && t.type !== 'revision' && (t.status === 'done' || t.status === 'partial')) done0[t.tk] = (done0[t.tk] || 0) + doneMin(t);
  });

  const M = {};
  ex.sub.forEach(s => M[s] = meta(p.exam, ex, s));
  if (p.ordOn && p.ord) ex.sub.forEach(s => { const r = +p.ord[s]; M[s].order = r >= 1 && r <= 9 ? r : 10 + M[s].order });

  const isW = (s, t) => weak.includes(s) || tweak.has(s + '|' + t.n) || U.autoWeakSub.has(s) || U.autoWeakTopic.has(s + '|' + t.n);
  const isD = (s, t) => tdone.has(s + '|' + t.n);
  const subW = s => {
   const userW = weak.includes(s) ? 1.45 : U.autoWeakSub.has(s) ? 1.35 : M[s].topics.some(t => tweak.has(s + '|' + t.n)) ? 1.22 : 1;
   const empW = U.subDifficulty[s] || 1;
   const crowdW = L.weights[s] || 1;
   return Math.max(0.1, M[s].p / 100) * userW * Math.pow(empW, 0.5) * crowdW;
  };

  // Effort-accurate topic budgeting: respects exams.js topic minutes * personal pace * difficulty, smoothly fit to supply
  const subs = ex.sub.filter(s => !done.includes(s) && M[s].topics.some(t => !isD(s, t)));
  const rawItems = [];
  let rawDemand = 0;

  subs.forEach(s => M[s].topics.forEach(t => {
   if (isD(s, t)) return;
   const tk = s + '|' + t.n;
   const baseM = mins(t, mode, lv);
   const weakBoost = isW(s, t) ? 1.35 : 1.0;
   const crowdBoost = L.weights[s] || 1.0;
   const empBoost = U.subDifficulty[s] || 1.0;
   const mastery = U.topicMastery[tk] !== undefined ? U.topicMastery[tk] : 0.6;
   const masteryMult = mastery >= 0.82 ? 0.8 : mastery < 0.48 ? 1.25 : 1.0;

   const pace = R.pace[s] || (learnOn ? R.paceAll : 1);
   const idealTot = Math.max(30, Math.round((baseM * pace * weakBoost * Math.pow(crowdBoost * empBoost, 0.45) * masteryMult) / 15) * 15);
   const score = (M[s].p / 100) * (t.p / 100) * weakBoost * crowdBoost * empBoost;
   rawItems.push({ s, t, tk, idealTot, score, mastery, weak: isW(s, t), o: M[s].order, own: !!(t.own[mode] || t.own.std) });
   rawDemand += idealTot;
  }));

  // Scale topic budgets gently if supply > rawDemand (up to 1.4x max so tiny topics never bloat) or tighten slightly when tight (down to 0.7x)
  const scale = rawDemand > 0 ? clamp(supply / rawDemand, 0.72, 1.35) : 1;
  const items = [], covered = [];
  let demand = 0;
  rawItems.forEach(it => {
   const tot = Math.max(30, Math.round((it.idealTot * scale) / 15) * 15);
   const rem = Math.max(0, Math.round((tot - (done0[it.tk] || 0)) / 15) * 15);
   if (rem < 30 || (done0[it.tk] || 0) >= it.idealTot * 0.9) { covered.push(it); return }
   items.push({ s: it.s, t: it.t, tk: it.tk, tot, rem, sc: it.score, mastery: it.mastery, weak: it.weak, o: it.o, own: it.own });
   demand += rem;
  });

  // Priority survival gate when total demand still exceeds supply
  const kept = new Set(), skipped = [];
  let left = supply;
  items.slice().sort((a, b) => b.sc - a.sc || a.o - b.o || a.t.i - b.t.i).forEach(it => {
   if (it.rem <= left) { left -= it.rem; kept.add(it) }
   else skipped.push({ s: it.s, n: it.t.n, min: it.rem });
  });

  const bySub = {};
  items.filter(it => kept.has(it)).sort((a, b) => a.t.i - b.t.i).forEach(it => (bySub[it.s] = bySub[it.s] || []).push(it));

  // Cognitive interleaving picker: foundation phase gate + weighted round-robin + anti-fatigue streak guard
  const cr = {}, live = () => Object.keys(bySub).filter(s => bySub[s].length);
  const pick = (lastSub, streak) => {
   const lv2 = live(); if (!lv2.length) return null;
   const ph = Math.min(...lv2.map(s => M[s].order));
   let el = lv2.filter(s => M[s].order === ph);
   // If we already did 2 consecutive blocks of the same subject today and another subject is available, interleave!
   if (lastSub && streak >= 2 && el.length > 1) {
    const alt = el.filter(s => s !== lastSub);
    if (alt.length) el = alt;
   }
   const tw = el.reduce((a, s) => a + subW(s), 0);
   let b = el[0];
   el.forEach(s => cr[s] = (cr[s] || 0) + subW(s));
   el.forEach(s => { if (cr[s] > cr[b]) b = s });
   cr[b] -= tw;
   return b;
  };

  const prac = subs.length ? subs : ex.sub, pcr = {}, ptw = prac.reduce((a, s) => a + subW(s), 0);
  const ppick = () => { let b = prac[0]; prac.forEach(s => pcr[s] = (pcr[s] || 0) + subW(s)); prac.forEach(s => { if (pcr[s] > pcr[b]) b = s }); pcr[b] -= ptw; return b };

  const maint = [];
  ex.sub.forEach(s => M[s].topics.forEach(t => { if (done.includes(s) || isD(s, t)) maint.push({ s, tp: t.n }) }));
  let mi = 0;

  // Studied topics keep their revision rhythm when the plan is rebuilt
  const MEM = learnOn ? Brain.memory(brainState(p, existing, cx.sessions, cx.tests), t0) : Brain.memory({ tasks: existing || [] }, t0);
  const rvSeed = [];
  const seed = (s, t, weakT) => {
   const tk = s + '|' + t.n, m = MEM[tk];
   if (!m) return;
   const w = weakT || m.weak, rounds = clamp(Math.round(prm.revCycles) + 1, 2, 4);
   let due = pinned[tk] ? addD(pinned[tk], Brain.gap(m.reps + 1, w, R.spacing)) : addD(m.last, Brain.gap(m.reps, w, R.spacing));
   const late = due < t0;
   if (late) due = t0;
   let step = m.reps + (pinned[tk] ? 1 : 0);
   for (let j = 0; j < rounds && due <= end; j++) {
    rvSeed.push({ s, tp: t.n, tk, due, j, gap: Math.max(0, diff(m.last, due)), urg: w ? 2 : (late && j === 0 ? 1.5 : 1) });
    step++;
    due = addD(due, Brain.gap(step, w, R.spacing));
   }
  };
  covered.forEach(it => seed(it.s, it.t, it.weak));
  ex.sub.forEach(s => M[s].topics.forEach(t => { if (done.includes(s) || isD(s, t)) seed(s, t, false) }));

  const lab = (s, t) => isW(s, t) || M[s].p >= 70 || t.p >= 70 ? 'High' : Math.max(M[s].p, t.p) < 30 ? 'Low' : 'Medium';
  const rv = rvSeed, out = [];
  const mk = (date, subject, topic, mins, pri, type, why, tk) => {
   const t = { id: uid(), subject, topic, mins, pri, date, type, why, status: 'todo', gen: true };
   if (tk) t.tk = tk;
   out.push(t);
   return t;
  };

  let bank = 0;   // revision minutes saved up on days too short to fit a whole revision block
  for (const D of cal) {
   if (D.i >= E) break;
   if (D.k === 'off') continue;
   const d = D.d; let free = D.k === 'mock' ? plOf(d) : freeOf(d);

   if (D.k === 'mock') {
    const m = Math.min(fm, mlenOf(d)), an = Math.floor(Math.min(60, plOf(d) - m) / 15) * 15, sec = m < fm;
    mk(d, 'Mock test', sec ? 'Sectional test, about ' + Math.round(m / fm * 100) + '% of a full ' + ex.n + ' paper' : 'Full-length ' + ex.n + ' mock', m, 'High', 'mock', sec ? 'Your day is too short for a full paper' : 'Mock test');
    if (an >= 30) mk(d, 'Mock test', 'Analyse mistakes and note weak topics', an, 'High', 'mock', 'Mock analysis');
    continue;
   }

   // Dynamic FSRS-inspired spaced revisions (weak & overdue revisions get top priority)
   const open = D.k === 'final' || D.ph === 3 || !live().length;
   bank = Math.min(bank + D.revMin, Math.max(D.revMin, rb * 2));
   let rbud = open ? free : bank;
   rv.filter(r => r.due <= d && !r.done)
     .sort((a, b) => (b.urg - a.urg) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
     .forEach(r => {
      // one revision of a topic per day, however many rounds are overdue
      if (rbud >= rb && free >= rb && !out.some(t => t.date === d && t.tk === r.tk && t.type === 'revision')) {
       mk(d, r.s, 'Revise: ' + r.tp, rb, r.urg > 1 ? 'High' : 'Medium', 'revision', 'Adaptive revision (day +' + r.gap + ')', r.tk);
       r.done = true; rbud -= rb; free -= rb; bank = Math.max(0, bank - rb);
      }
     });

   if (D.k === 'study') {
    const ds = []; let s, lastSub = null, streak = 0;
    while (free >= 30 && (s = pick(lastSub, streak))) {
     const it = bySub[s][0];
     let m = Math.min(bl, free, it.rem);
     if (it.rem - m < 30 && it.rem <= free) m = it.rem;
     it.k = (it.k || 0) + 1;
     const why = it.weak ? 'Priority focus (weak/high-yield)' : (it.own ? 'New topic' : 'New topic (estimated time)');
     ds.push(mk(d, s, it.t.n + (Math.ceil(it.tot / bl) > 1 ? ' (part ' + it.k + ')' : ''), m, lab(s, it.t), 'study', why, it.tk));
     it.rem -= m; free -= m;
     if (s === lastSub) streak++; else { lastSub = s; streak = 1 }
     if (it.rem < 30) {
      bySub[s].shift();
      const stp = spacingSteps(it.mastery, it.weak, prm.revCycles, R.spacing);
      stp.forEach((g, j) => {
       const due = addD(d, g);
       if (due <= end) rv.push({ s, tp: it.t.n, tk: it.tk, due, j, gap: g, urg: it.weak ? 2 : 1 });
      });
     }
    }
    const pracPct = D.ph === 2 ? Math.max(prm.practice, 35) : prm.practice;
    const np = pracPct >= 40 ? 2 : pracPct >= 15 ? 1 : 0;
    if (np && ds.length > np) ds.slice(-np).forEach(t => { t.topic = 'Practice questions: ' + t.topic; t.why = 'Active recall & PYQ practice' });
   }

   while (free >= 30) {
    const m = Math.min(bl, free);
    if (D.ph === 3 && U.autoWeakSub.size) {
     const ws = [...U.autoWeakSub][mi++ % U.autoWeakSub.size];
     mk(d, ws, 'High-yield rapid revision & error log: ' + ws, m, 'High', 'revision', 'Final sprint weak-area boost');
    } else if (maint.length) {
     const x = maint[mi++ % maint.length];
     mk(d, x.s, 'Revise: ' + x.tp, m, 'Low', 'revision', 'Keeps completed subjects fresh');
    } else {
     const s = ppick();
     mk(d, s, 'Practice questions and error review: ' + s, m, 'Medium', 'study', 'Question practice');
    }
    free -= m;
   }
  }

  const rest = [];
  Object.keys(bySub).forEach(s => bySub[s].forEach(it => { if (it.rem >= 30) rest.push(it) }));
  let later = 0;
  if (H > E) later = rest.length; else rest.forEach(it => skipped.push({ s: it.s, n: it.t.n, min: it.rem }));
  enforce(out, d => Math.max(30, cof(d) - (busy[d] || 0)));

  const ks = [...kept];
  const insights = {
   paceFactor: U.paceFactor,
   utilPct: Math.round(util * 100),
   completionRate: Math.round((BM.completion === null ? U.completionRate : BM.completion) * 100),
   autoWeakCount: U.autoWeakSub.size + U.autoWeakTopic.size,
   crowdN: L.crowdN,
   hasPersonalData: learnOn && BM.evidence.days >= 3
  };
  const summary = {
   mode, H, emit: E, demand, supply, keptN: ks.length, skipped, later,
   placeholder: ks.length ? Math.round(100 * ks.filter(i => !i.own).length / ks.length) : 0,
   insights, rules: R
  };
  return { start: t0, tasks: out, at: new Date().toISOString(), basis: L.note, learned: L, mode, summary };
 }

 function check(tasks, cap) {
  const cp = typeof cap === 'function' ? cap : () => cap, by = {};
  tasks.forEach(t => by[t.date] = (by[t.date] || 0) + t.mins);
  return Object.keys(by).filter(d => by[d] > cp(d)).map(d => ({ date: d, mins: by[d] }));
 }
 function enforce(tasks, cap) {
  const cp = typeof cap === 'function' ? cap : () => cap;
  check(tasks, cap).forEach(b => {
   let over = b.mins - cp(b.date);
   tasks.filter(t => t.date === b.date).sort((a, c) => P[c.pri] - P[a.pri]).forEach(t => {
    if (over > 0) {
     const cut = Math.min(over, Math.floor(Math.max(0, t.mins - 30) / 15) * 15);
     t.mins -= cut; over -= cut;
    }
   });
  });
  return tasks;
 }

 return { MIN_N, learn, plan, check, enforce, median, modeFor, modeName, analyzeUser, buildSignal, blendCrowd };
})();
