import assert from "node:assert/strict";
import {resolveActivities,gradeMatch,resolveCustomActivities,schedulingSubjectComparator} from "../app/scheduling/activity-resolver.mjs";
const row=(id,gradeBand=null,minutes=20)=>({id,gradeBand,minutes,weekly:1,weeklyPlus:false,minutesPlus:false,period:"*",teacher:"☐",note:null,text:id});
const course=(id,editionId,schedulingMethod,schedules=[])=>({id,editionId,schedulingMethod,schedules,title:id,subject:"Test"});
const picture=course("picture","recysPQZi9u1xQY8E","Choose one",[row("recgynTLR5DJGsVRA","7-8"),row("recI6jJWGVxGArNmD","9-12")]);
const catalog={courses:[picture,course("parent","parent-ed","From topics"),course("other","other-ed","From topics"),course("math","math-ed","Use all",[row("one"),row("two")])]};
const student={id:"s",displayName:"Grade 7",gradeLevel:7}, older={id:"t",displayName:"Grade 9",gradeLevel:9};
const topic={topicId:"picture",topicEditionId:picture.editionId,included:true};
const saved=(courseId,topics=[],studentIds=["s"],overrides=[])=>({courseId,stage:"planned",topics,studentIds,overrides});
const plan={students:[student,older],courses:[saved("parent",[topic]),saved("other",[topic],[],[{topicId:"picture",studentId:"s",assigned:true}]),saved("math",[],["s","t"])],assignmentArrangements:[],sharedArrangements:[]};
assert.equal(gradeMatch("7-8",7),true);
assert.equal(gradeMatch("7-8",9),false);
assert.equal(gradeMatch("unknown",7),null);
assert.equal(gradeMatch("7-8",null),null);
const before=JSON.stringify(plan);
const result=resolveActivities(catalog,plan);
assert.equal(JSON.stringify(plan),before);
assert.equal(result.activities.length,3);
const pic=result.activities.find(a=>a.identity===picture.editionId);
assert.equal(pic.contexts.length,2);
assert.equal(pic.status,"Choose recommendation");
assert.deepEqual(pic.recommendations.map(r=>r.id),["recgynTLR5DJGsVRA","recI6jJWGVxGArNmD"]);
assert.deepEqual(pic.recommendedIds,["recgynTLR5DJGsVRA"]);
assert.equal(pic.arrangement,"Separate");
assert.equal(pic.arrangementUnset,true);
assert.equal(result.activities.find(a=>a.identity==="math-ed").recommendations.length,2);
const excluded=resolveActivities(catalog,{...plan,courses:[saved("parent",[topic],["s"],[{topicId:"picture",studentId:"s",assigned:false}])]});
assert.equal(excluded.activities.length,0);
const customId="12345678-1234-1234-1234-123456789abc";
const custom=resolveActivities(catalog,{...plan,courses:[saved("custom:"+customId)],customCourses:[{id:customId,title:"Piano",subject:"Music",grades:[7],schedules:[row("custom-row")]}]});
assert.equal(custom.activities[0].title,"Piano");
assert.equal(custom.activities[0].status,"Ready");
const retired=resolveActivities(catalog,{...plan,courses:[saved("parent",[{...topic,topicEditionId:"retired"}])]});
assert.equal(retired.activities[0].status,"Missing edition");
console.log("Scheduling activity resolver tests passed");

import {deskBatches,alignDays,placementPattern} from "../app/scheduling/desk-groups.mjs";
import {emptySchedule,intentKey,addWeekday,allocateLoopInstances,dailyWorkId,studentForKey,effectiveGuidance,changeIntent} from "../app/scheduling/organization.mjs";
const paired={...plan,courses:[saved("parent",[topic]),saved("other",[topic],["t"])],
 sharedArrangements:["parent","other"].map(courseId=>({courseId,topicId:"picture",arrangement:"Combined",crossCourse:true}))};
