import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {dailyPrintProjection} from "../app/scheduling/daily-print.mjs";
import {dailyLayout,contiguousRuns} from "../app/scheduling/daily-layout.mjs";
import {resolveDailyAlignment} from "../app/scheduling/daily-alignment.mjs";
import {fitLoopEditor,intentKey,packSectionRows,moveSectionToRow,reconcileColumnLayout,initialActivityLayout,reconcileActivityLayout,projectColumnLayout,moveColumnLayoutItem,resizeLayoutColumn} from "../app/scheduling/organization.mjs";
const key=(name,s)=>intentKey(JSON.stringify([name,s]),"row");
const p=(id,name,s)=>({id,key:key(name,s),day:"Monday",section:"Morning"});
const rows=[p("t1","math","t"),p("ta","art","t"),p("h1","copy","h"),p("ha","art","h"),p("a1","math","a")];
const minutes=new Map([[key("math","t"),90],[key("copy","h"),10],[key("art","t"),45],[key("art","h"),45],[key("math","a"),80]]);
const r=resolveDailyAlignment({rows,studentIds:["t","a","h"],batches:[{keys:[key("art","t"),key("art","h")]}],day:"Monday",section:"Morning",duration:k=>minutes.get(k)});
const layout=dailyLayout(r);
assert.deepEqual(layout.boundaries,[0,10,80,90,135]);
assert.ok(layout.tracks[0]>=48);
const expanded=dailyLayout(r,"expanded");
assert.deepEqual(expanded.boundaries,layout.boundaries);
assert.ok(expanded.tracks[1]>expanded.tracks[2]);
assert.ok(expanded.tracks.reduce((a,b)=>a+b,0)>layout.tracks.reduce((a,b)=>a+b,0));
assert.ok(layout.tracks[3]>=48);
assert.deepEqual(contiguousRuns(["t","a","h"],["t","h"]),[{start:0,end:1},{start:2,end:3}]);
assert.deepEqual(contiguousRuns(["t","h","a"],["t","h"]),[{start:0,end:2}]);
assert.equal(dailyLayout({...r,conflict:{nodeIds:[],placementIds:[],blockedNodeIds:[]}}),null);
assert.equal(dailyLayout({...r,nodes:[{...r.nodes[0],unknown:true}]}),null);
assert.deepEqual(dailyLayout({nodes:[],lanes:[],conflict:null}),{boundaries:[0],tracks:[]});
console.log("Daily layout: shared tracks, relative sizing, minimum card heights and nonadjacent groups passed");

const isolated=(minutes,shared)=>({conflict:null,lanes:[],nodes:[{start:0,end:minutes,minutes,shared,unknown:false}]});
for(const shared of [false,true]){
 assert.equal(dailyLayout(isolated(20,shared),"compact").tracks[0],dailyLayout(isolated(60,shared),"compact").tracks[0]);
 assert.ok(dailyLayout(isolated(60,shared),"expanded").tracks[0]>dailyLayout(isolated(20,shared),"expanded").tracks[0]);
}


// A modest stretch from a 10-minute lesson plus 20 minutes of open time
// can influence a later 30-minute shared card, but only within the cap.
const node=(start,end,shared=false)=>({start,end,minutes:end-start,shared,unknown:false});
const example={conflict:null,nodes:[node(0,30),node(0,10),node(30,60,true)],lanes:[
 {elapsedMinutes:60,activities:[{placementId:"short",start:0,end:10},{placementId:"shared",start:30,end:60}],intentionalGaps:[]}
]};
const e=dailyLayout(example,"expanded");
assert.deepEqual(e.boundaries,[0,10,30,60]);
assert.ok(e.tracks[2]>68);
assert.ok(e.tracks[2]<=Math.ceil(67.5*1.15));
assert.ok(Math.abs(e.tracks[0]+e.tracks[1]-e.tracks[2])<=4);
assert.deepEqual(dailyLayout(example,"compact").tracks,[48,18,48]);
// Three short lessons cause a large local exception. Do not propagate it.
const extreme={conflict:null,nodes:[node(0,30),node(0,10),node(10,20),node(20,30),node(30,60,true)],lanes:[]};
const x=dailyLayout(extreme,"expanded");
assert.ok(x.tracks.slice(0,3).reduce((a,b)=>a+b,0)>150);
assert.equal(x.tracks[3],68);
// Compact is not harmonized; shared and individual minimum heights remain unchanged.
assert.deepEqual(dailyLayout(extreme,"compact").tracks,[48,48,48,48]);
console.log("Expanded bounded equal-duration harmonization passed");

// Keep reciprocal Quick Look wired to the actual Daily and Weekly projections,
// with distinct menu/drop scopes when the main board is still mounted.
const builderSource=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
const presentationSource=readFileSync(new URL("../app/scheduling/SchedulePresentation.tsx",import.meta.url),"utf8");
const pageSource=builderSource+"\n"+presentationSource;
assert.equal((pageSource.match(/<DailyBoard\b/g)??[]).length,2);
assert.match(pageSource,/familyDailyBoard\(d,orderedStudents,"quick-day"\)/);
assert.match(pageSource,/familyDailyBoard\(d,shownStudents,"daily"\)/);
assert.match(pageSource,/daySection\(c.day,"Morning",c.studentId,"quick"\)/);
assert.match(pageSource,/daySection\(c.day,"Afternoon",c.studentId,"quick"\)/);
assert.match(pageSource,/gapControl=\{g=>gapControl\(g,scope\)\}/);
assert.match(pageSource,/gapDrop=\{\(section,sid,beforeId\)=>dailySlot\(d,section,sid,beforeId,true,scope\)\}/);
assert.match(pageSource,/splitId="gap-split:"\+scope\+":"\+gapKey\(g\)/);
assert.match(pageSource,/\{!week&&dailyDensityControls\(\)\}/);
console.log("Quick Look uses the shared family-day board, individual week and scoped opening controls");

assert.match(pageSource,/scope==="quick"\?laneOpenings\(gapProjection\(\{day:d,section\}\),d,section,studentId\):\[\]/);
assert.match(pageSource,/byAnchor\.has\(p.id\)&&quickWeekOpening\(byAnchor\.get\(p.id\)!\)/);
assert.match(pageSource,/dailySlot\(g.day,g.section,g.studentId,g.beforePlacementId\?\?undefined,true,"quick"\)/);
assert.match(pageSource,/gapControl\(g,"quick"\)/);
assert.match(pageSource,/scope==="quick"\?dailySlot\(d,section,studentId,beforeId,false,scope\):slot/);
assert.match(pageSource,/source.day===day&&source.section===section&&source.studentId===sid&&!!beforeId&&gapTargets\(source\).includes\(beforeId\)/);
assert.match(pageSource,/return slot\(target,canDay\(sid\),e=>dropDay\(e,day,section,sid,beforeId,gap\)\)/);
console.log("Weekly openings are scoped to the student Quick Look only");

const boardSource=readFileSync(new URL("../app/scheduling/DailyBoard.tsx",import.meta.url),"utf8");
assert.match(boardSource,/\(aligned.conflict\|\|hiddenConflict\)&&props.reviewOrder\(section\)/);
assert.match(pageSource,/reviewOrder=\{section=>orderReviewButton\(d,section\)\}/);
assert.match(pageSource,/laneConflict=\(scope==="quick"\|\|scope==="main"\)&&hasLaneOrderConflict\(d,section,studentId\)/);
assert.match(pageSource,/setState\(s=>applyDailyOrderReview\(s,alignmentInput\(source,s\),optionId\)\)/);
assert.match(pageSource,/if\(orderReview\)closeOrderReview\(\);else if\(gapEditor\)/);
console.log("Contextual order review is shared by Daily and Quick Look, revalidates choices and dismisses before underlying editors");

