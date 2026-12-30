import {resolveDailyAlignment} from "./daily-alignment.mjs";
import {clockMinute,elapsedClock} from "./timetable.mjs";
import {allDays} from "./organization.mjs";
import {moveDailyOccurrence} from "./daily-movement.mjs";

// The ordered definitions belong to the whole family. A weekday placement
// references exactly one definition; no separate lesson or loop is created.
// Recover the foundational periods for schedules with lessons but no blocks.
// An empty schedule with explicitly removed blocks remains empty.
export function ensureDefaultFamilyBlocks(state,days,morningGoal,afternoonGoal){
 if(!days.length)return state;
 let next=state;
 if(state.blocks===undefined||(!state.blocks.length&&state.weekday.length)){
  const selected=[...new Set([...days,...state.weekday.map(p=>p.day)])];
  const blocks=[
   {id:"default-morning",title:"Morning",color:"#596e5e",days:selected,section:"Morning"},
   {id:"default-afternoon",title:"Afternoon",color:"#596e5e",days:selected,section:"Afternoon"}
  ];
  next={...state,blocks,weekday:state.weekday.map(p=>({...p,blockId:p.section==="Morning"?blocks[0].id:blocks[1].id}))};
 }
 // Upgrade earlier default blocks that were created without targets. Do not
 // overwrite edits or invent a duplicate start on a shared day.
 const blocks=[...next.blocks];
 let changed=false;
 for(let i=0;i<blocks.length;i++){
  const block=blocks[i];
  if(!["default-morning","default-afternoon"].includes(block.id)||block.startGoal)continue;
  const goal=block.section==="Morning"?morningGoal:afternoonGoal;
  if(clockMinute(goal)===null||blocks.some(other=>other.id!==block.id&&clockMinute(other.startGoal)===clockMinute(goal)&&other.days.some(d=>block.days.includes(d))))continue;
  blocks[i]={...block,startGoal:goal};changed=true;
 }
 return changed?{...next,blocks}:next;
}

// Stable default IDs identify the shared timetable periods even when the
// family adds other blocks. Only infer identities from names for a simple
// two-block legacy layout; never guess among custom blocks.
export function foundationalPeriodBlocks(blocks){
 const morning=blocks?.find(b=>b.id==="default-morning");
 const afternoon=blocks?.find(b=>b.id==="default-afternoon");
 if(morning&&afternoon)return {morning,afternoon};
 if(blocks?.length!==2)return null;
 const am=morning??blocks.find(b=>b.title.trim().toLowerCase()==="morning");
 const pm=afternoon??blocks.find(b=>b.title.trim().toLowerCase()==="afternoon");
 return am&&pm&&am!==pm?{morning:am,afternoon:pm}:null;
}
export function linkFoundationalPeriods(state,morningGoal,afternoonGoal){
 const pair=foundationalPeriodBlocks(state.blocks);
 const morning=clockMinute(morningGoal),afternoon=clockMinute(afternoonGoal);
 if(!pair||morning===null||afternoon===null||morning>=afternoon)return state;
 const blocks=state.blocks.map(b=>b.id===pair.morning.id?{...b,section:"Morning",startGoal:morningGoal}:b.id===pair.afternoon.id?{...b,section:"Afternoon",startGoal:afternoonGoal}:b);
 // Earlier snapshots had no memberships at all, even with a Friday-only
 // custom block. Recover those rows by their existing timetable period.
 // In a genuinely customized period, keep deliberate unassigned work and
 // valid custom memberships instead of silently moving them.
 const legacy=state.weekday.every(p=>!p.blockId);
 const byId=new Map(blocks.map(b=>[b.id,b]));
 let rowsChanged=false;
 const weekday=state.weekday.map(p=>{
  const target=p.section==="Morning"?pair.morning:pair.afternoon;
  if(!target.days.includes(p.day))return p;
  const current=byId.get(p.blockId);
  if(current&&current.section===p.section&&current.days.includes(p.day))return p;
  const active=activeFamilyBlocks(blocks,p.day,p.section);
  if(!legacy&&active.length!==1)return p;
  rowsChanged=true;return {...p,blockId:target.id};
 });
 const blocksChanged=blocks.some((b,i)=>state.blocks[i].section!==b.section||state.blocks[i].startGoal!==b.startGoal);
 return blocksChanged||rowsChanged?{...state,blocks:blocksChanged?blocks:state.blocks,weekday:rowsChanged?weekday:state.weekday}:state;
}

