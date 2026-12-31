import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {intentKey,addWeekday,moveWeekday} from "../app/scheduling/organization.mjs";
import {ensureDefaultFamilyBlocks,foundationalPeriodBlocks,linkFoundationalPeriods,applyFamilyBlockPlan,validateFamilyBlockPlan,familyBlockSection,resolveFamilyBlocks,resolveFamilyBlockDay,scopedFamilyBlockInput,replaceFamilyBlockSpacing,activeFamilyBlocks,blockForPlacement,assignFamilyBlock,removeFamilyBlock,moveFamilyBlockOccurrence,moveFamilyBlockDayOccurrence} from "../app/scheduling/family-blocks.mjs";
import {emptyWorkingDraft,validWorkingDraft,draftFingerprint} from "../supabase/functions/demo-working-schedule/snapshot.mjs";
const block=(id,options={})=>({id,title:id,color:"#596e5e",days:["Monday","Wednesday"],section:"Morning",...options});
const row=(id,name,s,blockId,day="Monday")=>({id,key:intentKey(JSON.stringify([name,s]),"row"),day,section:"Morning",...(blockId?{blockId}:{})});
const makeInput=(rows,durations,batches=[],spacing=[])=>({rows,studentIds:["a","b","c"],batches,day:"Monday",section:"Morning",duration:k=>durations[rows.find(p=>p.key===k)?.id]??0,spacing});
test("block duration is longest elapsed lane, never the sum of student minutes",()=>{
 const rows=[row("a","math","a","core"),row("b","math","b","core"),row("c","math","c","core")];
 const result=resolveFamilyBlocks(makeInput(rows,{a:90,b:75,c:60}),[block("core",{startGoal:"09:00"})],510);
 assert.deepEqual(result.issues,[]);
 assert.equal(result.groups[0].elapsed,90);
 assert.equal(result.groups[0].start,540);
 assert.equal(result.groups[0].end,630);
 assert.equal(result.groups[0].gapBefore,30);
});
test("combined alignment may take more than the longest raw lesson total",()=>{
 const rows=[row("a1","math","a","core"),row("b1","reading","b","core"),row("a2","art","a","core"),row("b2","art","b","core"),row("b3","music","b","core")];
 const result=resolveFamilyBlocks(makeInput(rows,{a1:40,b1:10,a2:15,b2:15,b3:30},[{keys:[rows[2].key,rows[3].key]}]),[block("core")],540);
 assert.equal(result.groups[0].elapsed,85);
 assert.equal(result.groups[0].alignment.nodes.find(n=>n.shared).start,40);
 assert.equal(result.groups[0].alignment.lanes.find(l=>l.studentId==="b").scheduledMinutes,55);
});
test("optional start goals leave open time, late blocks do not overlap and no duration target is stored",()=>{
 const rows=[row("a","math","a","one"),row("b","grammar","a","two"),row("c","reading","a","three")];
 const blocks=[block("one"),block("two",{startGoal:"10:00"}),block("three",{startGoal:"10:15"})];
 const result=resolveFamilyBlocks(makeInput(rows,{a:45,b:30,c:10}),blocks,540);
 assert.deepEqual(result.groups.map(g=>[g.start,g.end,g.gapBefore,g.lateBy]),[[540,585,0,null],[600,630,15,0],[630,640,0,15]]);
 assert.equal(result.end,640);
});
test("select weekdays independently; ineligible membership becomes unassigned without losing placements",()=>{
 const rows=[row("a","math","a","core"),row("w","math","a","core","Wednesday")];
 const blocks=[block("core",{days:["Wednesday"]})];
 assert.equal(activeFamilyBlocks(blocks,"Monday","Morning").length,0);
 assert.equal(blockForPlacement(blocks,rows[0]),null);
 assert.equal(blockForPlacement(blocks,rows[1]).id,"core");
 const result=resolveFamilyBlocks(makeInput(rows,{a:25,w:25}),blocks,540);
 assert.deepEqual(result.groups[0].placementIds,["a"]);
 assert.equal(result.groups[0].block,null);
});
test("explicit assignment and removal preserve existing IDs, loops and other days",()=>{
 const rows=[row("a","art","a"),row("b","art","b"),row("w","art","a",null,"Wednesday")];
 const input=makeInput(rows,{a:10,b:10,w:10},[{keys:[rows[0].key,rows[1].key]}]);
 const state={...emptyWorkingDraft().practice,weekday:rows,blocks:[block("art")],entries:[{id:"loop-entry",key:rows[0].key,loopId:"loop"}]};
 const next=assignFamilyBlock(state,input,"a","art");
 assert.equal(next.error,null);
 assert.deepEqual(next.state.weekday.map(p=>p.blockId),["art","art",undefined]);
 const removed=removeFamilyBlock(next.state,"art");
 assert.deepEqual(removed.weekday,rows);
 assert.equal(removed.entries,state.entries);
 assert.deepEqual(removed.blocks,[]);
 assert.equal(assignFamilyBlock(state,input,"a","missing").state,state);
});
test("full-day combined occurrences are never accidentally rematched across blocks",()=>{
 const rows=[row("a1","art","a","first"),row("b1","art","b","second"),row("a2","art","a","second"),row("b2","art","b","first")];
 const result=resolveFamilyBlocks(makeInput(rows,{a1:10,b1:10,a2:10,b2:10},[{keys:[rows[0].key,rows[1].key]}]),[block("first"),block("second")],540);
 assert.ok(result.issues.some(i=>i.kind==="split-combined"));
 assert.ok(result.groups.every(g=>g.alignment===null&&g.elapsed===null));
 assert.equal(result.full.nodes.length,2);
});
test("named block ordering cannot silently reverse existing student lesson order",()=>{
 const rows=[row("a","math","a","second"),row("b","reading","a","first")];
 const result=resolveFamilyBlocks(makeInput(rows,{a:30,b:20}),[block("first"),block("second")],540);
 assert.equal(result.issues[0].kind,"block-order");
 assert.equal(result.end,null);
});
test("intentional spacing is counted once, including trailing open time",()=>{
 const rows=[row("a","math","a","core")];
 const spacing=[{id:"g",studentId:"a",day:"Monday",section:"Morning",beforePlacementId:"a",minutes:5},{id:"tail",studentId:"a",day:"Monday",section:"Morning",beforePlacementId:null,minutes:10}];
 const result=resolveFamilyBlocks(makeInput(rows,{a:20},[],spacing),[block("core")],540);
 assert.deepEqual(result.groups.map(g=>g.elapsed),[35]);
 assert.equal(result.end,575);
});
test("unknown durations and midnight overflow never manufacture a clock range",()=>{
 const rows=[row("a","math","a","core")];
 assert.equal(resolveFamilyBlocks(makeInput(rows,{}),[block("core")],540).end,null);
 const late=resolveFamilyBlocks(makeInput(rows,{a:60}),[block("core")],1410);
 assert.equal(late.groups[0].elapsed,60);assert.equal(late.end,null);
});
test("optional block wire fields are backward compatible and reject malformed targets",()=>{
 const old=emptyWorkingDraft();assert.ok(validWorkingDraft(old));
 const draft={...old,practice:{...old.practice,weekday:[row("a","math","a","core")],blocks:[block("core",{startGoal:"09:00"})]}};
 assert.ok(validWorkingDraft(draft));assert.ok(validWorkingDraft(JSON.parse(draftFingerprint(draft))));
 for(const bad of [{startGoal:"25:00"},{days:[]},{days:["Monday","Monday"]},{studentId:"a"},{title:" "}])assert.equal(validWorkingDraft({...draft,practice:{...draft.practice,blocks:[block("core",bad)]}}),false);
 assert.equal(validWorkingDraft({...draft,practice:{...draft.practice,blocks:[block("core"),block("core")]}}),false);
});

