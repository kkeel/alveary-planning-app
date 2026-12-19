import assert from "node:assert/strict";
import {emptySchedule,intentKey,changeIntent,addWeekday,moveWeekday,removeWeekday,reorderWeekday,addLoop,addLoopEntry,removeLoopEntry,reorderLoop,dayRows,loopRows,dailyWorkId,studentForKey,dropWeekday,moveLoopEntry} from "../app/scheduling/organization.mjs";
const picture=intentKey("picture-student","recommendation"),music=intentKey("music-student","recommendation");
let s=emptySchedule();
s=changeIntent(s,picture,{minutes:20,weekly:1});
s=addWeekday(s,"p1",picture,"Tuesday","Morning");
s=addWeekday(s,"p2",music,"Tuesday","Morning");
s=addLoop(s,"fine","Fine Arts");
s=addLoopEntry(s,"e1",picture,"fine");
s=addLoopEntry(s,"e2",music,"fine");
const original=s;
s=moveWeekday(s,"p1","Thursday","Morning");
assert.deepEqual(dayRows(s,"Tuesday","Morning").map(p=>p.id),["p2"]);
assert.deepEqual(dayRows(s,"Thursday","Morning").map(p=>p.id),["p1"]);
assert.deepEqual(s.entries,original.entries);
assert.deepEqual(dayRows(original,"Tuesday","Morning").map(p=>p.id),["p1","p2"]);
s=reorderLoop(s,"e1",1);
assert.deepEqual(loopRows(s,"fine").map(e=>e.id),["e2","e1"]);
assert.deepEqual(dayRows(s,"Thursday","Morning").map(p=>p.id),["p1"]);
s=changeIntent(s,picture,{minutes:25});
assert.equal(s.intentions[dayRows(s,"Thursday","Morning")[0].key].minutes,25);
assert.equal(s.intentions[loopRows(s,"fine")[1].key].minutes,25);
s=moveWeekday(s,"p1","Tuesday","Afternoon");
assert.equal(dayRows(s,"Thursday","Morning").length,0);
assert.equal(dayRows(s,"Tuesday","Afternoon")[0].id,"p1");
s=removeWeekday(s,"p1");
assert.equal(loopRows(s,"fine").length,2);
s=removeLoopEntry(s,"e2");
assert.equal(dayRows(s,"Tuesday","Morning")[0].id,"p2");
s=addWeekday(s,"p3",picture,"Tuesday","Morning");
s=reorderWeekday(s,"p3",-1);
assert.deepEqual(dayRows(s,"Tuesday","Morning").map(p=>p.id),["p3","p2"]);
assert.equal(s.intentions[picture].minutes,25);
console.log("Shared scheduling organization tests passed");

const hannah=intentKey(JSON.stringify(["picture","hannah"]),"row");
const aj=intentKey(JSON.stringify(["picture","aj"]),"row");
assert.equal(studentForKey(hannah),"hannah");
let family=emptySchedule();
family=addWeekday(family,"h1",hannah,"Tuesday","Morning");
family=addWeekday(family,"a1",aj,"Tuesday","Morning");
family=addWeekday(family,"h2",hannah,"Tuesday","Morning");
family=changeIntent(family,hannah,{minutes:20});
family=changeIntent(family,aj,{minutes:30});
assert.equal(dayRows(family,"Tuesday","Morning","hannah").reduce((n,p)=>n+family.intentions[p.key].minutes,0),40);
assert.equal(dayRows(family,"Tuesday","Morning","aj").reduce((n,p)=>n+family.intentions[p.key].minutes,0),30);
family=addLoop(family,"arts","Arts");
family=addLoop(family,"nature","Nature");
family=addLoopEntry(family,"l1",hannah,"arts");
family=addLoopEntry(family,"l2",aj,"nature");
family=addLoopEntry(family,"d1",hannah,dailyWorkId);
const savedWeek=family.weekday;
family=moveLoopEntry(family,"l1","nature","l2");
assert.deepEqual(loopRows(family,"nature").map(e=>e.id),["l1","l2"]);
assert.equal(loopRows(family,"arts").length,0);
assert.equal(family.weekday,savedWeek);
family=moveLoopEntry(family,"l1",dailyWorkId);
assert.deepEqual(loopRows(family,dailyWorkId).map(e=>e.id),["d1","l1"]);
const savedEntries=family.entries;
assert.equal(dropWeekday(family,"h1","Thursday","Morning","aj"),family);
family=dropWeekday(family,"h2","Tuesday","Morning","hannah","h1");
assert.deepEqual(dayRows(family,"Tuesday","Morning","hannah").map(e=>e.id),["h2","h1"]);
family=dropWeekday(family,"h1","Thursday","Afternoon","hannah");
assert.equal(dayRows(family,"Thursday","Afternoon","hannah")[0].id,"h1");
assert.equal(dayRows(family,"Tuesday","Morning","aj")[0].id,"a1");
assert.equal(family.entries,savedEntries);
console.log("Student lane and loop movement tests passed");

