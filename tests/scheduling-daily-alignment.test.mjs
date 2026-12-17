import assert from "node:assert/strict";
import {intentKey} from "../app/scheduling/organization.mjs";
import {resolveDailyAlignment,dailyOrderReview,applyDailyOrderReview,dailyOrderPreview,teacherGuidedOverlaps,teacherOverlapKey,teacherOverlapMinutes} from "../app/scheduling/daily-alignment.mjs";
const key=(name,student)=>intentKey(JSON.stringify([name,student]),"row");
const students=["troy","aj","hannah"];
const durations=new Map();
const p=(id,name,student,minutes,day="Monday",section="Morning")=>{
 const k=key(name,student);durations.set(k,minutes);return {id,key:k,day,section};
};
const batch=(name,ids=students)=>({keys:ids.map(s=>key(name,s))});
const run=(rows,batches,studentIds=students,section="Morning")=>resolveDailyAlignment({rows,batches,studentIds,day:"Monday",section,duration:k=>durations.get(k)});
const lane=(r,id)=>r.lanes.find(l=>l.studentId===id);
const rows=[p("t1","composition","troy",40),p("t2","math","troy",40),p("ta","art","troy",45),
 p("a1","dictation","aj",30),p("a2","math","aj",30),p("a3","recitation","aj",30),p("aa","art","aj",45),
 p("h1","copywork","hannah",10),p("ha","art","hannah",45)];
const original=JSON.stringify(rows);
const r=run(rows,[batch("art")]);
assert.equal(r.conflict,null);
assert.equal(r.nodes.find(n=>n.shared).start,90);
assert.deepEqual(lane(r,"troy").gaps,[{beforePlacementId:"ta",minutes:10}]);
assert.deepEqual(lane(r,"aj").gaps,[]);
assert.deepEqual(lane(r,"hannah").gaps,[{beforePlacementId:"ha",minutes:80}]);
assert.equal(lane(r,"hannah").scheduledMinutes,55);
assert.equal(lane(r,"hannah").elapsedMinutes,135);
assert.equal(JSON.stringify(rows),original);
assert.deepEqual(lane(r,"troy").activities.map(a=>a.placementId),["t1","t2","ta"]);
const partial=run(rows,[batch("art",["troy","hannah"])]);
assert.deepEqual(partial.nodes.find(n=>n.shared).studentIds,["troy","hannah"]);
assert.equal(partial.nodes.find(n=>n.shared).start,80);
assert.equal(lane(partial,"aj").gaps.length,0);
const reversed=run(rows,[batch("art")],["hannah","aj","troy"]);
assert.deepEqual(reversed.nodes.find(n=>n.shared).studentIds,["hannah","aj","troy"]);
assert.equal(reversed.nodes.find(n=>n.shared).start,90);
const filtered=run(rows,[batch("art")],["hannah"]);
assert.equal(filtered.nodes.some(n=>n.shared),false);
assert.equal(lane(filtered,"hannah").elapsedMinutes,55);
const repeat=[p("t-first","art","troy",45),p("t-second","art","troy",45),p("h-first","art","hannah",45),p("h-afternoon","art","hannah",45,"Monday","Afternoon"),p("h-tuesday","art","hannah",45,"Tuesday")];
const repeated=run(repeat,[batch("art")]);
assert.deepEqual(repeated.nodes.filter(n=>n.shared).map(n=>n.placementIds),[["t-first","h-first"]]);
assert.equal(repeated.nodes.find(n=>n.placementIds.includes("t-second")).shared,false);
assert.equal(run(repeat,[batch("art")],students,"Afternoon").nodes.length,1);
const conflicting=[p("tx","x","troy",20),p("ty","y","troy",30),p("hy","y","hannah",30),p("hx","x","hannah",20),p("later","later","hannah",10),p("independent","math","aj",15)];
const c=run(conflicting,[batch("x"),batch("y")]);
assert.equal(c.conflict.nodeIds.length,2);
assert.equal(c.conflict.blockedNodeIds.length,3);
assert.equal(c.conflict.placementIds.includes("later"),false);
assert.equal(lane(c,"hannah").elapsedMinutes,null);
assert.deepEqual(lane(c,"hannah").activities.map(a=>a.placementId),["hy","hx","later"]);
assert.equal(lane(c,"aj").elapsedMinutes,15);
const unknown=run([p("unknown","unknown","troy",undefined)],[]);
assert.equal(unknown.nodes[0].unknown,true);
assert.equal(run([],[]).lanes.length,3);
assert.equal(run(rows,[]).nodes.some(n=>n.shared),false);
console.log("Daily alignment: shared anchors, relative gaps, individual order, partial groups, repeated occurrences and conflicts passed");