test("repeated combined sessions with consistent block assignments retain their exact original partners",()=>{
 const rows=[row("a1","art","a","one"),row("b1","art","b","one"),row("a2","art","a","two"),row("b2","art","b","two")];
 const result=resolveFamilyBlocks(makeInput(rows,{a1:15,b1:15,a2:15,b2:15},[{keys:[rows[0].key,rows[1].key]}]),[block("one"),block("two")],540);
 assert.deepEqual(result.issues,[]);
 assert.deepEqual(result.groups.map(g=>g.alignment.nodes.map(n=>n.placementIds)),[[["a1","b1"]],[["a2","b2"]]]);
 assert.equal(result.end,570);
});
test("an empty block may anchor open family time; unassigned work remains included",()=>{
 const rows=[row("a","math","a",null)];
 const result=resolveFamilyBlocks(makeInput(rows,{a:15}),[block("empty",{startGoal:"09:45"} )],540);
 assert.deepEqual(result.groups.map(g=>[g.elapsed,g.start,g.end]),[[0,585,585],[15,585,600]]);
 assert.deepEqual(result.groups[1].placementIds,["a"]);
});

test("explicit block move places a lesson before the unassigned tail without disturbing other lessons",()=>{
 const rows=[row("a","math","a"),row("b","grammar","a"),row("c","science","a"),row("d","music","b")];
 const input=makeInput(rows,{a:15,b:20,c:25,d:10});
 const state={...emptyWorkingDraft().practice,weekday:rows,blocks:[block("core")]};
 const result=moveFamilyBlockOccurrence(state,input,"c","core");
 assert.equal(result.error,null);
 assert.deepEqual(result.state.weekday.map(p=>p.id),["c","a","b","d"]);
 assert.equal(result.state.weekday[0].blockId,"core");
 assert.equal(resolveFamilyBlocks({...input,rows:result.state.weekday},state.blocks,540).issues.length,0);
 assert.deepEqual(state.weekday,rows);
});
test("move combined peers together and retain existing unassigned lesson order",()=>{
 const rows=[row("a","math","a"),row("b","read","b"),row("a2","art","a"),row("b2","art","b")];
 const input=makeInput(rows,{a:15,b:20,a2:10,b2:10},[{keys:[rows[2].key,rows[3].key]}]);
 const state={...emptyWorkingDraft().practice,weekday:rows,blocks:[block("core")]};
 const result=moveFamilyBlockOccurrence(state,input,"a2","core");
 assert.equal(result.error,null);
 assert.deepEqual(result.state.weekday.map(p=>p.id),["a2","b2","a","b"]);
 assert.deepEqual(result.state.weekday.filter(p=>p.blockId==="core").map(p=>p.id),["a2","b2"]);
});
test("same-block insertion moves just the requested card before the target",()=>{
 const rows=[row("a","math","a","core"),row("b","grammar","a","core"),row("c","science","a","core")];
 const state={...emptyWorkingDraft().practice,weekday:rows,blocks:[block("core")]};
 const result=moveFamilyBlockOccurrence(state,makeInput(rows,{a:10,b:10,c:10}),"c","core","a");
 assert.equal(result.error,null);
 assert.deepEqual(result.state.weekday.map(p=>p.id),["c","a","b"]);
});
test("a block move cannot silently swap ordinal partners",()=>{
 const rows=[row("a1","art","a"),row("b1","art","b"),row("a2","art","a"),row("b2","art","b")];
 const state={...emptyWorkingDraft().practice,weekday:rows,blocks:[block("core")]};
 const input=makeInput(rows,{a1:10,b1:10,a2:10,b2:10},[{keys:[rows[0].key,rows[1].key]}]);
 // Moving both partners together is valid; moving into a different ordinal
 // order in only one lane must be rejected by the helper.
 const result=moveFamilyBlockOccurrence(state,input,"a2","core");
 assert.equal(result.error,null);
 assert.deepEqual(result.state.weekday.filter(p=>p.blockId==="core").map(p=>p.id),["a2","b2"]);
});