let compact=emptySchedule();
compact=addLoop(compact,"arts","Arts");
compact=addLoopEntry(compact,"h-first",hannah,"arts");
compact=addLoopEntry(compact,"a-only",aj,"arts");
compact=addLoopEntry(compact,"h-last",hannah,"arts");
const visibleH=s=>loopRows(s,"arts").filter(e=>studentForKey(e.key)==="hannah").map(e=>e.id);
compact=reorderLoop(compact,"h-first",1,"hannah");
assert.deepEqual(visibleH(compact),["h-last","h-first"]);
compact=moveLoopEntry(compact,"h-first","arts","h-last");
assert.deepEqual(visibleH(compact),["h-first","h-last"]);
compact=moveLoopEntry(compact,"h-first","arts");
assert.deepEqual(visibleH(compact),["h-last","h-first"]);
assert.equal(loopRows(compact,"arts").filter(e=>studentForKey(e.key)==="aj")[0].id,"a-only");
compact=addWeekday(compact,"first",hannah,"Monday","Morning");
compact=addWeekday(compact,"last",hannah,"Monday","Morning");
compact=dropWeekday(compact,"last","Monday","Morning","hannah","first");
assert.deepEqual(dayRows(compact,"Monday","Morning","hannah").map(e=>e.id),["last","first"]);
compact=dropWeekday(compact,"last","Monday","Morning","hannah");
assert.deepEqual(dayRows(compact,"Monday","Morning","hannah").map(e=>e.id),["first","last"]);
console.log("Compact view ordering regressions passed");

// Guidance remains an optional override, independent of placement and authored data.
const {recommendedGuidance,effectiveGuidance}=await import("../app/scheduling/organization.mjs");
assert.equal(recommendedGuidance("🅃"),"Guided");
assert.equal(recommendedGuidance("⬔"),"Partly Guided");
assert.equal(recommendedGuidance("☐"),"Independent");
assert.equal(recommendedGuidance("*"),null);
assert.equal(effectiveGuidance(undefined,null),null);
assert.equal(effectiveGuidance({guidance:"Independent"},"🅃"),"Independent");
assert.equal(effectiveGuidance({guidance:null},"🅃"),"Guided");

import {placeAssignment} from "../app/scheduling/card-assignment.mjs";
{
 const source={id:"original",day:"Monday",section:"Afternoon",key:"original"};
 const target={key:JSON.stringify(["art","hannah"]),studentId:"hannah",status:"Ready",
  method:"Use all",recommendations:[{id:"art-row",weekly:1,minutes:30}]};
 const assign=(draft,card=source,activity=target)=>placeAssignment(draft,{},activity,card,"art-row","new");
 const draft=emptySchedule();
 const next=assign(draft);
 assert.deepEqual(next.state.weekday,[{...source,id:"new",key:intentKey(target.key,"art-row")}]);
 assert.equal(draft.weekday.length,0);
 assert.equal(assign(next.state).state,next.state);
 const over=assign(next.state,{...source,day:"Tuesday"});
 assert.equal(over.state,next.state);
 assert.match(over.reason,/target/);
 const choose={...target,method:"Choose one",recommendations:[{...target.recommendations[0],gradeBand:"7-9"}],recommendedIds:[]};
 assert.match(assign(draft,source,choose).reason,/recommendation/);
 assert.equal(assign(draft,source,{...choose,recommendedIds:["art-row"]}).choices[target.key],"art-row");
 assert.match(assign(draft,{loopId:"private"}).reason,/loop/);
 const daily=assign(draft,{loopId:dailyWorkId});
 assert.equal(daily.state.entries.length,1);
 assert.equal(assign(daily.state,{loopId:dailyWorkId}).state,daily.state);
 console.log("Card assignment defaults, duplicates, limits, grade and loop eligibility passed");
}