assert.match(pageSource,/<DailyBoard previewSection=\{section\} mode=\{dailyDensity\} day=\{day\} students=\{students\} rows=\{preview.rows\}/);
assert.match(pageSource,/dailyOrderPreview\(input,review,orderReviewChoice\)/);
assert.match(pageSource,/onClick=\{\(\)=>applyOrderReview\(suggestion.id\)\}>Apply resolution/);
assert.match(boardSource,/props.previewSection\?period\(props.previewSection\):/);
assert.match(boardSource,/const isPreview=!!props.previewSection&&!props.groupMode/);
assert.match(boardSource,/!isPreview&&aligned.lanes.flatMap/);
console.log("Review preview reuses the Daily board and applies only on confirmation");

assert.match(pageSource,/<button type="button" className="sc-order-review-trigger" aria-label=/);
assert.match(pageSource,/sc-order-review-message/);
assert.match(pageSource,/sc-order-review-action/);
assert.match(pageSource,/orderReviewButton\(d,section,true\)/);
assert.match(boardSource,/hiddenConflict&&props.reviewOrder\(section\)/);
assert.doesNotMatch(boardSource,/sc-daily-layout-note[^\n]*props.reviewOrder/);
const cssSource=readFileSync(new URL("../app/scheduling/scheduling.css",import.meta.url),"utf8");
assert.match(cssSource,/button.sc-order-review-trigger \{grid-column:1\/-1;display:flex;[^}]*width:100%/);
console.log("The whole conflict notice is a native full-width button; unknown-time notes remain separate");