// Morning covers all starts before the timetable's afternoon target; a
// block exactly at that target belongs to Afternoon. The targets are soft
// anchors: overlapping estimated durations are not duplicate-start errors.
export function familyBlockSection(goal,afternoonGoal){
 const start=clockMinute(goal),boundary=clockMinute(afternoonGoal);
 return start===null||boundary===null?null:start<boundary?"Morning":"Afternoon";
}
export function validateFamilyBlockPlan(blocks,afternoonGoal){
 const incomplete=blocks.filter(b=>!b.title.trim()||!b.days.length||b.days.some(d=>!allDays.includes(d))||clockMinute(b.startGoal)===null);
 const conflicts=new Set();
 for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){
  const a=blocks[i],b=blocks[j],start=clockMinute(a.startGoal);
  if(start!==null&&start===clockMinute(b.startGoal)&&a.days.some(d=>b.days.includes(d))){conflicts.add(a.id);conflicts.add(b.id);}
 }
 const error=clockMinute(afternoonGoal)===null?"Set an afternoon start in Timetable first.":incomplete.length?"Give each block a name, start time and at least one weekday.":conflicts.size?"Two blocks cannot start at the same time on the same weekday.":null;
 return {error,conflicts:[...conflicts]};
}

// Save all definitions in a single transaction. Reclassify placements on all
// their recurring weekdays and stable-sort each period by block, preserving
// every lesson's identity and its internal block order. Before-lesson gaps
// follow their lesson; period-tail openings remain in their original period.
export function applyFamilyBlockPlan(state,drafts,afternoonGoal,inputFor){
 const validation=validateFamilyBlockPlan(drafts,afternoonGoal);
 if(validation.error)return {state,error:validation.error};
 const blocks=drafts.map(b=>({...b,title:b.title.trim(),section:familyBlockSection(b.startGoal,afternoonGoal)})).sort((a,b)=>clockMinute(a.startGoal)-clockMinute(b.startGoal));
 const byBlock=new Map(blocks.map((b,i)=>[b.id,{b,i}]));
 const rows=state.weekday.map(p=>{
  if(!p.blockId)return p;
  const match=byBlock.get(p.blockId)?.b;
  if(!match){const {blockId,...rest}=p;return rest;}
  return match.days.includes(p.day)&&match.section!==p.section?{...p,section:match.section}:p;
 });
 const rank=p=>{const match=byBlock.get(p.blockId);return match&&match.b.section===p.section&&match.b.days.includes(p.day)?match.i:blocks.length;};
 const scopes=new Map();
 rows.forEach((p,i)=>{const key=JSON.stringify([p.day,p.section]);if(!scopes.has(key))scopes.set(key,[]);scopes.get(key).push(i);});
 const weekday=[...rows];
 for(const indices of scopes.values()){
  const sorted=indices.map(i=>rows[i]).sort((a,b)=>rank(a)-rank(b));
  indices.forEach((index,i)=>{weekday[index]=sorted[i];});
 }
 const byId=new Map(weekday.map(p=>[p.id,p]));
 const dailySpacing=state.dailySpacing?.map(g=>{
  const p=byId.get(g.beforePlacementId);
  return p&&p.day===g.day&&p.section!==g.section?{...g,section:p.section}:g;
 });
 const next={...state,blocks,weekday,...(dailySpacing?{dailySpacing}:{})};
 // Repeated combined lessons are paired by ordinal within a day/period.
 // Moving a whole block must never silently change those pairings or create
 // a new precedence cycle. Validate the entire active roster, not UI lanes.
 const touchedDays=new Set();
 weekday.forEach((p,i)=>{const prior=state.weekday[i];if(prior.id!==p.id||prior.section!==p.section){touchedDays.add(p.day);touchedDays.add(prior.day);}});
 for(const day of touchedDays){
  const project=s=>["Morning","Afternoon"].map(section=>resolveDailyAlignment(inputFor({day,section},s)));
  const before=project(state),after=project(next);
  const oldNodes=new Set(before.flatMap(a=>a.nodes.map(n=>n.id))),newNodes=new Set(after.flatMap(a=>a.nodes.map(n=>n.id)));
  if(oldNodes.size!==newNodes.size||[...newNodes].some(id=>!oldNodes.has(id)))return {state,error:"These times would change which combined lessons belong together on "+day+". Move the combined lessons into the same block first."};
  const oldConflicts=new Set(before.flatMap(a=>a.conflict?.nodeIds??[]));
  if(after.some(a=>a.conflict?.nodeIds.some(id=>!oldConflicts.has(id))))return {state,error:"These times would create conflicting lesson order on "+day+"."};
 }
 return {state:next,error:null};
}
export function activeFamilyBlocks(blocks,day,section){
 return (blocks??[]).filter(b=>b.section===section&&b.days.includes(day));
}
export function blockForPlacement(blocks,placement){
 return activeFamilyBlocks(blocks,placement.day,placement.section).find(b=>b.id===placement.blockId)??null;
}
export function removeFamilyBlock(state,blockId){
 if(!state.blocks?.some(b=>b.id===blockId))return state;
 return {...state,blocks:state.blocks.filter(b=>b.id!==blockId),weekday:state.weekday.map(p=>{
  if(p.blockId!==blockId)return p;
  const {blockId:removed,...rest}=p;return rest;
 })};
}

