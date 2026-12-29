import test from "node:test";
import assert from "node:assert/strict";
import {intentKey} from "../app/scheduling/organization.mjs";
import {resolveFamilyBlocks,activeFamilyBlocks,blockForPlacement,assignFamilyBlock,removeFamilyBlock} from "../app/scheduling/family-blocks.mjs";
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
 assert.deepEqual(result.groups.map(g=>g.elapsed),[25,10]);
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
