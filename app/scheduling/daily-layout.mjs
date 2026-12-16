// Use the same relative time boundaries across lanes. Minimum card heights
// keep short lessons readable; compressed duration adds room to longer gaps.
export function dailyLayout(alignment,mode="compact"){
 if(alignment.conflict||alignment.nodes.some(n=>n.unknown||n.start===null||n.end===null))return null;
 const expanded=mode==="expanded";
 const times=new Set([0]);
 const gaps=[];
 for(const n of alignment.nodes){times.add(n.start);times.add(n.end);}
 for(const lane of alignment.lanes){
  times.add(lane.elapsedMinutes??0);
  let end=0;
  for(const a of lane.activities){
   for(const gap of lane.intentionalGaps.filter(g=>g.beforePlacementId===a.placementId)){gaps.push({start:end,end:end+gap.minutes});end+=gap.minutes;times.add(end);}
   if(a.start>end){gaps.push({start:end,end:a.start});times.add(end);}
   end=a.end;
  }
  for(const gap of lane.intentionalGaps.filter(g=>g.beforePlacementId===null)){gaps.push({start:end,end:end+gap.minutes});end+=gap.minutes;times.add(end);}
 }
 const boundaries=[...times].sort((a,b)=>a-b);
 const index=new Map(boundaries.map((t,i)=>[t,i]));
 const preferred=minutes=>Math.max(48+minutes*.65,minutes*1.25);
 function calculate(targets=new Map()){
  const positions=[0];
  for(let i=1;i<boundaries.length;i++){
   const t=boundaries[i],delta=t-boundaries[i-1];
   let y=positions[i-1]+(expanded?Math.max(1,delta*1.25):1);
   for(const n of alignment.nodes)if(n.end===t)y=Math.max(y,positions[index.get(n.start)]+(expanded?(targets.get(n.minutes)??preferred(n.minutes)):48));
   for(const g of gaps)if(g.end===t)y=Math.max(y,positions[index.get(g.start)]+(expanded?Math.max(18,(g.end-g.start)*1.25):Math.min(30,14+(g.end-g.start)*.2)));
   positions.push(y);
  }
  return positions;
 }
 let positions=calculate();
 if(expanded){
  // Learn from the original layout only. A modest local stretch can set a
  // preferred height for equal-duration cards in this period, capped at 15%.
  // Larger exceptions are excluded; never feed harmonized heights back in.
  const targets=new Map(),counts=new Map();
  for(const n of alignment.nodes)counts.set(n.minutes,(counts.get(n.minutes)??0)+1);
  for(const n of alignment.nodes){
   if(counts.get(n.minutes)<2)continue;
   const normal=preferred(n.minutes);
   const actual=positions[index.get(n.end)]-positions[index.get(n.start)];
   if(actual>normal*1.20||actual<=normal)continue;
   targets.set(n.minutes,Math.max(targets.get(n.minutes)??normal,Math.min(actual,normal*1.15)));
  }
  if(targets.size)positions=calculate(targets);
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
