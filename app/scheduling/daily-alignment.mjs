import {studentForKey} from "./organization.mjs";
import {combinedOccurrenceIds} from "./desk-groups.mjs";
import {partitionSpacing,reconcileDailySpacing} from "./daily-spacing.mjs";

// One day and period at a time. batches must come from the same compatible
// deskBatches used for card editing, across ALL students, not filtered lanes.
// Minutes are relative planning estimates, never clock times.
export function resolveDailyAlignment({rows,studentIds,batches,day,section,duration,spacing=[]}){
 const visible=new Set(studentIds);
 const scoped=rows.filter(p=>p.day===day&&p.section===section&&visible.has(studentForKey(p.key)));
 const lanes=new Map(studentIds.map(id=>[id,scoped.filter(p=>studentForKey(p.key)===id)]));
 const spacingByStudent=new Map(studentIds.map(id=>[id,partitionSpacing(spacing,rows,id,day,section)]));
 const reserved=(studentId,beforePlacementId)=>spacingByStudent.get(studentId).active.filter(g=>g.beforePlacementId===beforePlacementId).reduce((sum,g)=>sum+g.minutes,0);
 const batchByKey=new Map();
 for(const b of batches)if(b.keys.length>1)for(const key of b.keys)batchByKey.set(key,b.keys);
 const nodes=new Map(),nodeByPlacement=new Map();
 for(const p of scoped){
  if(nodeByPlacement.has(p.id))continue;
  const keys=batchByKey.get(p.key)??[p.key];
  const matching=new Set(combinedOccurrenceIds(scoped,keys,p.id));
  const members=scoped.filter(q=>matching.has(q.id));
  const id=JSON.stringify(members.map(q=>q.id).sort());
  const minutes=members.map(q=>duration(q.key));
  // Unknown timing remains visible and is flagged, not silently called a break.
  const unknown=minutes.some(m=>!Number.isFinite(m)||m<=0);
  const length=Math.max(0,...minutes.filter(m=>Number.isFinite(m)&&m>0));
  const participants=studentIds.filter(s=>members.some(q=>studentForKey(q.key)===s));
  const node={id,placementIds:members.map(q=>q.id),studentIds:participants,minutes:length,unknown,shared:participants.length>1};
  nodes.set(id,node);
  for(const q of members)nodeByPlacement.set(q.id,id);
 }
 // Each student's consecutive placements create precedence constraints.
 // A shared node cannot begin before ALL of its participants are ready.
 const outgoing=new Map([...nodes.keys()].map(id=>[id,new Map()]));
 const incoming=new Map([...nodes.keys()].map(id=>[id,0]));
 const starts=new Map([...nodes.keys()].map(id=>[id,0]));
 for(const [studentId,lane] of lanes){
  if(lane.length){
   const first=nodeByPlacement.get(lane[0].id);
   starts.set(first,Math.max(starts.get(first),reserved(studentId,lane[0].id)));
  }
  for(let i=1;i<lane.length;i++){
   const a=nodeByPlacement.get(lane[i-1].id),b=nodeByPlacement.get(lane[i].id);
   if(a===b)continue;
   const edges=outgoing.get(a),wait=reserved(studentId,lane[i].id);
   if(!edges.has(b))incoming.set(b,incoming.get(b)+1);
   edges.set(b,Math.max(edges.get(b)??0,wait));
  }
 }
 const ready=[...nodes.keys()].filter(id=>incoming.get(id)===0);
 const resolved=[];
 for(let i=0;i<ready.length;i++){
  const id=ready[i],node=nodes.get(id),start=starts.get(id),end=start+node.minutes;
  resolved.push({...node,start,end});
  for(const [next,wait] of outgoing.get(id)){
   starts.set(next,Math.max(starts.get(next),end+wait));
   incoming.set(next,incoming.get(next)-1);
   if(incoming.get(next)===0)ready.push(next);
  }
 }
 const blocked=[...nodes.keys()].filter(id=>incoming.get(id)>0);
 // A blocked descendant is not necessarily itself in a cycle. Identify only
 // nodes that can reach themselves for the Review payload.
 const cyclic=blocked.filter(id=>{
  const seen=new Set(),stack=[...outgoing.get(id).keys()];
  while(stack.length){const next=stack.pop();if(next===id)return true;if(seen.has(next))continue;seen.add(next);stack.push(...outgoing.get(next).keys());}
  return false;
 });
 const conflict=blocked.length?{nodeIds:cyclic,placementIds:cyclic.flatMap(id=>nodes.get(id).placementIds),blockedNodeIds:blocked}:null;
 const byNode=new Map(resolved.map(n=>[n.id,n]));
 const laneResults=studentIds.map(studentId=>{
  const placements=lanes.get(studentId);
  let end=0;
  const gaps=[];
  const activities=placements.map(p=>{
   const nodeId=nodeByPlacement.get(p.id),node=byNode.get(nodeId);
   const raw=duration(p.key),minutes=Number.isFinite(raw)&&raw>0?raw:0;
   const automatic=node?Math.max(0,node.start-end-reserved(studentId,p.id)):0;
   if(automatic>0)gaps.push({beforePlacementId:p.id,minutes:automatic});
   if(node)end=node.end;
   return {placementId:p.id,nodeId,minutes,start:node?.start??null,end:node?.end??null};
  });
  const {active,unresolved}=spacingByStudent.get(studentId);
  const intentionalGaps=active.map(g=>({...g}));
  return {studentId,activities,gaps,intentionalGaps,unresolvedSpacing:unresolved.map(g=>({...g})),
   scheduledMinutes:activities.reduce((sum,a)=>sum+a.minutes,0),
   intentionalMinutes:active.reduce((sum,g)=>sum+g.minutes,0),
   automaticMinutes:gaps.reduce((sum,g)=>sum+g.minutes,0),
   elapsedMinutes:activities.some(a=>a.start===null)?null:end+reserved(studentId,null)};

 });
 return {nodes:[...nodes.values()].map(n=>byNode.get(n.id)??{...n,start:null,end:null}),lanes:laneResults,conflict};
}


