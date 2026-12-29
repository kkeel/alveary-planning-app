import assert from "node:assert/strict";
import {intentKey,emptySchedule,dropWeekday,removeWeekday} from "../app/scheduling/organization.mjs";
import {resolveDailyAlignment} from "../app/scheduling/daily-alignment.mjs";
import {addSpacing,moveSpacing,resizeSpacing,splitSpacing,removeSpacing,resetSpacing,positionOpenSpace,openSpaceBlock,editOpenSpace,reconcileDailySpacing,openingMoveTargets,openingSplitTargets,editBoundedOpenSpace,laneOpenings} from "../app/scheduling/daily-spacing.mjs";
import {insertDailyOpening,moveDailyOccurrence} from "../app/scheduling/daily-movement.mjs";
const key=(name,s)=>intentKey(JSON.stringify([name,s]),"row");
const p=(id,name,s)=>({id,key:key(name,s),day:"Monday",section:"Morning"});
const rows=[p("t1","math","t"),p("ta","art","t"),p("h1","copy","h"),p("ha","art","h")];
const durations=new Map([[key("math","t"),90],[key("copy","h"),10],[key("art","t"),45],[key("art","h"),45]]);
const gap=(id,beforePlacementId,minutes,studentId="h")=>({id,beforePlacementId,minutes,studentId,day:"Monday",section:"Morning"});
const run=(spacing=[],placements=rows)=>resolveDailyAlignment({rows:placements,studentIds:["t","h"],day:"Monday",section:"Morning",batches:[{keys:[key("art","t"),key("art","h")]}],duration:k=>durations.get(k),spacing});
const h=r=>r.lanes.find(l=>l.studentId==="h");
const shared=r=>r.nodes.find(n=>n.shared);
let gaps=addSpacing([],rows,gap("g","ha",80));
assert.equal(shared(run(gaps)).start,90);
assert.equal(h(run(gaps)).automaticMinutes,0);
assert.equal(h(run(gaps)).intentionalMinutes,80);
assert.equal(h(run(gaps)).scheduledMinutes,55);
assert.equal(h(run(gaps)).elapsedMinutes,135);
const moved=moveSpacing(gaps,rows,"g","h1");
assert.equal(h(run(moved)).activities[0].start,80);
assert.equal(shared(run(moved)).start,90);
assert.equal(gaps[0].beforePlacementId,"ha");
const split=splitSpacing(moved,rows,"g","g2",30,"ha");
assert.equal(h(run(split)).activities[0].start,50);
assert.equal(h(run(split)).intentionalMinutes,80);
assert.equal(shared(run(split)).start,90);
assert.equal(splitSpacing(split,rows,"g","g2",10,"ha"),split);
assert.equal(moveSpacing(split,rows,"g","ta"),split);
assert.equal(resizeSpacing(split,"g",0),split);
assert.equal(addSpacing(split,rows,gap("bad","ta",10)),split);
const smaller=resizeSpacing(split,"g",20);
assert.equal(h(run(smaller)).automaticMinutes,30);
assert.equal(shared(run(smaller)).start,90);
const larger=resizeSpacing(split,"g",100);
assert.equal(shared(run(larger)).start,140);
assert.equal(run(larger).lanes[0].automaticMinutes,50);
const trailing=addSpacing(split,rows,gap("end",null,15));
assert.equal(h(run(trailing)).elapsedMinutes,150);
assert.equal(h(run(trailing)).scheduledMinutes,55);
assert.equal(h(run(trailing)).intentionalMinutes,95);
assert.equal(h(run(trailing,[])).elapsedMinutes,15);
assert.equal(h(run(trailing,[])).unresolvedSpacing.length,2);
const orphan=run(split,rows.filter(p=>p.id!=="h1"));
assert.equal(h(orphan).unresolvedSpacing[0].id,"g");
assert.equal(h(orphan).intentionalMinutes,30);
assert.equal(moveSpacing(split,rows.filter(p=>p.id!=="h1"),"g",null)[0].beforePlacementId,null);
assert.equal(removeSpacing(split,"g").length,1);
assert.deepEqual(resetSpacing(trailing,"h","Monday","Morning"),[]);
assert.equal(resetSpacing(trailing,"h","Tuesday","Morning").length,3);
const other=addSpacing([],rows,{...gap("other",null,25),day:"Tuesday"});
assert.equal(h(run(other)).intentionalMinutes,0);
assert.equal(h(run()).automaticMinutes,80);
// Multiple students can contribute a reserved delay to the same shared edge.
const after=[p("t-first","art","t"),p("h-first","art","h"),p("t-second","art","t"),p("h-second","art","h")];
let edge=addSpacing([],after,gap("h-wait","h-second",20));
edge=addSpacing(edge,after,gap("t-wait","t-second",30,"t"));
assert.deepEqual(run(edge,after).nodes.filter(n=>n.shared).map(n=>n.start),[0,75]);
assert.equal(h(run(edge,after)).automaticMinutes,10);
console.log("Daily spacing: move, split, resize, weighted alignment, trailing gaps and unresolved anchors passed");