// Shared loops have an explicit roster and one logical session per occurrence.
{
 const {addCombinedLoop,combinedLoopMembers,commonLoopOptions,addConnectedLoopSession,combinedLoopSessions,moveCombinedLoopSession,removeCombinedLoopSession,disconnectLoopSession,allocateLoopInstances,removeLoopEntry,loopAllows}=await import("../app/scheduling/organization.mjs");
 const a=intentKey(JSON.stringify(["art","hannah"]),"art-row"),b=intentKey(JSON.stringify(["art","aj"]),"art-row"),other=intentKey(JSON.stringify(["art","troy"]),"art-row");
 const candidates=[[a,"hannah"],[b,"aj"],[other,"troy"]].map(([key,studentId])=>({key,studentId,identity:"art",recommendationId:"art-row",minutes:20,weekly:2}));
 let s=emptySchedule();
 assert.equal(addCombinedLoop(s,"shared","Shared",["aj","aj"]),s);
 s=addCombinedLoop(s,"shared","Shared",["hannah","aj"],"#596e5e");
 assert.deepEqual(combinedLoopMembers(s,"shared"),["hannah","aj"]);
 assert.equal(loopAllows(s,"shared","troy"),false);
 assert.equal(addLoopEntry(s,"bad",a,"shared"),s);
 assert.equal(allocateLoopInstances(s,"bad",a,"shared",2),s);
 assert.equal(commonLoopOptions(s,"shared",["hannah","troy"],candidates).length,0);
 assert.equal(commonLoopOptions(s,"shared",["hannah","aj"],candidates.map(c=>c.key===b?{...c,minutes:15}:c)).length,0);
 assert.equal(addConnectedLoopSession(s,"invalid","shared",["hannah","aj"],candidates,[a]),s);
 s=addConnectedLoopSession(s,"session1","shared",["hannah","aj"],candidates,[a,b]);
 s=addConnectedLoopSession(s,"session2","shared",["hannah","aj"],candidates,[a,b]);
 assert.equal(addConnectedLoopSession(s,"session3","shared",["hannah","aj"],candidates,[a,b]),s);
 assert.equal(s.entries.length,4);
 assert.deepEqual(combinedLoopSessions(s,"shared").map(x=>x.id),["session1","session2"]);
 assert.equal(moveLoopEntry(s,"session1:0",dailyWorkId),s);
 assert.equal(disconnectLoopSession(s,"session1"),s);
 s=addLoop(s,"private","Private","hannah");
 s=addLoopEntry(s,"private-entry",other,dailyWorkId);
 const original=s.entries.map(x=>x.id).sort();
 s=moveCombinedLoopSession(s,"shared","session2","session1");
 assert.deepEqual(combinedLoopSessions(s,"shared").map(x=>x.id),["session2","session1"]);
 assert.deepEqual(s.entries.map(x=>x.id).sort(),original);
 assert.equal(moveCombinedLoopSession(s,"shared","session1","missing"),s);
 s=removeCombinedLoopSession(s,"shared","session2");
 assert.deepEqual(combinedLoopSessions(s,"shared").map(x=>x.id),["session1"]);
 assert.equal(commonLoopOptions(s,"shared",["hannah","aj"],candidates).length,1);
 s=removeLoopEntry(s,"session1:1");
 assert.deepEqual(s.entries.map(e=>e.id),["private-entry"]);
 assert.equal(s.weekday.length,0);
}
console.log("Combined loop explicit roster, atomic allocation, ordering, removal and independent loop safeguards passed");

// A selected subset can have separate rotations without creating linked sessions.
{
 const {addScopedLoop,combinedLoopMembers,loopAllows,allocateLoopInstances}=await import("../app/scheduling/organization.mjs");
 const a=intentKey(JSON.stringify(["history","aj"]),"row"),b=intentKey(JSON.stringify(["history","hannah"]),"row"),c=intentKey(JSON.stringify(["history","troy"]),"row");
 let s=emptySchedule();
 assert.equal(addScopedLoop(s,"none","None",[]),s);
 s=addScopedLoop(s,"history","History",["aj","hannah","aj"],"#596e5e");
 assert.deepEqual(combinedLoopMembers(s,"history"),[]);
 assert.equal(loopAllows(s,"history","troy"),false);
 s=allocateLoopInstances(s,"a",a,"history",2);
 s=allocateLoopInstances(s,"b",b,"history",2);
 assert.equal(allocateLoopInstances(s,"c",c,"history",2),s);
 assert.deepEqual(s.entries.map(e=>e.id),["a","b"]);
 s=removeLoopEntry(s,"a");
 assert.deepEqual(s.entries.map(e=>e.id),["b"]);
 s=addScopedLoop(s,"private","Chores",["troy"]);
 assert.equal(loopAllows(s,"private","aj"),false);
 assert.equal(loopAllows(s,"private","troy"),true);
 console.log("Scoped separate loops preserve independent placement and selected roster");
}

{
 const {reorderLoopSections}=await import("../app/scheduling/organization.mjs");
 const ids=["daily","arts","hidden","history","notes"];
 assert.deepEqual(reorderLoopSections(ids,"notes","arts",true),["daily","arts","notes","hidden","history"]);
 assert.deepEqual(reorderLoopSections(ids,"history","daily",false),["history","daily","arts","hidden","notes"]);
 assert.equal(reorderLoopSections(ids,"arts","arts"),ids);
 assert.equal(reorderLoopSections(ids,"missing","arts"),ids);
 assert.deepEqual(ids,["daily","arts","hidden","history","notes"]);
 console.log("Independent board section ordering verified");
}