// Review only changes the order of an actual cyclic shared occurrence in one
// lane. Validate the entire family, including ordinal partners and independent
// work. Options can resolve all cycles or make strictly verified progress.
export function dailyOrderReview(input){
 const aligned=resolveDailyAlignment(input),options=[];
 if(!aligned.conflict)return {aligned,options};
 const cyclic=new Set(aligned.conflict.nodeIds);
 const shared=new Set(aligned.nodes.filter(n=>n.shared&&cyclic.has(n.id)).map(n=>n.id));
 const originalNodes=new Set(aligned.nodes.map(n=>n.id));
 const byId=new Map(input.rows.map(p=>[p.id,p]));
 const seen=new Set();
 const replaceLane=(rows,ids,order)=>{
  const laneIds=new Set(ids);let i=0;
  return rows.map(p=>laneIds.has(p.id)?byId.get(order[i++]):p);
 };
 const offer=(option,rows)=>{
  const signature=JSON.stringify(rows.map(p=>p.id));
  if(seen.has(signature))return;
  seen.add(signature);
  const after=resolveDailyAlignment({...input,rows});
  // No repeated occurrence may acquire or lose a partner.
  if(after.nodes.length!==originalNodes.size||after.nodes.some(n=>!originalNodes.has(n.id)))return;
  const remaining=after.nodes.filter(n=>n.shared&&after.conflict?.nodeIds.includes(n.id)).length;
  if(remaining>=shared.size||after.conflict?.nodeIds.some(id=>!cyclic.has(id)))return;
  options.push({...option,remaining,rows});
 };
 for(const lane of aligned.lanes){
  const ids=lane.activities.map(a=>a.placementId);
  const candidates=lane.activities.filter(a=>shared.has(a.nodeId));
  for(const source of candidates)for(const target of candidates){
   if(source===target)continue;
   for(const direction of ["before","after"]){
    const order=ids.filter(id=>id!==source.placementId);
    order.splice(order.indexOf(target.placementId)+(direction==="after"?1:0),0,source.placementId);
    if(order.every((id,i)=>id===ids[i]))continue;
    offer({kind:"move",id:JSON.stringify([input.day,input.section,lane.studentId,source.placementId,target.placementId,direction,ids]),studentId:lane.studentId,placementId:source.placementId,relativeToId:target.placementId,direction,distance:Math.abs(ids.indexOf(source.placementId)-order.indexOf(source.placementId))},replaceLane(input.rows,ids,order));
   }
  }
 }
 // A dense conflict may need more than one move before any cycle disappears.
 // Try a chosen student's order in the other lanes, using only the slots of
 // shared cyclic occurrences that student actually participates in. Independent
 // work and other combined lessons stay in exactly their original slots.
 if(!options.some(o=>o.remaining===0))for(const reference of aligned.lanes){
  const rank=new Map(reference.activities.filter(a=>shared.has(a.nodeId)).map((a,i)=>[a.nodeId,i]));
  if(rank.size<2)continue;
  let rows=input.rows,changes=[],distance=0;
  for(const lane of aligned.lanes){
   if(lane===reference)continue;
   const ids=lane.activities.map(a=>a.placementId);
   const candidates=lane.activities.filter(a=>rank.has(a.nodeId));
   const candidateIds=new Set(candidates.map(a=>a.placementId));
   const sorted=[...candidates].sort((a,b)=>rank.get(a.nodeId)-rank.get(b.nodeId)).map(a=>a.placementId);
   let i=0;
   const order=ids.map(id=>candidateIds.has(id)?sorted[i++]:id);
   if(order.every((id,i)=>id===ids[i]))continue;
   distance+=order.filter((id,i)=>id!==ids[i]).length;
   changes.push({studentId:lane.studentId,beforeIds:ids,afterIds:order});
   rows=replaceLane(rows,ids,order);
  }
  if(changes.length)offer({kind:"match",id:JSON.stringify([input.day,input.section,reference.studentId,changes]),studentId:reference.studentId,changes,distance},rows);
 }
 options.sort((a,b)=>a.remaining-b.remaining||a.distance-b.distance);
 return {aligned,options};
}