const automatic={studentId:"h",day:"Monday",section:"Morning",beforePlacementId:"ha",minutes:80};
const reserved=positionOpenSpace([],rows,automatic,"h1",30,"reserved");
assert.equal(h(run(reserved)).activities[0].start,30);
assert.equal(h(run(reserved)).automaticMinutes,50);
assert.equal(shared(run(reserved)).start,90);
const full=positionOpenSpace([],rows,automatic,"h1",80,"full");
assert.equal(h(run(full)).activities[0].start,80);
assert.equal(h(run(full)).automaticMinutes,0);
const divided=positionOpenSpace(full,rows,full[0],"ha",25,"part");
assert.equal(h(run(divided)).intentionalMinutes,80);
assert.equal(h(run(divided)).activities[0].start,55);
assert.equal(shared(run(divided)).start,90);
assert.equal(positionOpenSpace(full,rows,full[0],"ta",25,"invalid"),full);
assert.equal(positionOpenSpace(full,rows,full[0],"ha",81,"invalid"),full);
assert.equal(h(run(divided)).scheduledMinutes,55);
console.log("Interactive gap positioning preserves alignment and lesson totals");

const opening=(records,anchor)=>openSpaceBlock(h(run(records)),"Monday","Morning",anchor);
const initialOpening=opening([],"ha");
assert.equal(initialOpening.minutes,80);
const firstMove=editOpenSpace([],rows,initialOpening,"h1",30,"first");
assert.equal(opening(firstMove,"h1").minutes,30);
assert.equal(opening(firstMove,"ha").minutes,50);
const returned=editOpenSpace(firstMove,rows,opening(firstMove,"h1"),"ha",30,"returned");
assert.equal(opening(returned,"ha").minutes,80);
assert.equal(opening(returned,"ha").reserved,30);
const trailingOpening=editOpenSpace(returned,rows,opening(returned,"ha"),null,10,"tail");
assert.equal(opening(trailingOpening,null).minutes,10);
const back=editOpenSpace(trailingOpening,rows,opening(trailingOpening,null),"ha",10,"back");
assert.equal(opening(back,null).minutes,0);
assert.equal(opening(back,"ha").minutes,80);
assert.equal(back.length,1);
assert.equal(h(run(back)).scheduledMinutes,55);
const removed=editOpenSpace(back,rows,opening(back,"ha"),"ha",0,"unused","remove");
assert.equal(removed.length,0);
assert.equal(opening(removed,"ha").minutes,80);
console.log("Unified openings: split, merge, trailingOpening move and removal passed");

