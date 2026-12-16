// Use the same relative time boundaries across lanes. Minimum card heights
// keep short lessons readable; compressed duration adds room to longer gaps.
export function dailyLayout(alignment){
 if(alignment.conflict||alignment.nodes.some(n=>n.unknown||n.start===null||n.end===null))return null;
 const times=new Set([0]);
 for(const n of alignment.nodes){times.add(n.start);times.add(n.end);}
 for(const lane of alignment.lanes){
  times.add(lane.elapsedMinutes??0);
  let end=0;
  for(const a of lane.activities){
   for(const gap of lane.intentionalGaps.filter(g=>g.beforePlacementId===a.placementId)){end+=gap.minutes;times.add(end);}
   end=a.end;
  }
  for(const gap of lane.intentionalGaps.filter(g=>g.beforePlacementId===null)){end+=gap.minutes;times.add(end);}
 }
 const boundaries=[...times].sort((a,b)=>a-b);
 const index=new Map(boundaries.map((t,i)=>[t,i]));
 const positions=[0];
 for(let i=1;i<boundaries.length;i++){
  const t=boundaries[i],delta=t-boundaries[i-1];
  let y=positions[i-1]+Math.max(1,delta*.85);
  for(const n of alignment.nodes)if(n.end===t)y=Math.max(y,positions[index.get(n.start)]+48);
  positions.push(y);
 }
 return {boundaries,tracks:positions.slice(1).map((y,i)=>Math.ceil(y-positions[i]))};
}
export function contiguousRuns(studentIds,participants){
 const runs=[];
 for(let i=0;i<studentIds.length;i++){
  if(!participants.includes(studentIds[i]))continue;
  const last=runs[runs.length-1];
  if(last&&last.end===i)last.end=i+1;
  else runs.push({start:i,end:i+1});
 }
 return runs;
}