// Assign the actual full-family combined occurrence together. This operation
// only changes membership; callers must explicitly reconcile any lane order
// changes before committing a move. Inactive placement data is never dropped.
export function assignFamilyBlock(state,input,placementId,blockId){
 const actual=state.weekday.find(p=>p.id===placementId);
 const block=blockId===null?null:state.blocks?.find(b=>b.id===blockId);
 if(!actual||actual.day!==input.day||actual.section!==input.section||blockId!==null&&(!block||!block.days.includes(actual.day)||block.section!==actual.section))return {state,error:"Block is not available for this lesson."};
 const aligned=resolveDailyAlignment(input);
 const node=aligned.nodes.find(n=>n.placementIds.includes(placementId));
 if(!node)return {state,error:"Lesson is not in the active family schedule."};
 const ids=new Set(node.placementIds);
 if([...ids].some(id=>!state.weekday.some(p=>p.id===id&&p.day===actual.day&&p.section===actual.section)))return {state,error:"Combined lesson has changed."};
 const weekday=state.weekday.map(p=>{
  if(!ids.has(p.id))return p;
  if(blockId!==null)return {...p,blockId};
  const {blockId:removed,...rest}=p;return rest;
 });
 return {state:{...state,weekday},error:null};
}

// Timing is derived, never persisted. Use all active students, even when
// the eventual renderer filters the roster. A full-day resolve establishes
// actual ordinal combined occurrences BEFORE splitting into blocks.
// Unassigned work remains visible, and incompatible ordering is reported
// rather than silently changing the existing weekday schedule.
export function resolveFamilyBlocks(input,blocks,periodStart){
 const active=activeFamilyBlocks(blocks,input.day,input.section);
 const full=resolveDailyAlignment(input);
 const byId=new Map(input.rows.map(p=>[p.id,p]));
 const ranks=new Map(active.map((b,i)=>[b.id,i]));
 const rankOf=id=>ranks.get(byId.get(id)?.blockId)??active.length;
 const issues=[];
 const split=full.nodes.filter(n=>new Set(n.placementIds.map(rankOf)).size>1);
 if(split.length)issues.push({kind:"split-combined",placementIds:split.flatMap(n=>n.placementIds)});
 const inversions=new Set();
 for(const lane of full.lanes){
  for(let i=1;i<lane.activities.length;i++){
   const a=lane.activities[i-1].placementId,b=lane.activities[i].placementId;
   if(rankOf(a)>rankOf(b)){inversions.add(a);inversions.add(b);}
  }
 }
 if(inversions.size)issues.push({kind:"block-order",placementIds:[...inversions]});
 if(full.conflict)issues.push({kind:"lesson-order",placementIds:full.conflict.placementIds});
 const fullNodeIds=new Set(full.nodes.map(n=>n.id));
 const scopedIds=new Set(full.nodes.flatMap(n=>n.placementIds));
 const scoped=input.rows.filter(p=>scopedIds.has(p.id));
 const activeSpacing=full.lanes.flatMap(l=>l.intentionalGaps);
 // End-of-period openings belong to the final occupied group, not every block.
 const tail=activeSpacing.filter(g=>g.beforePlacementId===null);
 const tailIndex=scoped.some(p=>rankOf(p.id)===active.length)||!active.length?active.length:active.length-1;
 const groups=[...active,null].map((block,index)=>{
  const rows=scoped.filter(p=>rankOf(p.id)===index);
  return {block,rows,index};
 }).filter(g=>g.block||g.rows.length||(g.index===tailIndex&&tail.length)||!active.length);
 let cursor=Number.isInteger(periodStart)&&periodStart>=0&&periodStart<1440?periodStart:null;
 const output=groups.map(({block,rows,index})=>{
  const placementIds=rows.map(p=>p.id),ids=new Set(placementIds);
  const spacing=activeSpacing.filter(g=>g.beforePlacementId===null?index===tailIndex:ids.has(g.beforePlacementId));
  const alignment=issues.length?null:resolveDailyAlignment({...input,rows,spacing});
  // Verify grouping did not create a new ordinal partnership.
  const exact=alignment&&alignment.nodes.every(n=>fullNodeIds.has(n.id));
  const elapsed=exact?elapsedClock(alignment):null;
  const target=clockMinute(block?.startGoal);
  const start=cursor===null?null:Math.max(cursor,target??cursor);
  const candidateEnd=start===null||elapsed===null?null:start+elapsed;
  const end=candidateEnd!==null&&candidateEnd<=1440?candidateEnd:null;
  const lateBy=target!==null&&start!==null?Math.max(0,start-target):null;
  const gapBefore=start===null||cursor===null?null:start-cursor;
  cursor=end;
  return {block,placementIds,alignment:exact?alignment:null,elapsed,target,start:end===null?null:start,end,lateBy,gapBefore};
 });
 return {groups:output,issues,full,end:cursor,unresolvedSpacing:full.lanes.flatMap(l=>l.unresolvedSpacing)};
}