const options={day:"Monday",section:"Morning",beforeId:"ha",studentId:"h",studentIds:["t","h"],batches:[{keys:[key("art","t"),key("art","h")]}],duration:k=>durations.get(k)};
const base={...emptySchedule(),weekday:rows};
const addInto=(state,minutes,id="new",patch={})=>{
 const k=key(id,"h");durations.set(k,minutes);
 const result=insertDailyOpening(state,[{key:k,id}],{...options,...patch});
 assert.equal(result.reason,null);
 return result.state;
};
// A 20-minute opening is neither a lesson nor extra scheduled work.
const before={...base,dailySpacing:[gap("placed","h1",20)]};
const partial=addInto(before,10,"part-fill",{beforeId:"h1"});
assert.deepEqual(partial.dailySpacing,[gap("placed","h1",10)]);
assert.equal(openSpaceBlock(h(run(partial.dailySpacing,partial.weekday)),"Monday","Morning","h1").minutes,10);
assert.equal(shared(run(partial.dailySpacing,partial.weekday)).start,90);
const exact=addInto(before,20,"exact",{beforeId:"h1"});
assert.deepEqual(exact.dailySpacing,[]);
const over=addInto(before,25,"over",{beforeId:"h1"});
assert.deepEqual(over.dailySpacing,[]);
assert.equal(h(run(over.dailySpacing,over.weekday)).activities[1].start,25);
// Mixed automatic and placed minutes must shrink only once.
const mixed={...base,dailySpacing:[gap("mixed","ha",20)]};
const filled=addInto(mixed,10,"mixed-fill");
assert.equal(openSpaceBlock(h(run(filled.dailySpacing,filled.weekday)),"Monday","Morning","ha").minutes,70);
assert.equal(shared(run(filled.dailySpacing,filled.weekday)).start,90);
const automaticFill=addInto(base,80,"auto-fill");
assert.equal(shared(run([],automaticFill.weekday)).start,90);
assert.equal(h(run([],automaticFill.weekday)).automaticMinutes,0);
const overflow=addInto(base,85,"auto-over");
assert.equal(shared(run([],overflow.weekday)).start,95);
const tail={...base,dailySpacing:[gap("tail-fill",null,20)]};
const tailFilled=addInto(tail,10,"tail-activity",{beforeId:undefined});
assert.equal(tailFilled.dailySpacing[0].minutes,10);
assert.equal(h(run(tailFilled.dailySpacing,tailFilled.weekday)).elapsedMinutes,155);
// Move an existing activity from a different day rather than create a copy.
const moving={...tail,weekday:[...rows,p("move","copy","h")].map(p=>p.id==="move"?{...p,day:"Tuesday"}:p)};
const movedFill=reconcileDailySpacing(moving,dropWeekday(moving,"move","Monday","Morning","h"),["move"],options.duration,true);
assert.equal(movedFill.dailySpacing[0].minutes,10);
assert.equal(movedFill.weekday.filter(p=>p.id==="move").length,1);
// Removing or moving an anchor keeps surrounding spacing in its original lane.
const removedAnchor=reconcileDailySpacing(before,removeWeekday(before,"h1"),["h1"],options.duration);
assert.deepEqual(removedAnchor.dailySpacing,[gap("placed","ha",20)]);
assert.equal(h(run(removedAnchor.dailySpacing,removedAnchor.weekday)).unresolvedSpacing.length,0);
const movedAnchor=reconcileDailySpacing(before,dropWeekday(before,"h1","Tuesday","Morning","h"),["h1"],options.duration);
assert.deepEqual(movedAnchor.dailySpacing,[gap("placed","ha",20)]);
assert.deepEqual(before.dailySpacing,[gap("placed","h1",20)]);
const normal=reconcileDailySpacing(moving,dropWeekday(moving,"move","Monday","Morning","h"),["move"],options.duration);
assert.equal(normal.dailySpacing[0].minutes,20);
assert.equal(insertDailyOpening(base,[{id:"invalid",key:key("copy","h")}],{...options,beforeId:"h1"}).state,base);
console.log("Opening fill: automatic, intentional and mixed time, exact/partial/overflow, trailing, moved and removed anchors passed");

const sharedKeys=[key("song","t"),key("song","h")];for(const k of sharedKeys)durations.set(k,10);
const sharedGaps={...base,dailySpacing:[gap("h-front","h1",20),gap("t-front","t1",20,"t")]};
const combinedOptions={...options,beforeId:"h1",batches:[...options.batches,{keys:sharedKeys}]};
const pair=[{id:"song-t",key:sharedKeys[0]},{id:"song-h",key:sharedKeys[1]}];
const combinedFill=insertDailyOpening(sharedGaps,pair,combinedOptions);
assert.equal(combinedFill.reason,null);
assert.deepEqual(combinedFill.state.dailySpacing.map(g=>g.minutes),[10,10]);
const combinedProjection=resolveDailyAlignment({...combinedOptions,rows:combinedFill.state.weekday,spacing:combinedFill.state.dailySpacing});
assert.equal(combinedProjection.nodes.find(n=>n.placementIds.includes("song-h")).start,0);
assert.equal(combinedProjection.nodes.find(n=>n.placementIds.includes("song-h")).shared,true);
const elsewhere={...sharedGaps,weekday:[...rows,...pair.map(p=>({...p,day:"Tuesday",section:"Morning"}))]};
const combinedMove=moveDailyOccurrence(elsewhere,{...combinedOptions,ids:pair.map(p=>p.id),openingStudentId:"h"});
assert.equal(combinedMove.reason,null);
assert.deepEqual(combinedMove.state.dailySpacing.map(g=>g.minutes),[10,10]);
assert.equal(combinedMove.state.weekday.filter(p=>p.day==="Tuesday").length,0);
console.log("Combined opening fill and movement preserve both lanes and shared alignment");

// Inserting an earlier occurrence must not silently change existing partners.
const repeated={...sharedGaps,weekday:[...rows,...pair.map(p=>({...p,day:"Monday",section:"Morning"}))]};
const rejected=insertDailyOpening(repeated,[{id:"extra-song",key:sharedKeys[1]}],combinedOptions);
assert.equal(rejected.state,repeated);
assert.match(rejected.reason,/repeated/);

