import {resolveDailyAlignment} from "./daily-alignment.mjs";
import {clockMinute,elapsedClock} from "./timetable.mjs";

// The ordered definitions belong to the whole family. A weekday placement
// references exactly one definition; no separate lesson or loop is created.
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
 // End-of-period openings belong to the unassigned tail, not every block.
 const tail=activeSpacing.filter(g=>g.beforePlacementId===null);
 const groups=[...active,null].map((block,index)=>{
  const rows=scoped.filter(p=>rankOf(p.id)===index);
  return {block,rows,index};
 }).filter(g=>g.block||g.rows.length||tail.length||!active.length);
 let cursor=Number.isInteger(periodStart)&&periodStart>=0&&periodStart<1440?periodStart:null;
 const output=groups.map(({block,rows,index})=>{
  const placementIds=rows.map(p=>p.id),ids=new Set(placementIds);
  const spacing=activeSpacing.filter(g=>g.beforePlacementId===null?index===active.length:ids.has(g.beforePlacementId));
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