const participants=resolveActivities(catalog,paired).activities;
const choices=Object.fromEntries(participants.map(a=>[a.key,a.recommendations[0].id]));
const draft=emptySchedule();
const batches=deskBatches(participants,paired,choices,draft);
assert.equal(batches.length,1);
assert.equal(batches[0].members.length,2);
assert.equal(deskBatches(participants,paired,{},draft).length,2,"wait for recommendation selection");
const local={...paired,sharedArrangements:paired.sharedArrangements.map(x=>({...x,crossCourse:false}))};
assert.equal(deskBatches(participants,local,choices,draft).length,2,"local choices cannot merge across parents");
const [left,right]=batches[0].keys;
assert.equal(left,intentKey(participants[0].key,choices[participants[0].key]));
for(const patch of [{section:"Afternoon"},{minutes:30},{weekly:3}]){
 assert.equal(deskBatches(participants,paired,choices,{...draft,intentions:{[left]:patch}}).length,2);
}
const third={id:"third",displayName:"Third",gradeLevel:7};
const mixed={...paired,students:[...paired.students,third],courses:[saved("parent",[topic],["s","third"]),paired.courses[1]],
 assignmentArrangements:[{courseId:"parent",studentId:"third",topicId:"picture",arrangement:"Separate"}]};
const mixedActivities=resolveActivities(catalog,mixed).activities;
const mixedChoices=Object.fromEntries(mixedActivities.map(a=>[a.key,a.recommendations[0].id]));
assert.deepEqual(deskBatches(mixedActivities,mixed,mixedChoices,draft).map(b=>b.members.length),[2,1]);
const placement=(key,id,day)=>({key,id,day,section:"Morning"});
const beforeAlignment={...draft,weekday:[placement(left,"1","Monday"),placement(left,"2","Monday"),
 placement(right,"3","Monday"),placement(right,"4","Tuesday"),placement("other","5","Friday")]};
const aligned=alignDays(beforeAlignment,[left,right],left,()=>"6");
assert.deepEqual(placementPattern(aligned.weekday,left),placementPattern(aligned.weekday,right));
assert.deepEqual(aligned.weekday.map(p=>p.id),["1","2","3","5","6"]);
assert.equal(beforeAlignment.weekday[3].day,"Tuesday");
console.log("Combined desk grouping, mixed classes and explicit placement alignment passed");

import {reviewOptions} from "../app/scheduling/desk-groups.mjs";
const reviewRows=[placement("Troy","a","Monday"),placement("AJ","b","Monday"),
 {...placement("Hannah","c","Monday"),section:"Afternoon"}];
const review=reviewOptions(reviewRows,["Troy","AJ","Hannah"]);
assert.equal(review.reason,"Different times of day");
assert.deepEqual(review.groups.map(g=>g.keys),[["Troy","AJ"],["Hannah"]]);
assert.equal(reviewOptions(reviewRows,["AJ","unplaced"]).reason,"Missing placements");
assert.equal(reviewOptions(beforeAlignment.weekday,[left,right]).reason,"Different days");
assert.equal(reviewOptions(aligned.weekday,[left,right]).groups.length,1);
assert.equal(reviewOptions(aligned.weekday,[left,right]).groups[0].pattern.length,2);