// Moving and splitting must remain within the stretch ending at the same
// combined occurrence, even when the student filter hides other participants.
const boundedRows=[
 p("t-before","math","t"),p("t-art1","art","t"),p("t-between","math","t"),p("t-art2","art","t"),p("t-after","math","t"),
 p("h-before","copy","h"),p("h-art1","art","h"),p("h-between","copy","h"),p("h-art2","art","h"),p("h-after","copy","h")
];
const boundedProject=spacing=>run(spacing,boundedRows);
const openingAt=(spacing,anchor)=>openSpaceBlock(h(boundedProject(spacing)),"Monday","Morning",anchor);
const top=openingAt([],"h-art1");
assert.equal(top.minutes,80);
assert.deepEqual(openingMoveTargets(boundedProject([]),top),["h-before"]);
assert.deepEqual(openingMoveTargets(boundedProject([]),openingAt([],"h-art2")),["h-between"]);
for(const target of ["h-between","h-art2","h-after","t-before",null]){
 const records=[];
 assert.equal(editBoundedOpenSpace(records,boundedRows,boundedProject(records),top,target,20,"invalid"),records);
}
const shifted=editBoundedOpenSpace([],boundedRows,boundedProject([]),top,"h-before",30,"bounded-split");
assert.equal(openingAt(shifted,"h-before").minutes,30);
assert.equal(openingAt(shifted,"h-art1").minutes,50);
assert.equal(shared(boundedProject(shifted)).start,90);
assert.deepEqual(openingMoveTargets(boundedProject(shifted),openingAt(shifted,"h-before")),["h-art1"]);
const joined=editBoundedOpenSpace(shifted,boundedRows,boundedProject(shifted),openingAt(shifted,"h-before"),"h-art1",30,"bounded-join");
assert.equal(openingAt(joined,"h-art1").minutes,80);
assert.equal(openingAt(joined,"h-before").minutes,0);
const legacyTail=[gap("old-tail",null,20)];
assert.deepEqual(openingMoveTargets(boundedProject(legacyTail),openingAt(legacyTail,null)),[]);
const afterLast=[gap("old-after","h-after",10)];
assert.deepEqual(openingMoveTargets(boundedProject(afterLast),openingAt(afterLast,"h-after")),[]);
const onlyShared=rows.filter(p=>p.id!=="h1");
const noAlternative=run([],onlyShared);
assert.deepEqual(openingMoveTargets(noAlternative,openSpaceBlock(h(noAlternative),"Monday","Morning","ha")),[]);
console.log("Bounded opening movement: first/second segments, split and rejoin, cross-boundary rejection, legacy trailing and no-alternative cases passed");

// Direction buttons select only the nearest insertion on either side and never
// cross the next/previous combined occurrence.
assert.deepEqual(openingSplitTargets(boundedProject([]),top),{up:"h-before",down:null});
assert.deepEqual(openingSplitTargets(boundedProject(shifted),openingAt(shifted,"h-before")),{up:null,down:"h-art1"});
assert.deepEqual(openingSplitTargets(boundedProject([]),{...top,minutes:1}),{up:null,down:null});
assert.deepEqual(openingSplitTargets(boundedProject(legacyTail),openingAt(legacyTail,null)),{up:null,down:null});
assert.deepEqual(openingSplitTargets(noAlternative,openSpaceBlock(h(noAlternative),"Monday","Morning","ha")),{up:null,down:null});
const middleRows=[p("t-m","math","t"),p("t-art","art","t"),p("h-one","copy","h"),p("h-two","copy","h"),p("h-three","copy","h"),p("h-four","copy","h"),p("h-art","art","h")];
const middleRecords=[gap("middle","h-two",20)];
const middleProject=run(middleRecords,middleRows);
const middle=openSpaceBlock(h(middleProject),"Monday","Morning","h-two");
const directions=openingSplitTargets(middleProject,middle);
assert.deepEqual(directions,{up:"h-one",down:"h-three"});
const downSplit=editBoundedOpenSpace(middleRecords,middleRows,middleProject,middle,directions.down,10,"down");
assert.equal(openSpaceBlock(h(run(downSplit,middleRows)),"Monday","Morning","h-two").minutes,10);
assert.equal(openSpaceBlock(h(run(downSplit,middleRows)),"Monday","Morning","h-three").minutes,10);
assert.equal(shared(run(downSplit,middleRows)).start,90);
console.log("Directional splits: nearest options above/below, boundary restrictions and retained alignment passed");