test("moving a third unmatched repeated lesson ahead of a paired session is rejected",()=>{
 const rows=[row("a1","art","a","core"),row("b1","art","b","core"),row("a2","art","a","core")];
 const input=makeInput(rows,{a1:10,b1:10,a2:10},[{keys:[rows[0].key,rows[1].key]}]);
 const state={...emptyWorkingDraft().practice,weekday:rows,blocks:[block("core")]};
 const result=moveFamilyBlockOccurrence(state,input,"a2","core","a1");
 assert.ok(result.error);assert.equal(result.state,state);
});

test("first Blocks visit adopts the existing schedule without changing order, gaps or loops",()=>{
 const morning=row("a","math","a"),afternoon={...row("b","art","b",null,"Wednesday"),section:"Afternoon"};
 const state={...emptyWorkingDraft().practice,weekday:[morning,afternoon],dailySpacing:[{id:"gap",studentId:"a",day:"Monday",section:"Morning",beforePlacementId:null,minutes:10}]};
 const next=ensureDefaultFamilyBlocks(state,["Monday","Tuesday"]);
 assert.deepEqual(next.blocks.map(b=>[b.title,b.days,b.startGoal]),[["Morning",["Monday","Tuesday","Wednesday"],undefined],["Afternoon",["Monday","Tuesday","Wednesday"],undefined]]);
 assert.deepEqual(next.weekday.map(p=>[p.id,p.blockId]),[["a","default-morning"],["b","default-afternoon"]]);
 assert.equal(next.dailySpacing,state.dailySpacing);assert.equal(next.entries,state.entries);
 assert.equal(ensureDefaultFamilyBlocks(next,["Monday"]),next);
 const removed={...next,blocks:[],weekday:[]};assert.equal(ensureDefaultFamilyBlocks(removed,["Monday"]),removed);
 assert.ok(validWorkingDraft({...emptyWorkingDraft(),practice:next}));
});