const review=(rows,batches,section="Morning")=>dailyOrderReview({rows,batches,studentIds:students,day:"Monday",section,duration:k=>durations.get(k)});
const snapshot=JSON.stringify(conflicting);
const choices=review(conflicting,[batch("x"),batch("y")]);
assert.ok(choices.options.length>=2);
assert.deepEqual(new Set(choices.options.map(o=>o.studentId)),new Set(["troy","hannah"]));
for(const o of choices.options){
 assert.equal(o.remaining,0);
 assert.equal(run(o.rows,[batch("x"),batch("y")]).conflict,null);
 assert.deepEqual(o.rows.map(p=>p.id).sort(),conflicting.map(p=>p.id).sort());
 assert.deepEqual(o.rows.filter(p=>p.id==="later"||p.id==="independent"),conflicting.filter(p=>p.id==="later"||p.id==="independent"));
}
assert.equal(JSON.stringify(conflicting),snapshot);
assert.equal(review(rows,[batch("art")]).options.length,0);
assert.equal(review(conflicting,[batch("x"),batch("y")],"Afternoon").options.length,0);
// Independent work between shared lessons stays in its own order and an
// unrelated day/period or student's lane is not touched.
const withIndependent=[conflicting[0],p("extra1","reading","troy",10),p("extra2","writing","troy",15),...conflicting.slice(1),p("other-day","x","troy",20,"Tuesday"),p("other-period","x","hannah",20,"Monday","Afternoon")];
for(const o of review(withIndependent,[batch("x"),batch("y")]).options){
 assert.deepEqual(o.rows.filter(p=>["extra1","extra2"].includes(p.id)).map(p=>p.id),["extra1","extra2"]);
 assert.equal(o.rows.find(p=>p.id==="other-day"),withIndependent.at(-2));
 assert.equal(o.rows.find(p=>p.id==="other-period"),withIndependent.at(-1));
}
// All three students have different cyclic orders; matching one order can
// resolve a dense conflict, without any lesson changing occurrence partners.
const dense=[p("ta1","A","troy",10),p("ti","free","troy",5),p("tb1","B","troy",10),p("tc1","C","troy",10),
 p("ab1","B","aj",10),p("ai","free","aj",5),p("ac1","C","aj",10),p("aa1","A","aj",10),
 p("hc1","C","hannah",10),p("hi","free","hannah",5),p("ha1","A","hannah",10),p("hb1","B","hannah",10)];
const denseBatches=["A","B","C"].map(n=>batch(n));
const denseReview=review(dense,denseBatches);
const match=denseReview.options.find(o=>o.kind==="match"&&o.remaining===0);
assert.ok(match);
assert.equal(run(match.rows,denseBatches).conflict,null);
assert.deepEqual(match.rows.map((p,i)=>p.id.endsWith("i")?i:null).filter(i=>i!==null),[1,5,9]);
assert.deepEqual(run(match.rows,denseBatches).nodes.map(n=>n.id).sort(),run(dense,denseBatches).nodes.map(n=>n.id).sort());
// Two disjoint cycles can be reduced in stages, never replaced with a new one.
const twoCycles=[...conflicting,p("tm","m","troy",10),p("tn","n","troy",10),p("hn","n","hannah",10),p("hm","m","hannah",10)];
const twoBatches=["x","y","m","n"].map(n=>batch(n));
const partialChoice=review(twoCycles,twoBatches).options.find(o=>o.kind==="move"&&o.remaining>0);
assert.ok(partialChoice);
assert.ok(run(partialChoice.rows,twoBatches).conflict.nodeIds.every(id=>run(twoCycles,twoBatches).conflict.nodeIds.includes(id)));
assert.ok(review(partialChoice.rows,twoBatches).options.some(o=>o.remaining===0));
// Repeated occurrences retain exact node identities for every offered choice.
const repeats=[p("ta2","A","troy",10),p("tb2","B","troy",10),p("ta3","A","troy",10),p("hb2","B","hannah",10),p("ha2","A","hannah",10),p("ha3","A","hannah",10)];
const repeatBatches=["A","B"].map(n=>batch(n,["troy","hannah"]));
const repeatReview=review(repeats,repeatBatches);
assert.ok(repeatReview.options.length);
for(const o of repeatReview.options)assert.deepEqual(run(o.rows,repeatBatches).nodes.map(n=>n.id).sort(),repeatReview.aligned.nodes.map(n=>n.id).sort());
console.log("Combined lesson review: verified moves, dense conflicts, independent work, partial progress, repeated partners and scope passed");