// Schedule-only activities remain independent of curriculum assignments and
// use the usual intent, duration, student and placement identity contract.
{
 const definition={id:"break-1",studentId:"s",title:" Snack break ",minutes:15,guidance:"Independent",section:"Afternoon"};
 const [activity]=resolveCustomActivities([definition],[student,older]);
 assert.equal(activity.title,"Snack break");
 assert.equal(activity.studentId,"s");
 assert.equal(activity.scheduleOnly,true);
 assert.equal(activity.arrangement,"Separate");
 assert.deepEqual(activity.contexts,[]);
 assert.equal(activity.recommendations[0].minutes,15);
 assert.equal(activity.recommendations[0].weekly,null);
 assert.equal(activity.recommendations[0].period,"_");
 assert.equal(activity.recommendations[0].teacher,"☐");
 assert.equal(resolveCustomActivities([{...definition,guidance:"Guided"}],[student])[0].recommendations[0].teacher,"🅃");
 assert.equal(resolveCustomActivities([{...definition,minutes:0},{...definition,minutes:1.5},{...definition,title:"  "},definition],[older]).length,0);
 assert.equal(resolveCustomActivities([{...definition,minutes:0},{...definition,minutes:1.5},{...definition,title:"  "}],[student]).length,0);
 assert.notEqual(resolveCustomActivities([{...definition,id:"break-2"}],[student])[0].key,activity.key);
 const key=intentKey(activity.key,activity.recommendations[0].id);
 const draft={...emptySchedule(),customActivities:[definition]};
 const placed=addWeekday(addWeekday(draft,"p1",key,"Monday","Afternoon"),"p2",key,"Tuesday","Afternoon");
 assert.equal(studentForKey(key),"s");
 assert.equal(placed.weekday.length,2);
 const looped=allocateLoopInstances(placed,"l1",key,dailyWorkId,null);
 assert.equal(looped.entries.length,1);
 assert.deepEqual(looped.customActivities,[definition]);
 const adjusted=changeIntent(looped,key,{minutes:20,guidance:"Guided"});
 assert.equal(effectiveGuidance(adjusted.intentions[key],activity.recommendations[0].teacher),"Guided");
 assert.equal(deskBatches([activity],{}, {},adjusted)[0].members.length,1);
}

// Custom activities share one identity but one stable placement key per student.
{
 const def={id:"lunch",studentId:"s",studentIds:["s","t","s","missing"],title:"Lunch",minutes:30,guidance:"Independent",section:"Afternoon"};
 const members=resolveCustomActivities([def],[student,older]);
 assert.deepEqual(members.map(a=>a.studentId),["s","t"]);
 assert.ok(members.every(a=>a.arrangement==="Combined"&&a.contexts.length===0));
 assert.equal(members[0].identity,members[1].identity);
 assert.equal(members[0].key,resolveCustomActivities([{...def,studentIds:undefined}],[student,older])[0].key);
 const [batch]=deskBatches(members,{}, {},emptySchedule());
 assert.equal(batch.keys.length,2);
 assert.deepEqual(batch.members.map(a=>a.studentId),["s","t"]);
 assert.equal(batch.minutes,30);
 assert.equal(batch.unlimited,true);
 assert.equal(deskBatches([...members,...resolveCustomActivities([{...def,id:"other-lunch"}],[student,older])],{}, {},emptySchedule()).length,2);
}

// Initial custom activity targets reuse the saved intent model and count
// separately for each student and for weekday vs loop placements.
{
 const {registerCustomActivity,customActivityKey}=await import("../app/scheduling/custom-activity-management.mjs");
 const {validWorkingDraft,emptyWorkingDraft}=await import("../supabase/functions/demo-working-schedule/snapshot.mjs");
 const definition={id:"weekly-lunch",studentId:"s",studentIds:["s","t"],title:"Lunch",minutes:30,guidance:"Independent",section:"Morning"};
 const a=customActivityKey(definition.id,"s"),b=customActivityKey(definition.id,"t");
 const before=emptySchedule();
 const draft=registerCustomActivity(before,definition,3);
 assert.deepEqual(draft.customActivities,[definition]);
 assert.deepEqual(draft.intentions,{[a]:{weekly:3},[b]:{weekly:3}});
 assert.deepEqual(draft.weekday,[]);assert.deepEqual(draft.entries,[]);
 assert.ok(validWorkingDraft({...emptyWorkingDraft(),practice:JSON.parse(JSON.stringify(draft))}));
 const members=resolveCustomActivities([definition],[student,older]);
 assert.equal(deskBatches(members,{}, {},draft)[0].weekly,3);
 const first=addWeekday(draft,"first",a,"Monday","Morning");
 const daily=allocateLoopInstances(first,"daily",a,dailyWorkId,first.intentions[a].weekly);
 assert.equal(daily.entries.length,3);assert.equal(daily.weekday.length,1);
 assert.equal(daily.intentions[b].weekly,3);
 assert.deepEqual(registerCustomActivity(before,definition).intentions,{});
 for(const invalid of [0,100,1.5,NaN])assert.throws(()=>registerCustomActivity(before,definition,invalid));
}
console.log("Custom initial frequency is saved per student and works with weekday/loop allocations");

