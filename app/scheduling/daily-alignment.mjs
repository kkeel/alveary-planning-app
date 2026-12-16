import {studentForKey} from "./organization.mjs";
import {combinedOccurrenceIds} from "./desk-groups.mjs";

// One day and period at a time. batches must come from the same compatible
// deskBatches used for card editing, across ALL students, not filtered lanes.
// Minutes are relative planning estimates, never clock times.
export function resolveDailyAlignment({rows,studentIds,batches,day,section,duration}){
 const visible=new Set(studentIds);
 const scoped=rows.filter(p=>p.day===day&&p.section===section&&visible.has(studentForKey(p.key)));
 const lanes=new Map(studentIds.map(id=>[id,scoped.filter(p=>studentForKey(p.key)===id)]));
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
 const outgoing=new Map([...nodes.keys()].map(id=>[id,new Set()]));
 const incoming=new Map([...nodes.keys()].map(id=>[id,0]));
 for(const lane of lanes.values())for(let i=1;i<lane.length;i++){
  const a=nodeByPlacement.get(lane[i-1].id),b=nodeByPlacement.get(lane[i].id);
  if(a!==b&&!outgoing.get(a).has(b)){outgoing.get(a).add(b);incoming.set(b,incoming.get(b)+1);}
 }
 const ready=[...nodes.keys()].filter(id=>incoming.get(id)===0);
 const starts=new Map([...nodes.keys()].map(id=>[id,0]));
 const resolved=[];
 for(let i=0;i<ready.length;i++){
  const id=ready[i],node=nodes.get(id),start=starts.get(id),end=start+node.minutes;
  resolved.push({...node,start,end});
  for(const next of outgoing.get(id)){
   starts.set(next,Math.max(starts.get(next),end));
   incoming.set(next,incoming.get(next)-1);
   if(incoming.get(next)===0)ready.push(next);
  }
 }
 const blocked=[...nodes.keys()].filter(id=>incoming.get(id)>0);
 // A blocked descendant is not necessarily itself in a cycle. Identify only
 // nodes that can reach themselves for the Review payload.
 const cyclic=blocked.filter(id=>{
  const seen=new Set(),stack=[...outgoing.get(id)];
  while(stack.length){const next=stack.pop();if(next===id)return true;if(seen.has(next))continue;seen.add(next);stack.push(...outgoing.get(next));}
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
   if(node&&node.start>end)gaps.push({beforePlacementId:p.id,minutes:node.start-end});
   if(node)end=node.end;
   return {placementId:p.id,nodeId,minutes,start:node?.start??null,end:node?.end??null};
  });
  return {studentId,activities,gaps,scheduledMinutes:activities.reduce((sum,a)=>sum+a.minutes,0),elapsedMinutes:activities.some(a=>a.start===null)?null:end};
 });
 return {nodes:[...nodes.values()].map(n=>byNode.get(n.id)??{...n,start:null,end:null}),lanes:laneResults,conflict};
}
