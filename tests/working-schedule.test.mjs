import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {emptyWorkingDraft,validWorkingDraft,draftFingerprint} from "../supabase/functions/demo-working-schedule/snapshot.mjs";
import {createWorkingScheduleStore,workingScheduleFreshMs} from "../app/scheduling/working-schedule-store.mjs";
const fixture=()=>{
 const d=emptyWorkingDraft();
 d.practice={intentions:{held:{minutes:40,weekly:2,section:"Afternoon",guidance:"Partly Guided"}},weekday:[{id:"one",key:"held",day:"Monday",section:"Morning"}],loops:[{id:"rotation",title:"Fine Arts",studentIds:["student-a","student-b"],arrangement:"Combined",color:"#596e5e"}],entries:[{id:"entry-a",key:"held",loopId:"rotation",sessionId:"shared"},{id:"entry-b",key:"other",loopId:"rotation",sessionId:"shared"}],hiddenDaily:["student-a"],dailySpacing:[{id:"gap",studentId:"student-a",day:"Monday",section:"Morning",beforePlacementId:"one",minutes:10}],customActivities:[{id:"lunch",studentId:"student-a",studentIds:["student-a","student-b"],arrangement:"Combined",title:"Lunch",minutes:30,guidance:"Independent",section:"Afternoon"}]};
 d.choices={held:"recommendation",other:""};
 d.boardLayouts={student:[[{width:2,ids:["chores"]},{width:4,ids:["notes"]}]]};
 d.planningSections=[{id:"notes",title:"Notes",kind:"notes",view:"Agenda",parentId:"agenda-day:student-a",color:"#babbac",notes:"Keep reading.",items:[]},{id:"chores",title:"Chores",kind:"checklist",view:"Checklist",parentId:"student-a",color:"#babbac",notes:"",items:[{id:"chore",text:"Sweep",done:false}]}];
 d.enabledDays.push("Saturday");d.hiddenDays=["Saturday"];d.seededChecklistStudents=["student-a","student-b"];d.checklistLayouts={"student-a":{position:"bottom"}};d.loopInstructions={rotation:"Complete once each week"};d.panelColumns={rotation:"two"};d.loopDefaultStyles={rotation:"header"};d.studentOrder=["student-b","student-a"];d.splitGroups={rotation:["held"]};d.panelAppearance={rotation:{color:"#adb58f",style:"header",title:"Arts"}};d.loopTiming={rotation:{mode:"budget",minutes:45}};
 return d;
};
const tick=()=>new Promise(r=>setImmediate(r));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
test("whole working draft round-trips independent placements, hidden days, references and layouts",()=>{
 const d=fixture();assert.ok(validWorkingDraft(d));assert.deepEqual(JSON.parse(JSON.stringify(d)),d);
 const sorted=Object.fromEntries(Object.entries(d).reverse());assert.equal(draftFingerprint(sorted),draftFingerprint(d));
 for(const edit of [x=>x.version=2,x=>x.practice.weekday[0].day="Never",x=>x.practice.entries.push(x.practice.entries[0]),x=>x.planningSections[1].items[0].done=true,x=>x.enabledDays=[],x=>x.practice.customActivities[0].minutes=-5,x=>x.boardLayouts.student=[["bad"]],x=>x.loopChecks={},x=>x.practice=null,x=>x.hiddenDays=["Sunday"]]){
  const x=fixture();edit(x);assert.equal(validWorkingDraft(x),false);
 }
 assert.ok(validWorkingDraft(emptyWorkingDraft()));
});
test("hydrate first, no initial write; coalesce newer changes while previous write in flight",async()=>{
 const saved=fixture(),calls=[],first=deferred(),second=deferred();
 const store=createWorkingScheduleStore(input=>{calls.push(input);if(input.action==="load")return Promise.resolve({revision:8,draft:saved});return calls.length===2?first.promise:second.promise;},()=>String(calls.length));
 store.stage(emptyWorkingDraft());assert.equal(calls.length,0);
 await store.load();store.stage(saved);assert.equal(calls.length,1);
 const edited=fixture();edited.practice.weekday=[];store.stage(edited);
 const latest=structuredClone(edited);latest.planningSections=[];store.stage(latest);
 assert.equal(calls.length,2);assert.equal(calls[1].revision,8);assert.ok(store.getSnapshot().dirty);
 first.resolve({revision:9});await tick();
 assert.equal(calls.length,3);assert.equal(calls[2].revision,9);assert.deepEqual(calls[2].draft,latest);
 second.resolve({revision:10});await tick();
 assert.equal(store.getSnapshot().revision,10);assert.equal(store.getSnapshot().dirty,false);
 assert.deepEqual(store.getSnapshot().draft,latest);
});
test("lost acknowledgement retries same write id; newer pending edits are not lost",async()=>{
 const calls=[];let fail=true;
 const store=createWorkingScheduleStore(async p=>{calls.push(p);if(p.action==="load")return {revision:0,draft:null};if(fail){fail=false;throw Error("network");}return {revision:p.revision+1};},()=>String(calls.length));
 await store.load();const first=fixture();store.stage(first);await tick();
 assert.ok(store.getSnapshot().error);assert.ok(store.getSnapshot().dirty);
 const later=fixture();later.practice.weekday=[];store.stage(later);await store.retry();await tick();
 assert.equal(calls[1].writeId,calls[2].writeId);assert.deepEqual(calls[1],calls[2]);assert.deepEqual(calls[3].draft,later);
 assert.equal(store.getSnapshot().dirty,false);
});
test("stale revision refuses overwrite; failed reload keeps local unsaved draft",async()=>{
 let failLoad=false;const calls=[];
 const store=createWorkingScheduleStore(async p=>{calls.push(p);if(p.action==="load"){if(failLoad)throw Error("offline");return {revision:3,draft:fixture()};}throw Error("schedule_conflict");});
 await store.load();const local=fixture();local.practice.weekday=[];store.stage(local);await tick();
 assert.ok(store.getSnapshot().conflict);await store.retry();assert.equal(calls.length,2);
 await store.load();assert.equal(calls.length,2);failLoad=true;await store.load(true);assert.deepEqual(store.getSnapshot().draft,local);assert.ok(store.getSnapshot().dirty);
 failLoad=false;await store.load(true);assert.equal(store.getSnapshot().dirty,false);assert.equal(store.getSnapshot().conflict,false);
});
test("load failure never enables initial write; stopping account ignores old responses",async()=>{
 const wait=deferred(),calls=[];
 const store=createWorkingScheduleStore(p=>{calls.push(p);return wait.promise;});
 const load=store.load();store.stage(fixture());assert.equal(calls.length,1);store.stop();wait.resolve({revision:0,draft:null});await load;assert.equal(store.getSnapshot().phase,"idle");assert.equal(store.getSnapshot().draft,null);
 const failed=createWorkingScheduleStore(async()=>{throw Error("offline");});await failed.load();failed.stage(fixture());assert.equal(failed.getSnapshot().phase,"error");assert.equal(failed.getSnapshot().draft,null);
});
test("dashboard prefetch and recent builder re-entry reuse one confirmed draft; expired entries check the server",async()=>{
 let now=1000;const calls=[],initial=deferred();
 const store=createWorkingScheduleStore(p=>{calls.push(p);return calls.length===1?initial.promise:Promise.resolve({revision:9,draft:fixture()});},()=>String(calls.length),()=>now);
 const loading=store.ensureLoaded();assert.equal(store.getSnapshot().phase,"loading");
 await store.ensureLoaded();assert.equal(calls.length,1);
 initial.resolve({revision:8,draft:fixture()});await loading;
 const epoch=store.getSnapshot().epoch;
 now+=workingScheduleFreshMs-1;await store.ensureLoaded();assert.equal(calls.length,1);assert.equal(store.getSnapshot().epoch,epoch);
 now++;await store.ensureLoaded();assert.equal(calls.length,2);assert.equal(store.getSnapshot().revision,9);
 await store.load();assert.equal(calls.length,3,"explicit reload checks the server even when the draft is recent");
});
test("navigation never reloads over pending/failed changes; successful saves renew freshness",async()=>{
 let now=0;const calls=[],save=deferred();
 const store=createWorkingScheduleStore(p=>{calls.push(p);return p.action==="load"?Promise.resolve({revision:3,draft:fixture()}):save.promise;},()=>String(calls.length),()=>now);
 await store.ensureLoaded();
 now+=workingScheduleFreshMs;const edited=fixture();edited.practice.weekday=[];store.stage(edited);
 await store.ensureLoaded();assert.equal(calls.length,2);assert.deepEqual(store.getSnapshot().draft,edited);
 save.resolve({revision:4});await tick();await store.ensureLoaded();assert.equal(calls.length,2);
 const failed=createWorkingScheduleStore(async p=>{if(p.action==="load")return {revision:3,draft:fixture()};throw Error("schedule_conflict");},()=>String(calls.length),()=>now);
 await failed.ensureLoaded();failed.stage(edited);await tick();now+=workingScheduleFreshMs*2;
 await failed.ensureLoaded();assert.equal(failed.getSnapshot().conflict,true);assert.deepEqual(failed.getSnapshot().draft,edited);
});
test("failed background load can retry on entry and a stopped account never retains its draft",async()=>{
 let calls=0;const store=createWorkingScheduleStore(async()=>{if(++calls===1)throw Error("offline");return {revision:0,draft:null};});
 await store.ensureLoaded();assert.equal(store.getSnapshot().phase,"error");
 await store.ensureLoaded();assert.equal(store.getSnapshot().phase,"ready");assert.equal(calls,2);
 store.stop();await store.ensureLoaded();assert.equal(store.getSnapshot().draft,null);assert.equal(calls,2);
});
test("server and UI retain family/year boundaries, atomic compare-and-swap, and rollout guard",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const api=read("supabase/functions/demo-working-schedule/index.ts");
 for(const snippet of ["admin.auth.getUser(jwt)","trustedMemberIdentity(admin, caller.user.id)","/functions/v1/memberstack-plan-access","familyWorkspaceId(memberId)",'.eq("role","family_owner")','.eq("school_year",year)','.eq("plan_kind","demo")','.eq("revision",previous)','error.code!=="23505"','current?.last_write_id===p.writeId','validWorkingDraft(p.draft)'])assert.ok(api.includes(snippet),snippet);
 const sql=read("supabase/schema-proposals/working_schedule.sql");
 assert.match(sql,/enable row level security/);assert.match(sql,/revoke all on table public.plan_working_schedules from public, anon, authenticated/);assert.match(sql,/foreign key \(year_plan_id, workspace_id\)/);
 const page=read("app/scheduling/page.tsx");
 assert.ok(page.includes("workingStore.stage({version:1,practice,choices"));assert.ok(page.includes("items:section.items.map(item=>({...item,done:false}))"));assert.ok(!page.includes("workingStore.stage({version:1,practice:state"));assert.ok(page.includes("plan.confirmedSinceLoad"));assert.ok(page.includes("next.ensureLoaded()"));
 const dashboard=read("app/scheduling/dashboard/page.tsx");assert.ok(dashboard.includes("status!==\"signed-in\"||!userId||!confirmedSinceLoad"));assert.ok(dashboard.includes(".ensureLoaded()"));
 assert.match(read("app/scheduling/working-schedule-client.ts"),/tokenMember\(token\)!==member/);
 assert.match(read("app/components/AppSaveStatus.tsx"),/schedule\.dirty/);
 assert.match(read("app/components/PlannerAuthProvider.tsx"),/getWorkingScheduleState\(\).dirty&&!window.confirm/);
});

test("block editing capability is opt-in from a successful server load",async()=>{
 let capability=false;
 const store=createWorkingScheduleStore(async()=>({revision:0,draft:null,...(capability?{familyBlocks:true}:{})}));
 assert.equal(store.getSnapshot().familyBlocks,false);
 await store.load();
 assert.equal(store.getSnapshot().familyBlocks,false);
 capability=true;await store.load();
 assert.equal(store.getSnapshot().familyBlocks,true);
 store.stop();assert.equal(store.getSnapshot().familyBlocks,false);
});