// Custom activity management preserves IDs, distinguishes reusable deletion
// from card removal, and keeps unrelated choices/placements untouched.
{
 const {customActivityKey,customPlacementCount,removeCustomActivity,editCustomActivity}=await import("../app/scheduling/custom-activity-management.mjs");
 const third={id:"u",displayName:"Third",gradeLevel:8};
 const students=[student,older,third];
 const definition={id:"lunch",studentId:"s",studentIds:["s","t"],title:"Lunch",minutes:30,guidance:"Independent",section:"Morning"};
 const a=customActivityKey("lunch","s"),b=customActivityKey("lunch","t"),c=customActivityKey("lunch","u");
 const other=customActivityKey("other-lunch","s");
 const placed=(id,key,day="Monday")=>({id,key,day,section:"Morning"});
 const draft={...emptySchedule(),customActivities:[definition,{...definition,id:"other-lunch",studentIds:["s"]}],weekday:[placed("a",a),placed("b",b),placed("other",other)],entries:[{id:"loop-a",key:a,loopId:dailyWorkId},{id:"loop-b",key:b,loopId:dailyWorkId}],intentions:{[a]:{minutes:35,weekly:3},[b]:{minutes:35,weekly:3},[other]:{minutes:7}},dailySpacing:[{id:"gap",studentId:"s",day:"Monday",section:"Morning",beforePlacementId:"a",minutes:5}]};
 let n=0;
 const edit=(state,patch)=>editCustomActivity(state,"lunch",patch,{students,activities:resolveCustomActivities(state.customActivities,students),plan:{},choices:{},preferredKey:a,newId:()=>"new"+(++n)});
 const renamed=edit(draft,{title:" Midday meal ",studentIds:["s","t"],arrangement:"Combined"});
 assert.equal(renamed.reason,null);
 assert.deepEqual(renamed.state.weekday,draft.weekday);
 assert.deepEqual(renamed.state.entries,draft.entries);
 assert.equal(renamed.state.customActivities[0].title,"Midday meal");
 const separate=edit(renamed.state,{title:"Midday meal",studentIds:["s","t"],arrangement:"Separate"});
 assert.deepEqual(separate.state.weekday,draft.weekday);
 assert.equal(resolveCustomActivities(separate.state.customActivities,students).find(x=>x.identity==="schedule-custom:lunch").arrangement,"Separate");
 const addSeparate=edit(separate.state,{title:"Lunch",studentIds:["s","t","u"],arrangement:"Separate"});
 assert.equal(addSeparate.reason,null);
 assert.equal(addSeparate.state.weekday.length,3);
 assert.equal(addSeparate.state.intentions[c].weekly,3);
 assert.equal(resolveCustomActivities(addSeparate.state.customActivities,students).filter(x=>x.identity==="schedule-custom:lunch").length,3);
 const expanded=edit(draft,{title:"Lunch",studentIds:["s","t","u"],arrangement:"Combined"});
 assert.equal(expanded.reason,null);
 assert.ok(expanded.state.weekday.some(p=>p.key===c));
 assert.equal(expanded.state.intentions[c].minutes,35);
 assert.equal(expanded.state.intentions[c].weekly,3);
 assert.equal(expanded.state.entries.length,2);
 const removed=edit(expanded.state,{title:"Lunch",studentIds:["t","u"],arrangement:"Combined"});
 assert.equal(removed.reason,null);
 assert.equal(removed.state.weekday.some(p=>p.key===a),false);
 assert.equal(removed.state.entries.some(p=>p.key===a),false);
 assert.equal(removed.state.dailySpacing[0].beforePlacementId,"other");
 assert.equal(removed.state.intentions[other].minutes,7);
 assert.equal(customPlacementCount(removed.state,"lunch"),3);
 const deleted=removeCustomActivity(removed.state,"lunch");
 assert.deepEqual(deleted.weekday,[placed("other",other)]);
 assert.equal(deleted.customActivities.length,1);
 assert.equal(deleted.entries.length,0);
 assert.deepEqual(Object.keys(deleted.intentions),[other]);
 assert.equal(edit(draft,{title:"Lunch",studentIds:[],arrangement:"Separate"}).state,draft);
 // Recombining existing cards keeps their original placement IDs and uses shared timing.
 const recombined=edit({...separate.state,intentions:{...separate.state.intentions,[b]:{minutes:12}}},{title:"Lunch",studentIds:["s","t"],arrangement:"Combined"});
 assert.deepEqual(recombined.state.weekday,draft.weekday);
 assert.equal(recombined.state.intentions[b].minutes,35);
 const resolved=resolveCustomActivities(recombined.state.customActivities,students).filter(a=>a.identity==="schedule-custom:lunch");
 assert.equal(deskBatches(resolved,{}, {},recombined.state)[0].keys.length,2);
}
console.log("Custom activity management: rename, separate/recombine, additions, removals, orphan spacing and scoped deletion passed");