// Explicit block placement changes only the moved occurrence's position in
// participating lanes; every other lesson retains its original order.
// Compare ordinal partners before/after, so dragging recurring combined
// lessons cannot silently swap students' sessions.
export function moveFamilyBlockOccurrence(state,input,placementId,blockId,beforeId){
 const fail=error=>({state,error});
 const result=assignFamilyBlock(state,input,placementId,blockId);
 if(result.error)return result;
 const original=resolveDailyAlignment(input);
 const node=original.nodes.find(n=>n.placementIds.includes(placementId));
 if(!node)return fail("This lesson is no longer available.");
 const moving=new Set(node.placementIds);
 if(beforeId&&moving.has(beforeId))return {state,error:null};
 const active=activeFamilyBlocks(state.blocks,input.day,input.section);
 const ranks=new Map(active.map((b,i)=>[b.id,i]));
 const rank=p=>ranks.get(p?.blockId)??active.length;
 const destinationRank=blockId===null?active.length:ranks.get(blockId);
 const byId=new Map(result.state.weekday.map(p=>[p.id,p]));
 const before=beforeId?byId.get(beforeId):null;
 if(beforeId&&(!before||before.day!==input.day||before.section!==input.section||rank(before)!==destinationRank))return fail("Choose a lesson inside the destination block.");
 const targetNode=beforeId?original.nodes.find(n=>n.placementIds.includes(beforeId)):null;
 const replacements=new Map();
 for(const lane of original.lanes){
  const moved=lane.activities.find(a=>moving.has(a.placementId));
  if(!moved)continue;
  const laneIds=lane.activities.map(a=>a.placementId);
  const ordered=laneIds.filter(id=>!moving.has(id));
  let index=ordered.findIndex(id=>rank(byId.get(id))>destinationRank);
  if(index<0)index=ordered.length;
  if(targetNode){
   const sameLane=ordered.findIndex(id=>targetNode.placementIds.includes(id));
   const relative=ordered.findIndex(id=>rank(byId.get(id))===destinationRank&&lane.activities.find(a=>a.placementId===id)?.start>=targetNode.start);
   if(sameLane>=0)index=sameLane;else if(targetNode.start!==null&&relative>=0)index=relative;
  }
  ordered.splice(index,0,moved.placementId);
  laneIds.forEach((id,i)=>replacements.set(id,byId.get(ordered[i])));
 }
 const weekday=result.state.weekday.map(p=>replacements.get(p.id)??p);
 const activeIds=new Set(input.rows.map(p=>p.id));
 const after=resolveDailyAlignment({...input,rows:weekday.filter(p=>activeIds.has(p.id))});
 const originalIds=new Set(original.nodes.map(n=>n.id));
 if(after.nodes.length!==original.nodes.length||after.nodes.some(n=>!originalIds.has(n.id)))return fail("This move would change which repeated lessons are combined.");
 if(after.conflict&&!original.conflict)return fail("This move would create conflicting combined lesson orders.");
 // Reject newly created block inversions while allowing repair of existing
 // incompatible groupings (e.g. after a Rhythm edit).
 const invalid=(alignment,rows)=>{
  const byId=new Map(rows.map(p=>[p.id,p])),pairs=new Set();
  for(const lane of alignment.lanes)for(let i=1;i<lane.activities.length;i++){
   const a=lane.activities[i-1].placementId,b=lane.activities[i].placementId;
   if(rank(byId.get(a))>rank(byId.get(b)))pairs.add(JSON.stringify([a,b]));
  }
  return pairs;
 };
 const previousInvalid=invalid(original,input.rows);
 if([...invalid(after,weekday)].some(pair=>!previousInvalid.has(pair)))return fail("This move would reverse the block order. Move the other lesson first.");
 return {state:{...result.state,weekday},error:null};
}