// The untimed student-week view projects the full-family opening at its actual
// anchor, and shares the same cross-day fill transaction as the Daily board.
const preview=(state,day="Monday",studentId="h")=>laneOpenings(resolveDailyAlignment({...options,rows:state.weekday,day,spacing:state.dailySpacing}),day,"Morning",studentId);
const weekly={...base,weekday:[...rows,{...p("tuesday-copy","copy","h"),day:"Tuesday"}]};
assert.deepEqual(preview(weekly).map(g=>[g.beforePlacementId,g.minutes]),[["ha",80]]);
assert.equal(preview(weekly,"Tuesday").length,0);
assert.equal(preview(weekly,"Monday","t").length,0);
const weekFill=moveDailyOccurrence(weekly,{...options,ids:["tuesday-copy"],openingStudentId:"h"});
assert.equal(weekFill.reason,null);
assert.deepEqual(preview(weekFill.state).map(g=>[g.beforePlacementId,g.minutes]),[["ha",70]]);
assert.equal(weekFill.state.weekday.find(p=>p.id==="tuesday-copy").day,"Monday");
assert.equal(weekFill.state.weekday.filter(p=>p.id==="tuesday-copy").length,1);
assert.equal(shared(run(weekFill.state.dailySpacing,weekFill.state.weekday)).start,90);
const exactKey=key("week-exact","h");durations.set(exactKey,80);
const weekExact={...base,weekday:[...rows,{id:"week-exact",key:exactKey,day:"Friday",section:"Morning"}]};
const weekExactFill=moveDailyOccurrence(weekExact,{...options,ids:["week-exact"],openingStudentId:"h"});
assert.equal(weekExactFill.reason,null);
assert.equal(preview(weekExactFill.state).length,0);
assert.deepEqual(preview({...base,dailySpacing:[gap("after",null,15)]}).map(g=>[g.beforePlacementId,g.minutes]),[["ha",80],[null,15]]);
assert.equal(laneOpenings({...run(),conflict:{nodeIds:[],placementIds:[],blockedNodeIds:[]}},"Monday","Morning","h").length,0);
assert.equal(laneOpenings({...run(),nodes:run().nodes.map(n=>({...n,unknown:true}))},"Monday","Morning","h").length,0);
console.log("Student-week openings: full-family projection, actual anchors, cross-day partial/exact fill, trailing and fallback passed");

// Quick Look openings are the same editable sources as Daily, not copies.
// Moving and splitting either projection preserves the family alignment.
const weekSource=preview(weekly)[0];
const weekProject=state=>resolveDailyAlignment({...options,rows:state.weekday,day:"Monday",spacing:state.dailySpacing});
assert.deepEqual(openingMoveTargets(weekProject(weekly),weekSource),["h1"]);
assert.deepEqual(openingSplitTargets(weekProject(weekly),weekSource),{up:"h1",down:null});
const weekSplit=editBoundedOpenSpace([],weekly.weekday,weekProject(weekly),weekSource,"h1",30,"preview-split");
const splitState={...weekly,dailySpacing:weekSplit};
assert.deepEqual(preview(splitState).map(g=>[g.beforePlacementId,g.minutes]),[["h1",30],["ha",50]]);
assert.equal(shared(weekProject(splitState)).start,90);
const weekJoin=editBoundedOpenSpace(weekSplit,weekly.weekday,weekProject(splitState),preview(splitState)[0],"ha",30,"preview-join");
assert.deepEqual(preview({...weekly,dailySpacing:weekJoin}).map(g=>[g.beforePlacementId,g.minutes]),[["ha",80]]);
const noWeekSpacing=[];
assert.equal(editBoundedOpenSpace(noWeekSpacing,weekly.weekday,weekProject(weekly),weekSource,"tuesday-copy",80,"invalid"),noWeekSpacing);
console.log("Quick Look opening movement: bounded split, rejoin, shared alignment and cross-day rejection passed");

// Removing or relocating the final lesson must not turn its preceding clock
// opening into an end-of-period reservation. Explicit trailing time survives.
{
 const original={...emptySchedule(),weekday:rows,dailySpacing:[gap("clock","ha",15),gap("explicit-end",null,5)]};
 const duration=k=>durations.get(k);
 const removed=reconcileDailySpacing(original,removeWeekday(original,"ha"),["ha"],duration);
 assert.deepEqual(removed.dailySpacing,[gap("explicit-end",null,5)]);
 const relocated=reconcileDailySpacing(original,dropWeekday(original,"ha","Tuesday","Morning","h"),["ha"],duration);
 assert.deepEqual(relocated.dailySpacing,[gap("explicit-end",null,5)]);
}
