import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {intentKey} from "../app/scheduling/organization.mjs";
import {resolveDailyAlignment} from "../app/scheduling/daily-alignment.mjs";
import {clockMinute,clockValue,clockLabel,timetablePeriods,setTimetableStart,elapsedClock} from "../app/scheduling/timetable.mjs";
import {normalizeSchedulePreferences,scheduleEntryPreferences} from "../app/scheduling/view-preferences.mjs";
const row=(id,name,s)=>({id,key:intentKey(JSON.stringify([name,s]),"row"),day:"Monday",section:"Morning"});
const rows=[row("a1","math","a"),row("b1","read","b"),row("a2","art","a"),row("b2","art","b"),row("a3","poetry","a")];
const input={rows,studentIds:["a","b"],batches:[{keys:[rows[2].key,rows[3].key]}],day:"Monday",section:"Morning",duration:k=>k===rows[0].key?30:k===rows[1].key?20:k===rows[4].key?5:15,spacing:[]};
test("clock times use real minute offsets and never overlap morning/afternoon",()=>{
 assert.equal(clockMinute("08:35"),515);assert.equal(clockMinute("24:00"),null);assert.equal(clockValue(515),"08:35");assert.equal(clockLabel(780),"1:00 PM");
 const morning=resolveDailyAlignment(input),afternoon=resolveDailyAlignment({...input,section:"Afternoon"});
 assert.equal(elapsedClock(morning),50);assert.equal(timetablePeriods(morning,afternoon,"08:30","09:00").Afternoon.start,560);
 assert.equal(timetablePeriods(morning,afternoon,"08:30","09:00").afternoonDelayed,true);
 assert.equal(timetablePeriods(morning,afternoon,"23:30","23:55").Morning,null);
});
test("start adjustment preserves shared occurrences, existing order and unrelated gaps",()=>{
 const result=setTimetableStart(input,"a2",40,"new");assert.equal(result.error,null);
 const aligned=resolveDailyAlignment({...input,spacing:result.spacing});assert.equal(aligned.nodes.find(n=>n.placementIds.includes("b2")).start,40);assert.equal(aligned.nodes.find(n=>n.placementIds.includes("a3")).start,55);
 assert.equal(input.spacing.length,0);assert.equal(result.spacing.length,2);
 const earlier=setTimetableStart({...input,spacing:result.spacing},"a2",30,"earlier");assert.equal(earlier.error,null);
 assert.equal(resolveDailyAlignment({...input,spacing:earlier.spacing}).nodes.find(n=>n.placementIds.includes("a2")).start,30);
 assert.ok(setTimetableStart(input,"a2",25,"invalid").error);
 assert.ok(setTimetableStart({...input,duration:()=>0},"a2",40,"unknown").error);
});
test("Time entry and browser preferences are validated without draft mutation",()=>{
 const prefs=normalizeSchedulePreferences({view:"Timetable",clockMorning:"07:45",clockAfternoon:"25:00"});
 assert.equal(prefs.view,"Timetable");assert.equal(prefs.clockMorning,"07:45");assert.equal(prefs.clockAfternoon,"13:00");assert.equal(scheduleEntryPreferences("time",prefs).view,"Timetable");
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const builder=read("app/scheduling/page.tsx"),sample=read("app/scheduling/samples/page.tsx"),board=read("app/scheduling/TimetableBoard.tsx");
 assert.match(builder,/view==="Timetable"&&timetableView/);assert.match(builder,/setTimetableStart\(input,p.id,target-period.start/);
 assert.match(sample,/allowTime=\{false\}/);assert.match(board,/CLOCK_SCALE/);assert.match(board,/contiguousRuns/);assert.match(builder,/Blocks — coming soon/);
});

test("timetable uses the inactive switch palette and keeps the selectors uncluttered",()=>{
 const builder=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/scheduling.css",import.meta.url),"utf8");
 assert.doesNotMatch(builder,/Projected clock times · start-of-period settings/);
 assert.match(css,/\.sc-view-switch \{[^}]*background:var\(--sc-inactive-switch-bg\)/);
 assert.match(css,/\.sc-view-switch button \{[^}]*color:var\(--sc-inactive-switch-ink\)/);
 assert.match(css,/\.sc-timetable-period-heading \{[^}]*background:var\(--sc-inactive-switch-bg\);color:var\(--sc-inactive-switch-ink\)/);
});
test("conflict review restores the standard desk and clears its mode when the last review item is resolved",()=>{
 const builder=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 assert.match(builder,/const reviewOnly=reviewRequested&&reviewIds\.size>0;/);
 assert.match(builder,/useEffect\(\(\)=>\{if\(reviewRequested&&reviewIds\.size===0\)setReviewOnly\(false\);\},\[reviewRequested,reviewIds\.size\]\);/);
 assert.match(builder,/\{reviewIds\.size>0&&<div className="sc-review-strip"/);
 assert.match(builder,/if\(reviewOnly&&!reviewIds\.has\(a\.identity\)\)continue;/);
 assert.match(builder,/setReviewOnly\(!reviewOnly\)/);
 assert.doesNotMatch(builder,/All caught up/);
});