test("new weekday lessons join a simple default period but not a customized block arrangement",()=>{
 const state=ensureDefaultFamilyBlocks(emptyWorkingDraft().practice,["Monday","Tuesday"]);
 const added=addWeekday(state,"x",intentKey("math","a"),"Monday","Morning");
 assert.equal(added.weekday[0].blockId,"default-morning");
 const moved=moveWeekday(added,"x","Tuesday","Afternoon");
 assert.equal(moved.weekday[0].blockId,"default-afternoon");
 const customized={...state,blocks:[...state.blocks,block("extra")]};
 assert.equal(addWeekday(customized,"x","key","Monday","Morning").weekday[0].blockId,undefined);
});

test("default block targets copy timetable starts once and upgrade legacy defaults",()=>{
 const old=ensureDefaultFamilyBlocks(emptyWorkingDraft().practice,["Monday"]);
 const seeded=ensureDefaultFamilyBlocks(old,["Monday"],"08:15","13:00");
 assert.deepEqual(seeded.blocks.map(b=>b.startGoal),["08:15","13:00"]);
 assert.equal(ensureDefaultFamilyBlocks(seeded,["Monday"],"09:00","14:00"),seeded);
 const fresh=ensureDefaultFamilyBlocks(emptyWorkingDraft().practice,["Monday"],"07:45","12:30");
 assert.deepEqual(fresh.blocks.map(b=>b.startGoal),["07:45","12:30"]);
});
test("same-clock starts conflict only on shared weekdays and exact boundary is afternoon",()=>{
 const a=block("one",{startGoal:"09:00",days:["Monday"]}),b=block("two",{startGoal:"09:00",days:["Tuesday"]});
 assert.equal(validateFamilyBlockPlan([a,b],"12:00").error,null);
 const conflict=validateFamilyBlockPlan([a,{...b,days:["Monday","Tuesday"]}],"12:00");
 assert.ok(conflict.error);assert.deepEqual(conflict.conflicts,["one","two"]);
 assert.equal(familyBlockSection("11:59","12:00"),"Morning");assert.equal(familyBlockSection("12:00","12:00"),"Afternoon");
 assert.ok(validateFamilyBlockPlan([{...a,startGoal:undefined}],"12:00").error);
});
const planInput=(source,state)=>({...makeInput(state.weekday,Object.fromEntries(state.weekday.map(p=>[p.id,20])),[],state.dailySpacing),...source});
test("atomic block time swap reorders lessons by start, retaining each block's internal order",()=>{
 const blocks=[block("one",{startGoal:"08:00"}),block("two",{startGoal:"09:00"})];
 const rows=[row("a1","math","a","one"),row("a2","art","a","one"),row("b1","read","a","two"),row("b2","music","a","two")];
 const state={...emptyWorkingDraft().practice,blocks,weekday:rows};
 const rejected=applyFamilyBlockPlan(state,[{...blocks[0],startGoal:"09:00"},blocks[1]],"12:00",planInput);
 assert.equal(rejected.state,state);assert.ok(rejected.error);
 const result=applyFamilyBlockPlan(state,[{...blocks[0],startGoal:"09:00"},{...blocks[1],startGoal:"08:00"}],"12:00",planInput);
 assert.equal(result.error,null);assert.deepEqual(result.state.blocks.map(b=>b.id),["two","one"]);
 assert.deepEqual(result.state.weekday.map(p=>p.id),["b1","b2","a1","a2"]);
 assert.deepEqual(state.weekday,rows);
});
test("crossing the afternoon boundary moves all recurring placements and anchored openings, but not period tails",()=>{
 const core=block("core",{startGoal:"09:00"}),rows=[row("m","math","a","core"),row("w","math","a","core","Wednesday")];
 const spacing=[{id:"g",studentId:"a",day:"Monday",section:"Morning",beforePlacementId:"m",minutes:5},{id:"tail",studentId:"a",day:"Monday",section:"Morning",beforePlacementId:null,minutes:10}];
 const state={...emptyWorkingDraft().practice,blocks:[core],weekday:rows,dailySpacing:spacing};
 const result=applyFamilyBlockPlan(state,[{...core,startGoal:"12:00"}],"12:00",planInput);
 assert.equal(result.error,null);assert.equal(result.state.blocks[0].section,"Afternoon");
 assert.deepEqual(result.state.weekday.map(p=>[p.id,p.day,p.section]),[["m","Monday","Afternoon"],["w","Wednesday","Afternoon"]]);
 assert.deepEqual(result.state.dailySpacing.map(g=>g.section),["Afternoon","Morning"]);
 assert.ok(validWorkingDraft({...emptyWorkingDraft(),practice:result.state}));
});
test("a block move cannot split an existing combined occurrence across periods",()=>{
 const blocks=[block("one",{startGoal:"08:00"}),block("two",{startGoal:"09:00"})],rows=[row("a","art","a","one"),row("b","art","b","two")];
 const state={...emptyWorkingDraft().practice,blocks,weekday:rows};
 const input=(source,s)=>({...planInput(source,s),batches:[{keys:rows.map(p=>p.key)}]});
 const result=applyFamilyBlockPlan(state,[blocks[0],{...blocks[1],startGoal:"12:00"}],"12:00",input);
 assert.ok(result.error);assert.equal(result.state,state);
});
test("removing a block in the atomic editor preserves lessons outside a block",()=>{
 const b=block("one",{startGoal:"08:00"}),state={...emptyWorkingDraft().practice,blocks:[b],weekday:[row("a","math","a","one")]};
 const result=applyFamilyBlockPlan(state,[],"12:00",planInput);
 assert.equal(result.error,null);assert.deepEqual(result.state.blocks,[]);assert.equal(result.state.weekday[0].id,"a");assert.equal(result.state.weekday[0].blockId,undefined);
});