assert.match(pageSource,/const orderReviewResolved=!!orderReview&&!gapProjection\(orderReview\).conflict/);
assert.match(pageSource,/useEffect\(\(\)=>\{if\(orderReviewResolved\)closeOrderReview\(\);\}/);
assert.match(pageSource,/const \{aligned,options\}=review;\s*if\(!aligned.conflict\)return null/);
assert.doesNotMatch(pageSource,/Combined lesson order is resolved\./);
console.log("Order review closes after committed resolution; unresolved reviews stay open");

assert.match(pageSource,/teacherGuidedOverlaps\(alignment,pid=>/);
assert.match(pageSource,/effectiveGuidance\(state.intentions\[p.key\],lookup.get\(p.key\)\?\.r.teacher\)/);
assert.match(pageSource,/scope==="quick"&&teacherOverlapNotice\(d,section,\[studentId\],true\)/);
assert.match(pageSource,/teacherReview=\{section=>teacherOverlapNotice\(d,section,students.map\(s=>s.id\)\)\}/);
assert.match(boardSource,/!isPreview&&props.teacherReview\?\.\(section\)/);
assert.match(pageSource,/if\(!conflictsVisible\)return null/);
console.log("Teacher review uses full-family timing and optional conflict visibility");

assert.match(pageSource,/useState\(initialPreferences.cardDetails\)/);
assert.match(pageSource,/conflictsVisible&&\["daily","quick-day","quick","timetable","quick-timetable"\]\.includes\(scope\)&&teacherOverlapsFor\(p.day,p.section\)/);
assert.match(pageSource,/o.first.placementIds.includes\(p.id\)\|\|o.second.placementIds.includes\(p.id\)/);
assert.match(pageSource,/teacherOverlapsFor\(day,section\).filter/);
assert.match(cssSource,/\.sc-teacher-overlap\[open\]\+\.sc-daily-period \.sc-tile.is-teacher-overlap/);
assert.match(cssSource,/\.sc-day-zone:has\(>\.sc-teacher-overlap\[open\]\)/);
console.log("Default guidance/arrangement and disclosure-scoped live card outlines verified");

assert.match(pageSource,/overlaps=overlaps.filter\(o=>!dismissedTeacherOverlaps.has\(teacherOverlapKey\(day,section,o\)\)\)/);
assert.match(pageSource,/teacherOverlapMinutes\(relevant\)/);
assert.match(pageSource,/dismissTeacherOverlaps\(relevant.map\(o=>teacherOverlapKey\(day,section,o\)\)\)/);
assert.match(pageSource,/rememberDismissedTeacherOverlaps\(overlapPreferenceStorage\(\),preferenceKey,dismissedTeacherOverlaps,keys\)/);
assert.match(pageSource,/useState<Set<string>>\(\(\)=>readDismissedTeacherOverlaps\(overlapPreferenceStorage\(\),preferenceKey\)\)/);
assert.match(pageSource,/className="sc-teacher-dismiss"/);
assert.doesNotMatch(pageSource,/className="sc-teacher-overlap-pair"/);
console.log("Teacher review shows a concise duration and dismisses only the relevant overlap pairs");

assert.match(pageSource,/querySelectorAll<HTMLDetailsElement>\("\.sc-page details\[open\]:not\(\.sc-teacher-overlap\)"\)/);
assert.doesNotMatch(pageSource,/querySelectorAll<HTMLDetailsElement>\("\.sc-page details\[open\]"\)/);
console.log("Opening card menus preserves active teacher overlap review disclosures");

// Conflict visibility is one setting shared by supported timed weekday views.
assert.match(pageSource,/const \[showConflicts,setShowConflicts\]=useState\(initialPreferences.showConflicts\)/);
assert.match(pageSource,/supportsConflicts=view==="Weekly"\|\|view==="Daily"\|\|view==="Term Agenda"/);
assert.match(pageSource,/conflictsVisible=supportsConflicts&&showConflicts/);
assert.match(pageSource,/className="sc-desk-toggles"[^\n]*Show completed[^\n]*supportsConflicts&&[^\n]*checked=\{showConflicts\}[^\n]*Show conflicts/);
assert.match(pageSource,/function orderReviewButton\([^\n]+\)\{\s*if\(!conflictsVisible\)return null/);
assert.match(pageSource,/scope==="main"&&teacherOverlapNotice\(d,section,\[studentId\],true,"main"\)/);
assert.match(pageSource,/agenda&&teacherOverlapNotice\(d,section,\[sid\],true,"agenda"\)/);
assert.match(pageSource,/agenda&&hasLaneOrderConflict\(d,section,sid\)/);
assert.match(pageSource,/weekdayCard\(p,sid,"agenda"\)/);
assert.match(pageSource,/crossLaneOverlap=conflictsVisible&&crossLaneReview\?\.scope===scope&&crossLaneReview.day===p.day&&crossLaneReview.section===p.section/);
assert.match(pageSource,/crossLaneReview.studentId\)\&\&\(o.first.placementIds.includes\(p.id\)\|\|o.second.placementIds.includes\(p.id\)\)/);
assert.match(pageSource,/if\(crossLaneReview&&!crossLaneReviewValid\)setCrossLaneReview\(null\)/);
assert.match(cssSource,/\.sc-tile.is-cross-lane-overlap \{outline:3px solid/);
console.log("Weekly and Agenda show the same optional conflict reviews, cross-lane outlines and no Checklist or Loop conflicts");

// Dedicated print projection uses the same family timing and keeps the table
// column spans valid even when several nonadjacent students share a lesson.
{
 const input={rows,studentIds:["t","a","h"],batches:[{keys:[key("art","t"),key("art","h")]}],day:"Monday",section:"Morning",duration:k=>minutes.get(k)};
 const printed=dailyPrintProjection(input);
 assert.deepEqual(printed.totals,[135,80,55]);
 assert.equal(printed.note,null);
 const cells=printed.rows.flatMap(r=>r.cells);
 assert.equal(cells.filter(c=>c.kind==="activity"&&c.shared).length,2);
 assert.ok(cells.filter(c=>c.kind==="activity"&&c.shared).every(c=>c.colSpan===1&&c.studentIds.length===2));
 assert.equal(cells.find(c=>c.kind==="gap").minutes,80);
 assert.ok(cells.some(c=>c.rowSpan>1));
 const adjacent=dailyPrintProjection({...input,studentIds:["t","h","a"]});
 assert.equal(adjacent.rows.flatMap(r=>r.cells).find(c=>c.kind==="activity"&&c.shared).colSpan,2);
 const empty=dailyPrintProjection({...input,section:"Afternoon"});
 assert.deepEqual(empty.totals,[0,0,0]);
 assert.equal(empty.rows[0].cells.length,3);
 const unknown=dailyPrintProjection({...input,duration:()=>0});
 assert.match(unknown.note,/unknown/);
 assert.ok(unknown.rows.flatMap(r=>r.cells).every(c=>c.colSpan===1&&c.rowSpan===1));
 const spaced=dailyPrintProjection({...input,spacing:[{id:"trail",studentId:"a",day:"Monday",section:"Morning",beforePlacementId:null,minutes:15}]});
 assert.ok(spaced.rows.flatMap(r=>r.cells).some(c=>c.kind==="gap"&&c.minutes===15));
 assert.equal(spaced.totals[1],80);
 const conflictingRows=[p("ta","art","t"),p("tb","bible","t"),p("hb","bible","h"),p("ha","art","h")];
 const conflict=dailyPrintProjection({...input,rows:conflictingRows,batches:[...input.batches,{keys:[key("bible","t"),key("bible","h")]}],duration:()=>20});
 assert.match(conflict.note,/unresolved/);
 assert.equal(conflict.rows.flatMap(r=>r.cells).filter(c=>c.kind==="activity").length,4);
 // Validate every table row occupies exactly the expected number of columns.
 for(const model of [printed,adjacent,empty,unknown,spaced,conflict]){
  const occupied=Array.from({length:model.rows.length},()=>Array(3).fill(false));
  for(let r=0;r<model.rows.length;r++){
   let col=0;
   for(const cell of model.rows[r].cells){
    while(occupied[r][col])col++;
    assert.ok(col+cell.colSpan<=3);
    for(let rr=r;rr<r+cell.rowSpan;rr++)for(let c=col;c<col+cell.colSpan;c++){assert.ok(!occupied[rr][c]);occupied[rr][c]=true;}
    col+=cell.colSpan;
   }
   assert.ok(occupied[r].every(Boolean));
  }
 }
}
assert.match(pageSource,/\(view==="Daily"\|\|view==="Term Agenda"\|\|view==="Weekly"\|\|view==="Weekly Planner"\)&&<button ref=\{printTrigger\}/);
assert.match(pageSource,/<DailyPrintPreview days=\{weekdays\} students=\{shownStudents\} rows=\{state.weekday\}/);
const printSource=readFileSync(new URL("../app/scheduling/DailyPrintPreview.tsx",import.meta.url),"utf8");
assert.match(printSource,/window.print\(\)/);
assert.match(printSource,/dailyPrintProjection\(\{rows,studentIds,batches,spacing,day:d,section,duration\}\)/);
assert.doesNotMatch(printSource,/draggable|setState|onDrop/);
assert.match(cssSource,/@page sc-daily-paper \{size:letter landscape/);
console.log("Daily print: aligned shared and gap cells, valid table spans, unresolved fallback and read-only print controls passed");

// Desk creation adds only a reusable definition, expands its section, and
// leaves the existing destination-specific board creation path intact.
assert.match(pageSource,/className="sc-custom-trigger sc-desk-custom-trigger"[^\n]*onClick=\{openDeskCustomActivity\}/);
assert.match(pageSource,/\[\.\.\.deskSubjects\]\.sort\(\(\[a\],\[b\]\)=>compareSubjects\(a,b\)\)/);
assert.match(pageSource,/const compareSubjects=useMemo\(\(\)=>schedulingSubjectComparator\(catalog.courses\)/);
assert.match(pageSource,/compareSubjects\(left\[0\]\.a\.subject,right\[0\]\.a\.subject\)/);
const deskCreate=pageSource.slice(pageSource.indexOf("function saveDeskCustomActivity()"),pageSource.indexOf("function deskCustomPanel()"));
assert.match(deskCreate,/setState\(s=>registerCustomActivity\(s,definition,weekly\)\)/);
assert.match(pageSource,/const remaining=\(a:Activity\)=>showCompleted\|\|/);
assert.doesNotMatch(pageSource,/a\.scheduleOnly\|\|showCompleted/);
assert.equal((pageSource.match(/<label>Times per week<input/g)??[]).length,2);
assert.match(pageSource,/registerCustomActivity\(next,definition,definitionWeekly\)/);
assert.doesNotMatch(deskCreate,/addWeekday|allocateLoopInstances|addPickerActivity/);
assert.match(deskCreate,/setDeskClosed\(v=>v.filter\(subject=>subject!=="Custom activities"\)\)/);
assert.match(pageSource,/addPickerActivity\(activity,activity.recommendations\[0\],definition,weekly\)/);
console.log("Desk custom creation is unplaced, visible first, and separate from direct board addition");

// Shared loops render one linked session in both orientations; individual
// loop allocation stays separate and common availability governs all adds.
assert.match(pageSource,/groupId==="shared:"\+loopId\)return loopGroup\(loopId,sharedLoopLabel/);
assert.match(pageSource,/shared\?combinedLoopSessions\(practice,groupId\):\[\]/);
assert.match(pageSource,/if\(loopId&&combinedLoopMembers\(state,loopId\).length\)return !!sharedMatch\(loopId,key\)/);
assert.match(pageSource,/checked=\{!!loopChecks\[session.id\]\}/);
assert.match(pageSource,/if\(picker.loopId&&combinedLoopMembers\(state,picker.loopId\).length\)\{if\(addSharedActivity/);
assert.match(pageSource,/combined\?addCombinedLoop\(s,loopId,name,members,color\):addScopedLoop/);
console.log("Combined loop projection, shared checks, creation and picker wiring verified");

// Keep the section header quiet while preserving keyboard reordering on the grip.
assert.doesNotMatch(pageSource,/className="sc-section-move"/);
assert.match(pageSource,/sharedLoopLabel\(combinedLoopMembers\(state,loopId\)\)/);
assert.match(pageSource,/everyone\?"Everyone":members\.map/);
assert.match(pageSource,/orderedStudents\.every\(s=>members\.includes\(s\.id\)\)/);
assert.match(pageSource,/join\(" · "\)/);
assert.match(pageSource,/Reorder with up or down arrow keys/);

// Standalone planning content is not a lesson placement or time allocation.
assert.match(pageSource,/const \[planningSections,setPlanningSections\]=useState<PlanningSection\[\]>\(draft.planningSections\)/);
assert.match(pageSource,/layoutBoard\("board:"\+loopOrientation/);
assert.match(pageSource,/layoutBoard\("panel:"\+sid/);
assert.match(pageSource,/resizeLayoutColumn\(full,id,w.value\)/);
assert.match(pageSource,/attachedPlanning\("Student",sid\)/);
assert.match(pageSource,/attachedPlanning\("Loop",loopId\)/);
assert.match(pageSource,/planningTargets\(draft.view,section\?\.id\)/);
assert.match(pageSource,/value="">Own section<\/option>/);
assert.match(pageSource,/planningRoot\(x\)/);
assert.match(pageSource,/sc-panel-drop-row sc-layout-new-row/);
assert.match(pageSource,/panelTarget===key\?" sc-panel-drop-active"/);
assert.doesNotMatch(pageSource,/sc-section-drop-left/);
assert.match(cssSource,/grid-column:auto \/ span var\(--sc-layout-span,6\)/);
assert.match(cssSource,/@container sc-layout \(max-width:550px\)/);
const planningCode=pageSource.slice(pageSource.indexOf(" function updatePlanning("),pageSource.indexOf(" function loopSections("));
assert.doesNotMatch(planningCode,/setState\(|allocateLoopInstances|addWeekday|addLoopEntry/);

// Every loop, including Daily Work, starts without a time target.
assert.match(pageSource,/const timing=loopTiming\[target\]\?\?\{mode:"none" as const,minutes:30\}/);
assert.match(pageSource,/\{daily&&<option value="average">Average per school day<\/option>\}/);

// Outer section placement is independent of the student/loop data model.
const outerWidths={troy:4,notes:2,aj:3,hannah:3};
const outerIds=["troy","notes","aj","hannah"];
const packed=packSectionRows(outerIds,outerWidths,[]);
assert.deepEqual(packed,[["troy","notes"],["aj","hannah"]]);
assert.deepEqual(packSectionRows(outerIds,outerWidths,["notes"]),[["troy"],["notes","aj"],["hannah"]]);
assert.deepEqual(packSectionRows(outerIds,outerWidths,[],true),outerIds.map(id=>[id]));
assert.deepEqual(moveSectionToRow(packed,outerWidths,"notes",0,0),[["notes","troy"],["aj","hannah"]]);
assert.equal(moveSectionToRow(packed,outerWidths,"notes",1,1),packed);
assert.deepEqual(moveSectionToRow(packed,outerWidths,"notes",2,0,true),[["troy"],["aj","hannah"],["notes"]]);
assert.deepEqual(moveSectionToRow([["troy"],["notes"],["aj","hannah"]],outerWidths,"notes",0,1),packed);
assert.deepEqual(moveSectionToRow(packed,outerWidths,"aj",0,0,true),[["aj"],["troy","notes"],["hannah"]]);
console.log("Shared outer section rows, widths, compact layout and insertion behavior verified");

const base=reconcileColumnLayout(undefined,["troy","aj","hannah","notes"],1);
assert.deepEqual(base.map(r=>r.map(c=>c.ids)),[[["troy"]],[["aj"]],[["hannah"]],[["notes"]]]);
const split=moveColumnLayoutItem(resizeLayoutColumn(base,"troy",4),"notes",{kind:"column",anchor:"troy",after:true});
assert.deepEqual(split[0],[{width:4,ids:["troy"]},{width:2,ids:["notes"]}]);
const stack=moveColumnLayoutItem(moveColumnLayoutItem(split,"aj",{kind:"stack",anchor:"troy",after:true}),"hannah",{kind:"stack",anchor:"aj",after:true});
assert.deepEqual(stack,[[{width:4,ids:["troy","aj","hannah"]},{width:2,ids:["notes"]}]]);
const full=resizeLayoutColumn(stack,"aj",6);
assert.deepEqual(full,[[{width:6,ids:["troy","aj","hannah"]}],[{width:6,ids:["notes"]}]]);
const inner=reconcileColumnLayout(undefined,["daily","history","art","notes"],3);
assert.deepEqual(inner[0].map(c=>c.width),[2,2,2]);
const third=moveColumnLayoutItem(split,"aj",{kind:"column",anchor:"notes",after:true});
assert.deepEqual(third[0].map(c=>c.width),[2,2,2]);
assert.equal(moveColumnLayoutItem(third,"hannah",{kind:"column",anchor:"notes",after:true}),third);
const hidden=projectColumnLayout(stack,["troy","notes"]);
assert.deepEqual(hidden[0].map(c=>c.ids),[["troy"],["notes"]]);
assert.deepEqual(stack[0][0].ids,["troy","aj","hannah"]);
const newRow=moveColumnLayoutItem(stack,"aj",{kind:"row",anchor:"notes",after:true});
assert.deepEqual(newRow[1],[{width:6,ids:["aj"]}]);
assert.deepEqual(reconcileColumnLayout(stack,["troy","hannah","notes","chores"],1).flatMap(r=>r.flatMap(c=>c.ids)),["troy","hannah","notes","chores"]);
console.log("Independent column stacks, mixed row widths, hidden contents and drag destinations verified");

const movedFirst=moveColumnLayoutItem(stack,"troy",{kind:"row",anchor:"notes",after:true});
assert.deepEqual(movedFirst[1],[{width:6,ids:["troy"]}]);
assert.deepEqual(moveColumnLayoutItem(stack,"hannah",{kind:"stack",anchor:"troy",after:false})[0][0].ids,["hannah","troy","aj"]);
assert.deepEqual(moveColumnLayoutItem(stack,"notes",{kind:"stack",anchor:"aj",after:true}),[[{width:6,ids:["troy","aj","notes","hannah"]}]]);

// Exhaustively sample valid and invalid destinations across mixed stacks.
let sample=stack;
const sampleIds=["troy","aj","hannah","notes"];
for(let i=0;i<180;i++){
 const from=sampleIds[i%4],anchor=sampleIds[Math.floor(i/4)%4];
 const kind=["stack","column","row"][Math.floor(i/16)%3];
 sample=moveColumnLayoutItem(sample,from,{kind,anchor,after:i%2===0});
 if(i%7===0)sample=resizeLayoutColumn(sample,anchor,[2,3,4,6][Math.floor(i/7)%4]);
 assert.deepEqual(sample.flatMap(r=>r.flatMap(c=>c.ids)).sort(),[...sampleIds].sort());
 assert(sample.every(r=>r.length>0&&r.length<=3&&r.reduce((n,c)=>n+c.width,0)<=6&&r.every(c=>c.ids.length>0&&[2,3,4,6].includes(c.width))));
}

assert.doesNotMatch(pageSource,/\b(?:panelRows|movePanel|sectionWidthControl)\(/);

const initialActivities=initialActivityLayout(["a","b","c","d","e"],2);
assert.deepEqual(initialActivities,[[{width:3,ids:["a","b","c"]},{width:3,ids:["d","e"]}]]);
assert.deepEqual(initialActivityLayout(["a","b"],1),[[{width:6,ids:["a","b"]}]]);
const customActivities=moveColumnLayoutItem(initialActivities,"b",{kind:"stack",anchor:"d",after:true});
assert.deepEqual(customActivities,[[{width:3,ids:["a","c"]},{width:3,ids:["d","b","e"]}]]);
assert.deepEqual(reconcileActivityLayout(customActivities,["a","c","d","new","b","e"],[]),[[{width:3,ids:["a","c"]},{width:3,ids:["d","new","b","e"]}]]);
assert.deepEqual(reconcileActivityLayout(customActivities,["a","c","d","e"],[]),[[{width:3,ids:["a","c"]},{width:3,ids:["d","e"]}]]);
assert.match(pageSource,/layoutBoard\(activityScope,activityIds,activityIds/);
assert.doesNotMatch(pageSource,/sc-loop-checks-below/);
assert.doesNotMatch(cssSource,/sc-loop-checks-below/);
assert.match(pageSource,/new ResizeObserver\(measure\)/);

assert.deepEqual(fitLoopEditor({top:100,bottom:125,right:600},1000,800,400),{width:250,left:350,top:129});
assert.deepEqual(fitLoopEditor({top:690,bottom:715,right:980},1000,800,400),{width:250,left:730,top:286});
assert.deepEqual(fitLoopEditor({top:210,bottom:230,right:180},200,300,600),{width:184,left:8,top:8});
assert.match(pageSource,/editing===editId&&menu\(<div className="sc-loop-timing-options sc-loop-edit-fields"/);
assert.match(pageSource,/fitLoopEditor\(rect,window.innerWidth,window.innerHeight,popup.scrollHeight\+2\)/);
assert.match(builderSource,/className="sc-schedule-style-controls">\s*<ScheduleFormatSelector/);
assert.match(presentationSource,/className="sc-format-select"/);
assert.match(pageSource,/styleViews\[scheduleStyle\]\.map\(option=>/);
assert.match(pageSource,/aria-label="Loop organization"[^\n]*setLoopOrientation\(v\);\}\}>\{v\}<\/button>/);
assert.match(pageSource,/Grid:\[\{value:"Weekly",label:"Weekly"[^\n]*value:"Daily",label:"Daily"/);
assert.match(pageSource,/Checklist:\[\{value:"Weekly Planner",label:"Weekly"[^\n]*value:"Term Agenda",label:"Term"/);
assert.match(pageSource,/chooseScheduleView\(next==="Grid"\?lastGridView:next==="Checklist"\?lastChecklistView:next==="Time"\?\(lastTimeView==="Blocks"&&!blocksAvailable\?"Timetable":lastTimeView\):"Loop"\)/);
assert.match(pageSource,/value==="Checklist"\?<path d="m5 12 4 4 10-10"/);
assert.match(pageSource,/<\/div>\s*<div className="sc-view-switch"><button type="button" className="sc-desk-toggle"/);
assert.ok(pageSource.indexOf('className="sc-desk-toggle"')<pageSource.indexOf('className="sc-more sc-settings-trigger"'));
assert.match(pageSource,/className="sc-desk-toggle" aria-expanded=\{desk\}/);
assert.doesNotMatch(pageSource,/\{!desk&&<button type="button" className="sc-desk-toggle"/);
assert.match(pageSource,/sc-loop-time-value.*sc-loop-heading-controls/);
assert.match(cssSource,/sc-page \.sc-planning-item-text,[\s\S]{0,300}font-size:var\(--sc-loop-body-size\)/);

const checklistInitial=initialActivityLayout(["one","two","three"],1);
assert.deepEqual(checklistInitial,[[{width:6,ids:["one","two","three"]}]]);
const checklistColumns=moveColumnLayoutItem(checklistInitial,"two",{kind:"column",anchor:"one",after:true});
assert.deepEqual(checklistColumns,[[{width:3,ids:["one","three"]},{width:3,ids:["two"]}]]);
const checklistWithNew=reconcileActivityLayout(checklistColumns,["one","three","two","four"],[]);
assert.deepEqual(checklistWithNew,[[{width:3,ids:["one","three"]},{width:3,ids:["two","four"]}]]);
assert.match(pageSource,/layoutBoard\(checklistScope,checklistIds,checklistIds/);
assert.match(pageSource,/initial:initialActivityLayout\(checklistIds,1\)/);
assert.match(pageSource,/addChecklistItem\(true\);const input=e.currentTarget.querySelector\("input"\)/);
assert.match(pageSource,/setPlanningContentDraft\(keepAdding\?\{sectionId:section.id,text:""\}:null\)/);
assert.match(pageSource,/onClick=\{\(\)=>addChecklistItem\(false\)\}>Done/);

assert.match(cssSource,/sc-planning-create-trigger:hover:not\(:disabled\),\s*\.sc-page \.sc-toolbar \.sc-toolbar-right > button:hover:not\(:disabled\)\s*\{/);

assert.doesNotMatch(pageSource,/"Stack here"/);
assert.match(pageSource,/\{target.kind==="row"\?"New row":null\}/);
assert.match(cssSource,/\.sc-layout-stack-drop \{min-height:14px;padding:0;background:#e5e8e5\}/);

assert.match(pageSource,/type PlanningKind="notes"\|"checklist"\|"bullets"/);
assert.match(pageSource,/seededChecklistStudents.current.add\(s.id\)/);
assert.match(pageSource,/title:"Goals",kind:"checklist".*title:"Priorities",kind:"checklist".*title:"Notes",kind:"notes"/);
assert.match(pageSource,/attachedPlanning\("Checklist",s.id\)/);
assert.match(pageSource,/view==="Loop"\|\|view==="Weekly Planner"\|\|view==="Term Agenda"\)\&\&createPlanningSection\(\)/);
assert.match(pageSource,/section.kind==="bullets"\?<span className="sc-planning-bullet"/);
assert.doesNotMatch(pageSource,/Term ____ · Week ____/);
assert.doesNotMatch(pageSource,/sc-weekly-column-labels/);
assert.match(cssSource,/@container checklist-sheet \(min-width:1100px\)/);
assert.match(cssSource,/@container checklist-days \(max-width:540px\)/);

assert.match(pageSource,/section.kind!=="bullets"&&grip/);
assert.match(pageSource,/section.kind==="bullets"\?dragProps:\{\}/);
assert.match(cssSource,/sc-planning-bullets \.sc-planning-item \{border-bottom:0;padding:2px 0/);
assert.match(pageSource,/layoutBoard\(scope,panelIds,panelIds,3,\(id,grip\)=>planningPanel/);
assert.match(pageSource,/section.view!=="Checklist"&&section.view!=="Agenda"&&instructionAction\(scope\)/);
assert.match(pageSource,/draft.view==="Checklist"&&draft.instructions!==undefined/);
assert.match(pageSource,/agenda\?<header className="sc-agenda-day-heading">.*:checklistDayHeading\(d,s.id\)/);
assert.match(pageSource,/setChecklistDayColors\(old=>\(\{\.\.\.old,\[day\]:next\}\)\)/);
assert.match(cssSource,/writing-mode:vertical-rl;transform:rotate\(180deg\)/);

assert.match(pageSource,/defaultChecklistLayout:ChecklistLayout=\{position:"auto"\}/);
assert.match(pageSource,/checklistLayoutControl\(s.id,s.displayName\)/);
assert.match(pageSource,/setChecklistLayouts\(old=>\(\{\.\.\.old,\[sid\]/);
assert.match(pageSource,/weekdayCard\(p,sid,"planner",undefined,\{grip,dragProps,nudge/);
assert.match(pageSource,/start:\(e,id\)=>startDrag\(e,"weekday",id\),reorder/);
assert.match(pageSource,/dropWeekday\(old,id,d,section,sid,before\)/);
assert.match(pageSource,/view:"Checklist",parentId:s.id,color:checklistSectionNeutral/);
assert.match(cssSource,/sc-weekly-afternoon,\.sc-checklist-sheet \.sc-planning-panel\.sc-checklist-neutral \{background:var\(--sc-checklist-neutral\)/);
assert.doesNotMatch(pageSource,/<span>\{day\}<\/span><Pencil/);
assert.match(cssSource,/sc-checklist-with-planning\.sc-checklist-position-auto/);
assert.match(cssSource,/sc-checklist-with-planning\.sc-checklist-position-right/);

// Checklist shares the compact loop activity line while leaving Agenda and board cards unchanged.
assert.match(pageSource,/columnCount=section==="Morning"\?2:1/);
assert.doesNotMatch(pageSource,/changeColumns\(|Morning lesson columns|Afternoon work columns/);
assert.match(pageSource,/sc-checklist-layout-sample/);
assert.match(pageSource,/compact=scope==="agenda"\|\|\(scope==="planner"&&!!layout\)/);
assert.match(pageSource,/compactActivityDetails\(p.key,scope\+":"\+p.id,together\)/);
assert.match(pageSource,/compactActivityDetails\(p.key,"loop:"\+p.id\)/);
assert.match(pageSource,/sc-activity-list-row/);
assert.doesNotMatch(pageSource,/<LoopActivityLine>\{grip\}/);
assert.match(pageSource,/weekdayChecks\[p.id\]/);
assert.match(pageSource,/guidance==="Guided"\|\|guidance==="Partly Guided"/);

// Quiet list styling is scoped to the two handle-free activity views, not schedule cards elsewhere.
assert.match(cssSource,/\.sc-loop-zone \.sc-activity-list-row,\s*\.sc-checklist-sheet \.sc-planner-row \.sc-activity-list-row \{[^}]*border:0;[^}]*padding:0 3px/);
assert.match(cssSource,/\.sc-activity-list-row \.sc-activity-actions \.sc-guidance-glyph \{width:10px;height:10px;font-size:8px\}/);
assert.match(cssSource,/\.sc-activity-list-row \.sc-activity-actions \.sc-compact-combined>svg \{width:12px;height:12px/);
assert.match(cssSource,/\.sc-loop-zone \.sc-activity-list-row\.sc-card-target,\s*\.sc-checklist-sheet \.sc-planner-row \.sc-activity-list-row\.sc-card-target \{box-shadow:0 -3px 0 var\(--sage\)\}/);
assert.match(cssSource,/\.sc-loop-activity-list \.sc-drop-slot:not\(\.sc-slot-ready\):not\(\.sc-slot-active\)/);

// The period filter is display-only; the Daily review renderer still uses its independent preview section.
assert.match(pageSource,/useState<SchedulePeriodFilter>\(initialPreferences.periodFilter\)/);
assert.match(pageSource,/view!=="Loop"&&periodFilterControls\(\)/);
assert.match(pageSource,/showMorning&&weekdays.map\(d=>daySection\(d,"Morning",s.id\)\)/);
assert.match(pageSource,/showAfternoon&&plannerSection\(d,"Afternoon",s.id,true\)/);
assert.match(pageSource,/showMorning&&<div className="sc-weekly-morning"/);
assert.match(pageSource,/showAfternoon&&<div className="sc-weekly-afternoon"/);
assert.match(pageSource,/<DailyBoard periodFilter=\{periodFilter\} mode=\{dailyDensity\}/);
assert.match(boardSource,/props.periodFilter!=="Afternoon"&&period\("Morning"\)/);
assert.match(boardSource,/props.periodFilter!=="Morning"&&<>\{props.periodFilter!=="Afternoon"&&<div className="sc-section-divider"/);
assert.match(pageSource,/className="sc-checklist-period-meta"/);
assert.match(pageSource,/className="sc-more sc-loop-width-trigger" aria-label=\{"Checklist layout for "/);
assert.match(cssSource,/\.sc-weekly-sidebar-day.sc-checklist-single-period \{grid-template-columns:38px minmax\(0,1fr\)\}/);
assert.match(cssSource,/\.sc-view-switch \.sc-desk-toggle\[aria-expanded=false\]:hover:not\(:disabled\) \{background:#e7eee3;color:#355a3d\}/);
assert.match(cssSource,/\.sc-view-switch \.sc-desk-toggle\[aria-expanded=true\]:hover \{background:#fff;color:#355a3d;box-shadow:0 1px 3px #334b3317\}/);
assert.doesNotMatch(cssSource,/\.sc-page button\.sc-desk-toggle\[aria-expanded=true\]/);

// Single-period headings sit above the columns; the between-period divider is only for Both.
assert.match(pageSource,/<h3>\{s.displayName\}\{singlePeriodHeading\(\)\}<\/h3><div className="sc-board-scroll"/);
assert.match(pageSource,/<h3 tabIndex=\{-1\}>\{d\}\{singlePeriodHeading\(\)\}<\/h3>\{familyDailyBoard/);
assert.match(pageSource,/Quick look\{singlePeriodHeading\(\)\}/);
assert.equal((pageSource.match(/periodFilter==="Both"&&<div className="sc-section-divider"/g)??[]).length,2);
// Activity menus share a nested guidance screen, including the new Rhythm title editor.
assert.equal((pageSource.match(/loopMenuStage==="guidance"\?guidanceChoices\(/g)??[]).length,3);
assert.equal((pageSource.match(/onClick=\{\(\)=>setLoopMenuStage\("guidance"\)\}>Guidance/g)??[]).length,5);
assert.match(pageSource,/cardAnchor.current=e.currentTarget.closest\("\.sc-tile-top,\.sc-activity-actions"\)/);
assert.match(pageSource,/else if\(loopMenuStage!=="main"\)setLoopMenuStage\("main"\)/);
assert.match(pageSource,/nested\?<button type="button" className="sc-action-back" onClick=\{onDone\}>‹ Guidance/);

// Measure true lesson content before stacking display columns, without changing saved spans.
assert.match(pageSource,/function ResponsiveActivityRow\(/);
assert.match(pageSource,/line.classList.add\("sc-loop-line-measuring"\)/);
assert.match(pageSource,/natural\+inset>available\+0.5/);
assert.match(pageSource,/column.style.setProperty\("--sc-activity-line-width",Math.ceil\(widest\)\+"px"\)/);
assert.match(pageSource,/setStacked\(needsStack\)/);
assert.match(pageSource,/<ResponsiveActivityRow enabled=\{!!activity\?\.start\}/);
assert.match(cssSource,/\.sc-layout-row\.sc-layout-content-stacked>\.sc-layout-column \{grid-column:1\/-1!important\}/);
assert.match(cssSource,/\.sc-activity-list-row \.sc-loop-line \.sc-activity-title \{[^}]*white-space:nowrap;overflow:hidden;text-overflow:ellipsis/);
assert.match(cssSource,/\.sc-loop-checks input \{flex:none\}/);
assert.match(pageSource,/updateCardIntent\(keys,\{guidance:g===recommendedGuidance\(found.r.teacher\)\?null:g\}\);cardAnchor.current\?\.focus\(\{preventScroll:true\}\);setEditing\(null\)/);

// Stacked activity columns use the same vertical rhythm as items within a column.
// The normal column gap and outer panel spacing remain intact.
assert.match(cssSource,/\.sc-layout-activities \.sc-layout-row \{row-gap:0\}/);
assert.match(cssSource,/\.sc-layout-activities \.sc-layout-column \{gap:0\}/);
assert.match(cssSource,/\.sc-layout-row \{[^}]*gap:12px/);

// Measure full titles before collapse; only the visible title may ellipsize.
assert.equal((pageSource.match(/className="sc-activity-title" title=\{/g)??[]).length,3);
assert.match(cssSource,/\.sc-loop-line \.sc-loop-minutes \{white-space:nowrap;flex:none;/);
assert.match(cssSource,/\.sc-loop-line\.sc-loop-line-measuring \.sc-activity-title \{flex:none;max-width:none;overflow:visible;text-overflow:clip\}/);

// Content-sized aligned metadata and editing groups keep the quick remove button visible.
assert.equal((pageSource.match(/className="sc-activity-edit-controls"/g)??[]).length,3);
assert.match(pageSource,/className="sc-activity-guidance"/);
assert.match(pageSource,/className="sc-activity-combined"/);
assert.match(cssSource,/width:min\(100%,var\(--sc-activity-line-width,100%\)\)/);
assert.match(cssSource,/\.sc-activity-list-row \.sc-activity-actions \{gap:7px\}/);
assert.equal((pageSource.match(/className="sc-more sc-activity-add-control"/g)??[]).length,3);
const checklistSection=pageSource.slice(pageSource.indexOf(" function agendaPeriodMeta("),pageSource.indexOf(" function checklistDayHeading("));
assert.equal((checklistSection.match(/className="sc-more sc-activity-add-control"/g)??[]).length,2);
assert.doesNotMatch(checklistSection,/rows.length>0&&<button|className="sc-add-inline"/);
assert.match(cssSource,/\.sc-page button\.sc-activity-add-control \{[^}]*border:1px solid/);
assert.match(pageSource,/<p className="sc-builder-intro">Choose a style and view\. Drag activities from the Scheduling Desk, use Quick Add, or select \+ on the board/);
assert.doesNotMatch(pageSource,/sc-add-hint|sc-save-hint/);
assert.match(pageSource,/!workingStore&&<> Practice schedules and time edits reset/);
assert.match(cssSource,/\.sc-builder-intro\+\.sc-toolbar \{margin-top:12px\}/);
const schedulingDashboardSource=readFileSync(new URL("../app/scheduling/dashboard/page.tsx",import.meta.url),"utf8");
assert.match(schedulingDashboardSource,/Create a schedule that works for you and your students/);
assert.doesNotMatch(schedulingDashboardSource,/your family/);
assert.match(presentationSource,/Flexible shared time blocks/);


// A collapsed row uses one content measurement and one set of metadata slots; expansion remeasures independently.
assert.match(pageSource,/row.dataset.activityAlignment="column";\s*const columnNeeds=columns.map\(measureColumn\)/);
assert.match(presentationSource,/wrapInsteadOfStack=false/);
assert.match(pageSource,/const needsStack=columns.length>1&&\(forcedStack\|\|\(!wrapInsteadOfStack&&columnNeeds.some\(result=>result.needsStack\)\)\)/);
assert.match(pageSource,/row.dataset.activityAlignment=needsStack\?"stack":"column"/);
assert.match(pageSource,/const widest=needsStack\?sharedWidth:columnNeeds\[index\].widest/);
assert.match(cssSource,/data-activity-alignment="stack"\]:has\(>\.sc-layout-column \.sc-activity-guidance:not\(:empty\)\)/);
assert.match(cssSource,/data-activity-alignment="stack"\]:has\(>\.sc-layout-column \.sc-activity-combined:not\(:empty\)\)/);
assert.match(cssSource,/--sc-activity-force-stack:1/);

// Loop activities use one consistent trailing completion track, including shared and single-instance rows.
assert.equal((pageSource.match(/sc-tile sc-activity-list-row sc-loop-completion-activity/g)??[]).length,2);
assert.match(pageSource,/<\/strong>\{compactActivityDetails\(p.key,"loop:"\+p.id\)\}<\/div>\{checks\}<div className="sc-activity-actions">/);
assert.match(pageSource,/<\/strong>\{compactActivityDetails\(key,menuId,true\)\}<\/div><div className="sc-loop-checks"><input type="checkbox" title="Practice checkmark — not recorded in a tracker" aria-label=\{title\+" complete for all participants \(practice\)"\}/);
assert.match(builderSource,/compact\?<CompactLessonBody checks=\{scope!=="agenda"\?<div className="sc-loop-checks">/);
assert.match(pageSource,/column.style.setProperty\("--sc-loop-check-width",width\+"px"\)/);
assert.match(pageSource,/const sharedCompletionWidth=Math.max\(0,...completionWidths\)/);
assert.match(cssSource,/width:var\(--sc-loop-check-width,auto\);margin-inline:2px 3px;justify-content:flex-start/);

// Loop title metadata aligns before the completion track, using the same conditional slots as Checklist.
assert.equal((pageSource.match(/className="sc-loop-lesson-info"/g)??[]).length,2);
assert.match(cssSource,/\.sc-loop-completion-activity \.sc-loop-lesson-info strong \{flex:1 1 auto\}/);
assert.doesNotMatch(cssSource,/\.sc-loop-completion-activity \.sc-loop-lesson-info \.sc-activity-guidance:empty,/);
assert.doesNotMatch(cssSource,/\.sc-loop-completion-activity \.sc-loop-lesson-info \.sc-activity-combined:empty,/);
assert.match(cssSource,/\.sc-layout-column:not\(:has\(\.sc-activity-guidance:not\(:empty\)\)\) \.sc-activity-guidance,/);
assert.match(cssSource,/\.sc-layout-column:not\(:has\(\.sc-activity-combined:not\(:empty\)\)\) \.sc-activity-combined \{display:none\}/);

// All compact lesson durations reserve only the widest actual value in their visual column.
assert.match(pageSource,/column\.querySelectorAll<HTMLElement>\("\.sc-loop-line \.sc-loop-minutes"\)/);
assert.match(pageSource,/minutes\.classList\.add\("sc-loop-minutes-measuring"\)/);
assert.match(pageSource,/column\.style\.setProperty\("--sc-loop-minute-width",width\+"px"\)/);
assert.match(pageSource,/setDurationWidth\(column,durationWidths\[index\]\)/);
assert.match(pageSource,/const sharedDurationWidth=Math.max\(0,...durationWidths\)/);
assert.match(pageSource,/setDurationWidth\(column,sharedDurationWidth\)/);
assert.match(cssSource,/width:var\(--sc-loop-minute-width,auto\);text-align:left;font-variant-numeric:tabular-nums/);
assert.match(cssSource,/\.sc-loop-minutes\.sc-loop-minutes-measuring \{width:max-content;max-width:none\}/);

// The Agenda's blank term field belongs on paper, not the interactive schedule.
assert.match(pageSource,/\{agenda&&<p className="sc-planner-meta">Term ____<\/p>\}/);
assert.match(cssSource,/\.sc-planner-meta \{display:none;/);
assert.match(cssSource,/@media print \{ \.sc-planner-meta \{display:block\} \}/);

// Agenda shares compact lesson rows without a redundant single-day checkbox.
assert.match(builderSource,/checks=\{scope!=="agenda"\?<div className="sc-loop-checks"/);
assert.match(pageSource,/function agendaWeekGroups\(labels=false,lessonTitle=""\)/);
assert.match(pageSource,/length:3.*length:4/);
assert.match(pageSource,/className="sc-agenda-day-heading".*agendaWeekGroups\(true\)/);
assert.match(pageSource,/className="sc-planner-row sc-tracking-row">\{weekdayCard\(p,sid,"agenda"\)\}\{agendaWeekGroups\(false,titleFor\(p.key\)\)\}/);
assert.match(pageSource,/className="sc-agenda-afternoon-heading"/);
assert.match(pageSource,/className="sc-agenda-content"><div className="sc-layout-column"/);
assert.doesNotMatch(pageSource,/Show printable week columns|Blank checkboxes for paper tracking|trackingColumns/);
assert.match(cssSource,/\.sc-agenda-week-group:nth-child\(2\)/);
assert.match(cssSource,/\.sc-agenda-layout \.sc-planner-row \.sc-activity-list-row \{display:block;background:transparent;border:0/);

// Match the printed Term Checklist: straight week numbers and shared row guides.
assert.match(pageSource,/className="sc-agenda-week-label" key=\{i\} title=\{"Week "\+\(group\*4\+i\+1\)\}><span>\{group\*4\+i\+1\}/);
assert.match(cssSource,/\.sc-agenda-sheet \{width:100%;max-width:960px;margin-inline:auto;[^}]*container:sc-agenda-sheet/);
assert.match(cssSource,/\.sc-agenda-week-label \{display:grid;place-items:center/);
assert.match(cssSource,/\.sc-agenda-day \.sc-tracking-row \{[^}]*border-bottom:/);
assert.match(cssSource,/\.sc-agenda-day \.sc-tracking-row:is\(:hover,:focus-within\)/);

// Straight week labels and boxes occupy the same tracks; cells retain row-specific tooltips.
assert.match(pageSource,/className="sc-agenda-week-cell" key=\{i\} title=\{\(lessonTitle\?lessonTitle\+" · ":""\)\+"Week "\+\(group\*4\+i\+1\)\}/);
assert.doesNotMatch(cssSource,/\.sc-agenda-week-label::after/);
assert.match(cssSource,/\.sc-agenda-week-cell \{[^}]*box-shadow:inset -1px 0/);

// Agenda print is a dedicated, read-only portrait projection, independent of the interactive desk.
assert.match(pageSource,/showPrint&&view==="Term Agenda"&&<AgendaPrintPreview days=\{weekdays\} students=\{shownStudents\} schedule=\{state\} initialPeriod=\{periodFilter\}/);
const agendaPrintSource=readFileSync(new URL("../app/scheduling/AgendaPrintPreview.tsx",import.meta.url),"utf8");
assert.match(agendaPrintSource,/createPortal\(/);
assert.match(agendaPrintSource,/window\.print\(\)/);
assert.match(agendaPrintSource,/length:12/);
assert.match(agendaPrintSource,/dayRows\(schedule,d,section,s.id\)/);
assert.match(agendaPrintSource,/colSpan=\{14\}/);
assert.match(agendaPrintSource,/term\?"Term "\+term:"Term ____"/);
assert.match(agendaPrintSource,/<label>Term<select value=\{term\}/);
assert.match(agendaPrintSource,/<thead><tr><th colSpan=\{14\}><div className="sc-agenda-paper-student"/);
assert.match(agendaPrintSource,/<tbody className="sc-agenda-paper-day"/);
assert.match(agendaPrintSource,/sc-agenda-paper-guidance-slot/);
assert.match(agendaPrintSource,/sc-agenda-paper-combined-slot/);
assert.match(agendaPrintSource,/selectedStudents\.map/);
assert.match(agendaPrintSource,/selectedDays\.map/);
assert.doesNotMatch(agendaPrintSource,/draggable|onDrop|setSchedule|sc-more|sc-remove/);
assert.match(cssSource,/@page sc-agenda-paper \{size:letter portrait;margin:\.45in\}/);
assert.match(cssSource,/\.sc-print-sheet\.sc-agenda-paper \{width:8.5in;min-height:11in;padding:\.45in/);
assert.match(cssSource,/\.sc-print-root\.sc-agenda-print-root \{page:sc-agenda-paper\}/);
assert.match(cssSource,/\.sc-agenda-paper-day \{[^}]*break-inside:avoid/);
assert.match(cssSource,/\.sc-agenda-paper-table thead \{display:table-header-group\}/);

assert.match(cssSource,/\.sc-agenda-paper-table \{[^}]*width:calc\(100% - \.24in\)/);
assert.match(cssSource,/\.sc-agenda-paper-week-label \{[^}]*transform:rotate\(-75deg\)/);

// Agenda sections are explicitly student- or day-scoped, and do not use the Checklist sidebar.
assert.match(pageSource,/type PlanningView="Student"\|"Loop"\|"Checklist"\|"Agenda"/);
assert.match(pageSource,/agendaDayParent=\(studentId:string,day:string\)=>"agenda-day:"\+JSON.stringify\(\[studentId,day\]\)/);
assert.match(pageSource,/agendaPlanningPanels\(s.id,d\)/);
assert.match(pageSource,/agenda&&agendaPlanningPanels\(s.id\)/);
assert.match(pageSource,/planningFor=\{agendaPlanningRows\}/);
assert.match(agendaPrintSource,/includePlanning&&planningFor\(s.id,d\).map/);
assert.match(agendaPrintSource,/includePlanning&&planningFor\(s.id\).map/);
assert.match(agendaPrintSource,/function PlanningPrintRow/);
assert.match(agendaPrintSource,/hasPlanning&&<label><input type="checkbox" checked=\{includePlanning\}/);

// Agenda planning uses the shared board, and print follows its visual reading order.
assert.match(pageSource,/reconcileColumnLayout\(boardLayouts\[agendaPlanningScope\(sid,day\)\],ids,1\)/);
assert.match(pageSource,/layoutBoard\(scope,ids,ids,1,\(id,grip,control\)=>planningPanel/);
assert.match(pageSource,/<label>Location<select value=\{agendaStudent\?\.id/);
assert.match(pageSource,/<label>Assignment<select value=\{agendaDay\}/);
assert.match(cssSource,/\.sc-agenda-paper-table \{[^}]*border-collapse:separate;border-spacing:0/);
assert.match(cssSource,/\.sc-agenda-paper-student \{[^}]*background:var\(--sc-agenda-paper-band\)/);
assert.match(cssSource,/\.sc-agenda-paper-afternoon th \{[^}]*background:var\(--sc-agenda-paper-band\)/);
assert.match(cssSource,/--sc-agenda-paper-week-wash:color-mix\(in srgb,var\(--sc-agenda-paper-band\)/);
assert.match(agendaPrintSource,/<path d="M1 1H11L1 11Z"/);

// Print preserves each row, column width and stack instead of flattening section order.
assert.match(pageSource,/\.map\(row=>row\.map\(col=>\(\{width:col.width,sections:col.ids.map/);
assert.match(agendaPrintSource,/row\.map\(col=>/);
assert.match(agendaPrintSource,/--sc-agenda-paper-span":col.width/);
assert.match(agendaPrintSource,/col.sections.map\(section=><PlanningPrintPanel/);
assert.match(cssSource,/\.sc-agenda-paper-planning-column \{grid-column:auto \/ span var\(--sc-agenda-paper-span,6\)/);
assert.match(pageSource,/function PlanningNotesEditor\([^]*?const \[text,setText\]=useState\(initialText\);[^]*?onChange=\{e=>setText\(e.target.value\)\}/);
assert.match(pageSource,/<PlanningNotesEditor key=\{section.id\} initialText=\{draft.text\} onSave=\{text=>\{updatePlanning\(section.id,\{notes:text\}\)/);
assert.match(cssSource,/@container sc-agenda-sheet \(min-width:790px\)/);

// Printable notes reserve blank writing space; real notes retain their contents.
assert.match(agendaPrintSource,/section\.notes\.trim\(\)\?<p>\{section.notes\}<\/p>:<div className="sc-agenda-paper-blank-note" aria-hidden="true"\/>/);
assert.match(cssSource,/\.sc-agenda-paper-blank-note \{min-height:18px\}/);
assert.match(cssSource,/--sc-agenda-paper-body:"DM Sans",Arial,sans-serif/);
assert.match(cssSource,/\.sc-agenda-paper-table \.sc-agenda-paper-day-header th\.sc-agenda-paper-day-heading \{font-family:var\(--sc-agenda-paper-period-heading\);font-weight:500/);
assert.match(cssSource,/\.sc-agenda-paper-afternoon th \{[^}]*font:500 10pt\/1.25 var\(--sc-agenda-paper-body\)/);
assert.match(cssSource,/\.sc-agenda-paper-title \{font-size:10pt;font-weight:400/);
assert.match(cssSource,/\.sc-agenda-paper-minutes \{[^}]*font-size:9.5pt;font-weight:400/);
assert.match(cssSource,/\.sc-agenda-paper-planning h3 \{font-family:var\(--sc-agenda-paper-heading\);font-size:12pt;font-weight:200/);

assert.match(cssSource,/--sc-agenda-paper-period-heading:var\(--font-circular\),"DM Sans",Arial,sans-serif/);

// Match digital and printed weekday fonts while retaining the quieter shaded afternoon divider.
assert.match(cssSource,/\.sc-agenda-layout \.sc-agenda-day-title h4 \{font-family:var\(--font-plantin\),Georgia,serif;[^}]*font-weight:400/);
assert.match(cssSource,/\.sc-agenda-afternoon-heading \{[^}]*font-family:"DM Sans",Arial,sans-serif;[^}]*font-size:12px;font-weight:500/);
assert.match(cssSource,/\.sc-agenda-paper-day\+\.sc-agenda-paper-day \.sc-agenda-paper-day-header th \{height:66px\}/);

// The toolbar retains its largest fitting label set, without changing underlying view selections.
assert.match(pageSource,/function fitSchedulingToolbar\(toolbar:HTMLDivElement\)/);
assert.match(pageSource,/for\(const fit of \["full","actions","compact"\] as const\)/);
assert.match(pageSource,/toolbar\.dataset\.fit=fit/);
assert.match(pageSource,/if\(needed<=width\)break/);
assert.match(pageSource,/contentObserver\.observe\(toolbar,\{childList:true,subtree:true,characterData:true\}\)/);
assert.match(pageSource,/aria-label="Print" title="Print"/);
assert.match(pageSource,/aria-label="Time Summary" title="Time Summary"/);
assert.match(pageSource,/aria-label=\{value\} title=\{value==="Both"/);
assert.match(cssSource,/\.sc-toolbar\[data-fit="compact"\] \.sc-toolbar-detail-label \{display:none\}/);
assert.match(cssSource,/\.sc-toolbar > \.sc-toolbar-right \{flex-wrap:nowrap\}/);

assert.match(pageSource,/sc-agenda-weeks-caption">Weeks 1–12/);
assert.match(cssSource,/--sc-agenda-symbol-color:#505050/);
assert.match(cssSource,/\.sc-agenda-day \.sc-agenda-afternoon-heading \{background:var\(--sc-agenda-day-light\);color:#383838\}/);
assert.match(cssSource,/\.sc-agenda-week-group:nth-child\(2\) \{background:var\(--sc-agenda-day-light\)\}/);

assert.match(pageSource,/checklistDayTones\(checklistColorFor\(d\)\)/);
assert.match(agendaPrintSource,/checklistDayTones\(colorForDay\(d\)\)/);
assert.match(cssSource,/--sc-agenda-day-light:var\(--sc-checklist-day-light\)/);
assert.match(cssSource,/--sc-paper-lesson-ink:#292929/);
assert.match(cssSource,/--sc-paper-lesson-weight:500/);
assert.match(cssSource,/\.sc-sample-weekly-lesson-title \{[^}]*font-weight:var\(--sc-paper-lesson-weight\);color:var\(--sc-paper-lesson-ink\)/);

const weeklyPrintSource=readFileSync(new URL("../app/scheduling/BuilderWeeklyPrint.tsx",import.meta.url),"utf8");
assert.match(pageSource,/showPrint&&\(view==="Weekly"\|\|view==="Weekly Planner"\)&&<BuilderWeeklyPrint/);
assert.match(weeklyPrintSource,/dayRows\(props.schedule,day,period,student.id\)/);
assert.match(weeklyPrintSource,/<SampleTimePrintPreview/);
assert.match(weeklyPrintSource,/<SampleChecklistPrintPreview/);
assert.doesNotMatch(weeklyPrintSource,/setSchedule|onDrop|draggable/);