// Revalidate the selected option against the current active family schedule.
// Keep inactive placements in their original positions and preserve spacing.
export function applyDailyOrderReview(state,input,optionId){
 const option=dailyOrderReview(input).options.find(o=>o.id===optionId);
 if(!option)return state;
 const activeIds=new Set(input.rows.map(p=>p.id));
 let i=0;
 const weekday=state.weekday.map(p=>activeIds.has(p.id)?option.rows[i++]:p);
 if(option.kind==="move")return reconcileDailySpacing(state,{...state,weekday},[option.placementId],input.duration);
 // Matching only permutes occupied slots. The blank time ahead of each
 // slot stays there, rather than following a lesson to its new slot.
 const anchors=new Map(option.changes.flatMap(c=>c.beforeIds.map((pid,i)=>[pid,c.afterIds[i]])));
 return {...state,weekday,dailySpacing:state.dailySpacing?.map(g=>g.beforePlacementId&&anchors.has(g.beforePlacementId)?{...g,beforePlacementId:anchors.get(g.beforePlacementId)}:g)};
}


// A review preview is a reduced projection, never a replacement schedule.
// Keep every participant of every originally cyclic shared occurrence, and
// display those same placements in the proposed order. Omit unrelated time.
export function dailyOrderPreview(input,review,optionId){
 const involved=review.aligned.nodes.filter(n=>n.shared&&review.aligned.conflict?.nodeIds.includes(n.id));
 const ids=new Set(involved.flatMap(n=>n.placementIds));
 const participants=new Set(involved.flatMap(n=>n.studentIds));
 const option=review.options.find(o=>o.id===optionId)??review.options[0];
 return {option,rows:(option?.rows??input.rows).filter(p=>ids.has(p.id)),studentIds:input.studentIds.filter(s=>participants.has(s))};
}


// Advisory only: use actual full-family aligned occurrences, not visual card
// heights or a sum of each student's durations. A shared lesson is one session.
// Partly guided/unspecified work has no defined direct-teaching interval.
export function teacherGuidedOverlaps(aligned,guidanceForPlacement){
 if(aligned.conflict||aligned.nodes.some(n=>n.unknown||n.start===null||n.end===null))return [];
 const guided=aligned.nodes.filter(n=>n.placementIds.some(id=>guidanceForPlacement(id)==="Guided")&&n.end>n.start).sort((a,b)=>a.start-b.start);
 const overlaps=[];
 for(let i=0;i<guided.length;i++)for(let j=i+1;j<guided.length&&guided[j].start<guided[i].end;j++){
  const first=guided[i],second=guided[j];
  const minutes=Math.min(first.end,second.end)-Math.max(first.start,second.start);
  if(minutes>0)overlaps.push({first,second,minutes});
 }
 return overlaps;
}


// A dismissal acknowledges just these actual occurrences and this overlap
// duration in this day/period. New pairs or changed durations remain visible.
export function teacherOverlapKey(day,section,overlap){
 return JSON.stringify([day,section,[overlap.first.id,overlap.second.id].sort(),overlap.minutes]);
}

// Count elapsed overlap minutes once even when three or more guided
// sessions coincide or several pairs overlap during the same interval.
export function teacherOverlapMinutes(overlaps){
 const intervals=overlaps.map(o=>[Math.max(o.first.start,o.second.start),Math.min(o.first.end,o.second.end)]).filter(([start,end])=>end>start).sort((a,b)=>a[0]-b[0]);
 let total=0,end=-Infinity;
 for(const [start,stop] of intervals){
  total+=Math.max(0,stop-Math.max(start,end));
  end=Math.max(end,stop);
 }
 return total;
}