// Both schedule surfaces use this projection, including empty named blocks,
// the delayed start of later blocks, and the same full-roster alignment.
export function resolveFamilyBlockDay(morningInput,afternoonInput,blocks,morningGoal,afternoonGoal){
 const m=clockMinute(morningGoal),a=clockMinute(afternoonGoal);
 const first=activeFamilyBlocks(blocks,morningInput.day,"Morning").map(b=>clockMinute(b.startGoal)).filter(v=>v!==null);
 const morning=resolveFamilyBlocks(morningInput,blocks,m===null?null:Math.min(m,...first));
 const afternoon=resolveFamilyBlocks(afternoonInput,blocks,morning.end===null||a===null?null:Math.max(morning.end,a));
 return {Morning:morning,Afternoon:afternoon};
}
// Clock edits operate on the same rows and openings as the projected block,
// never on unrelated blocks or the whole period's other anchored openings.
export function scopedFamilyBlockInput(input,blocks,blockId){
 const active=activeFamilyBlocks(blocks,input.day,input.section);
 const rows=input.rows.filter(p=>p.day===input.day&&p.section===input.section);
 const membership=p=>active.some(b=>b.id===p.blockId)?p.blockId:null;
 const selected=rows.filter(p=>membership(p)===blockId);
 const ids=new Set(selected.map(p=>p.id));
 const tail=rows.some(p=>membership(p)===null)||!active.length?null:active[active.length-1].id;
 const spacing=(input.spacing??[]).filter(g=>g.day===input.day&&g.section===input.section&&(g.beforePlacementId===null?blockId===tail:ids.has(g.beforePlacementId)));
 return {...input,rows:selected,spacing};
}
export function replaceFamilyBlockSpacing(all,prior,next){
 const ids=new Set(prior.map(g=>g.id));
 return [...(all??[]).filter(g=>!ids.has(g.id)),...next];
}

// The student-week surface may move an occurrence across weekdays or
// periods. Relocate all its real partners first, then assign the destination
// block atomically. A failed move never leaves a partly relocated lesson.
export function moveFamilyBlockDayOccurrence(state,inputFor,placementId,day,section,blockId,beforeId){
 const source=state.weekday.find(p=>p.id===placementId);
 if(!source)return {state,error:"This lesson is no longer available."};
 const input=inputFor(source,state);
 if(source.day===day&&source.section===section)return moveFamilyBlockOccurrence(state,input,placementId,blockId,beforeId);
 const node=resolveDailyAlignment(input).nodes.find(n=>n.placementIds.includes(placementId));
 if(!node)return {state,error:"This lesson is no longer available."};
 const moved=moveDailyOccurrence(state,{ids:node.placementIds,day,section,beforeId,studentIds:input.studentIds,batches:input.batches,duration:input.duration});
 if(moved.reason)return {state,error:moved.reason};
 const assigned=moveFamilyBlockOccurrence(moved.state,inputFor({day,section},moved.state),placementId,blockId,beforeId);
 return assigned.error?{state,error:assigned.error}:assigned;
}