test("Blocks use a shared atomic time editor and compact daily layout",()=>{
 const board=readFileSync(new URL("../app/scheduling/FamilyBlocksBoard.tsx",import.meta.url),"utf8");
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 assert.match(board,/<SectionsDialog dialogRef=\{dialog\}/);
 assert.match(board,/mode="compact"/);assert.doesNotMatch(board,/PeriodStartField/);
 assert.match(board,/disabled=\{!!validation\?\.error\}>Save sections/);
 assert.match(board,/onEdit=\{block\?anchor=>open\(anchor,block,"name"\):undefined\}/);
 assert.match(board,/onEdit=\{block\?anchor=>open\(anchor,block,"name"\)/);
 assert.match(page,/ensureDefaultFamilyBlocks\(s,schoolDays,clockMorning,clockAfternoon\)/);
 assert.match(page,/applyFamilyBlockPlan\(practice,draft,clockAfternoon,alignmentInput\)/);
});

test("named blocks share the loop palette and style the entire panel without subject-colored card fills",()=>{
 const board=readFileSync(new URL("../app/scheduling/FamilyBlocksBoard.tsx",import.meta.url),"utf8");
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/scheduling.css",import.meta.url),"utf8");
 assert.match(page,/palette=\{loopPalette\}/);
 assert.match(board,/palette\(block.color,color=>/);
 assert.match(board,/sc-family-block-title/);
 assert.match(css,/\.sc-family-block \{[^}]*background:var\(--sc-block-wash\)/);
 assert.match(css,/\.sc-family-block \.sc-tile \{[^}]*background:var\(--sc-block-card\)/);
});

test("block cards use their block color for icon and hover accents, with dark readable ink",()=>{
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/scheduling.css",import.meta.url),"utf8");
 assert.match(page,/style=\{blockScope\?\{"--sc-subject":blockForPlacement\(practice.blocks,p\)\?\.color\?\?"#d2d6d2"\} as CSSProperties:tint\(p.key\)\}/);
 assert.match(css,/\.sc-family-block \.sc-card-preferences \{--sc-teaching-color:color-mix\(in srgb,var\(--sc-block-color\) 30%,#262b26\)\}/);
});

test("block editor expands one row, keeps all times in view, and puts the day controls in the sticky frame",()=>{
 const board=readFileSync(new URL("../app/scheduling/FamilyBlocksBoard.tsx",import.meta.url),"utf8");
 const frame=readFileSync(new URL("../app/scheduling/TimetableBoard.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/scheduling.css",import.meta.url),"utf8");
 assert.match(board,/expanded=expandedId===block.id/);assert.match(board,/\{expanded&&<div id=\{"block-fields-"\+block.id\}/);
 assert.match(board,/setDraft\(\[next,\.\.\.blocks\.map/);assert.match(board,/sc-block-plan-summary-time/);
 assert.match(frame,/className="sc-timetable-sticky">\{topControls\}/);assert.match(board,/topControls=\{<div className="sc-block-day-bar">\{dayHeading\}/);
 assert.match(css,/\.sc-page \.sc-picker\.sc-block-plan-editor \{width:min\(780px,100%\)/);
 assert.match(board,/className="sc-section-option-heading"|sc-family-block-heading sc-section-option-heading/);
 assert.match(board,/className="sc-block-heading-title">[\s\S]*?sc-family-block-title[\s\S]*?sc-section-target-time[\s\S]*?sc-block-student-totals/);
 assert.doesNotMatch(board,/<Pencil|Sections starting before/);
 assert.match(board,/sc-block-add-activity[^\n]+aria-label=/);
 assert.match(css,/\.sc-family-block.is-named \.sc-family-block-heading.sc-section-option-heading \{padding:6px 11px\}/);
 assert.doesNotMatch(board,/Estimated end<\/small>|\+" planned"/);
 assert.doesNotMatch(board,/onClick=\{\(\)=>add\(section,students\[0\]\.id,bid,true\)\}/);
});

test("empty unassigned blocks stay out of the resting board but retain a drag destination",()=>{
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const source=page.slice(page.indexOf(" function blocksView("),page.indexOf(" function timetableView("));
 assert.match(source,/const populated=projected\.groups\.filter\(g=>g\.block\|\|dragging\|\|g\.placementIds\.some\(pid=>visiblePlacementIds\.has\(pid\)\)\|\|g\.alignment\?\.lanes\.some\(l=>visibleStudents\.has\(l\.studentId\)&&l\.intentionalGaps\.length>0\)\)/);
 assert.match(source,/!dragging\|\|populated\.some\(g=>!g\.block\)\|\|foundationalPeriodBlocks\(practice.blocks\)&&activeFamilyBlocks\(practice.blocks,day,section\)\.length===1&&populated\.some\(g=>g\.block\)\?populated:\[\.\.\.populated,\{block:null/);
 assert.match(source,/\.filter\(period=>period\.groups\.length\|\|period\.issue\)/);
});

 test("existing lessons with an empty block list recover their period membership without changing order or spacing",()=>{
 const weekday=[row("a","math","a"),{...row("b","art","b","deleted"),section:"Afternoon"}];
 const state={...emptyWorkingDraft().practice,blocks:[],weekday};
 const next=ensureDefaultFamilyBlocks(state,["Monday"],"09:00","13:00");
 assert.deepEqual(next.blocks.map(b=>[b.title,b.startGoal]),[["Morning","09:00"],["Afternoon","13:00"]]);
 assert.deepEqual(next.weekday,weekday.map((p,i)=>({...p,blockId:i?"default-afternoon":"default-morning"})));
 assert.equal(next.dailySpacing,state.dailySpacing);
 assert.equal(ensureDefaultFamilyBlocks(next,["Monday"],"09:00","13:00"),next);
 });

test("existing Morning and Afternoon definitions adopt the timetable's two periods and targets",()=>{
 const blocks=[block("custom-am",{title:"Morning",startGoal:"08:00"}),block("custom-pm",{title:"Afternoon",startGoal:"12:00"})];
 const weekday=[row("a","math","a"),row("b","art","b"),{...row("c","read","a"),section:"Afternoon"}];
 const state={...emptyWorkingDraft().practice,blocks,weekday};
 const next=linkFoundationalPeriods(state,"08:00","14:00");
 assert.deepEqual(next.blocks.map(b=>[b.id,b.section,b.startGoal]),[["custom-am","Morning","08:00"],["custom-pm","Afternoon","14:00"]]);
 assert.deepEqual(next.weekday,weekday.map(p=>({...p,blockId:p.section==="Morning"?"custom-am":"custom-pm"})));
 assert.equal(next.dailySpacing,state.dailySpacing);assert.equal(next.entries,state.entries);
 assert.equal(linkFoundationalPeriods(next,"08:00","14:00"),next);
 const edited=linkFoundationalPeriods(next,"09:00","13:00");
 assert.deepEqual(edited.blocks.map(b=>b.startGoal),["09:00","13:00"]);
 assert.equal(edited.weekday,next.weekday);
 assert.equal(linkFoundationalPeriods(edited,"15:00","13:00"),edited);
 const custom={...next,blocks:[...next.blocks,block("extra")]};
 assert.equal(foundationalPeriodBlocks(custom.blocks),null);
 assert.equal(linkFoundationalPeriods(custom,"08:00","14:00"),custom);
});

test("default periods link existing timetable lessons even with an extra block on Friday",()=>{
 const days=["Monday","Tuesday","Wednesday","Thursday","Friday"];
 const other=block("extra",{title:"Other",days:["Friday"],startGoal:"07:00"});
 const blocks=[other,block("default-morning",{title:"Morning",days,startGoal:"08:00"}),block("default-afternoon",{title:"Afternoon",days,startGoal:"12:00"})];
 // Legacy data: both definitions were stored under Morning, and timetable
 // lessons have their section but no block ID.
 const weekday=[row("a","math","a"),{...row("b","art","a"),section:"Afternoon"},row("f","read","a",null,"Friday"),{...row("g","music","a",null,"Friday"),section:"Afternoon"}];
 const state={...emptyWorkingDraft().practice,blocks,weekday};
 const next=linkFoundationalPeriods(state,"08:00","14:00");
 assert.equal(next.blocks.length,3);
 assert.equal(next.blocks[0],other);
 assert.deepEqual(next.blocks.map(b=>[b.section,b.startGoal]),[["Morning","07:00"],["Morning","08:00"],["Afternoon","14:00"]]);
 assert.deepEqual(next.weekday,weekday.map(p=>({...p,blockId:p.section==="Morning"?"default-morning":"default-afternoon"})));
 for(const section of ["Morning","Afternoon"]){
  const result=resolveFamilyBlocks({...makeInput(next.weekday,{a:150,b:20}),section},next.blocks,section==="Morning"?480:840);
  assert.deepEqual(result.issues,[]);
  assert.equal(result.groups.length,1);
  assert.equal(result.groups[0].block.id,section==="Morning"?"default-morning":"default-afternoon");
  assert.equal(result.groups[0].elapsed,section==="Morning"?150:20);
 }
 assert.equal(next.dailySpacing,state.dailySpacing);
 assert.equal(next.entries,state.entries);
 assert.equal(linkFoundationalPeriods(next,"08:00","14:00"),next);
 assert.ok(validWorkingDraft({...emptyWorkingDraft(),practice:next}));
 // Preserve explicit membership and deliberately unassigned activities in
 // a customized period, while automatically linking new lessons on Monday.
 const custom={...next,weekday:[...next.weekday,row("h","history","b","extra","Friday"),row("i","writing","b",null,"Friday"),row("j","science","b")]};
 const linked=linkFoundationalPeriods(custom,"08:00","14:00");
 assert.deepEqual(linked.weekday.slice(-3).map(p=>p.blockId),["extra",undefined,"default-morning"]);
 assert.equal(linkFoundationalPeriods(linked,"08:00","14:00"),linked);
});

test("both views project extra blocks, their actual starts, and unassigned lessons from one day",()=>{
 const rows=[row("a","math","a","early"),row("b","art","a","core"),row("c","read","b","core"),{...row("d","music","a","late"),section:"Afternoon"}];
 const blocks=[block("early",{startGoal:"07:00"}),block("core",{startGoal:"08:00"}),block("late",{section:"Afternoon",startGoal:"14:00"})];
 const spacing=[{id:"a-gap",studentId:"a",day:"Monday",section:"Morning",beforePlacementId:"a",minutes:10},{id:"b-gap",studentId:"a",day:"Monday",section:"Morning",beforePlacementId:"b",minutes:5},{id:"late-gap",studentId:"a",day:"Monday",section:"Afternoon",beforePlacementId:"d",minutes:10}];
 const input=makeInput(rows,{a:25,b:30,c:20,d:10},[],spacing);
 const day=resolveFamilyBlockDay(input,{...input,section:"Afternoon"},blocks,"08:00","14:00");
 assert.deepEqual(day.Morning.groups.map(g=>[g.block.id,g.start,g.end]),[["early",420,455],["core",480,515]]);
 assert.deepEqual(day.Afternoon.groups.map(g=>[g.block.id,g.start,g.end]),[["late",840,860]]);
 const scoped=scopedFamilyBlockInput(input,blocks,"core");
 assert.deepEqual(scoped.rows.map(p=>p.id),["b","c"]);
 assert.deepEqual(scoped.spacing.map(g=>g.id),["b-gap"]);
 const updated=replaceFamilyBlockSpacing(spacing,scoped.spacing,[{...scoped.spacing[0],minutes:15}]);
 assert.equal(updated.find(g=>g.id==="a-gap").minutes,10);
 assert.equal(updated.find(g=>g.id==="late-gap").minutes,10);
 assert.equal(updated.find(g=>g.id==="b-gap").minutes,15);
});

test("weekly block move relocates all combined peers across days and rejects invalid blocks atomically",()=>{
 const rows=[row("a1","art","a","core"),row("b1","art","b","core"),row("w","math","a","other","Wednesday")];
 const state={...emptyWorkingDraft().practice,weekday:rows,blocks:[block("core"),block("other",{days:["Wednesday"]})]};
 const input=(source,s)=>({...makeInput(s.weekday,{a1:20,b1:20,w:25},[{keys:[rows[0].key,rows[1].key]}],s.dailySpacing),...source});
 const result=moveFamilyBlockDayOccurrence(state,input,"a1","Wednesday","Morning","other","w");
 assert.equal(result.error,null);
 assert.deepEqual(result.state.weekday.filter(p=>p.id!=="w").map(p=>[p.id,p.day,p.blockId]),[["a1","Wednesday","other"],["b1","Wednesday","other"]]);
 const rejected=moveFamilyBlockDayOccurrence(state,input,"a1","Wednesday","Morning","missing","w");
 assert.ok(rejected.error);assert.equal(rejected.state,state);
});

test("section visibility is staged with member edits and only committed after successful save",()=>{
 const board=readFileSync(new URL("../app/scheduling/FamilyBlocksBoard.tsx",import.meta.url),"utf8");
 const title=readFileSync(new URL("../app/scheduling/SectionTitle.tsx",import.meta.url),"utf8");
 assert.match(board,/setHiddenTotals\(\[\.\.\.sectionPreference.excluded\]\)/);
 assert.match(board,/SectionTimeDisplayField allowBoth=\{editorAllowsBoth\} value=\{sectionTimeDisplay/);
 assert.match(board,/setStartDisplays\(\[\.\.\.sectionPreference.starts\]\)/);
 assert.match(title,/<option value="totals">Section totals<\/option><option value="start">Target start<\/option>\{allowBoth&&<option value="both">Both<\/option>\}<option value="none">None<\/option>/);
 assert.match(board,/if\(error\)setSaveError\(error\);else \{sectionPreference.replace/);
 assert.match(title,/aria-label="Sections"/);
 assert.match(title,/<h2>Sections<\/h2>/);
});

import {sectionTimeDisplay,sectionTimeDisplayFlags} from "../app/scheduling/view-preferences.mjs";
test("Both is a Blocks-only option; Timetable shows totals without changing the saved preference",()=>{
 const id="block:morning";
 for(const mode of ["totals","start","none","both"]){
  const {hideTotals,showStart}=sectionTimeDisplayFlags(mode);
  const hidden=hideTotals?[id]:[],starts=showStart?[id]:[];
  assert.equal(sectionTimeDisplay(hidden,starts,id),mode);
  assert.equal(sectionTimeDisplay(hidden,starts,id,false),mode==="both"?"totals":mode);
  assert.equal(sectionTimeDisplay(hidden,starts,id),mode);
  assert.equal(sectionTimeDisplay(hidden,starts,"another"),"totals");
 }
});

test("weekly single-student Blocks stack lessons and the add control without family alignment tracks",()=>{
 const board=readFileSync(new URL("../app/scheduling/FamilyBlocksBoard.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/scheduling.css",import.meta.url),"utf8");
 const stack=board.slice(board.indexOf("const compactStudent="),board.indexOf("</div>:<DailyBoard groupMode"));
 assert.match(stack,/contentOnly&&students.length===1/);
 assert.match(stack,/groupRows.filter\(p=>studentForKey\(p.key\)===compactStudent.id\).map/);
 assert.match(stack,/drop\(section,compactStudent.id,bid,p.id\)\}\{renderCard\(p,compactStudent.id\)/);
 assert.match(stack,/drop\(section,compactStudent.id,bid\)\}\{addButtonFor\(compactStudent.id\)/);
 assert.match(stack,/intentionalGaps/);
 assert.doesNotMatch(stack,/gridTemplateRows|\.gaps|elapsedMinutes/);
 assert.match(board,/<DailyBoard groupMode[^\n]+alignmentOverride=\{g.alignment\?\?undefined\}/);
 assert.match(css,/\.sc-week-block-stack \{display:flex;flex-direction:column/);
 assert.match(css,/\.sc-week-block-stack \.sc-daily-cell \.sc-tile \{flex:none\}/);
});