const reviewInput=(rows,batches)=>({rows,batches,studentIds:students,day:"Monday",section:"Morning",duration:k=>durations.get(k)});
const hidden=p("held","held","aj",7);
const spacing={id:"space",studentId:match.changes[0].studentId,day:"Monday",section:"Morning",minutes:5,beforePlacementId:match.changes[0].beforeIds.find((pid,i)=>pid!==match.changes[0].afterIds[i])};
const denseState={weekday:[...dense.slice(0,2),hidden,...dense.slice(2)],dailySpacing:[spacing]};
const applied=applyDailyOrderReview(denseState,reviewInput(dense,denseBatches),match.id);
assert.equal(applied.weekday[2],hidden);
assert.deepEqual(applied.weekday.filter(p=>p!==hidden),match.rows);
const anchorIndex=match.changes[0].beforeIds.indexOf(spacing.beforePlacementId);
assert.equal(applied.dailySpacing[0].beforePlacementId,match.changes[0].afterIds[anchorIndex]);
assert.equal(applied.dailySpacing[0].minutes,5);
assert.equal(applyDailyOrderReview(applied,reviewInput(match.rows,denseBatches),match.id),applied);
const simpleState={weekday:conflicting,dailySpacing:[]};
const moved=applyDailyOrderReview(simpleState,reviewInput(conflicting,[batch("x"),batch("y")]),choices.options[0].id);
assert.equal(run(moved.weekday,[batch("x"),batch("y")]).conflict,null);
console.log("Order review application: stale-choice rejection, inactive placement and spacing preservation passed");

const previewInput=reviewInput(withIndependent,[batch("x"),batch("y")]);
const previewReview=dailyOrderReview(previewInput);
const focused=dailyOrderPreview(previewInput,previewReview);
assert.equal(focused.option.id,previewReview.options[0].id);
assert.deepEqual(focused.studentIds,["troy","hannah"]);
assert.deepEqual(focused.rows.map(p=>p.id).sort(),["hx","hy","tx","ty"]);
assert.deepEqual(focused.rows.map(p=>p.id),focused.option.rows.filter(p=>["hx","hy","tx","ty"].includes(p.id)).map(p=>p.id));
const focusedProjection=resolveDailyAlignment({...previewInput,rows:focused.rows,studentIds:focused.studentIds});
assert.equal(focusedProjection.conflict,null);
assert.ok(focusedProjection.nodes.every(n=>n.shared));
assert.equal(JSON.stringify(conflicting),snapshot);
const alternative=dailyOrderPreview(previewInput,previewReview,previewReview.options.at(-1).id);
assert.equal(alternative.option.id,previewReview.options.at(-1).id);
assert.equal(dailyOrderPreview(previewInput,previewReview,"stale").option.id,focused.option.id);
const densePreview=dailyOrderPreview(reviewInput(dense,denseBatches),denseReview,match.id);
assert.ok(densePreview.rows.every(p=>!p.id.endsWith("i")));
assert.equal(resolveDailyAlignment({...reviewInput(dense,denseBatches),rows:densePreview.rows,studentIds:densePreview.studentIds}).conflict,null);
const repeatPreview=dailyOrderPreview(reviewInput(repeats,repeatBatches),repeatReview);
const repeatProjection=resolveDailyAlignment({...reviewInput(repeats,repeatBatches),rows:repeatPreview.rows,studentIds:repeatPreview.studentIds});
assert.deepEqual(repeatProjection.nodes.map(n=>n.id).sort(),repeatReview.aligned.nodes.filter(n=>n.shared&&repeatReview.aligned.conflict.nodeIds.includes(n.id)).map(n=>n.id).sort());
console.log("Review preview: default suggestion, alternate choice, affected-only shared cards, repeated occurrences and immutable original schedule passed");