// Resources without authored scheduling rows are not desk activities. Keep
// genuine review cases with authored rows (or unavailable course editions).
{
 const noRows=course("resources","resources-ed","Use all");
 const noMethod=course("optional","optional-ed",null);
 const wrongGrade=course("grade","grade-ed","Use all",[row("grade-row","9-12")]);
 const unknownGrade=course("unknown","unknown-ed","Use all",[row("unknown-row","bad")]);
 const invalidMethod=course("authored","authored-ed",null,[row("authored-row")]);
 const topics=[noRows,noMethod,wrongGrade,unknownGrade,invalidMethod];
 const resolved=resolveActivities({courses:[...catalog.courses,...topics]},{...plan,courses:[...topics.map(c=>saved(c.id)),saved("parent",[{topicId:noRows.id,topicEditionId:noRows.editionId,included:true}])]});
 assert.deepEqual(resolved.activities.map(a=>a.status),["No applicable recommendation","Review grade band","Review scheduling method"]);
 assert.equal(resolved.activities.some(a=>a.identity==="resources-ed"||a.identity==="optional-ed"),false);
 assert.equal(retired.activities[0].status,"Missing edition");
}
console.log("Unschedulable resources excluded; authored review cases preserved");

// Subject ordering follows catalog ranks, not assignment order or alphabetic
// order. Custom activities remain first; unranked extra groups follow.
{
 const courses=[{subject:"Science",subjectSort:15},{subject:"Citizenship",subjectSort:4},{subject:"English",subjectSort:5},{subject:"Art",subjectSort:2},{subject:"Citizenship",subjectSort:10},{subject:"Bible",subjectSort:3}];
 const subjects=["Science","English","Other","Art","Citizenship","Custom activities","Bible","Review"];
 assert.deepEqual(subjects.slice().sort(schedulingSubjectComparator(courses)),["Custom activities","Art","Bible","Citizenship","English","Science","Other","Review"]);
 assert.deepEqual(subjects.slice().reverse().sort(schedulingSubjectComparator(courses.slice().reverse())),subjects.slice().sort(schedulingSubjectComparator(courses)));
}
console.log("Scheduling subject order follows curriculum ranks");