const guideRows=[p("teach-t","shared-guide","troy",30),p("teach-h","shared-guide","hannah",30),p("teach-a","direct","aj",20),p("teach-a2","direct-next","aj",15),p("teach-t2","independent-work","troy",15),p("teach-h2","partly-work","hannah",20)];
const guideBatches=[batch("shared-guide",["troy","hannah"])];
const guideAlignment=run(guideRows,guideBatches);
const guidance=new Map([["teach-t","Guided"],["teach-h","Independent"],["teach-a","Guided"],["teach-a2","Guided"],["teach-t2","Independent"],["teach-h2","Partly Guided"]]);
const overlaps=teacherGuidedOverlaps(guideAlignment,id=>guidance.get(id));
assert.equal(overlaps.length,2);
assert.deepEqual(overlaps.map(o=>o.minutes),[20,10]);
assert.ok(overlaps.every(o=>[o.first,o.second].some(n=>n.placementIds.includes("teach-t")&&n.placementIds.includes("teach-h"))));
assert.ok(overlaps.every(o=>o.first.id!==o.second.id));
assert.equal(teacherGuidedOverlaps(guideAlignment,()=>null).length,0);
assert.equal(teacherGuidedOverlaps(guideAlignment,()=> "Partly Guided").length,0);
guidance.set("teach-a","Independent");assert.equal(teacherGuidedOverlaps(guideAlignment,id=>guidance.get(id)).length,1);
guidance.set("teach-a2","Independent");assert.equal(teacherGuidedOverlaps(guideAlignment,id=>guidance.get(id)).length,0);
assert.equal(teacherGuidedOverlaps(c,()=> "Guided").length,0);
assert.equal(teacherGuidedOverlaps(unknown,()=> "Guided").length,0);
const edgeRows=[p("edge-t","edge-direct","troy",20),p("edge-a1","edge-independent","aj",20),p("edge-a2","edge-direct","aj",10)];
const edgeAlignment=run(edgeRows,[]);
assert.equal(teacherGuidedOverlaps(edgeAlignment,id=>id==="edge-a1"?"Independent":"Guided").length,0);
const delayed=resolveDailyAlignment({rows:guideRows,studentIds:students,batches:guideBatches,day:"Monday",section:"Morning",duration:k=>durations.get(k),spacing:[{id:"delay-teaching",studentId:"aj",day:"Monday",section:"Morning",beforePlacementId:"teach-a",minutes:30}]});
assert.equal(teacherGuidedOverlaps(delayed,id=>id==="teach-t"||id==="teach-a"||id==="teach-a2"?"Guided":"Independent").length,0);
console.log("Teacher overlap advisory: shared counted once, partial/guided overrides, exact boundaries, intentional spacing and unresolved timing passed");

const tripleRows=[p("triple-t","guide-t","troy",30),p("triple-a","guide-a","aj",20),p("triple-h","guide-h","hannah",10)];
const triple=teacherGuidedOverlaps(run(tripleRows,[]),()=> "Guided");
assert.equal(triple.length,3);
assert.equal(triple.reduce((n,o)=>n+o.minutes,0),40);
assert.equal(teacherOverlapMinutes(triple),20);
assert.equal(teacherOverlapMinutes([]),0);
const disjoint=[{first:{start:0,end:10},second:{start:5,end:15}},{first:{start:20,end:30},second:{start:25,end:35}}];
assert.equal(teacherOverlapMinutes(disjoint),10);
const dismissed=teacherOverlapKey("Monday","Morning",triple[0]);
assert.equal(dismissed,teacherOverlapKey("Monday","Morning",{...triple[0],first:triple[0].second,second:triple[0].first}));
assert.notEqual(dismissed,teacherOverlapKey("Monday","Morning",{...triple[0],minutes:triple[0].minutes+1}));
assert.notEqual(dismissed,teacherOverlapKey("Tuesday","Morning",triple[0]));
assert.notEqual(dismissed,teacherOverlapKey("Monday","Afternoon",triple[0]));
assert.equal(triple.filter(o=>teacherOverlapKey("Monday","Morning",o)!==dismissed).length,2);
console.log("Teacher advisory dismissal: occurrence-scoped keys and non-duplicated elapsed overlap minutes passed");
